import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearCurtain,
  createInitialGame,
  DEFAULT_STATS,
  defaultCutsForScale,
  forfeitAtCorridor,
  formatSubscript,
  getAvailableEndRewindNodes,
  getEarlierRewindNodes,
  getRemainingResources,
  maxCutsForScale,
  recordGameStats,
  shuffleNemoDraft,
  submitAllenSegment,
  submitNemoHotseat,
  toggleAllenDraftSlot,
  toggleNemoDraftSlot,
  triggerRewind,
  validateConfig,
  type GameConfig,
  type GameMode,
  type GameScale,
  type GameState,
  type SundialStats,
} from './engine';

export interface EightfoldSundialGameProps {
  mode?: 'full' | 'compact';
  storageKey?: string;
}

const MODE_OPTIONS: ReadonlyArray<{ value: GameMode; title: string; desc: string }> = [
  {
    value: 'ai-psych',
    title: '人机对战 · 狡黠 AI',
    desc: '本地博弈论引擎 + 习惯反制与心理干扰台词',
  },
  {
    value: 'ai-nash',
    title: '人机对战 · 理性 AI',
    desc: '纯零和博弈混合策略纳什均衡，冷酷无偏',
  },
  {
    value: 'hotseat',
    title: '双人同屏热座（防守方 vs 进攻方）',
    desc: '轮流操作，自动弹出防偷窥屏风交接页',
  },
];

const SCALE_OPTIONS: ReadonlyArray<{ value: GameScale; title: string; desc: string }> = [
  {
    value: 8,
    title: '8 锁标准版（经典对局）',
    desc: '5S+3P vs 5O+3A，最多可选 2 个中间控制室（三级嵌套回溯）',
  },
  {
    value: 6,
    title: '6 锁快棋入门版（5 分钟一局）',
    desc: '4S+2P vs 4O+2A，最多可选 1 个中间控制室（两级嵌套回溯）',
  },
];

function loadStats(storageKey: string): SundialStats {
  if (typeof window === 'undefined') return DEFAULT_STATS;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<SundialStats>;
    return {
      totalGames: typeof parsed.totalGames === 'number' ? parsed.totalGames : 0,
      allenWins: typeof parsed.allenWins === 'number' ? parsed.allenWins : 0,
      nemoWins: typeof parsed.nemoWins === 'number' ? parsed.nemoWins : 0,
      bestAllenTimelines:
        parsed.bestAllenTimelines && typeof parsed.bestAllenTimelines === 'object'
          ? parsed.bestAllenTimelines
          : {},
    };
  } catch {
    return DEFAULT_STATS;
  }
}

function NemoHologram({ darkCorridor }: { darkCorridor: boolean }) {
  return (
    <svg
      className={[
        'h-[72px] w-[56px] shrink-0 motion-reduce:animate-none',
        darkCorridor ? 'text-emerald-300/90' : 'text-[var(--accent)]',
      ].join(' ')}
      viewBox="0 0 80 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="对手全息影像"
      style={{ opacity: 0.92 }}
    >
      <circle cx="40" cy="24" r="13" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.09" />
      <path d="M27 22 C20 34, 19 46, 23 56" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />
      <path d="M53 22 C60 34, 61 46, 57 56" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />
      <polygon points="40,39 22,74 58,74" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.06" />
      <polygon points="40,48 16,92 64,92" stroke="currentColor" strokeWidth="1.3" fill="currentColor" fillOpacity="0.05" />
      <path d="M26 52 Q40 60 54 52" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
      <line x1="12" y1="98" x2="68" y2="98" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
    </svg>
  );
}

export default function EightfoldSundialGame({
  mode = 'full',
  storageKey = 'blog_lab_v1:eightfold-sundial',
}: EightfoldSundialGameProps) {
  const isCompact = mode === 'compact';
  const [config, setConfig] = useState<GameConfig>({
    mode: 'ai-psych',
    scale: 8,
    cuts: [2, 4],
  });
  const [configError, setConfigError] = useState<string | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [scratchpad, setScratchpad] = useState<string>('');
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [stats, setStats] = useState<SundialStats>(DEFAULT_STATS);
  const recordedGameRef = useRef<boolean>(false);

  useEffect(() => {
    setStats(loadStats(storageKey));
  }, [storageKey]);

  const persistStats = useCallback(
    (next: SundialStats) => {
      setStats(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota or private mode errors
      }
    },
    [storageKey]
  );

  // Record outcome once each time a match finishes
  useEffect(() => {
    if (!game || game.phase !== 'finished') {
      recordedGameRef.current = false;
      return;
    }
    if (recordedGameRef.current) return;
    recordedGameRef.current = true;
    persistStats(recordGameStats(stats, game));
  }, [game, stats, persistStats]);

  // ESC closes rules modal
  useEffect(() => {
    if (!rulesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRulesOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rulesOpen]);

  const handleScaleChange = (scale: GameScale) => {
    setConfig((prev) => ({ ...prev, scale, cuts: defaultCutsForScale(scale) }));
    setConfigError(null);
  };

  const handleCutToggle = (pos: number) => {
    const maxCuts = maxCutsForScale(config.scale);
    setConfig((prev) => {
      if (prev.cuts.includes(pos)) {
        return { ...prev, cuts: prev.cuts.filter((x) => x !== pos) };
      }
      const next = [...prev.cuts];
      if (next.length >= maxCuts) next.shift();
      next.push(pos);
      next.sort((a, b) => a - b);
      return { ...prev, cuts: next };
    });
    setConfigError(null);
  };

  const handleStart = () => {
    const check = validateConfig(config);
    if (!check.ok) {
      setConfigError(check.error ?? '请检查控制室切分位置。');
      return;
    }
    setConfigError(null);
    recordedGameRef.current = false;
    setGame(createInitialGame(config));
  };

  const handleRestartToSetup = () => {
    setGame(null);
    recordedGameRef.current = false;
  };

  const rem = useMemo(() => (game ? getRemainingResources(game) : null), [game]);
  const earlierRewindNodes = useMemo(() => (game ? getEarlierRewindNodes(game) : []), [game]);
  const endRewindNodes = useMemo(() => (game ? getAvailableEndRewindNodes(game) : []), [game]);
  const isCorridorDark = game?.phase === 'corridor-end' && !game.pendingCurtain;

  const curNode = game ? game.nodes[game.segIndex] : 0;
  const bestForScale = stats.bestAllenTimelines[config.scale];
  const maxCuts = maxCutsForScale(config.scale);
  const splitLengths = useMemo(() => {
    const pts = [0, ...[...config.cuts].sort((a, b) => a - b), config.scale];
    const lens: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) lens.push(pts[i + 1] - pts[i]);
    return lens;
  }, [config.cuts, config.scale]);

  return (
    <div
      className={[
        'w-full rounded-2xl border transition-colors duration-200 motion-reduce:transition-none',
        isCompact ? 'max-w-2xl p-4' : 'max-w-5xl p-4 sm:p-6',
        isCorridorDark
          ? 'border-emerald-500/40 bg-[#0d1016] text-slate-100'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
      ].join(' ')}
    >
      {/* Instrument Header */}
      <header
        className={[
          'mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-3.5',
          isCorridorDark ? 'border-slate-700/80' : 'border-[var(--border-subtle)]',
        ].join(' ')}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-lg font-bold tracking-[0.06em] sm:text-xl">八重日晷 · 试炼场</h2>
            <span
              className={[
                'font-mono text-[11px] uppercase tracking-[0.08em]',
                isCorridorDark ? 'text-slate-400' : 'text-[var(--text-muted)]',
              ].join(' ')}
            >
              ZERO-SUM // LOCK &amp; KEY DUEL
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
          {stats.totalGames > 0 && (
            <span
              className={[
                'rounded-md border px-2 py-1',
                isCorridorDark
                  ? 'border-slate-700 bg-slate-900/80 text-slate-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
              ].join(' ')}
              title="本地保存的历史战绩"
            >
              战绩 {stats.allenWins}胜 / {stats.totalGames}局
              {bestForScale !== undefined ? ` · 最佳 T${bestForScale}` : ''}
            </span>
          )}
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className={[
              'kinetic-btn cursor-pointer rounded-lg border px-2.5 py-1 transition-colors motion-reduce:transition-none',
              isCorridorDark
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            规则说明
          </button>
          {game && (
            <button
              type="button"
              onClick={handleRestartToSetup}
              className={[
                'kinetic-btn cursor-pointer rounded-lg border px-2.5 py-1 transition-colors motion-reduce:transition-none',
                isCorridorDark
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-rose-400/70 hover:text-rose-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--signal)]/50 hover:text-[var(--signal)]',
              ].join(' ')}
            >
              重新开局
            </button>
          )}
        </div>
      </header>

      {/* 1. Setup Screen */}
      {!game && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            <span>开局配置 // TRIAL CONFIGURATION</span>
            <span>明牌双能力规则</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Mode */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4">
              <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">1. 对战模式</h3>
              <div className="space-y-2">
                {MODE_OPTIONS.map((opt) => {
                  const selected = config.mode === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={[
                        'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors motion-reduce:transition-none',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)]',
                      ].join(' ')}
                    >
                      <input
                        type="radio"
                        name="sundial-mode"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setConfig((prev) => ({ ...prev, mode: opt.value }))}
                        className="mt-1 accent-[var(--accent)]"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold text-[var(--text-primary)]">{opt.title}</span>
                        <span className="mt-0.5 block text-xs text-[var(--text-muted)]">{opt.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Scale */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4">
              <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">2. 规则规模</h3>
              <div className="space-y-2">
                {SCALE_OPTIONS.map((opt) => {
                  const selected = config.scale === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={[
                        'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors motion-reduce:transition-none',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)]',
                      ].join(' ')}
                    >
                      <input
                        type="radio"
                        name="sundial-scale"
                        value={opt.value}
                        checked={selected}
                        onChange={() => handleScaleChange(opt.value)}
                        className="mt-1 accent-[var(--accent)]"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold text-[var(--text-primary)]">{opt.title}</span>
                        <span className="mt-0.5 block text-xs text-[var(--text-muted)]">{opt.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Cut Selector */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              3. 控制室切分位置（点击选中或取消）
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              最多可选 {maxCuts} 个中间控制室（可只选 1 个或不选）· 当前已选{' '}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {config.cuts.length}/{maxCuts}
              </span>{' '}
              · 切分：
              <span className="font-mono text-[var(--text-primary)]">
                {splitLengths.join(' / ')}
              </span>
              {config.cuts.length === 0 && '（直通终点）'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-xs">
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[var(--text-muted)]">
                C₀ (固定)
              </span>
              {Array.from({ length: config.scale - 1 }, (_, i) => i + 1).map((pos) => {
                const active = config.cuts.includes(pos);
                return (
                  <span key={pos} className="inline-flex items-center gap-1.5">
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[var(--text-secondary)]">
                      锁{pos}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCutToggle(pos)}
                      aria-pressed={active}
                      className={[
                        'kinetic-btn cursor-pointer rounded-md border px-2.5 py-1 font-semibold transition-colors motion-reduce:transition-none',
                        active
                          ? 'border-[var(--success)] bg-[var(--success)] text-white'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]',
                      ].join(' ')}
                    >
                      C{formatSubscript(pos)}
                    </button>
                  </span>
                );
              })}
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[var(--text-secondary)]">
                锁{config.scale}
              </span>
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[var(--text-muted)]">
                C{formatSubscript(config.scale)} (终点)
              </span>
            </div>
            {configError && <p className="mt-2 text-xs text-[var(--signal)]">{configError}</p>}
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={handleStart}
              className="kinetic-btn cursor-pointer rounded-xl border border-[var(--accent)] bg-[var(--accent)] px-8 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 motion-reduce:transition-none"
            >
              迈入试炼场
            </button>
          </div>
        </section>
      )}

      {/* 2. Hotseat Privacy Curtain */}
      {game && game.pendingCurtain && (
        <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-6 py-12 text-center">
          <div className="mb-2 font-mono text-xs uppercase tracking-[0.12em] text-[var(--text-muted)]">
            // PRIVACY BARRIER //
          </div>
          <h3 className="text-xl font-bold tracking-wide text-[var(--text-primary)]">
            {game.pendingCurtain.title}
          </h3>
          <p className="mx-auto mt-2.5 max-w-md text-sm text-[var(--text-secondary)]">
            {game.pendingCurtain.desc}
          </p>
          <button
            type="button"
            onClick={() => setGame((prev) => (prev ? clearCurtain(prev) : null))}
            className="kinetic-btn mt-6 cursor-pointer rounded-xl border border-[var(--accent)] bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 motion-reduce:transition-none"
          >
            我已就位，继续
          </button>
        </section>
      )}

      {/* 3. Active Game Arena */}
      {game && !game.pendingCurtain && game.phase !== 'finished' && rem && (
        <section className="space-y-4">
          {/* Top Progress Track */}
          <div
            className={[
              'rounded-xl border px-4 py-3',
              isCorridorDark
                ? 'border-slate-700/80 bg-slate-900/75'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70',
            ].join(' ')}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
              <span className={isCorridorDark ? 'font-semibold text-slate-200' : 'font-semibold text-[var(--text-primary)]'}>
                时间线 #{game.timeline} · 当前节点 C{formatSubscript(curNode)}
              </span>
              <span className={isCorridorDark ? 'text-slate-400' : 'text-[var(--text-secondary)]'}>
                防守方剩余锁：{rem.remS}S + {rem.remP}P
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {Array.from({ length: game.totalLocks + 1 }, (_, pos) => {
                const isNode = game.nodes.includes(pos);
                const isEnd = pos === game.totalLocks;
                const isAvail = Boolean(game.rewindAvail[pos]);
                const isCurrent = pos === curNode;
                const placed = pos < game.totalLocks ? game.placedLocks[pos] : undefined;

                return (
                  <span key={pos} className="inline-flex shrink-0 items-center gap-1.5">
                    {isNode && (
                      <div
                        className={[
                          'min-w-[60px] rounded-lg border px-2 py-1.5 text-center font-mono text-xs',
                          isEnd
                            ? isCorridorDark
                              ? 'border-slate-500 bg-slate-800 text-slate-100'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : isAvail
                              ? isCorridorDark
                                ? 'border-emerald-400/70 bg-emerald-950/70 text-emerald-300'
                                : 'border-[var(--success)]/60 bg-[var(--success-soft)] text-[var(--success)]'
                              : isCorridorDark
                                ? 'border-dashed border-slate-700 bg-slate-950/60 text-slate-500'
                                : 'border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                          isCurrent
                            ? isCorridorDark
                              ? 'ring-2 ring-slate-200 ring-offset-1 ring-offset-[#0d1016]'
                              : 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-canvas)]'
                            : '',
                        ].join(' ')}
                      >
                        <div className="font-bold">C{formatSubscript(pos)}</div>
                        <div className="mt-0.5 text-[10px] leading-none">
                          {isEnd ? '终点' : isAvail ? '绿灯可回' : '已用'}
                        </div>
                      </div>
                    )}

                    {pos < game.totalLocks && (
                      <div
                        className={[
                          'flex h-[44px] min-w-[36px] flex-col items-center justify-center rounded-md border font-mono text-xs font-bold',
                          placed === 'P'
                            ? isCorridorDark
                              ? 'border-rose-500/60 bg-rose-950/60 text-rose-300'
                              : 'border-[var(--signal)]/50 bg-[var(--signal-soft)] text-[var(--signal)]'
                            : placed === 'S'
                              ? isCorridorDark
                                ? 'border-slate-600 bg-slate-800/80 text-slate-100'
                                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                              : isCorridorDark
                                ? 'border-slate-800 bg-slate-900/50 text-slate-500'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[var(--text-muted)]',
                        ].join(' ')}
                      >
                        <span>{placed ?? '?'}</span>
                        <span className="text-[9px] font-normal opacity-70">#{pos + 1}</span>
                      </div>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Two-Column Arena */}
          <div className="grid gap-4 lg:grid-cols-[1.3fr_0.75fr]">
            {/* Left Console */}
            <div
              className={[
                'rounded-xl border p-4 sm:p-5',
                isCorridorDark
                  ? 'border-slate-700/80 bg-[#12161f]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60',
              ].join(' ')}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.08em]">
                <span className={isCorridorDark ? 'text-slate-300' : 'text-[var(--text-muted)]'}>
                  {game.phase === 'nemo-place'
                    ? `屏风后排布密钥（C${formatSubscript(game.nemoArrangeNode)} 之后）`
                    : game.phase === 'allen-place'
                      ? `控制台布锁：第 ${game.nodes[game.segIndex] + 1} ~ ${game.nodes[game.segIndex + 1]} 道锁`
                      : `终点控制室 C${formatSubscript(game.totalLocks)} 暗道`}
                </span>
                <span className={isCorridorDark ? 'text-emerald-300/90' : 'text-[var(--text-muted)]'}>
                  {game.phase === 'nemo-place'
                    ? '进攻方 // ATTACKER'
                    : game.phase === 'allen-place'
                      ? '防守方 // DEFENDER'
                      : 'TIME REWIND // 1/4 GREEN'}
                </span>
              </div>

              {/* Nemo Hologram */}
              <div
                className={[
                  'mb-4 flex items-start gap-3.5 rounded-xl border p-3',
                  isCorridorDark
                    ? 'border-slate-700/80 bg-slate-950/60'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]',
                ].join(' ')}
              >
                <NemoHologram darkCorridor={Boolean(isCorridorDark)} />
                <div className="min-w-0 flex-1 text-sm">
                  <div
                    className={[
                      'mb-1 font-mono text-[10px] uppercase tracking-[0.1em]',
                      isCorridorDark ? 'text-slate-400' : 'text-[var(--text-muted)]',
                    ].join(' ')}
                  >
                    {game.mode === 'hotseat' ? 'SYSTEM // CONSOLE' : 'OPPONENT // AI'}
                  </div>
                  <p className={isCorridorDark ? 'leading-relaxed text-slate-200' : 'leading-relaxed text-[var(--text-primary)]'}>
                    {game.nemoText}
                  </p>
                </div>
              </div>

              {/* Console Diff Symbol Screen */}
              {game.lastSymbol !== null && game.phase !== 'nemo-place' && (
                <div
                  className={[
                    'mb-4 rounded-xl border px-4 py-4 text-center',
                    isCorridorDark
                      ? 'border-slate-700 bg-slate-950/80'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]',
                  ].join(' ')}
                >
                  <div
                    className={[
                      'font-mono text-[10px] uppercase tracking-[0.1em]',
                      isCorridorDark ? 'text-slate-400' : 'text-[var(--text-muted)]',
                    ].join(' ')}
                  >
                    CONSOLE // DIFF STATUS
                  </div>
                  <div
                    className={[
                      'my-1 font-mono text-5xl font-bold leading-none sm:text-6xl',
                      game.lastSymbol === '+'
                        ? 'text-[var(--success)]'
                        : game.lastSymbol === '0'
                          ? 'text-[var(--accent)]'
                          : isCorridorDark
                            ? 'text-rose-400'
                            : 'text-[var(--signal)]',
                    ].join(' ')}
                  >
                    {game.lastSymbol}
                  </div>
                  <div className={isCorridorDark ? 'text-xs text-slate-400' : 'text-xs text-[var(--text-muted)]'}>
                    {game.lastSymbol === '+'
                      ? '剩余锁数 > 剩余常规密钥数（防守方占优）'
                      : game.lastSymbol === '0'
                        ? '剩余锁数 = 剩余常规密钥数（消耗持平）'
                        : '剩余锁数 < 剩余常规密钥数（进攻方 A 钥已白吞 S 锁）'}
                  </div>
                </div>
              )}

              {/* Phase: Nemo Hotseat Placement (strictly NO Allen rewind buttons!) */}
              {game.phase === 'nemo-place' && (
                <div className="space-y-3">
                  <div className="flex justify-center">
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
                      待排密钥：{game.draftKeys.filter((c) => c === 'O').length}O +{' '}
                      {game.draftKeys.filter((c) => c === 'A').length}A（点击槽位调换 O/A 顺序）
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {game.draftKeys.map((val, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setGame((prev) => (prev ? toggleNemoDraftSlot(prev, idx) : null))}
                        className={[
                          'kinetic-btn flex h-16 w-14 cursor-pointer flex-col items-center justify-center rounded-xl border font-mono text-xl font-bold transition-colors motion-reduce:transition-none',
                          val === 'A'
                            ? 'border-[var(--signal)]/60 bg-[var(--signal-soft)] text-[var(--signal)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]',
                        ].join(' ')}
                      >
                        <span>{val}</span>
                        <span className="mt-0.5 text-[10px] font-normal text-[var(--text-muted)]">
                          钥#{game.nemoArrangeFromKeyIdx + idx + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setGame((prev) => (prev ? shuffleNemoDraft(prev) : null))}
                      className="kinetic-btn cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      随机洗牌
                    </button>
                    <button
                      type="button"
                      onClick={() => setGame((prev) => (prev ? submitNemoHotseat(prev) : null))}
                      className="kinetic-btn cursor-pointer rounded-xl border border-[var(--accent)] bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90"
                    >
                      锁定密钥顺序并交回防守方
                    </button>
                  </div>
                </div>
              )}

              {/* Phase: Allen Lock Placement */}
              {game.phase === 'allen-place' && (
                <div className="space-y-3">
                  {(() => {
                    const segStart = game.nodes[game.segIndex];
                    const useS = game.draftLocks.filter((c) => c === 'S').length;
                    const useP = game.draftLocks.filter((c) => c === 'P').length;
                    return (
                      <>
                        <div className="flex flex-wrap justify-center gap-2 font-mono text-xs tabular-nums">
                          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-secondary)]">
                            本段将消耗：{useS}S + {useP}P
                          </span>
                          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-secondary)]">
                            布防后余锁：{rem.remS - useS}S + {rem.remP - useP}P
                          </span>
                        </div>
                        <p className="text-center text-xs text-[var(--text-muted)]">
                          点击下方槽位在 S（普通锁）与 P（拦截锁）之间切换
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                          {game.draftLocks.map((val, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setGame((prev) => (prev ? toggleAllenDraftSlot(prev, idx) : null))}
                              className={[
                                'kinetic-btn flex h-16 w-14 cursor-pointer flex-col items-center justify-center rounded-xl border font-mono text-xl font-bold transition-colors motion-reduce:transition-none',
                                val === 'P'
                                  ? 'border-[var(--signal)]/60 bg-[var(--signal-soft)] text-[var(--signal)]'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]',
                              ].join(' ')}
                            >
                              <span>{val}</span>
                              <span className="mt-0.5 text-[10px] font-normal text-[var(--text-muted)]">
                                锁#{segStart + idx + 1}
                              </span>
                            </button>
                          ))}
                        </div>
                        <div className="flex justify-center pt-1">
                          <button
                            type="button"
                            onClick={() => setGame((prev) => (prev ? submitAllenSegment(prev) : null))}
                            className="kinetic-btn cursor-pointer rounded-xl border border-[var(--accent)] bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                          >
                            确认布防 {game.draftLocks.join('')} 并刷卡通过
                          </button>
                        </div>

                        {earlierRewindNodes.length > 0 && (
                          <div className="flex flex-wrap justify-center gap-2 border-t border-dashed border-[var(--border-subtle)] pt-3">
                            {[...earlierRewindNodes].reverse().map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setGame((prev) => (prev ? triggerRewind(prev, n) : null))}
                                className="kinetic-btn cursor-pointer rounded-lg border border-[var(--success)]/60 bg-[var(--success-soft)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--success)] hover:bg-[var(--success)] hover:text-white"
                              >
                                在 C{formatSubscript(curNode)} 提前回溯至 C{formatSubscript(n)}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Phase: Final Dark Corridor */}
              {game.phase === 'corridor-end' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 font-mono">
                    <div className="rounded-xl border border-emerald-400/70 bg-emerald-950/60 p-3.5 text-center text-emerald-300">
                      <div className="text-[11px] opacity-80">1/4 GREEN FLOOR</div>
                      <div className="mt-1 text-sm font-bold sm:text-base">发动时间回溯</div>
                    </div>
                    <div className="rounded-xl border border-rose-500/70 bg-rose-950/60 p-3.5 text-center text-rose-300">
                      <div className="text-[11px] opacity-80">3/4 RED FLOOR</div>
                      <div className="mt-1 text-sm font-bold sm:text-base">向过去发送信号</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2.5">
                    {[...endRewindNodes].reverse().map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGame((prev) => (prev ? triggerRewind(prev, n) : null))}
                        className="kinetic-btn cursor-pointer rounded-xl border border-emerald-400/80 bg-emerald-950/80 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500 hover:text-slate-950 sm:text-sm"
                      >
                        回溯至 C{formatSubscript(n)}（重排后 {game.totalLocks - n} 锁）
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setGame((prev) => (prev ? forfeitAtCorridor(prev) : null))}
                      className="kinetic-btn cursor-pointer rounded-xl border border-rose-500/80 bg-rose-950/80 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500 hover:text-white sm:text-sm"
                    >
                      {endRewindNodes.length > 0
                        ? '放弃回溯，走出控制室结算'
                        : '无可用锚点，走出控制室结算'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Sidebar: Scratchpad & Log */}
            <div className="space-y-4">
              <div
                className={[
                  'rounded-xl border p-4',
                  isCorridorDark
                    ? 'border-slate-700/80 bg-[#12161f]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60',
                ].join(' ')}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className={[
                      'font-mono text-[11px] uppercase tracking-[0.08em]',
                      isCorridorDark ? 'text-slate-400' : 'text-[var(--text-muted)]',
                    ].join(' ')}
                  >
                    空白画板 // SCRATCHPAD
                  </span>
                  <button
                    type="button"
                    onClick={() => setScratchpad('')}
                    className={[
                      'cursor-pointer rounded border px-2 py-0.5 font-mono text-[10px]',
                      isCorridorDark
                        ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                    ].join(' ')}
                  >
                    清空
                  </button>
                </div>
                <textarea
                  value={scratchpad}
                  onChange={(e) => setScratchpad(e.target.value)}
                  placeholder="拔卡思考区：可在此手记排查矩阵，如 OAOO / AOAO / SPPS / PSPS……"
                  className={[
                    'min-h-[120px] w-full resize-y rounded-lg border p-2.5 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/50',
                    isCorridorDark
                      ? 'border-slate-700 bg-slate-950/70 text-slate-200 placeholder:text-slate-600'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]',
                  ].join(' ')}
                />
              </div>

              <div
                className={[
                  'rounded-xl border p-4',
                  isCorridorDark
                    ? 'border-slate-700/80 bg-[#12161f]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60',
                ].join(' ')}
              >
                <div className="mb-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.08em]">
                  <span className={isCorridorDark ? 'text-slate-400' : 'text-[var(--text-muted)]'}>
                    试炼日志 // LOG
                  </span>
                  <span className={isCorridorDark ? 'text-slate-500' : 'text-[var(--text-muted)]'}>
                    {game.logs.length} 条
                  </span>
                </div>
                <div
                  className={[
                    'max-h-[260px] divide-y divide-dashed overflow-y-auto border-t pt-1.5 font-mono text-[11.5px] leading-relaxed',
                    isCorridorDark
                      ? 'divide-slate-800 border-slate-700 text-slate-300'
                      : 'divide-[var(--border-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)]',
                  ].join(' ')}
                >
                  {game.logs.map((entry, idx) => (
                    <div key={idx} className="py-1.5">
                      <span className={isCorridorDark ? 'mr-1.5 text-emerald-400' : 'mr-1.5 text-[var(--accent)]'}>
                        [T{entry.timeline}]
                      </span>
                      {entry.text}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. End & Full Timeline Replay */}
      {game && game.phase === 'finished' && (
        <section className="space-y-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-5 py-7 text-center">
            <div className="mb-2 font-mono text-xs uppercase tracking-[0.1em] text-[var(--text-muted)] tabular-nums">
              试炼结算 // VERDICT · 总耗时 {game.timeline} 条时间线
            </div>
            <h3
              className={[
                'text-2xl font-bold tracking-tight sm:text-3xl',
                game.winner === 'allen' ? 'text-[var(--success)]' : 'text-[var(--signal)]',
              ].join(' ')}
            >
              {game.winner === 'allen' ? '防守方获胜 · 守住防线' : '进攻方获胜 · 击穿防线'}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--text-secondary)]">
              {game.endSummary}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={handleRestartToSetup}
                className="kinetic-btn cursor-pointer rounded-xl border border-[var(--accent)] bg-[var(--accent)] px-6 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                再来一局
              </button>
            </div>
          </div>

          <div>
            <h4 className="mb-2.5 font-mono text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              完整时间线复盘账本（明牌验账）
            </h4>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead className="bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                  <tr>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2 font-medium">时间线</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2 font-medium">节点 / 动作</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2 font-medium">防守方布锁</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2 font-medium">进攻方真实密钥</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2 font-medium">屏幕符号</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                  {game.replay.map((r, idx) => (
                    <tr key={idx}>
                      <td className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--text-primary)]">
                        T{r.timeline}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{r.action}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-[var(--text-primary)]">{r.locks}</td>
                      <td className="whitespace-nowrap px-3 py-2">{r.keys}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-bold text-[var(--accent)]">
                        {r.symbol}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Rules Modal */}
      {rulesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sundial-rules-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRulesOpen(false);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-2xl sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <h3 id="sundial-rules-title" className="text-lg font-bold">
                试炼场规则速查
              </h3>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="kinetic-btn cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                关闭
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              双人非对称信息零和博弈小游戏：防守方布锁与发动时间回溯，进攻方排定密钥并在察觉回溯后重排剩余密钥。
            </p>
            <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                  <tr>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2">阵营</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2">棋子</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2">消耗与开启规则</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <td className="px-3 py-2">防守方</td>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--text-primary)]">S（普通锁）</td>
                    <td className="px-3 py-2">O 与 A 均可开启。</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2">防守方</td>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--signal)]">P（拦截锁）</td>
                    <td className="px-3 py-2">O 可开并消耗；<strong>A 打不开且立刻被格式化</strong>，顺延试下一把密钥。</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2">进攻方</td>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--text-primary)]">O（常规钥）</td>
                    <td className="px-3 py-2">通开 S 与 P，用一次即格式化。</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2">进攻方</td>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--signal)]">A（常规钥）</td>
                    <td className="px-3 py-2"><strong>开 S 不消耗</strong>；撞上 P 时格式化。</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li>
                <strong className="text-[var(--text-primary)]">胜负判定</strong>：在全部锁被打开之前耗光进攻方全部常规密钥（屏幕显 <strong>+</strong>），防守方胜；全部锁被打开且无可用回溯（屏幕显 <strong>0</strong> 或 <strong>−</strong>），进攻方胜。
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">屏幕差额符号</strong>：每抵达一个控制室，屏幕只比较「剩余锁数」与「剩余常规密钥数」：<strong>+</strong>（锁多）、<strong>0</strong>（相等）、<strong>−</strong>（钥多），不显示具体整数。
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">时间回溯与重排密钥</strong>：到达终点控制室若未获胜（或中途控制室主动提前回溯），防守方可选择任意一个<strong>绿灯（可用）</strong>控制室发动回溯：
                <ol className="mt-1 list-decimal space-y-1 pl-5 text-[var(--text-muted)]">
                  <li>该控制室变为<strong>已用（灰锁）</strong>，但其<strong>之后</strong>的所有控制室随时间倒流<strong>重新亮回绿灯</strong>（嵌套重置）；</li>
                  <li>防守方撤回并重布该节点之后的锁；</li>
                  <li>进攻方察觉回溯后，<strong>可以暗中重排该节点之后的所有剩余密钥</strong>。</li>
                </ol>
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">关于本地 AI</strong>：完全在浏览器本地离线运行，使用零和博弈 Fictitious Play 迭代求解器实时计算当前残局的最优混合策略权重，无需联网或外部 API。
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
