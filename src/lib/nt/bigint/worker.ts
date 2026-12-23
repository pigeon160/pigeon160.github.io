import {
  NtRangeError,
  crt,
  divisorBlocks,
  exCrt,
  solveLinearDiophantine,
  sieve,
  type CongruenceEquation,
  type CrtResult,
  type DiophantineSolution,
  type DivisorBlocksResult,
} from './algorithms';
import {
  inspectCrtPitfalls,
  inspectDivisorBlocksPitfalls,
  inspectExGcdPitfalls,
  inspectSievePitfalls,
  type PitfallWarning,
} from './pitfalls';

export interface SerializedEquation {
  a: string;
  m: string;
}

export type NtWorkerRequest =
  | { id: string; op: 'sieve'; n: number }
  | { id: string; op: 'divisorBlocks'; n: string; m?: string; mod?: string; sampleSize?: number }
  | { id: string; op: 'exGcd'; a: string; b: string; c: string }
  | { id: string; op: 'crt'; equations: SerializedEquation[] }
  | { id: string; op: 'exCrt'; equations: SerializedEquation[] };

export interface NtWorkerSievePayload {
  n: number;
  primeCount: number;
  sumPhi: string;
  sumMu: string;
  firstPrimes: number[];
  lastPrimes: number[];
}

export type NtWorkerSuccessPayload =
  | { op: 'sieve'; data: NtWorkerSievePayload; pitfalls: PitfallWarning[] }
  | { op: 'divisorBlocks'; data: DivisorBlocksResult; pitfalls: PitfallWarning[] }
  | { op: 'exGcd'; data: DiophantineSolution; pitfalls: PitfallWarning[] }
  | { op: 'crt'; data: CrtResult; pitfalls: PitfallWarning[] }
  | { op: 'exCrt'; data: CrtResult; pitfalls: PitfallWarning[] };

export type NtWorkerResponse =
  | { id: string; ok: true; durationMs: number; payload: NtWorkerSuccessPayload }
  | { id: string; ok: false; durationMs: number; error: { code: string; message: string } };

function parseBigIntField(raw: string, fieldName: string): bigint {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new NtRangeError('INVALID_INTEGER', `${fieldName} must be a decimal integer string, got "${raw}".`);
  }
  return BigInt(trimmed);
}

function parseEquations(raw: SerializedEquation[]): CongruenceEquation[] {
  return raw.map((eq, i) => ({
    a: parseBigIntField(eq.a, `equations[${i}].a`),
    m: parseBigIntField(eq.m, `equations[${i}].m`),
  }));
}

/**
 * Pure request dispatcher — testable directly in Node/Vitest without Web Worker globals.
 */
export function handleNtWorkerRequest(req: NtWorkerRequest): NtWorkerResponse {
  const start = Date.now();
  try {
    switch (req.op) {
      case 'sieve': {
        const pitfalls = inspectSievePitfalls(req.n);
        const res = sieve(req.n);
        return {
          id: req.id,
          ok: true,
          durationMs: Date.now() - start,
          payload: {
            op: 'sieve',
            data: {
              n: res.n,
              primeCount: res.primeCount,
              sumPhi: res.sumPhi.toString(),
              sumMu: res.sumMu.toString(),
              firstPrimes: res.primes.slice(0, 16),
              lastPrimes: res.primes.slice(Math.max(0, res.primes.length - 16)),
            },
            pitfalls,
          },
        };
      }

      case 'divisorBlocks': {
        const n = parseBigIntField(req.n, 'n');
        const m = req.m !== undefined && req.m.trim() !== '' ? parseBigIntField(req.m, 'm') : undefined;
        const mod = req.mod !== undefined && req.mod.trim() !== '' ? parseBigIntField(req.mod, 'mod') : undefined;
        const data = divisorBlocks(n, m, { mod, sampleSize: req.sampleSize });
        const pitfalls = inspectDivisorBlocksPitfalls(data);
        return {
          id: req.id,
          ok: true,
          durationMs: Date.now() - start,
          payload: { op: 'divisorBlocks', data, pitfalls },
        };
      }

      case 'exGcd': {
        const a = parseBigIntField(req.a, 'a');
        const b = parseBigIntField(req.b, 'b');
        const c = parseBigIntField(req.c, 'c');
        const data = solveLinearDiophantine(a, b, c);
        const pitfalls = inspectExGcdPitfalls(data);
        return {
          id: req.id,
          ok: true,
          durationMs: Date.now() - start,
          payload: { op: 'exGcd', data, pitfalls },
        };
      }

      case 'crt': {
        const equations = parseEquations(req.equations);
        const data = crt(equations);
        const pitfalls = inspectCrtPitfalls(equations, data);
        return {
          id: req.id,
          ok: true,
          durationMs: Date.now() - start,
          payload: { op: 'crt', data, pitfalls },
        };
      }

      case 'exCrt': {
        const equations = parseEquations(req.equations);
        const data = exCrt(equations);
        const pitfalls = inspectCrtPitfalls(equations, data);
        return {
          id: req.id,
          ok: true,
          durationMs: Date.now() - start,
          payload: { op: 'exCrt', data, pitfalls },
        };
      }
    }
  } catch (err) {
    const code = err instanceof NtRangeError ? err.code : 'WORKER_ERROR';
    const message = err instanceof Error ? err.message : String(err);
    return {
      id: req.id,
      ok: false,
      durationMs: Date.now() - start,
      error: { code, message },
    };
  }
}

// Auto-register listener only when executing inside a Web Worker context (no window/document imports).
interface WorkerScopeLike {
  postMessage: (msg: NtWorkerResponse) => void;
  onmessage: ((event: { data: NtWorkerRequest }) => void) | null;
}

const maybeScope = globalThis as unknown as Partial<WorkerScopeLike>;
if (typeof maybeScope.postMessage === 'function' && 'WorkerGlobalScope' in globalThis) {
  maybeScope.onmessage = (event: { data: NtWorkerRequest }) => {
    const response = handleNtWorkerRequest(event.data);
    maybeScope.postMessage!(response);
  };
}
