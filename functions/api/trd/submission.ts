import { decodeTrdIssueBody } from '../../../scripts/trd/codec';
import type { GitHubComment, PagesFunction, TrdEnv } from './_types';
import {
  assertQueueConfig,
  findOpenIssueByEntryId,
  githubFetch,
  jsonResponse,
  requirePasscode,
  resolveQueueStatus,
} from './_utils';

export const onRequestGet: PagesFunction<TrdEnv> = async ({ request, env }) => {
  const authError = await requirePasscode(request, env);
  if (authError) return authError;

  const cfg = assertQueueConfig(env);
  if (cfg instanceof Response) return cfg;

  const url = new URL(request.url);
  const entryId = url.searchParams.get('id')?.trim() ?? '';
  if (!entryId) {
    return jsonResponse({ ok: false, error: '缺少查询参数 id' }, 400);
  }

  try {
    const issue = await findOpenIssueByEntryId(cfg, entryId);
    if (!issue) {
      return jsonResponse({ ok: false, error: '未找到该板子对应的待审 Issue' }, 404);
    }

    const decoded = issue.body ? decodeTrdIssueBody(issue.body) : null;
    const status = resolveQueueStatus(issue.labels) ?? 'pending';

    let latestComment: { author: string; body: string; createdAt: string } | null = null;
    const commentsRes = await githubFetch(
      cfg,
      `/repos/${cfg.repo}/issues/${issue.number}/comments?per_page=100`,
    );
    if (commentsRes.ok) {
      const comments = (await commentsRes.json()) as GitHubComment[];
      if (Array.isArray(comments) && comments.length > 0) {
        const last = comments[comments.length - 1];
        latestComment = {
          author: last.user?.login ?? 'reviewer',
          body: last.body ?? '',
          createdAt: last.updated_at || last.created_at,
        };
      }
    }

    return jsonResponse(
      {
        ok: true,
        issueNumber: issue.number,
        status,
        updatedAt: issue.updated_at,
        submission: decoded,
        latestComment,
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : '读取提交详情失败';
    return jsonResponse({ ok: false, error: message }, 502, { 'Cache-Control': 'no-store' });
  }
};
