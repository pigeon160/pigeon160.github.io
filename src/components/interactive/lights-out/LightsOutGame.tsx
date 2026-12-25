import { useEffect, useId, useMemo, useState } from 'react';
import {
  createInitialState,
  generateRandomSolvableGrid,
  getHint,
  resetLevel,
  toggleCell,
  undoMove,
  type Coord,
  type LevelDefinition,
  type LightsOutState,
} from './engine';
import { LIGHTS_OUT_LEVELS } from './levels';

export interface LightsOutGameProps {
  mode?: 'full' | 'compact';
  storageKey?: string;
}

interface PersistedProgress {
  currentLevelIndex: number;
  completedIds: string[];
  bestMovesByLevel: Record<string, number>;
}

interface ThemePalette {
  boardBg: string;
  boardBorder: string;
  cellOff: string;
  cellOffStroke: string;
  cellOffInner: string;
  cellOn: string;
  cellOnStroke: string;
  cellOnInner: string;
  cellGlow: string;
  cellCore: string;
  cellHint: string;
}

const DEFAULT_PROGRESS: PersistedProgress = {
  currentLevelIndex: 0,
  completedIds: [],
  bestMovesByLevel: {},
};

const CSS_VAR_FALLBACK: ThemePalette = {
  boardBg: 'var(--lab-board-bg)',
  boardBorder: 'var(--lab-board-border)',
  cellOff: 'var(--lab-cell-off)',
  cellOffStroke: 'var(--lab-cell-off-stroke)',
  cellOffInner: 'var(--lab-cell-off-inner)',
  cellOn: 'var(--lab-cell-on)',
  cellOnStroke: 'var(--lab-cell-on-stroke)',
  cellOnInner: 'var(--lab-cell-on-inner)',
  cellGlow: 'var(--lab-cell-glow)',
  cellCore: 'var(--lab-cell-core)',
  cellHint: 'var(--lab-cell-hint)',
};

function readPaletteFromCSS(): ThemePalette {
  if (typeof window === 'undefined') {
    return CSS_VAR_FALLBACK;
  }
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string) => styles.getPropertyValue(name).trim() || `var(${name})`;
  return {
    boardBg: read('--lab-board-bg'),
    boardBorder: read('--lab-board-border'),
    cellOff: read('--lab-cell-off'),
    cellOffStroke: read('--lab-cell-off-stroke'),
    cellOffInner: read('--lab-cell-off-inner'),
    cellOn: read('--lab-cell-on'),
    cellOnStroke: read('--lab-cell-on-stroke'),
    cellOnInner: read('--lab-cell-on-inner'),
    cellGlow: read('--lab-cell-glow'),
    cellCore: read('--lab-cell-core'),
    cellHint: read('--lab-cell-hint'),
  };
}

function loadProgress(storageKey: string): PersistedProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
    const idx =
      typeof parsed.currentLevelIndex === 'number' &&
      parsed.currentLevelIndex >= 0 &&
      parsed.currentLevelIndex < LIGHTS_OUT_LEVELS.length
        ? parsed.currentLevelIndex
        : 0;
    return {
      currentLevelIndex: idx,
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      bestMovesByLevel:
        parsed.bestMovesByLevel && typeof parsed.bestMovesByLevel === 'object'
          ? parsed.bestMovesByLevel
          : {},
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export default function LightsOutGame({
  mode = 'full',
  storageKey = 'lab:lights-out:v1',
}: LightsOutGameProps) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const glowFilterId = `lo-glow-${safeId}`;
  const offGradId = `lo-off-${safeId}`;
  const onGradId = `lo-on-${safeId}`;

  const [levelIndex, setLevelIndex] = useState<number>(0);
  const [randomLevel, setRandomLevel] = useState<LevelDefinition | null>(null);
  const [state, setState] = useState<LightsOutState>(() =>
    createInitialState(LIGHTS_OUT_LEVELS[0])
  );
  const [hint, setHint] = useState<Coord | null>(null);
  const [progress, setProgress] = useState<PersistedProgress>(DEFAULT_PROGRESS);
  const [palette, setPalette] = useState<ThemePalette>(() => readPaletteFromCSS());
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  // Hydrate persisted progress from localStorage
  useEffect(() => {
    const loaded = loadProgress(storageKey);
    setProgress(loaded);
    if (mode === 'full') {
      setLevelIndex(loaded.currentLevelIndex);
      setState(createInitialState(LIGHTS_OUT_LEVELS[loaded.currentLevelIndex]));
    }
  }, [storageKey, mode]);

  // Subscribe to theme attribute changes for immediate SVG redraw
  useEffect(() => {
    const syncPalette = () => setPalette(readPaletteFromCSS());
    syncPalette();

    const observer = new MutationObserver(syncPalette);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, []);

  const currentLevel = randomLevel ?? LIGHTS_OUT_LEVELS[levelIndex] ?? LIGHTS_OUT_LEVELS[0];

  const litCount = useMemo(() => {
    let count = 0;
    for (let r = 0; r < state.grid.length; r++) {
      for (let c = 0; c < state.grid[r].length; c++) {
        if (state.grid[r][c] === 1) count++;
      }
    }
    return count;
  }, [state.grid]);

  const persistProgress = (next: PersistedProgress) => {
    setProgress(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private mode errors
    }
  };

  const handleSelectLevel = (idx: number) => {
    const target = LIGHTS_OUT_LEVELS[idx];
    if (!target) return;
    setRandomLevel(null);
    setLevelIndex(idx);
    setState(createInitialState(target));
    setHint(null);
    persistProgress({
      ...progress,
      currentLevelIndex: idx,
    });
  };

  const handleStartRandom = (size: 4 | 5) => {
    const { grid, par } =
      size === 4
        ? generateRandomSolvableGrid(4, 3, 7)
        : generateRandomSolvableGrid(5, 5, 9);
    const nextLvl: LevelDefinition = {
      id: `random-${size}x${size}`,
      name: `随机挑战 (${size}×${size})`,
      size,
      par,
      initialGrid: grid,
    };
    setRandomLevel(nextLvl);
    setState(createInitialState(nextLvl));
    setHint(null);
  };

  const handleCellClick = (row: number, col: number) => {
    const key = `${row}-${col}`;
    setPressedKey(key);
    window.setTimeout(() => {
      setPressedKey((prev) => (prev === key ? null : prev));
    }, 120);

    const next = toggleCell(state, row, col);
    setState(next);
    setHint(null);

    if (next.solved && !randomLevel) {
      const prevBest = progress.bestMovesByLevel[currentLevel.id];
      const nextBest = prevBest === undefined ? next.moves : Math.min(prevBest, next.moves);
      const completedSet = new Set(progress.completedIds);
      completedSet.add(currentLevel.id);

      persistProgress({
        currentLevelIndex: levelIndex,
        completedIds: Array.from(completedSet),
        bestMovesByLevel: {
          ...progress.bestMovesByLevel,
          [currentLevel.id]: nextBest,
        },
      });
    }
  };

  const handleUndo = () => {
    setState((prev) => undoMove(prev));
    setHint(null);
  };

  const handleReset = () => {
    setState(resetLevel(currentLevel));
    setHint(null);
  };

  const handleHint = () => {
    setHint(getHint(state));
  };

  const boardMetrics = useMemo(() => {
    const size = state.size;
    const cellSize = mode === 'compact' ? (size >= 5 ? 36 : 44) : size >= 5 ? 56 : 68;
    const gap = mode === 'compact' ? 7 : size >= 5 ? 9 : 11;
    const pad = mode === 'compact' ? 10 : size >= 5 ? 14 : 16;
    const total = pad * 2 + size * cellSize + (size - 1) * gap;
    return { size, cellSize, gap, pad, total };
  }, [state.size, mode]);

  const bestMoves = progress.bestMovesByLevel[currentLevel.id];
  const isCompact = mode === 'compact';

  return (
    <div
      className={
        isCompact
          ? 'flex w-full flex-col items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3.5'
          : 'flex w-full max-w-2xl flex-col items-center gap-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-7 shadow-[var(--shadow-card)]'
      }
    >
      {/* Header / Instrument Telemetry Bar */}
      {isCompact ? (
        <div className="flex w-full items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-tight text-[var(--text-primary)]">
              Lights Out
            </span>
            <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 tabular-nums text-[var(--text-muted)]">
              {String(state.moves).padStart(2, '0')} STEP
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="kinetic-btn rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              重置
            </button>
            <a
              href="/lab/lights-out"
              className="kinetic-btn font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              完整版 ↗
            </a>
          </div>
        </div>
      ) : (
        <div className="flex w-full flex-col gap-4">
          {/* Level Selector Tabs & Random Challenge Triggers */}
          <div className="flex flex-wrap gap-1.5">
            {LIGHTS_OUT_LEVELS.map((lvl, idx) => {
              const active = !randomLevel && idx === levelIndex;
              const done = progress.completedIds.includes(lvl.id);
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => handleSelectLevel(idx)}
                  className={`kinetic-btn rounded-lg border px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                  }`}
                >
                  {lvl.name}
                  {done ? ' ✓' : ''}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleStartRandom(4)}
              className={`kinetic-btn rounded-lg border px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                randomLevel?.size === 4
                  ? 'border-[var(--warning)] bg-[var(--warning)]/15 font-medium text-[var(--warning)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--warning)] hover:text-[var(--warning)]'
              }`}
            >
              随机 4×4
            </button>
            <button
              type="button"
              onClick={() => handleStartRandom(5)}
              className={`kinetic-btn rounded-lg border px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                randomLevel?.size === 5
                  ? 'border-[var(--warning)] bg-[var(--warning)]/15 font-medium text-[var(--warning)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--warning)] hover:text-[var(--warning)]'
              }`}
            >
              随机 5×5
            </button>
          </div>

          {/* Precision Telemetry Readout */}
          <div className="grid grid-cols-4 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-center font-mono tabular-nums">
            <div>
              <div className="text-[10px] tracking-wider text-[var(--text-muted)]">步数</div>
              <div className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                {String(state.moves).padStart(2, '0')}
              </div>
            </div>
            <div className="border-l border-[var(--border-subtle)]">
              <div className="text-[10px] tracking-wider text-[var(--text-muted)]">剩余灯</div>
              <div className="mt-0.5 text-base font-semibold text-[var(--accent)]">
                {String(litCount).padStart(2, '0')}
              </div>
            </div>
            <div className="border-l border-[var(--border-subtle)]">
              <div className="text-[10px] tracking-wider text-[var(--text-muted)]">标准</div>
              <div className="mt-0.5 text-base font-semibold text-[var(--text-secondary)]">
                {String(currentLevel.par).padStart(2, '0')}
              </div>
            </div>
            <div className="border-l border-[var(--border-subtle)]">
              <div className="text-[10px] tracking-wider text-[var(--text-muted)]">最佳</div>
              <div className="mt-0.5 text-base font-semibold text-[var(--success)]">
                {bestMoves !== undefined ? String(bestMoves).padStart(2, '0') : '--'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Theme-Aware Precision Keypad SVG Grid */}
      <svg
        role="grid"
        aria-label="Lights Out 谜题网格"
        viewBox={`0 0 ${boardMetrics.total} ${boardMetrics.total}`}
        className={
          isCompact
            ? 'h-44 w-44 max-w-full select-none'
            : 'h-[min(78vw,20rem)] w-[min(78vw,20rem)] sm:h-84 sm:w-84 max-w-full select-none'
        }
      >
        <defs>
          <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation={isCompact ? '3.5' : '5'}
              floodColor={palette.cellGlow}
              floodOpacity="1"
            />
          </filter>
          <linearGradient id={offGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.cellOff} />
            <stop offset="100%" stopColor={palette.cellOffInner} />
          </linearGradient>
          <linearGradient id={onGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.cellOn} />
            <stop offset="100%" stopColor={palette.cellOnInner} />
          </linearGradient>
        </defs>

        {/* Outer Chassis */}
        <rect
          x={0.75}
          y={0.75}
          width={boardMetrics.total - 1.5}
          height={boardMetrics.total - 1.5}
          rx={isCompact ? 14 : 18}
          fill={palette.boardBg}
          stroke={palette.boardBorder}
          strokeWidth={1.5}
        />

        {state.grid.map((rowArr, r) =>
          rowArr.map((val, c) => {
            const x = boardMetrics.pad + c * (boardMetrics.cellSize + boardMetrics.gap);
            const y = boardMetrics.pad + r * (boardMetrics.cellSize + boardMetrics.gap);
            const cx = x + boardMetrics.cellSize / 2;
            const cy = y + boardMetrics.cellSize / 2;
            const isOn = val === 1;
            const isHinted = hint !== null && hint.row === r && hint.col === c;
            const isPressed = pressedKey === `${r}-${c}`;
            const radius = isCompact ? 9 : 12;

            return (
              <g
                key={`${r}-${c}`}
                role="button"
                tabIndex={0}
                aria-label={`第 ${r + 1} 行第 ${c + 1} 列，当前${isOn ? '点亮' : '熄灭'}`}
                onClick={() => handleCellClick(r, c)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCellClick(r, c);
                  }
                }}
                style={{
                  cursor: 'pointer',
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  transform: isPressed ? 'scale(0.92)' : 'scale(1)',
                  transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {/* Keycap Body */}
                <rect
                  x={x}
                  y={y}
                  width={boardMetrics.cellSize}
                  height={boardMetrics.cellSize}
                  rx={radius}
                  fill={isOn ? `url(#${onGradId})` : `url(#${offGradId})`}
                  stroke={
                    isHinted
                      ? palette.cellHint
                      : isOn
                        ? palette.cellOnStroke
                        : palette.cellOffStroke
                  }
                  strokeWidth={isHinted ? 2.75 : 1.25}
                  filter={isOn ? `url(#${glowFilterId})` : undefined}
                />

                {/* Inner Precision Bevel Frame */}
                <rect
                  x={x + 3.5}
                  y={y + 3.5}
                  width={boardMetrics.cellSize - 7}
                  height={boardMetrics.cellSize - 7}
                  rx={Math.max(4, radius - 3)}
                  fill="none"
                  stroke={isOn ? palette.cellCore : palette.cellOffStroke}
                  strokeOpacity={isOn ? 0.28 : 0.22}
                  strokeWidth={1}
                />

                {/* Center LED Indicator */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isOn ? (isCompact ? 4.2 : 5.5) : isCompact ? 2.2 : 2.8}
                  fill={isOn ? palette.cellCore : palette.cellOffStroke}
                  opacity={isOn ? 0.92 : 0.45}
                />

                {/* Progressive Hint Ring */}
                {isHinted && (
                  <rect
                    x={x - 2}
                    y={y - 2}
                    width={boardMetrics.cellSize + 4}
                    height={boardMetrics.cellSize + 4}
                    rx={radius + 2}
                    fill="none"
                    stroke={palette.cellHint}
                    strokeWidth={1.75}
                    strokeDasharray="5 3"
                    opacity={0.95}
                  />
                )}
              </g>
            );
          })
        )}
      </svg>

      {/* Status & Controls */}
      {state.solved ? (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent)]">
          <span className="tabular-nums">已全部熄灭！共使用 {state.moves} 步。</span>
          {!isCompact && randomLevel ? (
            <button
              type="button"
              onClick={() => handleStartRandom(randomLevel.size === 5 ? 5 : 4)}
              className="kinetic-btn rounded-md bg-[var(--accent)] px-2.5 py-1 text-[var(--bg-canvas)] font-semibold hover:opacity-90 cursor-pointer"
            >
              再来一局 →
            </button>
          ) : !isCompact && levelIndex < LIGHTS_OUT_LEVELS.length - 1 ? (
            <button
              type="button"
              onClick={() => handleSelectLevel(levelIndex + 1)}
              className="kinetic-btn rounded-md bg-[var(--accent)] px-2.5 py-1 text-[var(--bg-canvas)] font-semibold hover:opacity-90 cursor-pointer"
            >
              下一关 →
            </button>
          ) : null}
        </div>
      ) : isCompact ? (
        <div className="flex w-full items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>点击翻转十字邻格</span>
          <span className="tabular-nums text-[var(--accent)]">LIT {litCount}</span>
        </div>
      ) : null}

      {!isCompact && (
        <div className="flex w-full flex-wrap items-center justify-center gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={handleUndo}
            disabled={state.history.length === 0}
            className="kinetic-btn rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            撤销一步
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="kinetic-btn rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
          >
            重置本关
          </button>
          <button
            type="button"
            onClick={handleHint}
            disabled={state.solved}
            className="kinetic-btn rounded-lg border border-[var(--signal)]/50 bg-[var(--signal-soft)] px-4 py-2 font-mono text-xs font-medium text-[var(--signal)] hover:border-[var(--signal)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            渐进提示
          </button>
        </div>
      )}
    </div>
  );
}
