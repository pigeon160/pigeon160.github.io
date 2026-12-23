import type { NtWorkerRequest, NtWorkerResponse, NtWorkerSuccessPayload } from './worker';

export type NtWorkerClientErrorCode = 'TIMEOUT' | 'ABORTED' | 'WORKER_CRASH' | 'DISPOSED' | string;

export class NtWorkerClientError extends Error {
  readonly code: NtWorkerClientErrorCode;

  constructor(code: NtWorkerClientErrorCode, message: string) {
    super(message);
    this.name = 'NtWorkerClientError';
    this.code = code;
  }
}

export interface RunOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface WorkerLike {
  onmessage: ((event: { data: NtWorkerResponse }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
  postMessage: (message: NtWorkerRequest) => void;
  terminate: () => void;
}

export interface NtWorkerClientOptions {
  defaultTimeoutMs?: number;
  workerFactory?: () => WorkerLike;
}

let reqSeq = 0;

function nextRequestId(): string {
  reqSeq += 1;
  return `nt-${reqSeq}`;
}

export type NtWorkerRequestBody =
  | Omit<Extract<NtWorkerRequest, { op: 'sieve' }>, 'id'>
  | Omit<Extract<NtWorkerRequest, { op: 'divisorBlocks' }>, 'id'>
  | Omit<Extract<NtWorkerRequest, { op: 'exGcd' }>, 'id'>
  | Omit<Extract<NtWorkerRequest, { op: 'crt' }>, 'id'>
  | Omit<Extract<NtWorkerRequest, { op: 'exCrt' }>, 'id'>;

/**
 * Main-thread async bridge for NT Lab Web Worker with 3000ms timeout and AbortSignal cancellation.
 */
export class NtWorkerClient {
  private worker: WorkerLike | null = null;
  private disposed = false;
  private readonly defaultTimeoutMs: number;
  private readonly workerFactory: () => WorkerLike;

  constructor(options: NtWorkerClientOptions = {}) {
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 3000;
    this.workerFactory =
      options.workerFactory ??
      (() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike);
  }

  private terminateCurrentWorker(): void {
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
  }

  run(body: NtWorkerRequestBody, options: RunOptions = {}): Promise<{
    payload: NtWorkerSuccessPayload;
    durationMs: number;
  }> {
    if (this.disposed) {
      return Promise.reject(new NtWorkerClientError('DISPOSED', 'NtWorkerClient has been disposed.'));
    }

    const { signal } = options;
    if (signal?.aborted) {
      return Promise.reject(new NtWorkerClientError('ABORTED', 'Computation was aborted before starting.'));
    }

    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const id = nextRequestId();
    const request: NtWorkerRequest = { ...body, id };

    // Cancel any stale worker instance so one heavy call never blocks a new one
    this.terminateCurrentWorker();
    const worker = this.workerFactory();
    this.worker = worker;

    return new Promise((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onAbort);
        if (this.worker === worker) {
          this.terminateCurrentWorker();
        }
      };

      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new NtWorkerClientError('ABORTED', 'Computation was aborted by caller.'));
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(
          new NtWorkerClientError(
            'TIMEOUT',
            `NT Worker timed out after ${timeoutMs}ms.`
          )
        );
      }, timeoutMs);

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      worker.onmessage = (event) => {
        const res = event.data;
        if (!res || res.id !== id || settled) return;
        settled = true;
        cleanup();
        if (res.ok) {
          resolve({ payload: res.payload, durationMs: res.durationMs });
        } else {
          reject(new NtWorkerClientError(res.error.code, res.error.message));
        }
      };

      worker.onerror = (event) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(
          new NtWorkerClientError('WORKER_CRASH', event.message || 'Unknown NT Worker error.')
        );
      };

      worker.postMessage(request);
    });
  }

  abort(): void {
    this.terminateCurrentWorker();
  }

  dispose(): void {
    this.disposed = true;
    this.terminateCurrentWorker();
  }
}

export function createWorkerClient(options?: NtWorkerClientOptions): NtWorkerClient {
  return new NtWorkerClient(options);
}
