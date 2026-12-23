import { describe, expect, it } from 'vitest';
import {
  MAX_SIEVE_N,
  NtRangeError,
  bigGcd,
  bigSqrt,
  crt,
  divisorBlocks,
  exCrt,
  exGcd,
  fibTable,
  isqrt,
  modInv,
  modPow,
  posMod,
  sieve,
  solveLinearDiophantine,
} from './algorithms';
import { inspectCrtPitfalls, inspectDivisorBlocksPitfalls, inspectExGcdPitfalls, inspectSievePitfalls } from './pitfalls';
import { handleNtWorkerRequest } from './worker';
import { NtWorkerClient, type WorkerLike } from './client';
import type { NtWorkerResponse } from './worker';

/** Deterministic seeded PRNG (Mulberry32) */
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/* ---------------------------- Brute-force oracles --------------------------- */

function brutePhi(n: number): number {
  let count = 0;
  for (let i = 1; i <= n; i++) {
    if (bigGcd(BigInt(i), BigInt(n)) === 1n) count++;
  }
  return count;
}

function bruteMu(n: number): number {
  let x = n;
  let primeFactors = 0;
  for (let p = 2; p * p <= x; p++) {
    if (x % p === 0) {
      let exp = 0;
      while (x % p === 0) {
        x /= p;
        exp++;
      }
      if (exp > 1) return 0;
      primeFactors++;
    }
  }
  if (x > 1) primeFactors++;
  return primeFactors % 2 === 0 ? 1 : -1;
}

function bruteDivisorSum(n: number, m?: number): bigint {
  const upper = m !== undefined ? Math.min(n, m) : n;
  let sum = 0n;
  for (let i = 1; i <= upper; i++) {
    const qn = BigInt(Math.floor(n / i));
    if (m !== undefined) {
      const qm = BigInt(Math.floor(m / i));
      sum += qn * qm;
    } else {
      sum += qn;
    }
  }
  return sum;
}

function bruteCrt(eqs: Array<{ a: bigint; m: bigint }>): bigint | null {
  let mod = 1n;
  for (const eq of eqs) {
    const g = bigGcd(mod, eq.m);
    mod = (mod / g) * eq.m;
  }
  for (let x = 0n; x < mod; x++) {
    if (eqs.every((eq) => posMod(x, eq.m) === posMod(eq.a, eq.m))) {
      return x;
    }
  }
  return null;
}

/* --------------------------------- Tests ----------------------------------- */

describe('NT BigInt algorithms — differential fuzzing (>= 200 cases each)', () => {
  it('fuzzes sieve (phi, mu, lpf, primes) on 220 random inputs against brute force', () => {
    const rng = makeRng(20261223);
    const full = sieve(250);

    for (let t = 0; t < 220; t++) {
      const n = t < 30 ? t : randInt(rng, 1, 250);
      if (n === 0) {
        const z = sieve(0);
        expect(z.primeCount).toBe(0);
        expect(z.sumPhi).toBe(0n);
        expect(z.sumMu).toBe(0n);
        continue;
      }
      expect(full.phi[n]).toBe(brutePhi(n));
      expect(full.mu[n]).toBe(bruteMu(n));
      if (n >= 2) {
        expect(n % full.lpf[n]).toBe(0);
        expect(full.lpf[full.lpf[n]]).toBe(full.lpf[n]);
      }
    }

    // Spot check exact partial sieve sum
    const s50 = sieve(50);
    let sp = 0n;
    let sm = 0n;
    for (let i = 1; i <= 50; i++) {
      sp += BigInt(brutePhi(i));
      sm += BigInt(bruteMu(i));
    }
    expect(s50.sumPhi).toBe(sp);
    expect(s50.sumMu).toBe(sm);
  });

  it('fuzzes divisorBlocks (single & dual parameter) on 240 random cases vs brute force', () => {
    const rng = makeRng(133742);
    for (let t = 0; t < 240; t++) {
      const n = randInt(rng, 1, 400);
      const useDual = t % 2 === 1;
      const m = useDual ? randInt(rng, 1, 400) : undefined;
      const res = divisorBlocks(BigInt(n), m !== undefined ? BigInt(m) : undefined);

      expect(res.sampled).toBe(false);
      expect(res.exactSum).toBe(bruteDivisorSum(n, m));
      expect(res.totalBlocks!).toBeLessThanOrEqual(res.theoreticalBound);

      // Verify contiguous disjoint covering [1, upper]
      let cursor = 1n;
      for (const b of res.blocks) {
        expect(b.l).toBe(cursor);
        expect(b.r).toBeGreaterThanOrEqual(b.l);
        expect(BigInt(n) / b.l).toBe(b.qn);
        expect(BigInt(n) / b.r).toBe(b.qn);
        if (m !== undefined) {
          expect(BigInt(m) / b.l).toBe(b.qm);
          expect(BigInt(m) / b.r).toBe(b.qm);
        }
        cursor = b.r + 1n;
      }
      expect(cursor - 1n).toBe(res.upper);
    }

    // Verify modular option matches exactSum % mod
    const mod = 1_000_000_007n;
    const rExact = divisorBlocks(123456n, 98765n);
    const rMod = divisorBlocks(123456n, 98765n, { mod });
    expect(rMod.exactSum).toBe(rExact.exactSum! % mod);
  });

  it('fuzzes exGcd & solveLinearDiophantine on 250 random cases (including negatives and zeros)', () => {
    const rng = makeRng(998244353);
    for (let t = 0; t < 250; t++) {
      const a = BigInt(randInt(rng, -500, 500));
      const b = BigInt(randInt(rng, -500, 500));
      const { g, x, y } = exGcd(a, b);
      expect(g).toBe(bigGcd(a, b));
      expect(a * x + b * y).toBe(g);

      const c = BigInt(randInt(rng, -1000, 1000));
      const sol = solveLinearDiophantine(a, b, c);
      if (g === 0n) {
        expect(sol.solvable).toBe(c === 0n);
      } else {
        expect(sol.solvable).toBe(c % g === 0n);
        if (sol.solvable) {
          expect(a * sol.x0! + b * sol.y0!).toBe(c);
          expect(a * sol.minNonNegativeX!.x + b * sol.minNonNegativeX!.y).toBe(c);
          if (b !== 0n) {
            expect(sol.minNonNegativeX!.x).toBeGreaterThanOrEqual(0n);
          }
        }
      }
    }
  });

  it('fuzzes crt on 220 coprime random systems vs brute force', () => {
    const coprimePool = [2n, 3n, 5n, 7n, 11n, 13n];
    const rng = makeRng(1000000007);

    for (let t = 0; t < 220; t++) {
      const k = randInt(rng, 2, 3);
      const shuffled = [...coprimePool].sort(() => rng() - 0.5).slice(0, k);
      const eqs = shuffled.map((m) => ({
        a: BigInt(randInt(rng, -30, 30)),
        m,
      }));
      const res = crt(eqs);
      const expected = bruteCrt(eqs);
      expect(res.solvable).toBe(true);
      expect(res.x).toBe(expected);
      expect(res.mod).toBe(shuffled.reduce((acc, v) => acc * v, 1n));
    }
  });

  it('fuzzes exCrt on 240 non-coprime random systems (solvable & contradictory) vs brute force', () => {
    const rng = makeRng(777888999);
    for (let t = 0; t < 240; t++) {
      const k = randInt(rng, 2, 3);
      const eqs = Array.from({ length: k }, () => ({
        a: BigInt(randInt(rng, -20, 20)),
        m: BigInt(randInt(rng, 1, 10)),
      }));
      const res = exCrt(eqs);
      const expected = bruteCrt(eqs);
      if (expected === null) {
        expect(res.solvable).toBe(false);
        expect(res.reason).toBe('CONTRADICTION');
        expect(res.witness).toBeDefined();
        expect(res.witness!.diffModG).not.toBe(0n);
      } else {
        expect(res.solvable).toBe(true);
        expect(res.x).toBe(expected);
        for (const eq of eqs) {
          expect(posMod(res.x!, eq.m)).toBe(posMod(eq.a, eq.m));
        }
      }
    }
  });
});

describe('NT BigInt 10^18 boundaries, pitfalls & worker protocol', () => {
  it('handles 10^18 exCrt and flags int64 overflow risk', () => {
    const m1 = 1_000_000_000_000_000_003n; // > 10^18
    const m2 = 1_000_000_000_000_000_009n;
    const eqs = [
      { a: 123456789012345n, m: m1 },
      { a: 987654321098765n, m: m2 },
    ];
    const res = exCrt(eqs);
    expect(res.solvable).toBe(true);
    expect(posMod(res.x!, m1)).toBe(eqs[0].a);
    expect(posMod(res.x!, m2)).toBe(eqs[1].a);

    const warnings = inspectCrtPitfalls(eqs, res);
    expect(warnings.some((w) => w.code === 'INT64_OVERFLOW_RISK')).toBe(true);
  });

  it('rejects non-coprime crt with witness and exposes exCRT contradiction witness', () => {
    const nonCoprime = [
      { a: 1n, m: 6n },
      { a: 4n, m: 9n },
    ];
    const crtRes = crt(nonCoprime);
    expect(crtRes.solvable).toBe(false);
    expect(crtRes.reason).toBe('NOT_COPRIME');
    expect(inspectCrtPitfalls(nonCoprime, crtRes).some((w) => w.code === 'CRT_NON_COPRIME')).toBe(true);

    const badEx = [
      { a: 1n, m: 6n },
      { a: 2n, m: 9n },
    ];
    const exRes = exCrt(badEx);
    expect(exRes.solvable).toBe(false);
    expect(exRes.witness?.g).toBe(3n);
    expect(exRes.witness?.diffModG).toBe(1n);
    expect(inspectCrtPitfalls(badEx, exRes).some((w) => w.code === 'EXCRT_NO_SOLUTION_WITNESS')).toBe(true);
  });

  it('falls back to head/tail sampling for divisorBlocks at 10^18 and flags pitfalls', () => {
    const bigN = 1_000_000_000_000_000_000n;
    const res = divisorBlocks(bigN, undefined, { sampleSize: 8 });
    expect(res.sampled).toBe(true);
    expect(res.exactSum).toBeNull();
    expect(res.headBlocks).toHaveLength(8);
    expect(res.tailBlocks).toHaveLength(8);
    expect(res.headBlocks[0].l).toBe(1n);
    expect(res.tailBlocks[res.tailBlocks.length - 1].r).toBe(bigN);
    expect(res.totalBlocks).toBe(2n * bigSqrt(bigN) - 1n);

    const warnings = inspectDivisorBlocksPitfalls(res);
    expect(warnings.some((w) => w.code === 'DIVISOR_SAMPLING_FALLBACK')).toBe(true);

    // Dual-parameter 10^18 triggers int64 overflow risk and zero-guard notice
    const bigDual = divisorBlocks(bigN, bigN - 1n, { sampleSize: 4 });
    const dualWarnings = inspectDivisorBlocksPitfalls(bigDual);
    expect(dualWarnings.some((w) => w.code === 'DIVISOR_SAMPLING_FALLBACK')).toBe(true);
    expect(dualWarnings.some((w) => w.code === 'DIVISOR_ZERO_GUARD')).toBe(true);
    expect(dualWarnings.some((w) => w.code === 'INT64_OVERFLOW_RISK')).toBe(true);
  });

  it('enforces hard sieve memory cap and exGcd zero-zero pitfall', () => {
    expect(() => sieve(MAX_SIEVE_N + 1)).toThrowError(NtRangeError);
    expect(inspectSievePitfalls(MAX_SIEVE_N + 1).some((w) => w.code === 'SIEVE_MEMORY_CAP')).toBe(true);

    const zeroZero = solveLinearDiophantine(0n, 0n, 5n);
    expect(zeroZero.solvable).toBe(false);
    expect(inspectExGcdPitfalls(zeroZero).some((w) => w.code === 'EXGCD_ZERO_ZERO')).toBe(true);
  });

  it('handles worker requests directly and enforces client timeout & abort', async () => {
    const sieveResp = handleNtWorkerRequest({ id: '1', op: 'sieve', n: 30 });
    expect(sieveResp.ok).toBe(true);
    if (sieveResp.ok && sieveResp.payload.op === 'sieve') {
      expect(sieveResp.payload.data.primeCount).toBe(10);
    }

    const badResp = handleNtWorkerRequest({ id: '2', op: 'exGcd', a: 'abc', b: '2', c: '1' });
    expect(badResp.ok).toBe(false);

    // Timeout test with fake hanging worker
    let terminated = false;
    const hangingWorker = (): WorkerLike => ({
      onmessage: null,
      onerror: null,
      postMessage: () => {},
      terminate: () => {
        terminated = true;
      },
    });
    const clientTimeout = new NtWorkerClient({ workerFactory: hangingWorker, defaultTimeoutMs: 25 });
    await expect(clientTimeout.run({ op: 'sieve', n: 10 })).rejects.toMatchObject({ code: 'TIMEOUT' });
    expect(terminated).toBe(true);

    // Abort test
    const controller = new AbortController();
    const clientAbort = new NtWorkerClient({ workerFactory: hangingWorker, defaultTimeoutMs: 3000 });
    const pending = clientAbort.run({ op: 'sieve', n: 10 }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'ABORTED' });

    // Happy-path mock worker forwarding to real dispatcher
    const mockWorker = (): WorkerLike => {
      const w: WorkerLike = {
        onmessage: null,
        onerror: null,
        terminate: () => {},
        postMessage: (req) => {
          const resp: NtWorkerResponse = handleNtWorkerRequest(req);
          queueMicrotask(() => w.onmessage?.({ data: resp }));
        },
      };
      return w;
    };
    const clientOk = new NtWorkerClient({ workerFactory: mockWorker });
    const okRes = await clientOk.run({
      op: 'exCrt',
      equations: [
        { a: '2', m: '3' },
        { a: '3', m: '5' },
      ],
    });
    expect(okRes.payload.op).toBe('exCrt');
    if (okRes.payload.op === 'exCrt') {
      expect(okRes.payload.data.x).toBe(8n);
    }
    clientOk.dispose();
  });
});

describe('SPNF v2 BigInt primitives (modPow, modInv, isqrt, fibTable)', () => {
  it('computes modPow and modInv accurately under dual primes and rejects invalid inputs', () => {
    const P1 = 1_000_000_007n;
    const P2 = 998_244_353n;

    expect(modPow(2n, 0n, P1)).toBe(1n);
    expect(modPow(-2n, 3n, P1)).toBe(P1 - 8n);
    expect(modPow(3n, 100n, P1)).toBe((3n ** 100n) % P1);
    expect(() => modPow(2n, -1n, P1)).toThrow(NtRangeError);
    expect(() => modPow(2n, 3n, 0n)).toThrow(NtRangeError);

    for (const a of [1n, 2n, 7n, 123456n, -98765n]) {
      const inv1 = modInv(a, P1);
      const inv2 = modInv(a, P2);
      expect((posMod(a, P1) * inv1) % P1).toBe(1n);
      expect((posMod(a, P2) * inv2) % P2).toBe(1n);
    }
    expect(() => modInv(0n, P1)).toThrow(NtRangeError);
    expect(() => modInv(6n, 9n)).toThrow(NtRangeError);
    // Composite coprime fallback to exGCD
    expect((7n * modInv(7n, 15n)) % 15n).toBe(1n);
  });

  it('computes isqrt and fibTable accurately with cap checks', () => {
    expect(isqrt(0n)).toBe(0n);
    expect(isqrt(1n)).toBe(1n);
    expect(isqrt(15n)).toBe(3n);
    expect(isqrt(16n)).toBe(4n);
    expect(isqrt(10n ** 18n)).toBe(10n ** 9n);

    const f = fibTable(10);
    expect(f).toEqual([0n, 1n, 1n, 2n, 3n, 5n, 8n, 13n, 21n, 34n, 55n]);
    const fm = fibTable(10, 10n);
    expect(fm[10]).toBe(5n);
    expect(() => fibTable(-1)).toThrow(NtRangeError);
    expect(() => fibTable(MAX_SIEVE_N + 1)).toThrow(NtRangeError);
  });
});
