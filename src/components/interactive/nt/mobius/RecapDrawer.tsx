import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SpnfRoot } from '@/lib/nt/spnf/ast';
import { estimateComplexity } from '@/lib/nt/spnf/complexity';
import type { MobiusLevelDefinition } from '@/lib/nt/spnf/levels';
import {
  astToLatex,
  exportProofMarkdown,
  synthesizeCppBlueprint,
  type ProofHistoryStep,
  type RecapLevelMeta,
} from '@/lib/nt/spnf/recap';
import MathText, {
  KatexBlock,
  KatexInline,
  formatComplexityTex,
} from './MathText';
import { getTacticTitle } from './tacticCatalog';

export interface RecapDrawerProps {
  open: boolean;
  onToggle: () => void;
  history: readonly ProofHistoryStep[];
  currentAst: SpnfRoot;
  level: MobiusLevelDefinition;
  isSolved: boolean;
}

type RecapTab = 'proof' | 'cpp';

function renderInlineCodeText(text: string): ReactNode {
  if (!text.includes('`')) return text;
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="mx-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 py-0.5 font-mono text-[11px] text-[var(--accent)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function RecapDrawer({
  open,
  onToggle,
  history,
  currentAst,
  level,
  isSolved,
}: RecapDrawerProps) {
  const [activeTab, setActiveTab] = useState<RecapTab>('proof');
  const [showRawMarkdown, setShowRawMarkdown] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedCpp, setCopiedCpp] = useState(false);

  const mdTimerRef = useRef<number | null>(null);
  const cppTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mdTimerRef.current !== null) window.clearTimeout(mdTimerRef.current);
      if (cppTimerRef.current !== null) window.clearTimeout(cppTimerRef.current);
    };
  }, []);

  const levelMeta: RecapLevelMeta = useMemo(
    () => ({
      id: level.id,
      index: level.index,
      title: level.title,
      sourceTag: level.sourceTag,
      targetComplexity: level.targetComplexity,
    }),
    [level.id, level.index, level.title, level.sourceTag, level.targetComplexity]
  );

  const markdownSource = useMemo(
    () => exportProofMarkdown(history, levelMeta),
    [history, levelMeta]
  );

  const blueprint = useMemo(
    () => synthesizeCppBlueprint(currentAst, levelMeta),
    [currentAst, levelMeta]
  );

  const startComplexity = useMemo(
    () => (history.length > 0 ? estimateComplexity(history[0].ast) : estimateComplexity(currentAst)),
    [history, currentAst]
  );
  const endComplexity = useMemo(() => estimateComplexity(currentAst), [currentAst]);
  const totalSteps = Math.max(0, history.length - 1);

  const handleCopyMarkdown = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setShowRawMarkdown(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(markdownSource);
      setCopiedMd(true);
      if (mdTimerRef.current !== null) window.clearTimeout(mdTimerRef.current);
      mdTimerRef.current = window.setTimeout(() => {
        setCopiedMd(false);
        mdTimerRef.current = null;
      }, 1800);
    } catch {
      setShowRawMarkdown(true);
    }
  };

  const handleCopyCpp = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(blueprint.code);
      setCopiedCpp(true);
      if (cppTimerRef.current !== null) window.clearTimeout(cppTimerRef.current);
      cppTimerRef.current = window.setTimeout(() => {
        setCopiedCpp(false);
        cppTimerRef.current = null;
      }, 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const cppLines = useMemo(() => blueprint.code.split('\n'), [blueprint.code]);

  return (
    <section
      aria-label="推导复盘与 C++20 蓝图面板"
      className={[
        'overflow-hidden rounded-xl border transition-colors motion-reduce:transition-none',
        isSolved
          ? 'border-[var(--success)]/40 bg-[var(--bg-surface)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70',
      ].join(' ')}
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)]/70 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            RECAP // PROOF &amp; C++20
          </span>
          <span
            className={[
              'rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums',
              isSolved
                ? 'border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
            ].join(' ')}
          >
            {isSolved ? `已通关 · ${totalSteps} 步` : `推导中 · ${totalSteps} 步`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {open && (
            <div
              role="tablist"
              aria-label="复盘视图切换"
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'proof'}
                onClick={() => setActiveTab('proof')}
                className={[
                  'cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors motion-reduce:transition-none',
                  activeTab === 'proof'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                推导链路回放
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'cpp'}
                onClick={() => setActiveTab('cpp')}
                className={[
                  'cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors motion-reduce:transition-none',
                  activeTab === 'cpp'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                公式 → C++20 蓝图
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggle}
            className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] motion-reduce:transition-none"
          >
            {open ? '折叠复盘 ▲' : '展开复盘 & C++ 蓝图 ▼'}
          </button>
        </div>
      </div>

      {/* Collapsible Body */}
      {open && (
        <div className="border-t border-[var(--border-subtle)] p-3.5 sm:p-4">
          {activeTab === 'proof' ? (
            <div className="space-y-3">
              {/* Summary & Export Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--text-secondary)]">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    复杂度演进
                  </span>
                  <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
                    (
                    <KatexInline tex={formatComplexityTex(startComplexity.precomp)} />
                    ,{' '}
                    <KatexInline tex={formatComplexityTex(startComplexity.query)} />
                    )
                  </span>
                  <span className="text-[var(--accent)]" aria-hidden="true">
                    ⟶
                  </span>
                  <span
                    className={[
                      'rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold',
                      isSolved
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--accent)]',
                    ].join(' ')}
                  >
                    (
                    <KatexInline tex={formatComplexityTex(endComplexity.precomp)} />
                    ,{' '}
                    <KatexInline tex={formatComplexityTex(endComplexity.query)} />
                    )
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    · 共 {totalSteps} 步
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowRawMarkdown((v) => !v)}
                    className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                  >
                    {showRawMarkdown ? '隐藏源码' : '查看 Markdown 源码'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className={[
                      'kinetic-btn cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors motion-reduce:transition-none',
                      copiedMd
                        ? 'border-[var(--success)]/50 bg-[var(--success-soft)] text-[var(--success)]'
                        : 'border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)]',
                    ].join(' ')}
                  >
                    {copiedMd ? '已复制 Markdown ✓' : '一键复制 Markdown 题解'}
                  </button>
                </div>
              </div>

              {/* Optional Raw Markdown Fallback Preview */}
              {showRawMarkdown && (
                <div className="overflow-hidden rounded-lg border border-[var(--code-border)] bg-[var(--code-bg)]">
                  <div className="flex items-center justify-between border-b border-[var(--code-border)] bg-[var(--code-header-bg)] px-3 py-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                    <span>MARKDOWN SOURCE（可直接复制到博客 .mdx 笔记）</span>
                    <button
                      type="button"
                      onClick={() => setShowRawMarkdown(false)}
                      className="cursor-pointer hover:text-[var(--text-primary)]"
                    >
                      收起 ×
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={markdownSource}
                    rows={10}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full resize-y bg-transparent p-3 font-mono text-[11px] leading-relaxed text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              )}

              {/* Timeline Steps */}
              <ol className="relative space-y-2.5 border-l border-[var(--border-subtle)] pl-4">
                {history.map((step, idx) => {
                  const stepComp = estimateComplexity(step.ast);
                  const isInit = idx === 0;
                  const isLast = idx === history.length - 1;
                  const label = isInit ? 'INIT' : `STEP ${String(idx).padStart(2, '0')}`;
                  const tacticTitle = step.tacticId ? getTacticTitle(step.tacticId) : null;

                  return (
                    <li key={idx} className="relative">
                      <span
                        className={[
                          'absolute -left-[21px] top-3 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)]',
                          isLast && isSolved
                            ? 'bg-[var(--success)]'
                            : isInit
                              ? 'bg-[var(--text-muted)]'
                              : 'bg-[var(--accent)]',
                        ].join(' ')}
                        aria-hidden="true"
                      />

                      <div
                        className={[
                          'rounded-lg border px-3 py-2.5',
                          isLast && isSolved
                            ? 'border-[var(--success)]/35 bg-[var(--success-soft)]/35'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/80',
                        ].join(' ')}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-muted)] tabular-nums">
                              {label}
                            </span>
                            {tacticTitle && (
                              <span className="rounded-md border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                                <MathText text={tacticTitle} />
                              </span>
                            )}
                          </div>
                          <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] tabular-nums">
                            <KatexInline tex={formatComplexityTex(stepComp.precomp)} />
                            <span className="mx-1 text-[var(--text-muted)]">/</span>
                            <KatexInline tex={formatComplexityTex(stepComp.query)} />
                          </span>
                        </div>

                        {step.note && (
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            <MathText text={step.note} />
                          </p>
                        )}

                        <div className="mt-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 px-3 py-1.5 text-sm">
                          <KatexBlock tex={astToLatex(step.ast)} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Gentle warning if not yet solved */}
              {!isSolved && (
                <div className="rounded-lg border border-[var(--warning)]/35 bg-[var(--bg-surface-elevated)]/70 px-3 py-2 text-xs text-[var(--text-secondary)]">
                  当前尚未化简至目标复杂度，以下按当前公式结构预演；完成推导后将自动匹配最优赛场蓝图。
                </div>
              )}

              {/* Archetype Header & Copy Button */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[var(--accent-secondary)]/40 bg-[var(--accent-secondary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-secondary)]">
                    {blueprint.archetypeLabel}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                    预处理 <KatexInline tex={formatComplexityTex(blueprint.complexity.precomp)} />
                    <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                    查询 <KatexInline tex={formatComplexityTex(blueprint.complexity.query)} />
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyCpp}
                  className={[
                    'kinetic-btn cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors motion-reduce:transition-none',
                    copiedCpp
                      ? 'border-[var(--success)]/50 bg-[var(--success-soft)] text-[var(--success)]'
                      : 'border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)]',
                  ].join(' ')}
                >
                  {copiedCpp ? '已复制 C++20 ✓' : '一键复制 C++20 骨架'}
                </button>
              </div>

              {/* Code Block with Line Numbers */}
              <div className="overflow-hidden rounded-lg border border-[var(--code-border)] bg-[var(--code-bg)]">
                <div className="flex items-center justify-between border-b border-[var(--code-border)] bg-[var(--code-header-bg)] px-3 py-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                  <span>solution_blueprint.cpp · C++20</span>
                  <span>{cppLines.length} lines</span>
                </div>
                <div className="overflow-x-auto p-3">
                  <pre className="font-mono text-[11.5px] leading-relaxed text-[var(--text-primary)]">
                    <code>
                      {cppLines.map((line, i) => (
                        <div key={i} className="flex">
                          <span className="mr-4 inline-block w-6 shrink-0 select-none text-right text-[var(--text-muted)]/70 tabular-nums">
                            {i + 1}
                          </span>
                          <span className="whitespace-pre">{line || ' '}</span>
                        </div>
                      ))}
                    </code>
                  </pre>
                </div>
              </div>

              {/* Contest Pitfalls */}
              {blueprint.pitfalls.length > 0 && (
                <div className="rounded-lg border border-[var(--signal)]/35 bg-[var(--signal-soft)]/50 p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--signal)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--signal)]" aria-hidden="true" />
                    <span>赛场防挂提示 (PITFALLS)</span>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {blueprint.pitfalls.map((tip, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="shrink-0 font-mono text-[10px] font-semibold text-[var(--signal)] tabular-nums">
                          !{idx + 1}
                        </span>
                        <span>{renderInlineCodeText(tip)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
