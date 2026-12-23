import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface NtCardFrameProps {
  indexLabel: string;
  title: string;
  subtitle?: ReactNode;
  mode?: 'full' | 'compact';
  fullHref?: string;
  mdxSnippet?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

export default function NtCardFrame({
  indexLabel,
  title,
  subtitle,
  mode = 'full',
  fullHref,
  mdxSnippet,
  headerRight,
  children,
}: NtCardFrameProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopySnippet = async () => {
    if (!mdxSnippet || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(mdxSnippet);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const isCompact = mode === 'compact';

  return (
    <section
      className={[
        'w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]',
        'shadow-[var(--shadow-card)] backdrop-blur-sm transition-colors motion-reduce:transition-none',
        isCompact ? 'my-4' : '',
      ].join(' ')}
    >
      {/* Precision Index Strip */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent-soft)]"
            aria-hidden="true"
          />
          <span className="shrink-0 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)] tabular-nums">
            {indexLabel}
          </span>
          <span className="hidden text-[var(--border-strong)] sm:inline" aria-hidden="true">
            /
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
            {!isCompact && subtitle && (
              <p className="truncate text-xs text-[var(--text-muted)]">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerRight}
          {mdxSnippet && !isCompact && (
            <button
              type="button"
              onClick={handleCopySnippet}
              className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] motion-reduce:transition-none"
              title="复制 MDX 内嵌代码片段"
            >
              {copied ? '已复制 MDX ✓' : '复制 MDX'}
            </button>
          )}
          {fullHref && isCompact && (
            <a
              href={fullHref}
              className="kinetic-btn rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--accent)] transition-colors hover:border-[var(--accent)] motion-reduce:transition-none"
            >
              全屏实验 →
            </a>
          )}
        </div>
      </header>

      <div className={isCompact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5 lg:p-6'}>{children}</div>
    </section>
  );
}
