export const MAX_SIEVE_N = 2_000_000;
export const MAX_BIGINT_INPUT = 1_000_000_000_000_000_000n; // 10^18
export const MAX_EXACT_DIVISOR_SQRT = 10_000_000n; // 10^7
export const MAX_DIVISOR_ITERATIONS = 2_000_000;

export type NtRangeErrorCode =
  | 'INVALID_INTEGER'
  | 'NEGATIVE_INPUT'
  | 'SIEVE_LIMIT_EXCEEDED'
  | 'BIGINT_LIMIT_EXCEEDED'
  | 'INVALID_MODULUS'
  | 'EMPTY_EQUATIONS'
  | 'ZERO_DIVISOR';

export class NtRangeError extends Error {
  readonly code: NtRangeErrorCode;

  constructor(code: NtRangeErrorCode, message: string) {
    super(message);
    this.name = 'NtRangeError';
    this.code = code;
  }
}

export function bigAbs(a: bigint): bigint {
  return a < 0n ? -a : a;
}

export function bigMin(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

export function bigMax(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

/**
 * Exact integer square root: returns r >= 0 such that r^2 <= n < (r + 1)^2.
 */
export function bigSqrt(n: bigint): bigint {
  if (n < 0n) {
    throw new NtRangeError('NEGATIVE_INPUT', 'bigSqrt requires non-negative input.');
  }
  if (n < 2n) return n;

  // Initial bit-length upper bound estimate
  const bitLen = n.toString(2).length;
  let x = 1n << BigInt((bitLen + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

export function bigGcd(a: bigint, b: bigint): bigint {
  let x = bigAbs(a);
  let y = bigAbs(b);
  while (y !== 0n) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x;
}

export function bigLcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  const g = bigGcd(a, b);
  return bigAbs((a / g) * b);
}

/**
 * Canonical non-negative residue in [0, m - 1].
 */
export function posMod(a: bigint, m: bigint): bigint {
  if (m <= 0n) {
    throw new NtRangeError('INVALID_MODULUS', 'Modulus must be strictly positive.');
  }
  const r = a % m;
  return r < 0n ? r + m : r;
}

/**
 * Exact integer square root alias matching SPNF v2 naming.
 */
export const isqrt = bigSqrt;

/**
 * Modular exponentiation: computes (base^exp) mod m for exp >= 0, m > 0.
 */
export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod <= 0n) {
    throw new NtRangeError('INVALID_MODULUS', 'Modulus must be strictly positive.');
  }
  if (exp < 0n) {
    throw new NtRangeError('NEGATIVE_INPUT', 'modPow requires non-negative exponent.');
  }
  if (mod === 1n) return 0n;

  let result = 1n;
  let b = posMod(base, mod);
  let e = exp;
  while (e > 0n) {
    if ((e & 1n) === 1n) {
      result = (result * b) % mod;
    }
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

/**
 * Modular multiplicative inverse via Fermat's Little Theorem (for prime mod),
 * safely falling back to exGCD if mod is composite.
 */
export function modInv(a: bigint, mod: bigint): bigint {
  if (mod <= 1n) {
    throw new NtRangeError('INVALID_MODULUS', 'modInv requires modulus > 1.');
  }
  const norm = posMod(a, mod);
  if (norm === 0n || bigGcd(norm, mod) !== 1n) {
    throw new NtRangeError(
      'ZERO_DIVISOR',
      `Element ${a.toString()} is not invertible modulo ${mod.toString()}.`
    );
  }
  const candidate = modPow(norm, mod - 2n, mod);
  if ((norm * candidate) % mod === 1n) {
    return candidate;
  }
  return posMod(exGcd(norm, mod).x, mod);
}

/**
 * Generates Fibonacci table F[0..n] with F[0]=0, F[1]=1, optionally reduced modulo `mod`.
 */
export function fibTable(n: number, mod?: bigint): bigint[] {
  if (!Number.isInteger(n)) {
    throw new NtRangeError('INVALID_INTEGER', `fibTable(n) requires an integer, got ${n}.`);
  }
  if (n < 0) {
    throw new NtRangeError('NEGATIVE_INPUT', `fibTable(n) requires n >= 0, got ${n}.`);
  }
  if (n > MAX_SIEVE_N) {
    throw new NtRangeError(
      'SIEVE_LIMIT_EXCEEDED',
      `fibTable(n) exceeds hard memory cap ${MAX_SIEVE_N.toLocaleString()}, got ${n.toLocaleString()}.`
    );
  }
  if (mod !== undefined && mod <= 0n) {
    throw new NtRangeError('INVALID_MODULUS', 'Modulus must be strictly positive.');
  }

  const out: bigint[] = new Array(n + 1);
  out[0] = 0n;
  if (n >= 1) {
    out[1] = mod !== undefined ? 1n % mod : 1n;
  }
  for (let i = 2; i <= n; i++) {
    const next = out[i - 1] + out[i - 2];
    out[i] = mod !== undefined ? next % mod : next;
  }
  return out;
}

function assertBigIntInRange(value: bigint, name: string, min = 1n, max = MAX_BIGINT_INPUT): void {
  if (value < min || value > max) {
    throw new NtRangeError(
      'BIGINT_LIMIT_EXCEEDED',
      `${name} must be in [${min.toString()}, ${max.toString()}], got ${value.toString()}.`
    );
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Linear Sieve                               */
/* -------------------------------------------------------------------------- */

export interface SieveResult {
  n: number;
  primes: number[];
  lpf: Int32Array;
  phi: Int32Array;
  mu: Int8Array;
  primeCount: number;
  sumPhi: bigint;
  sumMu: bigint;
}

/**
 * Euler linear sieve computing primes, least prime factor (lpf), phi, and mu up to n.
 * Enforces hard browser-safe cap MAX_SIEVE_N = 2_000_000.
 */
export function sieve(n: number): SieveResult {
  if (!Number.isInteger(n)) {
    throw new NtRangeError('INVALID_INTEGER', `sieve(n) requires an integer, got ${n}.`);
  }
  if (n < 0) {
    throw new NtRangeError('NEGATIVE_INPUT', `sieve(n) requires n >= 0, got ${n}.`);
  }
  if (n > MAX_SIEVE_N) {
    throw new NtRangeError(
      'SIEVE_LIMIT_EXCEEDED',
      `sieve(n) exceeds hard memory cap ${MAX_SIEVE_N.toLocaleString()}, got ${n.toLocaleString()}.`
    );
  }

  const lpf = new Int32Array(n + 1);
  const phi = new Int32Array(n + 1);
  const mu = new Int8Array(n + 1);
  const primes: number[] = [];

  if (n >= 1) {
    phi[1] = 1;
    mu[1] = 1;
    lpf[1] = 1;
  }

  let sumPhi = n >= 1 ? 1n : 0n;
  let sumMu = n >= 1 ? 1n : 0n;

  for (let i = 2; i <= n; i++) {
    if (lpf[i] === 0) {
      lpf[i] = i;
      primes.push(i);
      phi[i] = i - 1;
      mu[i] = -1;
    }

    sumPhi += BigInt(phi[i]);
    sumMu += BigInt(mu[i]);

    for (let j = 0; j < primes.length; j++) {
      const p = primes[j];
      const next = i * p;
      if (next > n) break;
      lpf[next] = p;
      if (i % p === 0) {
        phi[next] = phi[i] * p;
        mu[next] = 0;
        break;
      } else {
        phi[next] = phi[i] * (p - 1);
        mu[next] = -mu[i] as -1 | 0 | 1;
      }
    }
  }

  return {
    n,
    primes,
    lpf,
    phi,
    mu,
    primeCount: primes.length,
    sumPhi,
    sumMu,
  };
}

/* -------------------------------------------------------------------------- */
/*                               Divisor Blocks                               */
/* -------------------------------------------------------------------------- */

export interface DivisorBlockItem {
  l: bigint;
  r: bigint;
  width: bigint;
  qn: bigint;
  qm?: bigint;
  contribution: bigint;
}

export interface DivisorBlocksOptions {
  mod?: bigint;
  sampleSize?: number;
}

export interface DivisorBlocksResult {
  n: bigint;
  m?: bigint;
  upper: bigint;
  sampled: boolean;
  totalBlocks: bigint | null;
  exactBlockCountFormula: bigint | null;
  theoreticalBound: bigint;
  exactSum: bigint | null;
  mod: bigint | null;
  blocks: DivisorBlockItem[];
  headBlocks: DivisorBlockItem[];
  tailBlocks: DivisorBlockItem[];
  peakBlockContribution: bigint;
}

function makeBlockItem(l: bigint, r: bigint, qn: bigint, qm?: bigint): DivisorBlockItem {
  const width = r - l + 1n;
  const contribution = qm !== undefined ? width * qn * qm : width * qn;
  return qm !== undefined ? { l, r, width, qn, qm, contribution } : { l, r, width, qn, contribution };
}

function sampleHeadBlocks(n: bigint, m: bigint | undefined, upper: bigint, k: number): DivisorBlockItem[] {
  const head: DivisorBlockItem[] = [];
  let l = 1n;
  while (l <= upper && head.length < k) {
    const qn = n / l;
    let r = n / qn;
    let qm: bigint | undefined;
    if (m !== undefined) {
      qm = m / l;
      const rm = m / qm;
      if (rm < r) r = rm;
    }
    if (r > upper) r = upper;
    head.push(makeBlockItem(l, r, qn, qm));
    l = r + 1n;
  }
  return head;
}

function sampleTailBlocks(n: bigint, m: bigint | undefined, upper: bigint, k: number): DivisorBlockItem[] {
  const tailRev: DivisorBlockItem[] = [];
  let r = upper;
  while (r >= 1n && tailRev.length < k) {
    const qn = n / r;
    let l = n / (qn + 1n) + 1n;
    let qm: bigint | undefined;
    if (m !== undefined) {
      qm = m / r;
      const lm = m / (qm + 1n) + 1n;
      if (lm > l) l = lm;
    }
    if (l < 1n) l = 1n;
    tailRev.push(makeBlockItem(l, r, qn, qm));
    r = l - 1n;
  }
  return tailRev.reverse();
}

/**
 * Single- or dual-parameter divisor blocking (数论分块) up to 10^18.
 * Falls back to exact head/tail sampling when sqrt(min(n, m)) > 10^7 or iteration cap is exceeded.
 */
export function divisorBlocks(
  n: bigint,
  m?: bigint,
  options: DivisorBlocksOptions = {}
): DivisorBlocksResult {
  assertBigIntInRange(n, 'n');
  if (m !== undefined) {
    assertBigIntInRange(m, 'm');
  }

  const mod = options.mod;
  if (mod !== undefined && mod <= 0n) {
    throw new NtRangeError('INVALID_MODULUS', `mod must be positive, got ${mod.toString()}.`);
  }

  const sampleSize = Math.max(1, Math.min(64, Math.floor(options.sampleSize ?? 16)));
  const upper = m !== undefined ? bigMin(n, m) : n;
  const sqrtN = bigSqrt(n);
  const sqrtM = m !== undefined ? bigSqrt(m) : 0n;
  const sqrtUpper = m !== undefined ? bigMin(sqrtN, sqrtM) : sqrtN;

  const exactBlockCountFormula = m === undefined ? 2n * sqrtN - (n / sqrtN === sqrtN ? 1n : 0n) : null;
  const theoreticalBound = m === undefined ? 2n * sqrtN : 2n * (sqrtN + sqrtM);

  const canAttemptExact =
    sqrtUpper <= MAX_EXACT_DIVISOR_SQRT &&
    (m === undefined
      ? exactBlockCountFormula! <= BigInt(MAX_DIVISOR_ITERATIONS)
      : theoreticalBound <= BigInt(MAX_DIVISOR_ITERATIONS));

  if (!canAttemptExact) {
    const headBlocks = sampleHeadBlocks(n, m, upper, sampleSize);
    const tailBlocks = sampleTailBlocks(n, m, upper, sampleSize);
    let peak = 0n;
    for (const b of headBlocks) if (b.contribution > peak) peak = b.contribution;
    for (const b of tailBlocks) if (b.contribution > peak) peak = b.contribution;

    return {
      n,
      m,
      upper,
      sampled: true,
      totalBlocks: exactBlockCountFormula,
      exactBlockCountFormula,
      theoreticalBound,
      exactSum: null,
      mod: mod ?? null,
      blocks: [],
      headBlocks,
      tailBlocks,
      peakBlockContribution: peak,
    };
  }

  const blocks: DivisorBlockItem[] = [];
  let sum = 0n;
  let peak = 0n;
  let l = 1n;
  let count = 0n;

  while (l <= upper) {
    const qn = n / l;
    let r = n / qn;
    let qm: bigint | undefined;
    if (m !== undefined) {
      qm = m / l;
      const rm = m / qm;
      if (rm < r) r = rm;
    }
    if (r > upper) r = upper;

    const item = makeBlockItem(l, r, qn, qm);
    blocks.push(item);
    if (item.contribution > peak) peak = item.contribution;

    if (mod !== undefined) {
      const widthM = item.width % mod;
      const qnM = qn % mod;
      const contribM =
        qm !== undefined ? (((widthM * qnM) % mod) * (qm % mod)) % mod : (widthM * qnM) % mod;
      sum = (sum + contribM) % mod;
    } else {
      sum += item.contribution;
    }

    count += 1n;
    l = r + 1n;
  }

  const headBlocks = blocks.slice(0, sampleSize);
  const tailBlocks = blocks.slice(Math.max(0, blocks.length - sampleSize));

  return {
    n,
    m,
    upper,
    sampled: false,
    totalBlocks: count,
    exactBlockCountFormula,
    theoreticalBound,
    exactSum: sum,
    mod: mod ?? null,
    blocks,
    headBlocks,
    tailBlocks,
    peakBlockContribution: peak,
  };
}

/* -------------------------------------------------------------------------- */
/*                           exGCD & Linear Diophantine                       */
/* -------------------------------------------------------------------------- */

export interface ExGcdResult {
  g: bigint;
  x: bigint;
  y: bigint;
}

/**
 * Iterative Extended Euclidean Algorithm.
 * Guarantees g = gcd(|a|, |b|) >= 0 and a * x + b * y = g.
 */
export function exGcd(a: bigint, b: bigint): ExGcdResult {
  if (a === 0n && b === 0n) {
    return { g: 0n, x: 0n, y: 0n };
  }

  let oldR = a;
  let r = b;
  let oldS = 1n;
  let s = 0n;
  let oldT = 0n;
  let t = 1n;

  while (r !== 0n) {
    const q = oldR / r;
    const nextR = oldR - q * r;
    oldR = r;
    r = nextR;

    const nextS = oldS - q * s;
    oldS = s;
    s = nextS;

    const nextT = oldT - q * t;
    oldT = t;
    t = nextT;
  }

  if (oldR < 0n) {
    return { g: -oldR, x: -oldS, y: -oldT };
  }
  return { g: oldR, x: oldS, y: oldT };
}

export interface DiophantineSolution {
  solvable: boolean;
  a: bigint;
  b: bigint;
  c: bigint;
  g: bigint;
  x0?: bigint;
  y0?: bigint;
  stepX?: bigint;
  stepY?: bigint;
  minNonNegativeX?: { x: bigint; y: bigint };
  firstQuadrantCount?: bigint | 'infinite';
  reason?: string;
}

function floorDivBig(num: bigint, den: bigint): bigint {
  let q = num / den;
  const r = num % den;
  if (r !== 0n && (num < 0n) !== (den < 0n)) {
    q -= 1n;
  }
  return q;
}

function ceilDivBig(num: bigint, den: bigint): bigint {
  let q = num / den;
  const r = num % den;
  if (r !== 0n && (num > 0n) === (den > 0n)) {
    q += 1n;
  }
  return q;
}

/**
 * Solves ax + by = c over integers Z.
 */
export function solveLinearDiophantine(a: bigint, b: bigint, c: bigint): DiophantineSolution {
  if (a === 0n && b === 0n) {
    if (c === 0n) {
      return {
        solvable: true,
        a,
        b,
        c,
        g: 0n,
        x0: 0n,
        y0: 0n,
        stepX: 1n,
        stepY: 1n,
        minNonNegativeX: { x: 0n, y: 0n },
        firstQuadrantCount: 'infinite',
      };
    }
    return {
      solvable: false,
      a,
      b,
      c,
      g: 0n,
      reason: '0x + 0y = c has no solution when c != 0.',
    };
  }

  const { g, x, y } = exGcd(a, b);
  if (c % g !== 0n) {
    return {
      solvable: false,
      a,
      b,
      c,
      g,
      reason: `gcd(${a.toString()}, ${b.toString()}) = ${g.toString()} does not divide ${c.toString()}.`,
    };
  }

  const scale = c / g;
  const x0 = x * scale;
  const y0 = y * scale;
  const stepX = b / g;
  const stepY = -a / g;

  let minNonNegativeX: { x: bigint; y: bigint };
  if (stepX === 0n) {
    minNonNegativeX = { x: x0, y: y0 };
  } else {
    const absStepX = bigAbs(stepX);
    const minX = posMod(x0, absStepX);
    const k = (minX - x0) / stepX;
    minNonNegativeX = { x: minX, y: y0 + k * stepY };
  }

  // Count strictly positive integer solutions (x > 0, y > 0)
  let firstQuadrantCount: bigint | 'infinite' = 0n;
  if (stepX === 0n) {
    firstQuadrantCount = x0 > 0n ? 'infinite' : 0n;
  } else if (stepY === 0n) {
    firstQuadrantCount = y0 > 0n ? 'infinite' : 0n;
  } else {
    // x0 + k * stepX >= 1 and y0 + k * stepY >= 1
    let kLow: bigint | null = null;
    let kHigh: bigint | null = null;

    if (stepX > 0n) {
      kLow = ceilDivBig(1n - x0, stepX);
    } else {
      kHigh = floorDivBig(1n - x0, stepX);
    }

    if (stepY > 0n) {
      const bound = ceilDivBig(1n - y0, stepY);
      kLow = kLow === null ? bound : bigMax(kLow, bound);
    } else {
      const bound = floorDivBig(1n - y0, stepY);
      kHigh = kHigh === null ? bound : bigMin(kHigh, bound);
    }

    if (kLow === null || kHigh === null) {
      firstQuadrantCount = 'infinite';
    } else if (kLow <= kHigh) {
      firstQuadrantCount = kHigh - kLow + 1n;
    } else {
      firstQuadrantCount = 0n;
    }
  }

  return {
    solvable: true,
    a,
    b,
    c,
    g,
    x0,
    y0,
    stepX,
    stepY,
    minNonNegativeX,
    firstQuadrantCount,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CRT & exCRT                                  */
/* -------------------------------------------------------------------------- */

export interface CongruenceEquation {
  a: bigint;
  m: bigint;
}

export interface CrtMergeStep {
  stepIndex: number;
  r1: bigint;
  m1: bigint;
  r2: bigint;
  m2: bigint;
  g: bigint;
  diff: bigint;
  intermediateProduct: bigint;
  mergedR?: bigint;
  mergedM?: bigint;
  solvable: boolean;
}

export interface ExCrtWitness {
  stepIndex: number;
  m1: bigint;
  m2: bigint;
  r1: bigint;
  r2: bigint;
  g: bigint;
  diffModG: bigint;
}

export interface CrtResult {
  solvable: boolean;
  x?: bigint;
  mod?: bigint;
  steps: CrtMergeStep[];
  peakIntermediate: bigint;
  reason?: 'NOT_COPRIME' | 'CONTRADICTION';
  conflictPair?: [number, number];
  witness?: ExCrtWitness;
}

function validateEquations(equations: CongruenceEquation[]): void {
  if (!equations.length) {
    throw new NtRangeError('EMPTY_EQUATIONS', 'At least one congruence equation is required.');
  }
  for (let i = 0; i < equations.length; i++) {
    if (equations[i].m <= 0n) {
      throw new NtRangeError(
        'INVALID_MODULUS',
        `Equation ${i} has non-positive modulus ${equations[i].m.toString()}.`
      );
    }
  }
}

/**
 * Standard Chinese Remainder Theorem (requires pairwise coprime moduli).
 */
export function crt(equations: CongruenceEquation[]): CrtResult {
  validateEquations(equations);

  for (let i = 0; i < equations.length; i++) {
    for (let j = i + 1; j < equations.length; j++) {
      const g = bigGcd(equations[i].m, equations[j].m);
      if (g !== 1n) {
        return {
          solvable: false,
          steps: [],
          peakIntermediate: 0n,
          reason: 'NOT_COPRIME',
          conflictPair: [i, j],
          witness: {
            stepIndex: j,
            m1: equations[i].m,
            m2: equations[j].m,
            r1: posMod(equations[i].a, equations[i].m),
            r2: posMod(equations[j].a, equations[j].m),
            g,
            diffModG: posMod(equations[j].a - equations[i].a, g),
          },
        };
      }
    }
  }

  let M = 1n;
  let peak = 0n;
  for (const eq of equations) {
    const prod = M * eq.m;
    if (prod > peak) peak = prod;
    M = prod;
  }

  const steps: CrtMergeStep[] = [];
  let ans = 0n;
  let accM = 1n;

  for (let i = 0; i < equations.length; i++) {
    const r = posMod(equations[i].a, equations[i].m);
    const Mi = M / equations[i].m;
    const { x: inv } = exGcd(Mi, equations[i].m);
    const invNorm = posMod(inv, equations[i].m);
    const term1 = r * Mi;
    const term2 = term1 * invNorm;
    if (bigAbs(term1) > peak) peak = bigAbs(term1);
    if (bigAbs(term2) > peak) peak = bigAbs(term2);
    ans = posMod(ans + term2, M);

    const nextM = accM * equations[i].m;
    if (i > 0) {
      steps.push({
        stepIndex: i,
        r1: posMod(ans, accM),
        m1: accM,
        r2: r,
        m2: equations[i].m,
        g: 1n,
        diff: r - posMod(ans, accM),
        intermediateProduct: bigAbs(term2),
        mergedR: posMod(ans, nextM),
        mergedM: nextM,
        solvable: true,
      });
    }
    accM = nextM;
  }

  return {
    solvable: true,
    x: ans,
    mod: M,
    steps,
    peakIntermediate: peak,
  };
}

/**
 * Extended Chinese Remainder Theorem (supports non-coprime moduli & 10^18+ BigInt).
 */
export function exCrt(equations: CongruenceEquation[]): CrtResult {
  validateEquations(equations);

  let r1 = posMod(equations[0].a, equations[0].m);
  let m1 = equations[0].m;
  const steps: CrtMergeStep[] = [];
  let peakIntermediate = m1;

  for (let i = 1; i < equations.length; i++) {
    const m2 = equations[i].m;
    const r2 = posMod(equations[i].a, m2);
    const diff = r2 - r1;
    const { g, x: k0 } = exGcd(m1, m2);
    const diffModG = posMod(diff, g);

    if (diffModG !== 0n) {
      steps.push({
        stepIndex: i,
        r1,
        m1,
        r2,
        m2,
        g,
        diff,
        intermediateProduct: bigAbs(m1 * (m2 / g)),
        solvable: false,
      });
      return {
        solvable: false,
        steps,
        peakIntermediate,
        reason: 'CONTRADICTION',
        witness: {
          stepIndex: i,
          m1,
          m2,
          r1,
          r2,
          g,
          diffModG,
        },
      };
    }

    const stepMod = m2 / g;
    const scale = diff / g;
    const kBase = posMod(k0, stepMod);
    const scaleNorm = posMod(scale, stepMod);
    const rawProd = kBase * scaleNorm;
    const k = rawProd % stepMod;

    const mergedM = (m1 / g) * m2;
    const m1TimesK = m1 * k;
    const mergedR = posMod(r1 + m1TimesK, mergedM);

    // Track peak intermediate products that would overflow C++ int64
    const stepPeak = bigMax(
      bigMax(bigAbs(rawProd), bigAbs(m1TimesK)),
      bigMax(bigAbs(mergedM), bigAbs(m1 * m2))
    );
    if (stepPeak > peakIntermediate) peakIntermediate = stepPeak;

    steps.push({
      stepIndex: i,
      r1,
      m1,
      r2,
      m2,
      g,
      diff,
      intermediateProduct: stepPeak,
      mergedR,
      mergedM,
      solvable: true,
    });

    r1 = mergedR;
    m1 = mergedM;
  }

  return {
    solvable: true,
    x: r1,
    mod: m1,
    steps,
    peakIntermediate,
  };
}
