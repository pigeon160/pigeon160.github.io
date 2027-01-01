import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  PRIORITY_LABEL,
  type TrdApprovedAsset,
  type TrdCategory,
  type TrdManifestEntry,
} from './types';

interface CodeViewerModalProps {
  entry: TrdManifestEntry | null;
  category?: TrdCategory;
  asset?: TrdApprovedAsset;
  onClose: () => void;
}

export default function CodeViewerModal({
  entry,
  category,
  asset,
  onClose,
}: CodeViewerModalProps) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [hashCopied, setHashCopied] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setCopied('idle');
    setHashCopied(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [entry, onClose]);

  if (!entry || typeof document === 'undefined') return null;

  const handleCopy = async () => {
    if (!asset?.rawCode) return;
    try {
      await navigator.clipboard.writeText(asset.rawCode);
      setCopied('ok');
      window.setTimeout(() => setCopied('idle'), 1800);
    } catch {
      setCopied('fail');
      window.setTimeout(() => setCopied('idle'), 2200);
    }
  };

  const copyLabel =
    copied === 'ok' ? '已复制 ✓' : copied === 'fail' ? '复制受限' : '复制源码';

  const handleCopyHash = async () => {
    if (!entry.hash.full) return;
    try {
      await navigator.clipboard.writeText(entry.hash.full);
      setHashCopied(true);
      window.setTimeout(() => setHashCopied(false), 1600);
    } catch {
      setHashCopied(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'var(--dialog-backdrop)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`查阅板子：${entry.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
        style={{ boxShadow: 'var(--shadow-dialog)' }}
      >
        {/* Top Header */}
        <div className="shrink-0 space-y-2.5 border-b-2 border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-3.5 sm:px-6 sm:py-4">
          {/* Top badge bar + actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="border border-[var(--success)] bg-[var(--success-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--success)]">
                已入库
              </span>
              <span className="pixel-tag text-[10px]">
                {PRIORITY_LABEL[entry.priority]}
              </span>
              {category && (
                <span className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {category.shortName}
                </span>
              )}
              {entry.hash.full && (
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="cursor-pointer border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)] hover:border-[var(--accent-hover)]"
                  title="点击复制 KACTL 6 位无空白无注释 MD5 校验码"
                >
                  {hashCopied ? `已复制 #${entry.hash.full} ✓` : `MD5 #${entry.hash.full}`}
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!asset?.rawCode}
                className="pixel-btn cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--accent)] disabled:opacity-50"
              >
                {copyLabel}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="pixel-btn cursor-pointer px-3 py-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label="关闭弹窗"
              >
                关闭 ESC
              </button>
            </div>
          </div>

          {/* Main title */}
          <h2 className="text-lg font-bold leading-snug tracking-tight text-[var(--text-primary)] sm:text-xl">
            {entry.name}
          </h2>

          {/* Meta sub-row */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[var(--text-muted)]">
            <span className="text-[var(--text-secondary)]">{entry.id}</span>
            <span aria-hidden="true">·</span>
            <span>{entry.lineCount || '—'} 行</span>
            <span aria-hidden="true">·</span>
            <span>作者 {entry.author || '—'}</span>
            {entry.updatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>更新 {entry.updatedAt.slice(0, 10)}</span>
              </>
            )}
            {entry.acUrl && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={entry.acUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[var(--accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                >
                  AC 题目链接 ↗
                </a>
              </>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:space-y-5 sm:p-6">
          {/* 4-cell spec cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between gap-1 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                时间复杂度
              </span>
              <span className="break-words font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                {entry.meta.time || '—'}
              </span>
            </div>
            <div className="flex flex-col justify-between gap-1 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                空间复杂度
              </span>
              <span className="break-words font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                {entry.meta.space || '—'}
              </span>
            </div>
            <div className="flex flex-col justify-between gap-1 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                下标约定
              </span>
              <span className="break-words font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                {entry.meta.indexing || '—'}
              </span>
            </div>
            <div className="flex flex-col justify-between gap-1 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                多测清空
              </span>
              <span className="break-words font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                {entry.meta.reset || '—'}
              </span>
            </div>
          </div>

          {entry.meta.guide && (
            <div className="space-y-1 border-l-4 border-[var(--success)] bg-[var(--success-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)] sm:text-[13px]">
              <div className="font-mono text-[11px] font-semibold text-[var(--success)]">
                中文讲解 / 算法要点
              </div>
              <p className="m-0 whitespace-pre-wrap">{entry.meta.guide}</p>
            </div>
          )}

          {entry.meta.notes && (
            <div className="border-l-4 border-[var(--accent)] bg-[var(--bg-canvas)] px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
              <span className="mr-2 font-mono font-semibold text-[var(--text-primary)]">
                避坑笔记
              </span>
              {entry.meta.notes}
            </div>
          )}

          {entry.kind === 'code' && entry.hash.full && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-[11px] text-[var(--text-muted)]">
              <span className="break-all">
                考场校验：
                <code className="ml-1 text-[var(--text-secondary)]">
                  cpp -dD -P -fpreprocessed {entry.filePath.split('/').pop()} | tr -d &apos;[:space:]&apos; | md5sum | cut -c-6
                </code>
              </span>
              <span className="shrink-0 font-semibold text-[var(--accent)]">
                期望 #{entry.hash.full}
              </span>
            </div>
          )}

          {entry.hash.chunks.length > 0 && (
            <div className="space-y-1.5 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <div className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                长板子分段 MD5（≥35 有效行自动分段或按 // --- 切分 · 行号对应 PDF 印刷代码行）
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {entry.hash.chunks.map((c) => {
                  const sLine = c.codeStartLine ?? c.startLine;
                  const eLine = c.codeEndLine ?? c.endLine;
                  return (
                    <span
                      key={`${c.startLine}-${c.endLine}-${c.hash}`}
                      className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]"
                    >
                      {c.label ? `${c.label} · ` : ''}L{sLine}-{eLine}:{' '}
                      <strong className="text-[var(--accent)]">#{c.hash}</strong>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Code block frame */}
          <div className="overflow-hidden border-2 border-[var(--code-border)] bg-[var(--code-bg)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--code-border)] bg-[var(--code-header-bg)] px-3.5 py-2 font-mono text-[11px] text-[var(--text-muted)]">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="truncate text-[var(--text-secondary)]">
                  {entry.filePath}
                </span>
                <span className="shrink-0 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] uppercase">
                  {entry.kind === 'appendix' ? 'Markdown' : 'C++20'}
                </span>
                <span className="hidden shrink-0 sm:inline">
                  {entry.lineCount || 0} 行
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!asset?.rawCode}
                className="cursor-pointer font-mono text-[11px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] disabled:opacity-50"
              >
                {copyLabel}
              </button>
            </div>
            {asset?.highlightedHtml ? (
              <div
                className="trd-shiki overflow-x-auto px-4 py-3.5 text-[13px] leading-[1.65]"
                dangerouslySetInnerHTML={{ __html: asset.highlightedHtml }}
              />
            ) : (
              <pre className="m-0 overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-[1.65] text-[var(--text-primary)]">
                <code>{asset?.rawCode || '// 暂无源码内容'}</code>
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
