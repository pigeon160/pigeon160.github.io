export interface TrdEnv {
  TRD_PASSCODE?: string;
  TRD_QUEUE_REPO?: string;
  TRD_GITHUB_TOKEN?: string;
}

export interface EventContext<Env = TrdEnv> {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  data: Record<string, unknown>;
  next: (input?: Request | string, init?: RequestInit) => Promise<Response>;
  waitUntil: (promise: Promise<unknown>) => void;
}

export type PagesFunction<Env = TrdEnv> = (
  context: EventContext<Env>,
) => Response | Promise<Response>;

export interface GitHubLabel {
  name?: string;
}

export interface GitHubIssue {
  number: number;
  title: string;
  body: string | null;
  state: string;
  updated_at: string;
  labels: Array<GitHubLabel | string>;
  pull_request?: unknown;
}

export interface GitHubComment {
  id: number;
  body: string | null;
  created_at: string;
  updated_at: string;
  user?: {
    login?: string;
  } | null;
}
