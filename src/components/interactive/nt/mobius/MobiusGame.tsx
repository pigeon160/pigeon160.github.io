import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  findNodeById,
  findNodeWithPath,
  type SpnfRoot,
} from '@/lib/nt/spnf/ast';
import {
  estimateComplexity,
  meetsTargetComplexity,
} from '@/lib/nt/spnf/complexity';
import { computeNextStepHint, type NextStepHint } from '@/lib/nt/spnf/hint';
import { MOBIUS_LEVELS, type MobiusLevelDefinition } from '@/lib/nt/spnf/levels';
import {
  evaluateAstModular,
  evaluateAstOnSamples,
  ORACLE_SAMPLES,
  usesModularOracle,
} from '@/lib/nt/spnf/oracle';
import {
  applyTacticVerified,
  getApplicableTactics,
  type TacticId,
  type TacticSelection,
} from '@/lib/nt/spnf/tactics';
import NtCardFrame from '../shared/NtCardFrame';
import AstBreadcrumb from './AstBreadcrumb';
import MathText, {
  KatexInline,
  formatComplexityTex,
  stripMathDelimiters,
} from './MathText';
import RecapDrawer from './RecapDrawer';
import SemanticFormula from './SemanticFormula';
import {
  ALL_TACTIC_GUIDE,
  getContextualTacticMeta,
} from './tacticCatalog';

export interface MobiusGameProps {
  mode?: 'full' | 'compact';
  initialLevel?: number | string;
  storageKey?: string;
}

interface HistoryEntry {
  ast: SpnfRoot;
  note: string;
  tacticId?: TacticId;
}

interface PersistedMobiusProgress {
  currentLevelIndex: number;
  completedIds: string[];
  bestStepsByLevel: Record<string, number>;
}

const DEFAULT_PROGRESS: PersistedMobiusProgress = {
  currentLevelIndex: 0,
  completedIds: [],
  bestStepsByLevel: {},
};

function resolveLevelIndex(initialLevel?: number | string): number {
  if (typeof initialLevel === 'number') {
    const idx = initialLevel >= 1 && initialLevel <= MOBIUS_LEVELS.length
      ? initialLevel - 1
      : initialLevel;
    return Math.max(0, Math.min(MOBIUS_LEVELS.length - 1, idx));
  }
  if (typeof initialLevel === 'string') {
    const found = MOBIUS_LEVELS.findIndex((lv) => lv.id === initialLevel);
    if (found !== -1) return found;
  }
  return 0;
}

function loadProgress(storageKey: string): PersistedMobiusProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PersistedMobiusProgress>;
    const idx =
      typeof parsed.currentLevelIndex === 'number' &&
      parsed.currentLevelIndex >= 0 &&
      parsed.currentLevelIndex < MOBIUS_LEVELS.length
        ? parsed.currentLevelIndex
        : 0;
    return {
      currentLevelIndex: idx,
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      bestStepsByLevel:
        parsed.bestStepsByLevel && typeof parsed.bestStepsByLevel === 'object'
          ? parsed.bestStepsByLevel
          : {},
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

function createInitialHistory(level: MobiusLevelDefinition): HistoryEntry[] {
  return [{ ast: level.buildInitialAst(), note: `初始表达式 · ${level.title}` }];
}

const TIER_GROUPS = [
  { tier: 'basic', label: '基础莫反' },
  { tier: 'advanced', label: '省选进阶' },
  { tier: 'dujiao', label: '杜教筛 10¹⁰' },
  { tier: 'advanced-prod', label: '连乘进阶' },
] as const;

export default function MobiusGame({
  mode = 'full',
  initialLevel,
  storageKey = 'blog_lab_v1:nt:mobius',
}: MobiusGameProps) {
  const isCompact = mode === 'compact';
  const startIdx = useMemo(() => resolveLevelIndex(initialLevel), [initialLevel]);

  const [levelIndex, setLevelIndex] = useState<number>(startIdx);
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    createInitialHistory(MOBIUS_LEVELS[startIdx])
  );
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [secondaryId, setSecondaryId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hintStage, setHintStage] = useState<0 | 1 | 2>(0);
  const [activeHint, setActiveHint] = useState<NextStepHint | null>(null);
  const [unlockedHints, setUnlockedHints] = useState<number>(0);
  const [showOracleDetails, setShowOracleDetails] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [showTacticGuide, setShowTacticGuide] = useState<boolean>(false);
  const [showRecap, setShowRecap] = useState<boolean>(false);
  const [showLevelPicker, setShowLevelPicker] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [progress, setProgress] = useState<PersistedMobiusProgress>(DEFAULT_PROGRESS);
  const wasSolvedRef = useRef<boolean>(false);

  const currentLevel = MOBIUS_LEVELS[levelIndex] ?? MOBIUS_LEVELS[0];
  const currentEntry = history[historyIndex] ?? history[0];
  const currentAst = currentEntry.ast;
  const activeHistory = useMemo(() => history.slice(0, historyIndex + 1), [history, historyIndex]);
  const stepCount = historyIndex;

  const persistProgress = useCallback(
    (next: PersistedMobiusProgress) => {
      setProgress(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota or private mode errors
      }
    },
    [storageKey]
  );

  // Hydrate progress on client mount
  useEffect(() => {
    const loaded = loadProgress(storageKey);
    setProgress(loaded);
    if (initialLevel === undefined && mode === 'full') {
      const lv = MOBIUS_LEVELS[loaded.currentLevelIndex] ?? MOBIUS_LEVELS[0];
      const initHist = createInitialHistory(lv);
      setLevelIndex(loaded.currentLevelIndex);
      setHistory(initHist);
      setHistoryIndex(0);
      setSelectedId(null);
      setSecondaryId(null);
    }
  }, [storageKey, initialLevel, mode]);

  // Complexity evaluation (pure structural, zero hardcoded scripts)
  const complexity = useMemo(() => estimateComplexity(currentAst), [currentAst]);
  const isSolved = useMemo(
    () => meetsTargetComplexity(complexity, currentLevel.targetComplexity),
    [complexity, currentLevel.targetComplexity]
  );

  // Auto-open recap drawer when transitioning from unsolved to solved
  useEffect(() => {
    if (isSolved && stepCount > 0 && !wasSolvedRef.current) {
      setShowRecap(true);
    }
    wasSolvedRef.current = isSolved;
  }, [isSolved, stepCount]);

  // Live 6-sample exact / dual-prime modular Oracle conservation check
  const initialAst = useMemo(() => currentLevel.buildInitialAst(), [currentLevel]);
  const isModularMode = useMemo(
    () => usesModularOracle(initialAst) || usesModularOracle(currentAst),
    [initialAst, currentAst]
  );

  const initialOraclePairs = useMemo(() => {
    if (!isModularMode) return null;
    try {
      return ORACLE_SAMPLES.map((s) =>
        evaluateAstModular(initialAst, s, currentLevel.extraParams)
      );
    } catch {
      return null;
    }
  }, [isModularMode, initialAst, currentLevel.extraParams]);

  const currentOraclePairs = useMemo(() => {
    if (!isModularMode) return null;
    try {
      return ORACLE_SAMPLES.map((s) =>
        evaluateAstModular(currentAst, s, currentLevel.extraParams)
      );
    } catch {
      return null;
    }
  }, [isModularMode, currentAst, currentLevel.extraParams]);

  const initialOracleValues = useMemo(() => {
    if (isModularMode) return null;
    try {
      return evaluateAstOnSamples(initialAst, currentLevel.extraParams, ORACLE_SAMPLES);
    } catch {
      return null;
    }
  }, [isModularMode, initialAst, currentLevel.extraParams]);

  const currentOracleValues = useMemo(() => {
    if (isModularMode) return null;
    try {
      return evaluateAstOnSamples(currentAst, currentLevel.extraParams, ORACLE_SAMPLES);
    } catch {
      return null;
    }
  }, [isModularMode, currentAst, currentLevel.extraParams]);

  const oracleMatchedCount = useMemo(() => {
    if (isModularMode) {
      if (!initialOraclePairs || !currentOraclePairs) return 0;
      let count = 0;
      for (let i = 0; i < initialOraclePairs.length; i++) {
        if (
          initialOraclePairs[i][0] === currentOraclePairs[i][0] &&
          initialOraclePairs[i][1] === currentOraclePairs[i][1]
        ) {
          count++;
        }
      }
      return count;
    }
    if (!initialOracleValues || !currentOracleValues) return 0;
    let count = 0;
    for (let i = 0; i < initialOracleValues.length; i++) {
      if (initialOracleValues[i] === currentOracleValues[i]) count++;
    }
    return count;
  }, [isModularMode, initialOraclePairs, currentOraclePairs, initialOracleValues, currentOracleValues]);

  // Record completion & best step count strictly when meetsTargetComplexity holds
  useEffect(() => {
    if (!isSolved || stepCount === 0) return;
    const prevBest = progress.bestStepsByLevel[currentLevel.id];
    const alreadyDone = progress.completedIds.includes(currentLevel.id);
    if (alreadyDone && (prevBest === undefined || stepCount >= prevBest)) return;
    const nextCompleted = alreadyDone
      ? progress.completedIds
      : [...progress.completedIds, currentLevel.id];
    const nextBest = {
      ...progress.bestStepsByLevel,
      [currentLevel.id]: prevBest === undefined ? stepCount : Math.min(prevBest, stepCount),
    };
    persistProgress({
      ...progress,
      completedIds: nextCompleted,
      bestStepsByLevel: nextBest,
    });
  }, [isSolved, stepCount, currentLevel.id, progress, persistProgress]);

  const selection: TacticSelection | null = useMemo(() => {
    if (!selectedId) return null;
    return secondaryId ? { nodeId: selectedId, secondaryNodeId: secondaryId } : { nodeId: selectedId };
  }, [selectedId, secondaryId]);

  const applicableTactics = useMemo(() => {
    if (!selection) return [];
    return getApplicableTactics(currentAst, selection);
  }, [currentAst, selection]);

  const clearHint = useCallback(() => {
    setHintStage(0);
    setActiveHint(null);
  }, []);

  const handleSelectLevel = (idx: number) => {
    const lv = MOBIUS_LEVELS[idx];
    if (!lv) return;
    const initHist = createInitialHistory(lv);
    setLevelIndex(idx);
    setHistory(initHist);
    setHistoryIndex(0);
    setSelectedId(null);
    setSecondaryId(null);
    setHoveredId(null);
    clearHint();
    setUnlockedHints(0);
    setShowRecap(false);
    setShowLevelPicker(false);
    wasSolvedRef.current = false;
    setFeedback(null);
    persistProgress({
      ...progress,
      currentLevelIndex: idx,
    });
  };

  const handleReset = useCallback(() => {
    const initHist = createInitialHistory(currentLevel);
    setHistory(initHist);
    setHistoryIndex(0);
    setSelectedId(null);
    setSecondaryId(null);
    setHoveredId(null);
    clearHint();
    setShowRecap(false);
    wasSolvedRef.current = false;
    setFeedback({ kind: 'ok', text: '已重置当前关卡到初始表达式，请点击公式中的一项开始推导。' });
  }, [currentLevel, clearHint]);

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const targetAst = history[nextIdx].ast;
    setHistoryIndex(nextIdx);
    setSecondaryId(null);
    setSelectedId((prev) => (prev && findNodeById(targetAst, prev) ? prev : targetAst.id));
    clearHint();
    setFeedback(null);
  }, [historyIndex, history, clearHint]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const targetAst = history[nextIdx].ast;
    setHistoryIndex(nextIdx);
    setSecondaryId(null);
    setSelectedId((prev) => (prev && findNodeById(targetAst, prev) ? prev : targetAst.id));
    clearHint();
    setFeedback(null);
  }, [historyIndex, history, clearHint]);

  const handleRequestHint = useCallback(() => {
    if (isSolved) return;
    if (hintStage === 0) {
      const nextHint = computeNextStepHint(currentAst, currentLevel.targetComplexity);
      if (!nextHint) {
        setFeedback({ kind: 'err', text: '暂未找到从当前状态直达目标的提示路径，可尝试撤销几步或查看思路大纲。' });
        return;
      }
      setActiveHint(nextHint);
      setHintStage(1);
      setFeedback(null);
    } else if (hintStage === 1 && activeHint) {
      setHintStage(2);
      setSelectedId(activeHint.nodeId);
      setSecondaryId(null);
    } else {
      clearHint();
    }
  }, [isSolved, hintStage, activeHint, currentAst, currentLevel.targetComplexity, clearHint]);

  const handleExecuteHint = useCallback(() => {
    if (!activeHint) return;
    try {
      const result = applyTacticVerified(
        currentAst,
        activeHint.tacticId,
        { nodeId: activeHint.nodeId },
        currentLevel.extraParams
      );
      const nextHistory = [
        ...history.slice(0, historyIndex + 1),
        { ast: result.ast, note: result.note, tacticId: activeHint.tacticId },
      ];
      setHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
      setSelectedId(null);
      setSecondaryId(null);
      setHoveredId(null);
      clearHint();
      setFeedback({ kind: 'ok', text: `提示执行成功 · ${result.note}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '提示步骤执行失败。';
      setFeedback({ kind: 'err', text: msg });
    }
  }, [activeHint, currentAst, currentLevel.extraParams, history, historyIndex, clearHint]);

  const hintMeta = useMemo(() => {
    if (!activeHint) return null;
    return getContextualTacticMeta(activeHint.tacticId, currentAst, { nodeId: activeHint.nodeId });
  }, [activeHint, currentAst]);

  // Keyboard shortcuts in full mode
  useEffect(() => {
    if (isCompact) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleRequestHint();
      } else if (e.key === 'Escape') {
        setSelectedId(null);
        setSecondaryId(null);
        clearHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCompact, handleUndo, handleRedo, handleRequestHint, clearHint]);

  const handleNodeSelect = (nodeId: string, opts: { shiftKey: boolean }) => {
    if (opts.shiftKey && selectedId && selectedId !== nodeId) {
      const nodeA = findNodeById(currentAst, selectedId);
      const nodeB = findNodeById(currentAst, nodeId);
      if (nodeA?.kind === 'sum' && nodeB?.kind === 'sum') {
        const pathA = findNodeWithPath(currentAst, selectedId) ?? [];
        const pathB = findNodeWithPath(currentAst, nodeId) ?? [];
        const aIsAncestor = pathB.some((entry) => entry.id === selectedId);
        const bIsAncestor = pathA.some((entry) => entry.id === nodeId);
        if (aIsAncestor) {
          setSelectedId(selectedId);
          setSecondaryId(nodeId);
          return;
        }
        if (bIsAncestor) {
          setSelectedId(nodeId);
          setSecondaryId(selectedId);
          return;
        }
      }
    }
    setSelectedId(nodeId);
    setSecondaryId(null);
  };

  const handleBreadcrumbSelect = (nodeId: string) => {
    setSelectedId(nodeId);
    setSecondaryId(null);
  };

  const handleApplyTactic = (tacticId: TacticId) => {
    if (!selection) return;
    try {
      const result = applyTacticVerified(
        currentAst,
        tacticId,
        selection,
        currentLevel.extraParams
      );
      const nextHistory = [
        ...history.slice(0, historyIndex + 1),
        { ast: result.ast, note: result.note, tacticId },
      ];
      setHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
      setSelectedId(null);
      setSecondaryId(null);
      setHoveredId(null);
      clearHint();
      setFeedback({ kind: 'ok', text: `Oracle 校验通过 · ${result.note}（请继续点选下一项）` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '战术执行失败。';
      setFeedback({ kind: 'err', text: msg });
    }
  };

  const oracleAllMatch =
    (isModularMode ? initialOraclePairs !== null : initialOracleValues !== null) &&
    oracleMatchedCount === ORACLE_SAMPLES.length;

  const mdxSnippet = `import MobiusGame from '@/components/interactive/nt/mobius/MobiusGame';\n\n<MobiusGame client:visible mode="compact" initialLevel="${currentLevel.id}" />`;

  return (
    <NtCardFrame
      indexLabel={`05 // NT-MOBIUS-L${currentLevel.index}`}
      title="Mobius Tactics · 莫反推柿子"
      subtitle={
        <MathText text={`${currentLevel.sourceTag} · ${currentLevel.title} — ${currentLevel.subtitle}`} />
      }
      mode={mode}
      fullHref="/lab/mobius-tactics"
      mdxSnippet={mdxSnippet}
      headerRight={
        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span
            className={[
              'rounded-md border px-2 py-0.5 font-medium',
              oracleAllMatch
                ? 'border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]'
                : 'border-[var(--signal)]/40 bg-[var(--signal-soft)] text-[var(--signal)]',
            ].join(' ')}
          >
            {isModularMode ? '双模 Oracle' : 'Oracle'} {oracleMatchedCount}/{ORACLE_SAMPLES.length}
          </span>
          <span className="rounded-md border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]">
            已通关 {progress.completedIds.length}/{MOBIUS_LEVELS.length}
          </span>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[var(--text-secondary)]">
            {stepCount} 步
          </span>
        </div>
      }
    >
      <div className={isCompact ? 'space-y-3' : 'space-y-4'}>
        {/* Collapsible Grouped Level Picker */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3 py-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
              <span className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                {TIER_GROUPS.find((g) => g.tier === currentLevel.tier)?.label ?? currentLevel.tier}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                L{currentLevel.index}
                {progress.completedIds.includes(currentLevel.id) && (
                  <span className="text-[var(--success)]" aria-label="已通关">
                    ✓
                  </span>
                )}
              </span>
              <span className="truncate font-medium text-[var(--text-primary)]">
                <MathText text={currentLevel.subtitle} />
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectLevel(levelIndex - 1)}
                disabled={levelIndex <= 0}
                className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                title="切换到上一关"
              >
                ‹ 上一关
              </button>
              <button
                type="button"
                onClick={() => handleSelectLevel(levelIndex + 1)}
                disabled={levelIndex >= MOBIUS_LEVELS.length - 1}
                className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                title="切换到下一关"
              >
                下一关 ›
              </button>
              <button
                type="button"
                aria-expanded={showLevelPicker}
                onClick={() => setShowLevelPicker((open) => !open)}
                className={[
                  'kinetic-btn cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors motion-reduce:transition-none',
                  showLevelPicker
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]/60 hover:text-[var(--accent)]',
                ].join(' ')}
              >
                {showLevelPicker
                  ? '收起关卡 ▲'
                  : isCompact
                    ? '切换关卡 ▼'
                    : `切换关卡 (${MOBIUS_LEVELS.length}) ▼`}
              </button>
            </div>
          </div>

          {showLevelPicker && (
            <div
              className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 p-3"
              role="tablist"
              aria-label="推柿子关卡选择"
            >
              {TIER_GROUPS.map((group) => {
                const groupLevels = MOBIUS_LEVELS.filter((lv) => lv.tier === group.tier);
                if (isCompact && group.tier !== currentLevel.tier) return null;
                return (
                  <div key={group.tier} className="flex flex-wrap items-center gap-1.5">
                    <span className="w-full shrink-0 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:w-20">
                      {group.label}
                    </span>
                    {groupLevels.map((lv) => {
                      const idx = MOBIUS_LEVELS.findIndex((x) => x.id === lv.id);
                      const active = idx === levelIndex;
                      const done = progress.completedIds.includes(lv.id);
                      const best = progress.bestStepsByLevel[lv.id];
                      return (
                        <button
                          key={lv.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => handleSelectLevel(idx)}
                          className={[
                            'kinetic-btn inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors motion-reduce:transition-none',
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                              : done
                                ? 'border-[var(--success)]/35 bg-[var(--success-soft)]/50 text-[var(--text-primary)] hover:border-[var(--success)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]',
                          ].join(' ')}
                          title={`${lv.sourceTag} · ${lv.title} · ${stripMathDelimiters(lv.subtitle)}${best ? `（最佳 ${best} 步）` : ''}`}
                        >
                          <span className="tabular-nums">L{lv.index}</span>
                          {!isCompact && (
                            <span className="hidden font-sans lg:inline">
                              <MathText text={lv.subtitle.split('（')[0]} />
                            </span>
                          )}
                          {done && (
                            <span className="text-[var(--success)]" aria-label="已通关">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dual Complexity Gauge */}
        <div
          className={[
            'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs',
            isSolved
              ? 'border-[var(--success)]/45 bg-[var(--success-soft)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70',
          ].join(' ')}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
            <span className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                预处理
              </span>
              <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                <KatexInline tex={formatComplexityTex(complexity.precomp)} />
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                单次查询
              </span>
              <span
                className={[
                  'rounded px-1.5 py-0.5 text-[11px] font-semibold',
                  isSolved
                    ? 'bg-[var(--success)]/20 text-[var(--success)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--accent)]',
                ].join(' ')}
              >
                <KatexInline tex={formatComplexityTex(complexity.query)} />
              </span>
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              目标：<KatexInline tex={formatComplexityTex(currentLevel.targetComplexity.precomp)} /> / <KatexInline tex={formatComplexityTex(currentLevel.targetComplexity.query)} />
            </span>
          </div>

          {!isCompact && (
            <button
              type="button"
              onClick={() => setShowOracleDetails((v) => !v)}
              className="cursor-pointer font-mono text-[11px] text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
            >
              {showOracleDetails ? '收起样本值 ▲' : '查看 6 样本 Oracle ▼'}
            </button>
          )}
        </div>

        {/* Expandable 6-sample Oracle Table */}
        {!isCompact &&
          showOracleDetails &&
          ((isModularMode && initialOraclePairs && currentOraclePairs) ||
            (!isModularMode && initialOracleValues && currentOracleValues)) && (
            <div className="space-y-2 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
              {isModularMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                  <span>双质数模对拍（指数严格精确整数求值）</span>
                  <span className="rounded border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary-soft)] px-1.5 py-0.5 text-[var(--accent-secondary)]">
                    Dual-Prime: 10⁹+7 / 998244353
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums sm:grid-cols-3 lg:grid-cols-6">
                {ORACLE_SAMPLES.map((s, idx) => {
                  const kSuffix =
                    currentLevel.extraParams?.K !== undefined
                      ? `,K=${currentLevel.extraParams.K}`
                      : '';
                  if (isModularMode && initialOraclePairs && currentOraclePairs) {
                    const [a1, a2] = initialOraclePairs[idx];
                    const [b1, b2] = currentOraclePairs[idx];
                    const ok = a1 === b1 && a2 === b2;
                    return (
                      <div
                        key={`${s.N}-${s.M}`}
                        className={[
                          'rounded-lg border px-2.5 py-1.5',
                          ok
                            ? 'border-[var(--success)]/30 bg-[var(--success-soft)]/40'
                            : 'border-[var(--signal)]/40 bg-[var(--signal-soft)]',
                        ].join(' ')}
                      >
                        <div className="text-[10px] text-[var(--text-muted)]">
                          ({s.N},{s.M}{kSuffix})
                        </div>
                        <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                          <span className="text-[var(--text-muted)]">10⁹+7: </span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {b1.toString()}
                          </span>
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          <span className="text-[var(--text-muted)]">998244353: </span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {b2.toString()}
                          </span>
                        </div>
                        {!ok && (
                          <div className="mt-0.5 text-[10px] text-[var(--signal)]">
                            期望 ({a1.toString()}, {a2.toString()})
                          </div>
                        )}
                      </div>
                    );
                  }
                  const a = initialOracleValues![idx];
                  const b = currentOracleValues![idx];
                  const ok = a === b;
                  return (
                    <div
                      key={`${s.N}-${s.M}`}
                      className={[
                        'rounded-lg border px-2.5 py-1.5',
                        ok
                          ? 'border-[var(--success)]/30 bg-[var(--success-soft)]/40'
                          : 'border-[var(--signal)]/40 bg-[var(--signal-soft)]',
                      ].join(' ')}
                    >
                      <div className="text-[10px] text-[var(--text-muted)]">
                        ({s.N},{s.M}{kSuffix})
                      </div>
                      <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                        {b.toString()}
                      </div>
                      {!ok && (
                        <div className="text-[10px] text-[var(--signal)]">
                          期望 {a.toString()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        {/* Solved Victory Banner */}
        {isSolved && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--success)]/45 bg-[var(--success-soft)] px-4 py-3 text-sm">
            <div>
              <div className="font-semibold text-[var(--success)]">
                推演完成！已达成目标复杂度 (<KatexInline tex={formatComplexityTex(complexity.precomp)} />, <KatexInline tex={formatComplexityTex(complexity.query)} />)
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                共使用 {stepCount} 步，且全程通过 6 样本{isModularMode ? '双质数模' : '精确数值'} Oracle 校验。
                {currentLevel.id === 'gcd-sum' && ' 你也可以重置后尝试另一条独立路径（欧拉反演 / 莫反+换元）！'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!isCompact && (
                <button
                  type="button"
                  onClick={() => setShowRecap((v) => !v)}
                  className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] motion-reduce:transition-none"
                >
                  {showRecap ? '收起推导复盘 & C++ 蓝图' : '展开推导复盘 & C++ 蓝图'}
                </button>
              )}
              {levelIndex < MOBIUS_LEVELS.length - 1 && (
                <button
                  type="button"
                  onClick={() => handleSelectLevel(levelIndex + 1)}
                  className="kinetic-btn cursor-pointer rounded-lg border border-[var(--success)]/60 bg-[var(--success)]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[var(--success)] hover:bg-[var(--success)]/25 motion-reduce:transition-none"
                >
                  下一关 →
                </button>
              )}
            </div>
          </div>
        )}

        {/* Formula Action Toolbar (pinned right above the formula canvas) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] tabular-nums">
                FORMULA WORKSPACE · 第 {stepCount} 步
              </span>
              {currentLevel.relatedNoteSlug && (
                <a
                  href={`/notes/${currentLevel.relatedNoteSlug}/`}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--accent)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                >
                  原题笔记 ↗
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={isSolved}
                aria-pressed={hintStage > 0}
                className={[
                  'kinetic-btn cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none',
                  hintStage > 0
                    ? 'border-[var(--warning)] bg-[var(--warning)]/15 font-semibold text-[var(--warning)]'
                    : 'border-[var(--warning)]/45 bg-[var(--bg-canvas)] text-[var(--warning)] hover:border-[var(--warning)] hover:bg-[var(--warning)]/10',
                ].join(' ')}
                title={isCompact ? '智能提示下一步' : '智能提示下一步 (快捷键 H)'}
              >
                {hintStage === 0 ? '💡 提示' : hintStage === 1 ? '💡 看战术' : '收起提示'}
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                title="撤销 (Ctrl/Cmd+Z)"
              >
                ↶ 撤销
              </button>
              {!isCompact && (
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={historyIndex >= history.length - 1}
                  className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                  title="重做 (Ctrl/Cmd+Shift+Z)"
                >
                  ↷ 重做
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--signal)]/50 hover:text-[var(--signal)] motion-reduce:transition-none"
                title="重置当前关卡到初始表达式"
              >
                重置
              </button>
              {!isCompact && (
                <button
                  type="button"
                  onClick={() => setShowRecap((v) => !v)}
                  className={[
                    'kinetic-btn cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors motion-reduce:transition-none',
                    showRecap
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]',
                  ].join(' ')}
                >
                  复盘 &amp; C++
                </button>
              )}
            </div>
          </div>

          {/* Scheme A Semantic Formula Tree */}
          <SemanticFormula
            root={currentAst}
            selectedId={selectedId}
            secondaryId={secondaryId}
            hintedId={hintStage > 0 && activeHint ? activeHint.nodeId : null}
            hoveredId={hoveredId}
            onSelect={handleNodeSelect}
            onHover={setHoveredId}
            onClearSelection={() => {
              setSelectedId(null);
              setSecondaryId(null);
            }}
            compact={isCompact}
          />

          {/* Real-time Smart Hint Banner (Stage 1: highlight node / Stage 2: reveal tactic & quick apply) */}
          {hintStage > 0 && activeHint && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[var(--warning)]/55 bg-[var(--warning)]/10 px-3.5 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="shrink-0 rounded border border-[var(--warning)]/50 bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--warning)] tabular-nums">
                    提示 {hintStage}/2
                  </span>
                  <span className="text-[var(--text-primary)]">
                    建议关注：<MathText text={activeHint.targetLabel} />
                  </span>
                  <span className="rounded bg-[var(--bg-canvas)]/70 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                    预计约 {activeHint.remainingSteps} 步达标
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {hintStage === 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(activeHint.nodeId);
                          setSecondaryId(null);
                        }}
                        className="kinetic-btn cursor-pointer rounded-md border border-[var(--warning)]/50 bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-primary)] hover:border-[var(--warning)] hover:text-[var(--warning)]"
                      >
                        选中该项
                      </button>
                      <button
                        type="button"
                        onClick={handleRequestHint}
                        className="kinetic-btn cursor-pointer rounded-md border border-[var(--warning)] bg-[var(--warning)]/20 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--warning)] hover:bg-[var(--warning)]/30"
                      >
                        揭示具体战术 (2/2)
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleExecuteHint}
                      className="kinetic-btn cursor-pointer rounded-md border border-[var(--warning)] bg-[var(--warning)]/20 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--warning)] hover:bg-[var(--warning)]/30"
                    >
                      执行这一步 →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearHint}
                    className="cursor-pointer rounded-md px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    aria-label="关闭提示"
                  >
                    关闭 ×
                  </button>
                </div>
              </div>

              {hintStage === 1 ? (
                <p className="mt-1.5 text-[var(--text-secondary)]">
                  思路方向：<MathText text={activeHint.reason} />
                </p>
              ) : (
                hintMeta && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[var(--text-primary)]">
                      <span className="font-semibold text-[var(--warning)]">
                        ★ 推荐战术：<MathText text={hintMeta.title} />
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        <MathText text={hintMeta.what} />
                      </span>
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-[var(--warning)]/30 bg-[var(--bg-canvas)]/85 px-2.5 py-1.5 text-[var(--text-primary)]">
                      <div className="inline-flex flex-wrap items-center gap-2 text-[12.5px]">
                        <KatexInline tex={hintMeta.beforeLatex} />
                        <span className="font-mono text-[10px] text-[var(--warning)]">⟶</span>
                        <KatexInline tex={hintMeta.afterLatex} />
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>

        {/* Synced Parent-Chain Breadcrumb Selector */}
        <AstBreadcrumb
          root={currentAst}
          selectedId={selectedId}
          secondaryId={secondaryId}
          onSelect={handleBreadcrumbSelect}
          onHover={setHoveredId}
        />

        {/* Status / Complexity Note & Tactic Feedback */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={feedback?.kind === 'err' ? 'text-[var(--signal)]' : 'text-[var(--text-secondary)]'}>
            <MathText text={feedback ? feedback.text : complexity.explanation} />
          </span>
          {currentLevel.extraParams?.K !== undefined && (
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              Oracle 采样参数 K={currentLevel.extraParams.K}
            </span>
          )}
        </div>

        {/* Contextual Available Tactic Cards (shown strictly for the selected node) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {selection
                ? `当前选中项可用战术 (${applicableTactics.length})`
                : '可用战术（等待选中公式项）'}
            </span>
            {!isCompact && (
              <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <span>点击空白处或按 ESC 取消选中 · Shift+点击双选相邻 <KatexInline tex={'\\sum'} /></span>
                <button
                  type="button"
                  onClick={() => setShowTacticGuide((v) => !v)}
                  className="cursor-pointer font-mono text-[11px] text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  {showTacticGuide ? '收起速查 ▲' : `全部 ${ALL_TACTIC_GUIDE.length} 张战术速查 ▼`}
                </button>
              </div>
            )}
          </div>

          {!selection ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/55 px-4 py-4 text-xs text-[var(--text-secondary)]">
              <div className="space-y-1">
                <p className="font-medium text-[var(--text-primary)]">
                  请先点击上方公式中的任意一项
                </p>
                <p className="text-[var(--text-muted)]">
                  选中 <KatexInline tex={'\\sum'} /> 求和号、函数因子（如 <KatexInline tex={'\\gcd(i,j)'} />、<KatexInline tex={'d(ij)'} />）或指示括号 <KatexInline tex={'[\\gcd(i,j)=1]'} /> 后，此处会仅展示该项当前可用的变形战术与 KaTeX 推导说明。
                </p>
              </div>
            </div>
          ) : applicableTactics.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 px-4 py-3.5 text-xs text-[var(--text-muted)]">
              当前选中项暂时没有直接可用的战术。你可以继续点击其内部的函数/指示括号，或在上方 <span className="font-mono text-[var(--text-secondary)]">AST</span> 路径中切换到外层 <KatexInline tex={'\\sum'} />。
            </div>
          ) : isCompact ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {applicableTactics.map((tactic) => {
                  const meta = getContextualTacticMeta(tactic.id, currentAst, selection);
                  const isRecommended =
                    hintStage === 2 &&
                    activeHint !== null &&
                    selection.nodeId === activeHint.nodeId &&
                    tactic.id === activeHint.tacticId;
                  return (
                    <button
                      key={tactic.id}
                      type="button"
                      onClick={() => handleApplyTactic(tactic.id)}
                      title={`${stripMathDelimiters(meta.what)}\n${stripMathDelimiters(meta.why)}`}
                      className={[
                        'kinetic-btn cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-all motion-reduce:transition-none',
                        isRecommended
                          ? 'border-[var(--warning)] bg-[var(--warning)]/18 text-[var(--warning)] shadow-[0_0_0_1px_var(--warning)]'
                          : 'border-[var(--accent)]/55 bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)]',
                      ].join(' ')}
                    >
                      {isRecommended && <span className="mr-1">★</span>}
                      <MathText text={meta.title} />
                    </button>
                  );
                })}
              </div>
              <div className="space-y-1.5">
                {applicableTactics.map((tactic) => {
                  const meta = getContextualTacticMeta(tactic.id, currentAst, selection);
                  const isRecommended =
                    hintStage === 2 &&
                    activeHint !== null &&
                    selection.nodeId === activeHint.nodeId &&
                    tactic.id === activeHint.tacticId;
                  return (
                    <div
                      key={`${tactic.id}-preview`}
                      className={[
                        'overflow-x-auto rounded-lg border px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]',
                        isRecommended
                          ? 'border-[var(--warning)]/65 bg-[var(--warning)]/10'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70',
                      ].join(' ')}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[var(--text-primary)]">
                        <span className={isRecommended ? 'font-semibold text-[var(--warning)]' : 'font-semibold text-[var(--accent)]'}>
                          {isRecommended && '★ 推荐 · '}
                          <MathText text={meta.title} />：
                        </span>
                        <KatexInline tex={meta.beforeLatex} className="text-[12px]" />
                        <span className="text-[var(--text-muted)]">⟶</span>
                        <KatexInline tex={meta.afterLatex} className="text-[12px]" />
                      </div>
                      <p className="mt-0.5 text-[var(--text-muted)]">
                        <MathText text={meta.what} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              className={[
                'grid gap-3',
                applicableTactics.length === 1 ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2',
              ].join(' ')}
            >
              {applicableTactics.map((tactic) => {
                const meta = getContextualTacticMeta(tactic.id, currentAst, selection);
                const isRecommended =
                  hintStage === 2 &&
                  activeHint !== null &&
                  selection.nodeId === activeHint.nodeId &&
                  tactic.id === activeHint.tacticId;
                return (
                  <button
                    key={tactic.id}
                    type="button"
                    onClick={() => handleApplyTactic(tactic.id)}
                    className={[
                      'kinetic-btn group flex cursor-pointer flex-col items-stretch rounded-xl border p-4 text-left transition-all motion-reduce:transition-none',
                      isRecommended
                        ? 'border-[var(--warning)] bg-[var(--warning)]/10 shadow-[0_0_0_1px_var(--warning)] hover:bg-[var(--warning)]/15'
                        : 'border-[var(--accent)]/45 bg-[var(--bg-surface-elevated)]/75 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/70 hover:shadow-[0_0_0_1px_var(--accent-soft)]',
                    ].join(' ')}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                          <MathText text={meta.title} />
                        </span>
                        <span className="rounded-md border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent)]">
                          {meta.category}
                        </span>
                        {isRecommended && (
                          <span className="rounded-md border border-[var(--warning)]/60 bg-[var(--warning)]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--warning)]">
                            ★ 推荐下一步
                          </span>
                        )}
                      </div>
                      <span
                        className={[
                          'font-mono text-[11px] font-medium opacity-80 group-hover:opacity-100',
                          isRecommended ? 'text-[var(--warning)]' : 'text-[var(--accent)]',
                        ].join(' ')}
                      >
                        点击执行 ↵
                      </span>
                    </div>

                    {/* Rendered KaTeX before -> after transformation */}
                    <div className="mt-2.5 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-3 py-2.5 text-[var(--text-primary)]">
                      <div className="inline-flex min-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-sm sm:text-[15px]">
                        <KatexInline tex={meta.beforeLatex} />
                        <span className="font-mono text-xs text-[var(--accent)]" aria-hidden="true">
                          ⟶
                        </span>
                        <KatexInline tex={meta.afterLatex} />
                      </div>
                    </div>

                    {/* Two-part teaching explanation */}
                    <div className="mt-2.5 space-y-1 text-xs leading-relaxed">
                      <p className="text-[var(--text-secondary)]">
                        <span className="mr-1.5 rounded bg-[var(--bg-canvas)] px-1 py-0.5 font-mono text-[10px] font-medium text-[var(--text-primary)]">
                          变形
                        </span>
                        <MathText text={meta.what} />
                      </p>
                      <p className="text-[var(--text-muted)]">
                        <span className="mr-1.5 rounded bg-[var(--bg-canvas)] px-1 py-0.5 font-mono text-[10px] font-medium text-[var(--accent)]">
                          作用
                        </span>
                        <MathText text={meta.why} />
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Optional Read-only Reference Guide for all 15 tactics */}
          {!isCompact && showTacticGuide && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  战术速查图鉴（只读参考，点击上方公式项即可调用）
                </span>
                <button
                  type="button"
                  onClick={() => setShowTacticGuide(false)}
                  className="cursor-pointer font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  关闭 ×
                </button>
              </div>
              <div className="grid gap-2.5 md:grid-cols-2">
                {ALL_TACTIC_GUIDE.map((meta) => (
                  <div
                    key={meta.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        <MathText text={meta.title} />
                      </span>
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                        {meta.category}
                      </span>
                    </div>
                    <div className="mt-1.5 overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2.5 py-1.5 text-[12px] text-[var(--text-primary)]">
                      <div className="inline-flex flex-wrap items-center gap-1.5">
                        <KatexInline tex={meta.beforeLatex} />
                        <span className="font-mono text-[10px] text-[var(--accent)]">⟶</span>
                        <KatexInline tex={meta.afterLatex} />
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                      <MathText text={meta.what} />
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Progressive Hints & Step Log (Full Mode) */}
        {!isCompact && (
          <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
            {/* Hints */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  全局思路大纲 ({unlockedHints}/{currentLevel.hints.length})
                </span>
                {unlockedHints < currentLevel.hints.length && (
                  <button
                    type="button"
                    onClick={() => setUnlockedHints((n) => Math.min(currentLevel.hints.length, n + 1))}
                    className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--accent)] hover:border-[var(--accent)]"
                  >
                    下一条提示
                  </button>
                )}
              </div>
              {unlockedHints === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  需要思路时可逐条解锁提示，避免直接剧透整条路径。
                </p>
              ) : (
                <ol className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {currentLevel.hints.slice(0, unlockedHints).map((h, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono text-[10px] text-[var(--accent)] tabular-nums">
                        H{idx + 1}
                      </span>
                      <MathText text={h} />
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Step History */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  推导日志 ({history.length - 1} 步)
                </span>
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className="cursor-pointer font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showHistory ? '折叠 ▲' : '展开 ▼'}
                </button>
              </div>
              {showHistory ? (
                <ol className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
                  {history.map((item, idx) => (
                    <li
                      key={idx}
                      className={[
                        'flex gap-2 rounded px-1.5 py-0.5',
                        idx === historyIndex
                          ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-muted)]',
                      ].join(' ')}
                    >
                      <span className="shrink-0 font-mono text-[10px] tabular-nums">
                        #{idx}
                      </span>
                      <MathText text={item.note} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 truncate text-xs text-[var(--text-secondary)]">
                  当前：#{historyIndex} <MathText text={currentEntry.note} />
                </p>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Proof Recap & C++20 Blueprint Drawer */}
        {!isCompact && (
          <RecapDrawer
            open={showRecap}
            onToggle={() => setShowRecap((v) => !v)}
            history={activeHistory}
            currentAst={currentAst}
            level={currentLevel}
            isSolved={isSolved}
          />
        )}
      </div>
    </NtCardFrame>
  );
}
