import { type SyntheticEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import CodeViewerModal from './CodeViewerModal';
import SubmitModal from './SubmitModal';
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type TrdApprovedAsset,
  type TrdCategory,
  type TrdLiveStatusItem,
  type TrdManifestData,
  type TrdManifestEntry,
  type TrdPriority,
  type TrdStatus,
} from './types';

interface TrdDashboardProps {
  manifest: TrdManifestData;
  approvedAssets: Record<string, TrdApprovedAsset>;
  hasPdf: boolean;
}

const SESSION_KEY = 'trd_team_passcode_v1';
const NICKNAME_KEY = 'trd_team_nickname_v1';

const STATUS_BADGE_CLASS: Record<TrdStatus, string> = {
  approved: 'border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)]',
  'ai-passed': 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]',
  pending:
    'border-[var(--warning)] bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-[var(--warning)]',
  'needs-fix': 'border-[var(--signal)] bg-[var(--signal-soft)] text-[var(--signal)]',
  empty: 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]',
};

const PRIORITY_BADGE_CLASS: Record<TrdPriority, string> = {
  P0: 'border-[var(--celeste-berry)] bg-[var(--celeste-berry-soft)] text-[var(--celeste-berry)]',
  P1: 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]',
  P2: 'border-[var(--accent-secondary)] bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)]',
  APPENDIX:
    'border-[var(--shimeji-sage)] bg-[color-mix(in_srgb,var(--shimeji-sage)_14%,transparent)] text-[var(--shimeji-sage)]',
};

function computeEntryWeights(
  categories: TrdCategory[],
  entries: TrdManifestEntry[],
  priorityWeights: Record<TrdPriority, number>,
): Map<string, number> {
  const weights = new Map<string, number>();
  for (const cat of categories) {
    const catEntries = entries.filter((e) => e.category === cat.id);
    if (cat.weight <= 0 || catEntries.length === 0) {
      for (const e of catEntries) weights.set(e.id, 0);
      continue;
    }
    const rawTotal = catEntries.reduce((s, e) => s + (priorityWeights[e.priority] ?? 0), 0);
    if (rawTotal <= 0) {
      for (const e of catEntries) weights.set(e.id, 0);
      continue;
    }
    for (const e of catEntries) {
      weights.set(e.id, (cat.weight * (priorityWeights[e.priority] ?? 0)) / rawTotal);
    }
  }
  return weights;
}

export default function TrdDashboard({
  manifest,
  approvedAssets,
  hasPdf,
}: TrdDashboardProps) {
  const [liveMap, setLiveMap] = useState<Record<string, TrdLiveStatusItem>>({});
  const [syncState, setSyncState] = useState<'idle' | 'live' | 'static'>('idle');

  // Team passcode (sessionStorage only; cleared on logout)
  const [passcode, setPasscode] = useState('');
  // Teammate nickname (localStorage persisted for convenience)
  const [nickname, setNickname] = useState('');

  // Auth modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInput, setAuthInput] = useState('');
  const [authNicknameInput, setAuthNicknameInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Nickname edit modal
  const [nicknameModalOpen, setNicknameModalOpen] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');

  // Filters
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterPriority, setFilterPriority] = useState<'ALL' | TrdPriority>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | TrdStatus>('ALL');
  const [filterAuthor, setFilterAuthor] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Collapsed categories
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  // Modals & toast
  const [viewerEntryId, setViewerEntryId] = useState<string | null>(null);
  const [submitEntryId, setSubmitEntryId] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Restore session passcode & saved nickname on mount
  useEffect(() => {
    try {
      const savedPass = sessionStorage.getItem(SESSION_KEY);
      if (savedPass) setPasscode(savedPass);
    } catch {
      // ignore storage errors
    }
    try {
      const savedName = localStorage.getItem(NICKNAME_KEY);
      if (savedName) setNickname(savedName);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Close lightweight modals on Escape
  useEffect(() => {
    if (!authModalOpen && !nicknameModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (authModalOpen && !authLoading) setAuthModalOpen(false);
        if (nicknameModalOpen) setNicknameModalOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [authModalOpen, authLoading, nicknameModalOpen]);

  // Silently overlay live queue status from /api/trd/status
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch('/api/trd/status', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          if (active) setSyncState('static');
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          if (active) setSyncState('static');
          return;
        }
        const data = (await res.json()) as { items?: TrdLiveStatusItem[] };
        if (!active) return;
        if (Array.isArray(data.items)) {
          const next: Record<string, TrdLiveStatusItem> = {};
          for (const item of data.items) {
            if (item && typeof item.id === 'string') {
              next[item.id] = item;
            }
          }
          setLiveMap(next);
          setSyncState('live');
        } else {
          setSyncState('static');
        }
      })
      .catch(() => {
        if (active) setSyncState('static');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const persistNickname = (value: string) => {
    const cleaned = value.trim();
    setNickname(cleaned);
    try {
      if (cleaned) localStorage.setItem(NICKNAME_KEY, cleaned);
      else localStorage.removeItem(NICKNAME_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const isTeamMode = passcode.length > 0;

  const categoryMap = useMemo(() => {
    const m = new Map<string, TrdCategory>();
    for (const c of manifest.categories) m.set(c.id, c);
    return m;
  }, [manifest.categories]);

  const entries = useMemo<TrdManifestEntry[]>(() => {
    return manifest.entries.map((entry) => {
      if (entry.status === 'approved') return entry;
      const live = liveMap[entry.id];
      if (!live) return entry;
      return {
        ...entry,
        status: live.status,
        author: live.author || entry.author,
        acUrl: live.acUrl || entry.acUrl,
        updatedAt: live.updatedAt || entry.updatedAt,
      };
    });
  }, [manifest.entries, liveMap]);

  const entryWeights = useMemo(
    () => computeEntryWeights(manifest.categories, manifest.entries, manifest.priorityWeights),
    [manifest.categories, manifest.entries, manifest.priorityWeights],
  );

  // Statistics
  const stats = useMemo(() => {
    const mainEntries = entries.filter((e) => e.priority !== 'APPENDIX');
    const approvedCount = entries.filter((e) => e.status === 'approved').length;
    const inReviewCount = entries.filter(
      (e) => e.status === 'pending' || e.status === 'ai-passed',
    ).length;
    const needsFixCount = entries.filter((e) => e.status === 'needs-fix').length;

    let approvedScore = 0;
    let inReviewScore = 0;
    for (const e of mainEntries) {
      const w = entryWeights.get(e.id) ?? 0;
      if (e.status === 'approved') approvedScore += w;
      else if (e.status === 'pending' || e.status === 'ai-passed') inReviewScore += w;
    }

    const byPriority = (['P0', 'P1', 'P2'] as const).map((p) => {
      const list = entries.filter((e) => e.priority === p);
      const done = list.filter((e) => e.status === 'approved').length;
      const active = list.filter(
        (e) => e.status === 'pending' || e.status === 'ai-passed',
      ).length;
      return { priority: p, total: list.length, done, active };
    });

    const byCategory = manifest.categories.map((cat) => {
      const list = entries.filter((e) => e.category === cat.id);
      const done = list.filter((e) => e.status === 'approved').length;
      const active = list.filter(
        (e) => e.status === 'pending' || e.status === 'ai-passed',
      ).length;
      let score = 0;
      if (cat.weight > 0) {
        for (const e of list) {
          if (e.status === 'approved') score += entryWeights.get(e.id) ?? 0;
        }
      }
      return { cat, total: list.length, done, active, score };
    });

    const authors = Array.from(
      new Set(entries.map((e) => e.author.trim()).filter(Boolean)),
    ).sort();

    return {
      totalCount: entries.length,
      approvedCount,
      inReviewCount,
      needsFixCount,
      approvedScore,
      inReviewScore,
      byPriority,
      byCategory,
      authors,
    };
  }, [entries, entryWeights, manifest.categories]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (filterCategory !== 'ALL' && e.category !== filterCategory) return false;
      if (filterPriority !== 'ALL' && e.priority !== filterPriority) return false;
      if (filterStatus !== 'ALL' && e.status !== filterStatus) return false;
      if (filterAuthor !== 'ALL' && e.author !== filterAuthor) return false;
      if (q) {
        const hay = `${e.name} ${e.id} ${e.author} ${e.meta.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filterCategory, filterPriority, filterStatus, filterAuthor, searchQuery]);

  const groupedCategories = useMemo(() => {
    return manifest.categories
      .map((cat) => ({
        cat,
        items: filteredEntries.filter((e) => e.category === cat.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [manifest.categories, filteredEntries]);

  const viewerEntry = viewerEntryId
    ? entries.find((e) => e.id === viewerEntryId) ?? null
    : null;
  const submitEntry = submitEntryId
    ? entries.find((e) => e.id === submitEntryId) ?? null
    : null;

  const handleUnlockSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError('');
    const candidate = authInput.trim();
    if (!candidate) {
      setAuthError('请输入队内口令');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/trd/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: candidate }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('边缘鉴权接口未就绪（本地静态预览请使用 wrangler pages dev 联调）');
      }
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || '口令错误');
      }
      try {
        sessionStorage.setItem(SESSION_KEY, candidate);
      } catch {
        // ignore
      }
      const trimmedName = authNicknameInput.trim();
      if (trimmedName) {
        persistNickname(trimmedName);
      }
      setPasscode(candidate);
      setAuthInput('');
      setAuthModalOpen(false);
      showToast(
        trimmedName
          ? `已解锁队友模式，欢迎 ${trimmedName}！提交板子时将自动预填昵称。`
          : '已解锁队友模式，可随时点击右上角设置昵称。',
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '口令校验失败');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveNickname = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = nicknameDraft.trim();
    persistNickname(cleaned);
    setNicknameModalOpen(false);
    showToast(cleaned ? `已更新昵称为「${cleaned}」。` : '已清空默认昵称。');
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setPasscode('');
    setSubmitEntryId(null);
    showToast('已退出队友模式，恢复游客只读视角。');
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const clearFilters = () => {
    setFilterCategory('ALL');
    setFilterPriority('ALL');
    setFilterStatus('ALL');
    setFilterAuthor('ALL');
    setSearchQuery('');
  };

  const hasActiveFilter =
    filterCategory !== 'ALL' ||
    filterPriority !== 'ALL' ||
    filterStatus !== 'ALL' ||
    filterAuthor !== 'ALL' ||
    searchQuery.trim().length > 0;

  const scorePct = Math.min(100, (stats.approvedScore / manifest.totalWeight) * 100);
  const countPct =
    stats.totalCount > 0 ? Math.min(100, (stats.approvedCount / stats.totalCount) * 100) : 0;

  const canPortal = typeof document !== 'undefined';

  return (
    <div className="mx-auto max-w-[90rem] space-y-6 px-3.5 pt-6 pb-24 sm:px-6 sm:pb-16 lg:px-8">
      {/* Top hero / control header */}
      <section className="surface-card space-y-5 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pixel-tag border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]">
                ICPC TRD · PHASE 1
              </span>
              <span className="pixel-tag text-[10px]">
                {syncState === 'live'
                  ? '● 实时队列已连接'
                  : syncState === 'static'
                    ? '○ 静态快照模式'
                    : '◌ 同步状态中'}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              队伍算法板子收集看板
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              10 大正文板块（权重总计 {manifest.totalWeight} 分）+ 首尾速查附录。游客可查阅全部已入库板子源码与 KACTL 6 位 MD5；队友解锁并设置昵称后可在站内提交或原地重交。
            </p>
          </div>

          {/* Right action buttons */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {hasPdf ? (
              <a
                href={manifest.pdfPath}
                download
                className="pixel-btn border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 font-mono text-xs font-medium text-[var(--accent)]"
                title={
                  manifest.pdfUpdatedAt
                    ? `最近构建：${manifest.pdfUpdatedAt}`
                    : '下载最新 ICPC TRD PDF 册子'
                }
              >
                下载 PDF 册子
                {typeof manifest.pageCount === 'number' && manifest.pageCount > 0
                  ? `（${manifest.pageCount} / ${manifest.maxPages ?? 25} 页）`
                  : ''}
                {manifest.pdfUpdatedAt ? ` · ${manifest.pdfUpdatedAt}` : ''}
              </a>
            ) : (
              <button
                type="button"
                onClick={() =>
                  showToast('PDF 册子待首次构建（安装 Typst 后运行 npm run trd:build 生成）。')
                }
                className="pixel-btn cursor-pointer px-3 py-2 font-mono text-xs text-[var(--text-muted)]"
              >
                下载 PDF（待首次构建）
              </button>
            )}

            {isTeamMode ? (
              <div className="flex flex-wrap items-center gap-1.5 border-2 border-[var(--success)] bg-[var(--success-soft)] px-2.5 py-1">
                <span className="font-mono text-xs font-semibold text-[var(--success)]">
                  队友：{nickname || '未设置'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNicknameDraft(nickname);
                    setNicknameModalOpen(true);
                  }}
                  className="cursor-pointer border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  {nickname ? '改名' : '设置昵称'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="cursor-pointer border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--signal)] hover:text-[var(--signal)]"
                >
                  退出
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthInput('');
                  setAuthNicknameInput(nickname);
                  setAuthModalOpen(true);
                }}
                className="pixel-btn cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 py-2 font-mono text-xs font-semibold text-[var(--accent)]"
              >
                队友通道
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI grid */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
          {/* Dual total progress */}
          <div className="flex flex-col justify-between space-y-3 border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 md:col-span-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  权重总得分（已入库）
                </div>
                <div className="mt-0.5 font-mono text-3xl font-bold leading-none tabular-nums text-[var(--text-primary)]">
                  {stats.approvedScore.toFixed(1)}
                  <span className="ml-1 text-sm font-normal text-[var(--text-muted)]">
                    / {manifest.totalWeight}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  条数完成度
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold leading-none tabular-nums text-[var(--accent)]">
                  {stats.approvedCount} / {stats.totalCount}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-[11px] text-[var(--text-muted)]">
                <span>权重 {scorePct.toFixed(1)}%</span>
                <span>条数 {countPct.toFixed(1)}%</span>
              </div>
              <div className="flex h-3 w-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                <div
                  className="h-full bg-[var(--success)] transition-all duration-300"
                  style={{ width: `${scorePct}%` }}
                />
                {stats.inReviewScore > 0 && (
                  <div
                    className="h-full bg-[var(--warning)] opacity-55 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100 - scorePct,
                        (stats.inReviewScore / manifest.totalWeight) * 100,
                      )}%`,
                    }}
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--text-muted)]">
              <span className="text-[var(--success)]">已入库 {stats.approvedCount}</span>
              <span className="text-[var(--warning)]">
                在审 {stats.inReviewCount}（+{stats.inReviewScore.toFixed(1)} 分）
              </span>
              {stats.needsFixCount > 0 && (
                <span className="text-[var(--signal)]">需修改 {stats.needsFixCount}</span>
              )}
            </div>
          </div>

          {/* Priority tier bars */}
          <div className="flex flex-col justify-between gap-3 border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 md:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                分层进度（点击筛选）
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                P0 权重 ×3 · P1 ×2 · P2 ×1
              </span>
            </div>
            <div className="space-y-3">
              {stats.byPriority.map((item) => {
                const pct = item.total > 0 ? (item.done / item.total) * 100 : 0;
                const activePct = item.total > 0 ? (item.active / item.total) * 100 : 0;
                const isSelected = filterPriority === item.priority;
                const barColor =
                  item.priority === 'P0'
                    ? 'var(--celeste-berry)'
                    : item.priority === 'P1'
                      ? 'var(--accent)'
                      : 'var(--accent-secondary)';
                return (
                  <div key={item.priority} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setFilterPriority((prev) =>
                            prev === item.priority ? 'ALL' : item.priority,
                          )
                        }
                        className={[
                          'cursor-pointer font-semibold transition-colors',
                          isSelected
                            ? 'text-[var(--accent)] underline underline-offset-4'
                            : 'text-[var(--text-primary)] hover:text-[var(--accent)]',
                        ].join(' ')}
                      >
                        {PRIORITY_LABEL[item.priority]}
                      </button>
                      <span className="tabular-nums text-[var(--text-muted)]">
                        {item.done} / {item.total}
                        {item.active > 0 ? `（在审 ${item.active}）` : ''}
                      </span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                      <div
                        className="h-full opacity-45 transition-all duration-300"
                        style={{ width: `${activePct}%`, backgroundColor: 'var(--warning)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category mini progress matrix */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {stats.byCategory.map(({ cat, total, done, active, score }) => {
            const isSelected = filterCategory === cat.id;
            const pct = total > 0 ? (done / total) * 100 : 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCategory((prev) => (prev === cat.id ? 'ALL' : cat.id))}
                className={[
                  'flex min-h-[68px] cursor-pointer flex-col justify-between border p-2.5 text-left transition-colors',
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-hover)]',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                    {cat.shortName}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                    {cat.weight > 0 ? `${cat.weight}分` : '附录'}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                    <span>
                      {done}/{total}
                      {active > 0 ? ` +${active}` : ''}
                    </span>
                    {cat.weight > 0 && <span>{score.toFixed(1)}</span>}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden bg-[var(--bg-surface-elevated)]">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter toolbar */}
      <section className="surface-card space-y-2.5 p-3.5 sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索算法名 / ID / 备注..."
            className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none lg:col-span-2"
          />

          <select
            aria-label="筛选板块"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="ALL">全部板块 ({manifest.categories.length})</option>
            {manifest.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="筛选优先级"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as 'ALL' | TrdPriority)}
            className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="ALL">全部优先级</option>
            <option value="P0">P0 核心</option>
            <option value="P1">P1 进阶</option>
            <option value="P2">P2 高阶</option>
            <option value="APPENDIX">附录</option>
          </select>

          <select
            aria-label="筛选状态"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'ALL' | TrdStatus)}
            className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="ALL">全部状态</option>
            <option value="approved">已入库</option>
            <option value="ai-passed">AI 通过</option>
            <option value="pending">待审核</option>
            <option value="needs-fix">需修改</option>
            <option value="empty">待认领</option>
          </select>

          <div className="flex gap-2">
            <select
              aria-label="筛选提交人"
              value={filterAuthor}
              onChange={(e) => setFilterAuthor(e.target.value)}
              className="min-w-0 flex-1 border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="ALL">全部提交人</option>
              {stats.authors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasActiveFilter}
              className="pixel-btn shrink-0 cursor-pointer px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:cursor-default disabled:opacity-45"
            >
              重置
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-muted)]">
          <span>
            当前匹配：<strong className="text-[var(--text-primary)]">{filteredEntries.length}</strong> / {stats.totalCount} 条
          </span>
          <span>
            {isTeamMode
              ? `队友模式已解锁${nickname ? `（当前昵称：${nickname}）` : ''}：可提交新板子或对已入库板子提交修订。`
              : '游客只读模式：仅展示已入库代码与公开状态。'}
          </span>
        </div>
      </section>

      {/* Category sections */}
      {groupedCategories.length === 0 ? (
        <div className="surface-card p-10 text-center font-mono text-sm text-[var(--text-muted)]">
          没有符合当前筛选条件的板子条目。
        </div>
      ) : (
        <div className="space-y-4">
          {groupedCategories.map(({ cat, items }) => {
            const isCollapsed = Boolean(collapsedCats[cat.id]);
            const catAll = entries.filter((e) => e.category === cat.id);
            const catDone = catAll.filter((e) => e.status === 'approved').length;

            return (
              <section key={cat.id} className="surface-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleCategoryCollapse(cat.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 border-b-2 border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-left hover:bg-[var(--bg-surface-hover)] sm:px-5"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {isCollapsed ? '▸' : '▾'}
                    </span>
                    <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                      {cat.name}
                    </h2>
                    <span className="pixel-tag text-[10px]">
                      {cat.weight > 0 ? `权重 ${cat.weight} 分` : '不占正文分值'}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    已入库 {catDone} / {catAll.length}
                  </span>
                </button>

                {!isCollapsed && (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {items.map((entry) => {
                      const isApproved = entry.status === 'approved';
                      const liveRevision = isApproved ? liveMap[entry.id] : undefined;
                      const isEditable = isTeamMode && !isApproved;
                      const weight = entryWeights.get(entry.id) ?? 0;

                      return (
                        <div
                          key={entry.id}
                          className="grid grid-cols-1 gap-2.5 px-4 py-3 transition-colors hover:bg-[var(--bg-surface-hover)] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5"
                        >
                          {/* Left content */}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${PRIORITY_BADGE_CLASS[entry.priority]}`}
                              >
                                {entry.priority === 'APPENDIX' ? '附录' : entry.priority}
                              </span>
                              <span
                                className={`inline-flex shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${STATUS_BADGE_CLASS[entry.status]}`}
                              >
                                {STATUS_LABEL[entry.status]}
                              </span>
                              {liveRevision && (
                                <span
                                  className={`inline-flex shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${STATUS_BADGE_CLASS[liveRevision.status]}`}
                                >
                                  修订·{STATUS_LABEL[liveRevision.status]}
                                </span>
                              )}
                              <span className="text-sm font-medium leading-snug text-[var(--text-primary)]">
                                {entry.name}
                              </span>
                              {weight > 0 && (
                                <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                                  {weight.toFixed(2)}分
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                              <span className="truncate">{entry.id}</span>
                              {entry.author && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>作者 {entry.author}</span>
                                </>
                              )}
                              {isApproved && entry.lineCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{entry.lineCount} 行</span>
                                </>
                              )}
                              {entry.updatedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{entry.updatedAt.slice(0, 10)}</span>
                                </>
                              )}
                              {entry.acUrl && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={entry.acUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[var(--accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                                  >
                                    AC ↗
                                  </a>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Right aligned MD5 + action */}
                          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                            {isApproved && entry.hash.full && (
                              <span
                                className="border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--accent)]"
                                title="KACTL 6 位 MD5 校验码"
                              >
                                #{entry.hash.full}
                              </span>
                            )}
                            {isApproved && (
                              <button
                                type="button"
                                onClick={() => setViewerEntryId(entry.id)}
                                className="pixel-btn min-w-[84px] cursor-pointer border-[var(--success)] bg-[var(--success-soft)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--success)]"
                              >
                                查阅源码
                              </button>
                            )}
                            {isApproved && isTeamMode && (
                              <button
                                type="button"
                                onClick={() => setSubmitEntryId(entry.id)}
                                className="pixel-btn min-w-[84px] cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--accent)]"
                              >
                                {liveRevision ? '修订重交' : '提交修订'}
                              </button>
                            )}
                            {!isApproved && isEditable && (
                              <button
                                type="button"
                                onClick={() => setSubmitEntryId(entry.id)}
                                className="pixel-btn min-w-[92px] cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--accent)]"
                              >
                                {entry.status === 'empty' ? '提交此板子' : '修改重交'}
                              </button>
                            )}
                            {!isApproved && !isEditable && (
                              <span className="min-w-[64px] text-left font-mono text-[11px] text-[var(--text-muted)] sm:text-right">
                                {STATUS_LABEL[entry.status]}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Passcode modal (portaled above header) */}
      {canPortal &&
        authModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4"
            style={{ backgroundColor: 'var(--dialog-backdrop)' }}
            role="dialog"
            aria-modal="true"
            aria-label="队友口令验证"
            onClick={(e) => {
              if (e.target === e.currentTarget && !authLoading) setAuthModalOpen(false);
            }}
          >
            <form
              onSubmit={handleUnlockSubmit}
              className="w-full max-w-md space-y-4 border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)]"
              style={{ boxShadow: 'var(--shadow-dialog)' }}
            >
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  队友通道 · 口令验证
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  口令经边缘函数服务端校验后，仅暂存当前标签页 sessionStorage，退出或关闭标签页即清除。昵称保存在本地浏览器，用于自动预填提交人。
                </p>
              </div>

              {authError && (
                <div className="border-2 border-[var(--signal)] bg-[var(--signal-soft)] px-3 py-2 text-xs text-[var(--signal)]">
                  {authError}
                </div>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  队内口令 *
                </span>
                <input
                  type="password"
                  autoFocus
                  required
                  value={authInput}
                  onChange={(e) => setAuthInput(e.target.value)}
                  placeholder="输入队内口令..."
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  你的队内昵称（可选，解锁后也可随时修改）
                </span>
                <input
                  type="text"
                  value={authNicknameInput}
                  onChange={(e) => setAuthNicknameInput(e.target.value)}
                  placeholder="例如：pigeon / alice / bob"
                  className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  disabled={authLoading}
                  className="pixel-btn cursor-pointer px-3.5 py-1.5 font-mono text-xs text-[var(--text-muted)]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="pixel-btn cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-1.5 font-mono text-xs font-semibold text-[var(--accent)] disabled:opacity-60"
                >
                  {authLoading ? '验证中...' : '解锁队友模式'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Nickname edit modal (portaled above header) */}
      {canPortal &&
        nicknameModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4"
            style={{ backgroundColor: 'var(--dialog-backdrop)' }}
            role="dialog"
            aria-modal="true"
            aria-label="设置队友昵称"
            onClick={(e) => {
              if (e.target === e.currentTarget) setNicknameModalOpen(false);
            }}
          >
            <form
              onSubmit={handleSaveNickname}
              className="w-full max-w-sm space-y-4 border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)]"
              style={{ boxShadow: 'var(--shadow-dialog)' }}
            >
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  设置队内昵称
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  打开提交板子弹窗时将自动预填此昵称，仅保存在当前浏览器本地。
                </p>
              </div>

              <input
                type="text"
                autoFocus
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                placeholder="例如：pigeon / alice / bob"
                className="w-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNicknameModalOpen(false)}
                  className="pixel-btn cursor-pointer px-3 py-1.5 font-mono text-xs text-[var(--text-muted)]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="pixel-btn cursor-pointer border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-1.5 font-mono text-xs font-semibold text-[var(--accent)]"
                >
                  保存昵称
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Code Viewer Modal (guest + team) */}
      <CodeViewerModal
        entry={viewerEntry}
        category={viewerEntry ? categoryMap.get(viewerEntry.category) : undefined}
        asset={viewerEntry ? approvedAssets[viewerEntry.id] : undefined}
        onClose={() => setViewerEntryId(null)}
      />

      {/* Submit Modal (team mode only) */}
      {isTeamMode && (
        <SubmitModal
          entry={submitEntry}
          category={submitEntry ? categoryMap.get(submitEntry.category) : undefined}
          passcode={passcode}
          defaultAuthor={nickname}
          initialCode={submitEntry ? approvedAssets[submitEntry.id]?.rawCode ?? '' : ''}
          hasLiveRevision={submitEntry ? Boolean(liveMap[submitEntry.id]) : false}
          onClose={() => setSubmitEntryId(null)}
          onSubmitted={(payload) => {
            if (payload.author) {
              persistNickname(payload.author);
            }
            setLiveMap((prev) => ({
              ...prev,
              [payload.id]: {
                id: payload.id,
                status: 'pending',
                author: payload.author,
                acUrl: payload.acUrl,
                updatedAt: payload.updatedAt,
              },
            }));
            setSyncState('live');
            showToast(
              `已提交 ${payload.id}${payload.issueNumber ? ` (#${payload.issueNumber})` : ''}，等待审阅。`,
            );
          }}
        />
      )}

      {/* Toast notification (portaled above header & modals) */}
      {canPortal &&
        toast &&
        createPortal(
          <div
            role="status"
            className="fixed right-4 bottom-20 z-[130] max-w-sm border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 font-mono text-xs text-[var(--text-primary)] sm:bottom-6"
            style={{ boxShadow: 'var(--shadow-pixel)' }}
          >
            {toast}
          </div>,
          document.body,
        )}
    </div>
  );
}
