import { extractEntryIdFromTitle } from '../../../scripts/trd/codec';
import type { GitHubIssue, TrdEnv } from './_types';

export type QueueStatus = 'pending' | 'ai-passed' | 'needs-fix';

export const TRD_QUEUE_LABELS: readonly string[] = [
  'trd:pending',
  'trd:ai-passed',
  'trd:needs-fix',
];

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

/**
 * Constant-time passcode check using SHA-256 digests so input length does not
 * leak via early exits or timing differences.
 */
export async function verifyPasscodeConstantTime(
  input: string,
  expected: string,
): Promise<boolean> {
  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(input)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const a = new Uint8Array(aBuf);
  const b = new Uint8Array(bBuf);
  let diff = 0;
  for (let i = 0; i < 32; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function requirePasscode(request: Request, env: TrdEnv): Promise<Response | null> {
  const expected = env.TRD_PASSCODE?.trim();
  if (!expected) {
    return jsonResponse({ ok: false, error: '服务端尚未配置 TRD_PASSCODE' }, 503);
  }
  const provided = request.headers.get('X-TRD-Passcode') ?? '';
  if (!provided) {
    return jsonResponse({ ok: false, error: '缺少队内口令（X-TRD-Passcode）' }, 401);
  }
  const ok = await verifyPasscodeConstantTime(provided, expected);
  if (!ok) {
    return jsonResponse({ ok: false, error: '队内口令错误' }, 401);
  }
  return null;
}

export function assertQueueConfig(env: TrdEnv): { repo: string; token: string } | Response {
  const repo = env.TRD_QUEUE_REPO?.trim() ?? '';
  const token = env.TRD_GITHUB_TOKEN?.trim() ?? '';
  if (!repo || !repo.includes('/') || !token) {
    return jsonResponse(
      { ok: false, error: '服务端尚未正确配置 TRD_QUEUE_REPO 或 TRD_GITHUB_TOKEN' },
      503,
    );
  }
  return { repo, token };
}

export async function githubFetch(
  env: { repo: string; token: string },
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = path.startsWith('https://') ? path : `https://api.github.com${path}`;
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${env.token}`);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  headers.set('User-Agent', 'my-blog-trd-worker');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8');
  }
  return fetch(url, { ...init, headers });
}

export function extractLabelNames(labels: GitHubIssue['labels']): string[] {
  return labels
    .map((l) => (typeof l === 'string' ? l : (l.name ?? '')))
    .filter((name) => name.length > 0);
}

export function resolveQueueStatus(labels: GitHubIssue['labels']): QueueStatus | null {
  const names = new Set(extractLabelNames(labels));
  if (names.has('trd:needs-fix')) return 'needs-fix';
  if (names.has('trd:ai-passed')) return 'ai-passed';
  if (names.has('trd:pending')) return 'pending';
  return null;
}

/**
 * Fetches all open non-PR issues carrying a given label (up to 5 pages = 500 items).
 */
export async function listOpenIssuesByLabel(
  cfg: { repo: string; token: string },
  label: string,
): Promise<GitHubIssue[]> {
  const results: GitHubIssue[] = [];
  for (let page = 1; page <= 5; page += 1) {
    const query = new URLSearchParams({
      state: 'open',
      labels: label,
      per_page: '100',
      page: String(page),
      sort: 'updated',
      direction: 'desc',
    });
    const res = await githubFetch(cfg, `/repos/${cfg.repo}/issues?${query.toString()}`);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub API ${res.status}: ${text.slice(0, 200)}`);
    }
    const batch = (await res.json()) as GitHubIssue[];
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const issue of batch) {
      if (!issue.pull_request) {
        results.push(issue);
      }
    }
    if (batch.length < 100) break;
  }
  return results;
}

/**
 * Locates the most recently updated open issue for a given entryId by scanning
 * open issues matching `[trd:<entryId>]`.
 */
export async function findOpenIssueByEntryId(
  cfg: { repo: string; token: string },
  entryId: string,
): Promise<GitHubIssue | null> {
  for (let page = 1; page <= 5; page += 1) {
    const query = new URLSearchParams({
      state: 'open',
      per_page: '100',
      page: String(page),
      sort: 'updated',
      direction: 'desc',
    });
    const res = await githubFetch(cfg, `/repos/${cfg.repo}/issues?${query.toString()}`);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub API ${res.status}: ${text.slice(0, 200)}`);
    }
    const batch = (await res.json()) as GitHubIssue[];
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const issue of batch) {
      if (issue.pull_request) continue;
      if (extractEntryIdFromTitle(issue.title) === entryId) {
        return issue;
      }
    }
    if (batch.length < 100) break;
  }
  return null;
}
