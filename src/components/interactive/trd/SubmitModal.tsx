import {
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
  useEffect,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type TrdCategory,
  type TrdManifestEntry,
  type TrdMeta,
  type TrdSubmissionDetail,
} from './types';

interface SubmitSuccessPayload {
  id: string;
  status: 'pending';
  author: string;
  acUrl: string;
  issueNumber?: number;
  updatedAt: string;
}

interface SubmitModalProps {
  entry: TrdManifestEntry | null;
  category?: TrdCategory;
  passcode: string;
  defaultAuthor?: string;
  initialCode?: string;
  hasLiveRevision?: boolean;
  onClose: () => void;
  onSubmitted: (payload: SubmitSuccessPayload) => void;
}

function stripStdHeader(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  while (i < lines.length && /^\/\/\s*@[a-zA-Z]+/.test(lines[i])) {
    i += 1;
  }
  if (i > 0 && i < lines.length && lines[i].trim() === '') {
    i += 1;
  }
  return lines.slice(i).join('\n');
}

const EMPTY_META: TrdMeta = {
  time: '',
  space: '',
  indexing: '',
  reset: '',
  notes: '',
  guide: '',
};

export default function SubmitModal({
  entry,
  category,
  passcode,
  defaultAuthor = '',
  initialCode = '',
  hasLiveRevision = false,
  onClose,
  onSubmitted,
}: SubmitModalProps) {
  const [author, setAuthor] = useState('');
  const [acUrl, setAcUrl] = useState('');
  const [meta, setMeta] = useState<TrdMeta>(EMPTY_META);
  const [code, setCode] = useState('');

  const [loadingExisting, setLoadingExisting] = useState(false);
  const [loadNotice, setLoadNotice] = useState('');
  const [reviewComment, setReviewComment] = useState<{
    author: string;
    body: string;
    createdAt: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!entry) return;
    const isRevision = entry.status === 'approved';
    setError('');
    setLoadNotice('');
    setReviewComment(null);
    setAuthor(isRevision ? defaultAuthor || entry.author || '' : entry.author || defaultAuthor || '');
    setAcUrl(entry.acUrl || '');
    setMeta({
      time: entry.meta.time || '',
      space: entry.meta.space || '',
      indexing: entry.meta.indexing || '',
      reset: entry.meta.reset || '',
      notes: entry.meta.notes || '',
      guide: entry.meta.guide || '',
    });
    setCode(
      isRevision && initialCode
        ? entry.kind === 'code'
          ? stripStdHeader(initialCode)
          : initialCode
        : '',
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    const needsFetch =
      hasLiveRevision ||
      entry.status === 'pending' ||
      entry.status === 'ai-passed' ||
      entry.status === 'needs-fix';

    let aborted = false;
    const controller = new AbortController();

    if (needsFetch && passcode) {
      setLoadingExisting(true);
      fetch(`/api/trd/submission?id=${encodeURIComponent(entry.id)}`, {
        headers: { 'X-TRD-Passcode': passcode },
        signal: controller.signal,
      })
        .then(async (res) => {
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            throw new Error('边缘接口未就绪（本地静态预览不支持读取私有 Issue）');
          }
          const data = (await res.json()) as TrdSubmissionDetail;
          if (!res.ok || !data.ok) {
            throw new Error(data.error || `拉取失败 (${res.status})`);
          }
          if (aborted) return;
          if (data.submission) {
            setAuthor(data.submission.author || entry.author || defaultAuthor || '');
            setAcUrl(data.submission.acUrl || '');
            setMeta({
              time: data.submission.meta.time || '',
              space: data.submission.meta.space || '',
              indexing: data.submission.meta.indexing || '',
              reset: data.submission.meta.reset || '',
              notes: data.submission.meta.notes || '',
              guide: data.submission.meta.guide || '',
            });
            setCode(data.submission.code || '');
          }
          if (data.latestComment && data.latestComment.body.trim()) {
            setReviewComment(data.latestComment);
          }
        })
        .catch((err) => {
          if (aborted || (err instanceof Error && err.name === 'AbortError')) return;
          setLoadNotice(
            err instanceof Error ? err.message : '未能读取历史提交内容，你仍可直接填写覆盖重交。',
          );
        })
        .finally(() => {
          if (!aborted) setLoadingExisting(false);
        });
    } else {
      setLoadingExisting(false);
    }

    return () => {
      aborted = true;
      controller.abort();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [entry, passcode, defaultAuthor, initialCode, hasLiveRevision, onClose]);

  if (!entry || typeof document === 'undefined') return null;

  const isRevision = entry.status === 'approved';
  const isUpdate =
    hasLiveRevision ||
    entry.status === 'pending' ||
    entry.status === 'ai-passed' ||
    entry.status === 'needs-fix';
  const modalActionLabel = isRevision
    ? hasLiveRevision
      ? '修订重交'
      : '提交修订'
    : isUpdate
      ? '修改重交'
      : '提交板子';

  const handleTextareaKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${code.slice(0, start)}  ${code.slice(end)}`;
      setCode(next);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const trimmedAuthor = author.trim();
    if (!trimmedAuthor) {
      setError('请填写提交人昵称。');
      return;
    }
    if (!code.trim()) {
      setError('代码或小抄正文不能为空。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/trd/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-TRD-Passcode': passcode,
        },
        body: JSON.stringify({
          id: entry.id,
          category: entry.category,
          name: entry.name,
          priority: entry.priority,
          kind: entry.kind,
          author: trimmedAuthor,
          acUrl: acUrl.trim(),
          meta,
          code,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('当前环境未挂载 /api/trd/submit（本地请使用 wrangler pages dev 联调）。');
      }

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        issueNumber?: number;
        updatedAt?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `提交失败 (${res.status})`);
      }

      onSubmitted({
        id: entry.id,
        status: 'pending',
        author: trimmedAuthor,
        acUrl: acUrl.trim(),
        issueNumber: data.issueNumber,
        updatedAt: data.updatedAt || new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'var(--dialog-backdrop)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`${modalActionLabel}：${entry.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
        style={{ boxShadow: 'var(--shadow-dialog)' }}
      >
        {/* Header */}
        <div className="shrink-0 space-y-2 border-b-2 border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)]">
                {modalActionLabel}
              </span>
              <span className="pixel-tag text-[10px]">{PRIORITY_LABEL[entry.priority]}</span>
              <span className="pixel-tag text-[10px]">{STATUS_LABEL[entry.status]}</span>
              {category && (
                <span className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {category.shortName}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="pixel-btn cursor-pointer px-3 py-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              关闭 ESC
            </button>
          </div>
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
            {entry.name}
          </h2>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            归档路径：{entry.filePath} · 提交后进入私有仓库 <span className="text-[var(--text-secondary)]">trd:pending</span> 队列
          </p>
        </div>

        {/* Form body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {loadingExisting && (
            <div className="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-muted)]">
              正在从私有队列读取历史代码与最新审核意见...
            </div>
          )}

          {loadNotice && (
            <div className="border-l-4 border-[var(--warning)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              {loadNotice}
            </div>
          )}

          {reviewComment && (
            <div className="space-y-1.5 border-2 border-[var(--signal)] bg-[var(--signal-soft)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-semibold text-[var(--signal)]">
                <span>最新审核反馈（@{reviewComment.author}）</span>
                <span className="text-[var(--text-muted)]">
                  {reviewComment.createdAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
              <pre className="m-0 max-h-40 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                {reviewComment.body}
              </pre>
            </div>
          )}

          {error && (
            <div className="border-2 border-[var(--signal)] bg-[var(--signal-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--signal)]">
              {error}
            </div>
          )}

          {/* Section 1: Author & AC link */}
          <div className="space-y-3 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 sm:p-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              基本信息
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                  提交人昵称 *
                </span>
                <input
                  type="text"
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="例如：alice / pigeon"
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                  AC 题目链接（推荐）
                </span>
                <input
                  type="url"
                  value={acUrl}
                  onChange={(e) => setAcUrl(e.target.value)}
                  placeholder="https://www.luogu.com.cn/problem/..."
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Section 2: Meta specs */}
          <div className="space-y-3 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 sm:p-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              复杂度与约定
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 text-xs">
                <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                  时间复杂度
                </span>
                <input
                  type="text"
                  value={meta.time}
                  onChange={(e) => setMeta((prev) => ({ ...prev, time: e.target.value }))}
                  placeholder="O(n log n)"
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                  空间复杂度
                </span>
                <input
                  type="text"
                  value={meta.space}
                  onChange={(e) => setMeta((prev) => ({ ...prev, space: e.target.value }))}
                  placeholder="O(n)"
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                  下标约定
                </span>
                <input
                  type="text"
                  value={meta.indexing}
                  onChange={(e) => setMeta((prev) => ({ ...prev, indexing: e.target.value }))}
                  placeholder="0-based / 1-based"
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                  多测清空
                </span>
                <input
                  type="text"
                  value={meta.reset}
                  onChange={(e) => setMeta((prev) => ({ ...prev, reset: e.target.value }))}
                  placeholder="构造新实例 / reset(n)"
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                避坑笔记 / 使用说明
              </span>
              <input
                type="text"
                value={meta.notes}
                onChange={(e) => setMeta((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="边界特判、精度范围、是否要求无重边自环等"
                className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="block font-mono text-[11px] text-[var(--text-secondary)]">
                中文讲解 / 算法要点（可选，同步展示在弹窗与 PDF 中）
              </span>
              <textarea
                rows={2}
                value={meta.guide ?? ''}
                onChange={(e) => setMeta((prev) => ({ ...prev, guide: e.target.value }))}
                placeholder="简述核心原理、适用题型与调用步骤..."
                className="w-full resize-y border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
          </div>

          {/* Section 3: Source code */}
          <label className="block space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                {entry.kind === 'appendix'
                  ? '附录 Markdown 正文 *'
                  : 'C++20 源码 *（支持 Tab 插入 2 空格，无转义原样保存）'}
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                {code.length === 0 ? 0 : code.replace(/\r\n/g, '\n').split('\n').length} 行
              </span>
            </div>
            <textarea
              required
              rows={15}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              placeholder={
                entry.kind === 'appendix'
                  ? '# 标题\n\n在这里输入速查小抄 Markdown...'
                  : '// @name ...\n// @time ...\n// @space ...\n// @indexing ...\n// @notes ...\n\n#include <bits/stdc++.h>\n...'
              }
              className="w-full resize-y border-2 border-[var(--code-border)] bg-[var(--code-bg)] p-3.5 font-mono text-[13px] leading-[1.65] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-3 sm:px-6">
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            {isUpdate
              ? '重新提交将覆盖原 Issue 并重置标签为 trd:pending'
              : '提交将新建私有队列 Issue 并打上 trd:pending'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="pixel-btn cursor-pointer px-3.5 py-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="pixel-btn cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-1.5 font-mono text-xs font-semibold text-[var(--accent)] disabled:opacity-60"
            >
              {submitting ? '提交中...' : isRevision ? (hasLiveRevision ? '确认修订重交' : '提交修订至队列') : isUpdate ? '确认修改重交' : '提交至审阅队列'}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
