import {
  buildIssueTitle,
  encodeTrdIssueBody,
  type TrdKind,
  type TrdMeta,
  type TrdPriority,
} from '../../../scripts/trd/codec';
import type { GitHubIssue, PagesFunction, TrdEnv } from './_types';
import {
  assertQueueConfig,
  findOpenIssueByEntryId,
  githubFetch,
  jsonResponse,
  requirePasscode,
} from './_utils';

const VALID_PRIORITIES = new Set<TrdPriority>(['P0', 'P1', 'P2', 'APPENDIX']);
const VALID_KINDS = new Set<TrdKind>(['code', 'appendix']);
const VALID_ID_RE = /^[a-z0-9/_-]+$/i;

function strField(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  return typeof val === 'string' ? val : '';
}

export const onRequestPost: PagesFunction<TrdEnv> = async ({ request, env }) => {
  const authError = await requirePasscode(request, env);
  if (authError) return authError;

  const cfg = assertQueueConfig(env);
  if (cfg instanceof Response) return cfg;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: '请求体必须为合法 JSON' }, 400);
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return jsonResponse({ ok: false, error: '无效的提交数据' }, 400);
  }

  const input = rawBody as Record<string, unknown>;
  const id = strField(input, 'id').trim();
  const category = strField(input, 'category').trim();
  const name = strField(input, 'name').trim();
  const priority = strField(input, 'priority').trim() as TrdPriority;
  const kind = strField(input, 'kind').trim() as TrdKind;
  const author = strField(input, 'author').trim();
  const acUrl = strField(input, 'acUrl').trim();
  const code = strField(input, 'code');

  if (!id || !VALID_ID_RE.test(id)) {
    return jsonResponse({ ok: false, error: '非法的板子 id' }, 400);
  }
  if (!category || !name || !author) {
    return jsonResponse({ ok: false, error: '请填写完整的板块、名称与提交人' }, 400);
  }
  if (!VALID_PRIORITIES.has(priority)) {
    return jsonResponse({ ok: false, error: '非法的优先级字段' }, 400);
  }
  if (!VALID_KINDS.has(kind)) {
    return jsonResponse({ ok: false, error: '非法的条目类型字段' }, 400);
  }
  if (code.trim().length === 0) {
    return jsonResponse({ ok: false, error: '代码内容不能为空' }, 400);
  }

  const rawMeta =
    input.meta && typeof input.meta === 'object' ? (input.meta as Record<string, unknown>) : {};
  const meta: TrdMeta = {
    time: strField(rawMeta, 'time').trim(),
    space: strField(rawMeta, 'space').trim(),
    indexing: strField(rawMeta, 'indexing').trim(),
    reset: strField(rawMeta, 'reset').trim(),
    notes: strField(rawMeta, 'notes').trim(),
    guide: strField(rawMeta, 'guide').trim(),
  };

  const title = buildIssueTitle(id, name, author);
  const issueBody = encodeTrdIssueBody({
    id,
    category,
    name,
    priority,
    kind,
    author,
    acUrl,
    meta,
    code,
  });

  try {
    const existing = await findOpenIssueByEntryId(cfg, id);
    let savedIssue: GitHubIssue;
    let statusCode: number;

    if (existing) {
      const patchRes = await githubFetch(cfg, `/repos/${cfg.repo}/issues/${existing.number}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          body: issueBody,
          labels: ['trd:pending'],
        }),
      });
      if (!patchRes.ok) {
        const text = await patchRes.text();
        return jsonResponse(
          { ok: false, error: `更新 Issue 失败 (${patchRes.status}): ${text.slice(0, 180)}` },
          502,
        );
      }
      savedIssue = (await patchRes.json()) as GitHubIssue;
      statusCode = 200;
    } else {
      const createRes = await githubFetch(cfg, `/repos/${cfg.repo}/issues`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          body: issueBody,
          labels: ['trd:pending'],
        }),
      });
      if (!createRes.ok) {
        const text = await createRes.text();
        return jsonResponse(
          { ok: false, error: `创建 Issue 失败 (${createRes.status}): ${text.slice(0, 180)}` },
          502,
        );
      }
      savedIssue = (await createRes.json()) as GitHubIssue;
      statusCode = 201;
    }

    return jsonResponse(
      {
        ok: true,
        id,
        status: 'pending',
        author,
        acUrl,
        issueNumber: savedIssue.number,
        updatedAt: savedIssue.updated_at,
      },
      statusCode,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : '提交队列失败';
    return jsonResponse({ ok: false, error: message }, 502, { 'Cache-Control': 'no-store' });
  }
};
