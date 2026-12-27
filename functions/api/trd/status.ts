import { decodeTrdIssueBody, extractEntryIdFromTitle } from '../../../scripts/trd/codec';
import type { PagesFunction, TrdEnv } from './_types';
import {
  TRD_QUEUE_LABELS,
  assertQueueConfig,
  jsonResponse,
  listOpenIssuesByLabel,
  resolveQueueStatus,
} from './_utils';

interface PublicStatusItem {
  id: string;
  status: 'pending' | 'ai-passed' | 'needs-fix';
  author: string;
  acUrl: string;
  updatedAt: string;
}

export const onRequestGet: PagesFunction<TrdEnv> = async ({ env }) => {
  const cfg = assertQueueConfig(env);
  if (cfg instanceof Response) return cfg;

  try {
    const batches = await Promise.all(
      TRD_QUEUE_LABELS.map((label) => listOpenIssuesByLabel(cfg, label)),
    );

    const byId = new Map<string, PublicStatusItem>();

    for (const batch of batches) {
      for (const issue of batch) {
        const id = extractEntryIdFromTitle(issue.title);
        const status = resolveQueueStatus(issue.labels);
        if (!id || !status) continue;

        const existing = byId.get(id);
        if (existing && existing.updatedAt >= issue.updated_at) {
          continue;
        }

        let author = '';
        let acUrl = '';
        if (issue.body) {
          try {
            const decoded = decodeTrdIssueBody(issue.body);
            author = decoded.author;
            acUrl = decoded.acUrl;
          } catch {
            // Fallback to parsing author from title `... (author)` if body format differs
            const m = /\(([^()]+)\)\s*$/.exec(issue.title);
            if (m) author = m[1].trim();
          }
        }

        byId.set(id, {
          id,
          status,
          author,
          acUrl,
          updatedAt: issue.updated_at,
        });
      }
    }

    return jsonResponse(
      { items: Array.from(byId.values()) },
      200,
      { 'Cache-Control': 'public, max-age=30' },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : '拉取队列状态失败';
    return jsonResponse({ items: [], error: message }, 502, { 'Cache-Control': 'no-store' });
  }
};
