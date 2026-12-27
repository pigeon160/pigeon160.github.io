export type TrdQueueLabel =
  | 'trd:pending'
  | 'trd:ai-passed'
  | 'trd:needs-fix'
  | 'trd:approved';

export const ALL_TRD_STATUS_LABELS: readonly TrdQueueLabel[] = [
  'trd:pending',
  'trd:ai-passed',
  'trd:needs-fix',
  'trd:approved',
];

const STATUS_LABEL_SET = new Set<string>(ALL_TRD_STATUS_LABELS);

export interface TrdGitHubIssue {
  number: number;
  title: string;
  body: string;
  state: 'open' | 'closed' | string;
  labels: string[];
  updatedAt: string;
  htmlUrl?: string;
}

export interface TrdGitHubClient {
  repo: string;
  listOpenIssuesByLabel(label: TrdQueueLabel): Promise<TrdGitHubIssue[]>;
  getIssue(issueNumber: number): Promise<TrdGitHubIssue>;
  addComment(issueNumber: number, body: string): Promise<void>;
  setStatusLabel(issueNumber: number, nextLabel: TrdQueueLabel): Promise<void>;
  closeIssue(issueNumber: number): Promise<void>;
}

interface RawGitHubIssue {
  number: number;
  title: string;
  body: string | null;
  state: string;
  updated_at: string;
  html_url?: string;
  labels?: Array<string | { name?: string }>;
  pull_request?: unknown;
}

function normalizeIssue(raw: RawGitHubIssue): TrdGitHubIssue {
  const labels = (raw.labels ?? [])
    .map((item) => (typeof item === 'string' ? item : (item.name ?? '')))
    .filter((name) => name.length > 0);
  return {
    number: raw.number,
    title: raw.title,
    body: raw.body ?? '',
    state: raw.state,
    labels,
    updatedAt: raw.updated_at,
    htmlUrl: raw.html_url,
  };
}

export function createGitHubClient(config: {
  repo: string;
  token: string;
}): TrdGitHubClient {
  const apiBase = `https://api.github.com/repos/${config.repo}`;

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${config.token}`);
    headers.set('Accept', 'application/vnd.github+json');
    headers.set('X-GitHub-Api-Version', '2022-11-28');
    headers.set('User-Agent', 'my-blog-trd-cli');
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json; charset=utf-8');
    }

    const res = await fetch(`${apiBase}${path}`, { ...init, headers });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub API ${res.status} (${path}): ${text.slice(0, 240)}`);
    }
    return res;
  }

  return {
    repo: config.repo,

    async listOpenIssuesByLabel(label: TrdQueueLabel): Promise<TrdGitHubIssue[]> {
      const results: TrdGitHubIssue[] = [];
      for (let page = 1; page <= 10; page += 1) {
        const qs = new URLSearchParams({
          state: 'open',
          labels: label,
          per_page: '100',
          page: String(page),
          sort: 'created',
          direction: 'asc',
        });
        const res = await request(`/issues?${qs.toString()}`);
        const batch = (await res.json()) as RawGitHubIssue[];
        if (!Array.isArray(batch) || batch.length === 0) break;
        for (const raw of batch) {
          if (!raw.pull_request) {
            results.push(normalizeIssue(raw));
          }
        }
        if (batch.length < 100) break;
      }
      return results;
    },

    async getIssue(issueNumber: number): Promise<TrdGitHubIssue> {
      const res = await request(`/issues/${issueNumber}`);
      const raw = (await res.json()) as RawGitHubIssue;
      return normalizeIssue(raw);
    },

    async addComment(issueNumber: number, body: string): Promise<void> {
      await request(`/issues/${issueNumber}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
    },

    async setStatusLabel(issueNumber: number, nextLabel: TrdQueueLabel): Promise<void> {
      const current = await this.getIssue(issueNumber);
      const preserved = current.labels.filter((name) => !STATUS_LABEL_SET.has(name));
      const updated = Array.from(new Set([...preserved, nextLabel]));
      await request(`/issues/${issueNumber}`, {
        method: 'PATCH',
        body: JSON.stringify({ labels: updated }),
      });
    },

    async closeIssue(issueNumber: number): Promise<void> {
      await request(`/issues/${issueNumber}`, {
        method: 'PATCH',
        body: JSON.stringify({ state: 'closed' }),
      });
    },
  };
}
