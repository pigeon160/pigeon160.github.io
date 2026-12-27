// Scoped typed bridge for Node.js built-ins used by scripts/trd/*.ts.
// Avoids installing @types/node and avoids global ambient `declare module`
// declarations that would affect unrelated files during `astro check`.

// @ts-expect-error Node runtime built-in (repo intentionally omits @types/node)
import * as rawFs from 'node:fs';
// @ts-expect-error Node runtime built-in
import * as rawPath from 'node:path';
// @ts-expect-error Node runtime built-in
import * as rawOs from 'node:os';
// @ts-expect-error Node runtime built-in
import * as rawUrl from 'node:url';
// @ts-expect-error Node runtime built-in
import * as rawCp from 'node:child_process';
// @ts-expect-error Node runtime built-in
import * as rawCrypto from 'node:crypto';

export interface NodeFs {
  existsSync(p: string): boolean;
  readFileSync(p: string, encoding: 'utf8'): string;
  writeFileSync(p: string, data: string, encoding?: 'utf8'): void;
  mkdirSync(p: string, options?: { recursive?: boolean }): void;
  mkdtempSync(prefix: string): string;
  renameSync(oldPath: string, newPath: string): void;
  rmSync(p: string, options?: { recursive?: boolean; force?: boolean }): void;
}

export interface NodePath {
  join(...paths: string[]): string;
  resolve(...paths: string[]): string;
  dirname(p: string): string;
}

export interface SpawnSyncOptions {
  encoding?: 'utf8';
  timeout?: number;
  stdio?: 'pipe' | 'ignore' | 'inherit';
  input?: string;
}

export interface SpawnSyncResult {
  status: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
  error?: Error & { code?: string };
}

export interface NodeProcess {
  env: Record<string, string | undefined>;
  argv: string[];
  pid: number;
  cwd(): string;
  exit(code?: number): never;
}

export const fs = rawFs as NodeFs;
export const path = rawPath as NodePath;
export const os = rawOs as { tmpdir(): string };
export const url = rawUrl as { fileURLToPath(u: string | URL): string };
export const spawnSync = rawCp.spawnSync as (
  command: string,
  args: string[],
  options?: SpawnSyncOptions,
) => SpawnSyncResult;

export function createMd5Hex(input: string): string {
  const hash = (rawCrypto as {
    createHash(alg: string): {
      update(data: string, enc: 'utf8'): { digest(enc: 'hex'): string };
    };
  }).createHash('md5');
  return hash.update(input, 'utf8').digest('hex');
}

export const nodeProcess = (globalThis as unknown as { process: NodeProcess }).process;
