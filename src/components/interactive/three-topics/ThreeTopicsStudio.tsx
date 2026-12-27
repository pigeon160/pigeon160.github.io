import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildMdxExport,
  buildMdxFilename,
  countStoryStats,
  detectTopics,
  formatLocalDate,
  getDailyTopics,
  tokenizeWithTopics,
  type ThreeTopics,
} from './engine';

const CURRENT_STORAGE_KEY = 'pigeon-three-topics-current-v1';
const DRAFTS_STORAGE_KEY = 'pigeon-three-topics-drafts-v1';

const TOPIC_SLOT_LABELS = ['题一', '题二', '题三'] as const;

const HIGHLIGHT_STYLES: readonly {
  bg: string;
  border: string;
  text: string;
  badge: string;
}[] = [
  {
    bg: 'var(--accent-soft)',
    border: 'var(--accent)',
    text: 'var(--text-primary)',
    badge: 'var(--accent)',
  },
  {
    bg: 'var(--celeste-berry-soft)',
    border: 'var(--celeste-berry)',
    text: 'var(--text-primary)',
    badge: 'var(--celeste-berry)',
  },
  {
    bg: 'var(--success-soft)',
    border: 'var(--success)',
    text: 'var(--text-primary)',
    badge: 'var(--success)',
  },
];

interface SavedDraft {
  id: string;
  title: string;
  description: string;
  dateStr: string;
  topics: ThreeTopics;
  body: string;
  updatedAt: string;
}

interface CurrentWorkspaceState {
  dateStr: string;
  title: string;
  description: string;
  body: string;
  activeDraftId: string | null;
}

export interface ThreeTopicsStudioProps {
  initialDate?: string;
}

function isThreeTopics(value: unknown): value is ThreeTopics {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((item) => typeof item === 'string')
  );
}

function formatSavedTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export default function ThreeTopicsStudio({ initialDate = '2026-01-01' }: ThreeTopicsStudioProps) {
  const safeInitialDate = /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : '2026-01-01';

  const [todayDate, setTodayDate] = useState<string>(safeInitialDate);
  const [dateStr, setDateStr] = useState<string>(safeInitialDate);
  const [draftTopicsOverride, setDraftTopicsOverride] = useState<ThreeTopics | null>(null);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [viewMode, setViewMode] = useState<'write' | 'preview'>('write');
  const [drafts, setDrafts] = useState<SavedDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [saveStamp, setSaveStamp] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  const isViewingPastDraft = draftTopicsOverride !== null || dateStr !== todayDate;
  const topics = useMemo<ThreeTopics>(
    () => draftTopicsOverride ?? getDailyTopics(dateStr),
    [draftTopicsOverride, dateStr]
  );

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    if (typeof window === 'undefined') return;
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback('');
      feedbackTimerRef.current = null;
    }, 2600);
  }, []);

  // Hydrate browser local date & saved workspace/drafts on mount
  useEffect(() => {
    const localToday = formatLocalDate(new Date());
    setTodayDate(localToday);

    let loadedDrafts: SavedDraft[] = [];
    try {
      const rawDrafts = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (rawDrafts) {
        const parsedDrafts = JSON.parse(rawDrafts);
        if (Array.isArray(parsedDrafts)) {
          loadedDrafts = parsedDrafts.filter(
            (d): d is SavedDraft =>
              Boolean(d) &&
              typeof d.id === 'string' &&
              typeof d.dateStr === 'string' &&
              typeof d.body === 'string' &&
              isThreeTopics(d.topics)
          );
          setDrafts(loadedDrafts);
        }
      }
    } catch {
      // Ignore malformed drafts
    }

    let restoredCurrent = false;
    try {
      const rawCurrent = window.localStorage.getItem(CURRENT_STORAGE_KEY);
      if (rawCurrent) {
        const parsed = JSON.parse(rawCurrent) as Partial<CurrentWorkspaceState>;
        if (parsed && typeof parsed === 'object') {
          const restoredDate =
            typeof parsed.dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dateStr)
              ? parsed.dateStr
              : localToday;
          const restoredDraftId =
            typeof parsed.activeDraftId === 'string' ? parsed.activeDraftId : null;
          const hasContent = Boolean(
            (parsed.body && parsed.body.trim()) ||
              (parsed.title && parsed.title.trim()) ||
              (parsed.description && parsed.description.trim())
          );

          // Always refresh empty workspaces to today's canonical fixed topics
          if (!hasContent && restoredDate !== localToday) {
            setDateStr(localToday);
            setDraftTopicsOverride(null);
            setActiveDraftId(null);
          } else {
            setDateStr(restoredDate);
            setTitle(typeof parsed.title === 'string' ? parsed.title : '');
            setDescription(typeof parsed.description === 'string' ? parsed.description : '');
            setBody(typeof parsed.body === 'string' ? parsed.body : '');
            setActiveDraftId(restoredDraftId);

            // Only override topics when resuming an explicitly saved past draft
            if (restoredDraftId) {
              const matched = loadedDrafts.find((d) => d.id === restoredDraftId);
              if (matched && matched.dateStr !== localToday) {
                setDraftTopicsOverride([matched.topics[0], matched.topics[1], matched.topics[2]]);
              } else {
                setDraftTopicsOverride(null);
              }
            } else {
              setDraftTopicsOverride(null);
            }
          }
          restoredCurrent = true;
        }
      }
    } catch {
      // Ignore malformed localStorage
    }

    if (!restoredCurrent) {
      setDateStr(localToday);
      setDraftTopicsOverride(null);
    }

    setHydrated(true);

    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    };
  }, []);

  // Auto-save current workspace to localStorage after hydration (topics derive from date/draft)
  useEffect(() => {
    if (!hydrated) return;
    const payload: CurrentWorkspaceState = {
      dateStr,
      title,
      description,
      body,
      activeDraftId,
    };
    try {
      window.localStorage.setItem(CURRENT_STORAGE_KEY, JSON.stringify(payload));
      const now = new Date();
      setSaveStamp(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, dateStr, title, description, body, activeDraftId]);

  const detection = useMemo(() => detectTopics(body, topics), [body, topics]);
  const stats = useMemo(() => countStoryStats(body), [body]);

  const previewParagraphs = useMemo(() => {
    const lines = body.split(/\r?\n/);
    return lines.map((line) => tokenizeWithTopics(line, topics));
  }, [body, topics]);

  const persistDrafts = useCallback((next: SavedDraft[]) => {
    setDrafts(next);
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const handleBackToToday = () => {
    setDateStr(todayDate);
    setDraftTopicsOverride(null);
    setActiveDraftId(null);
    showFeedback('已回到今日固定三题');
  };

  const handleInsertTopic = (word: string) => {
    const trimmed = word.trim();
    if (!trimmed) return;

    if (viewMode !== 'write') {
      setViewMode('write');
      setBody((prev) => prev + trimmed);
      showFeedback(`已插入「${trimmed}」`);
      return;
    }

    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => prev + trimmed);
      showFeedback(`已插入「${trimmed}」`);
      return;
    }

    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const nextBody = body.slice(0, start) + trimmed + body.slice(end);
    setBody(nextBody);
    showFeedback(`已插入「${trimmed}」`);

    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + trimmed.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const buildCurrentMdx = () =>
    buildMdxExport({
      title,
      description,
      dateStr,
      topics,
      body,
      series: '每日三题',
      draft: false,
    });

  const handleCopyMdx = async () => {
    const ok = await copyTextSafe(buildCurrentMdx());
    showFeedback(ok ? '已复制 MDX 源码到剪贴板' : '复制失败，请手动选中复制');
  };

  const handleDownloadMdx = () => {
    const content = buildCurrentMdx();
    const filename = buildMdxFilename(dateStr);
    const blob = new Blob([content], { type: 'text/mdx;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showFeedback(`已下载 ${filename}`);
  };

  const handleSaveDraft = () => {
    if (!body.trim() && !title.trim()) {
      showFeedback('先写下几句话再存入草稿本吧');
      return;
    }
    const nowIso = new Date().toISOString();
    const id = activeDraftId ?? `draft-${Date.now()}`;
    const entry: SavedDraft = {
      id,
      title: title.trim() || `三题故事：${topics.filter((t) => t.trim()).join('・') || '未命名'}`,
      description: description.trim(),
      dateStr,
      topics: [topics[0], topics[1], topics[2]],
      body,
      updatedAt: nowIso,
    };

    const existingIdx = drafts.findIndex((d) => d.id === id);
    const next =
      existingIdx >= 0
        ? [entry, ...drafts.filter((d) => d.id !== id)]
        : [entry, ...drafts];

    persistDrafts(next);
    setActiveDraftId(id);
    showFeedback(existingIdx >= 0 ? '已更新本地手稿' : '已存入本地手稿本');
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        setConfirmClear(false);
        clearTimerRef.current = null;
      }, 3200);
      return;
    }

    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setConfirmClear(false);
    setTitle('');
    setDescription('');
    setBody('');
    setActiveDraftId(null);
    setDraftTopicsOverride(null);
    setDateStr(todayDate);
    setViewMode('write');
    showFeedback('已清空当前稿纸');
  };

  const handleLoadDraft = (draft: SavedDraft) => {
    setDateStr(draft.dateStr);
    setDraftTopicsOverride([draft.topics[0], draft.topics[1], draft.topics[2]]);
    setTitle(draft.title);
    setDescription(draft.description);
    setBody(draft.body);
    setActiveDraftId(draft.id);
    setViewMode('write');
    showFeedback(`已载入「${draft.title}」`);
  };

  const handleCopyDraftMdx = async (draft: SavedDraft) => {
    const mdx = buildMdxExport({
      title: draft.title,
      description: draft.description,
      dateStr: draft.dateStr,
      topics: draft.topics,
      body: draft.body,
      series: '每日三题',
      draft: false,
    });
    const ok = await copyTextSafe(mdx);
    showFeedback(ok ? `已复制「${draft.title}」的 MDX` : '复制失败，请稍后再试');
  };

  const handleDeleteDraft = (id: string) => {
    const next = drafts.filter((d) => d.id !== id);
    persistDrafts(next);
    if (activeDraftId === id) {
      setActiveDraftId(null);
      setDraftTopicsOverride(null);
      setDateStr(todayDate);
    }
    showFeedback('已删除该条本地手稿');
  };

  return (
    <div className="space-y-8">
      {/* 1. Three Topic Slips Panel */}
      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 font-pixel text-[11px] uppercase tracking-wider text-[var(--text-primary)]">
              THREE TOPICS
            </span>
            <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
              {dateStr} · {isViewingPastDraft ? '往日手稿' : '每日固定三题'}
            </span>
          </div>

          {isViewingPastDraft && (
            <button
              type="button"
              onClick={handleBackToToday}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] hover:border-[var(--border-hover)]"
            >
              回到今日三题
            </button>
          )}
        </div>

        {/* Topic Slips */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {detection.matches.map((item, idx) => {
            const palette = HIGHLIGHT_STYLES[idx] ?? HIGHLIGHT_STYLES[0];
            const isUsed = item.used;
            const displayWord = item.topic || '（空题）';

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleInsertTopic(item.topic)}
                disabled={!item.topic}
                title={item.topic ? `点击将「${item.topic}」插入正文光标处` : '请先填写题目词'}
                className="group relative flex min-h-[96px] touch-manipulation cursor-pointer flex-col justify-between rounded-lg p-4 text-left transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                style={{
                  borderWidth: '1.5px',
                  borderStyle: isUsed ? 'solid' : 'dashed',
                  borderColor: isUsed ? palette.border : 'var(--border-subtle)',
                  backgroundColor: isUsed ? palette.bg : 'var(--bg-canvas)',
                  boxShadow: isUsed ? 'var(--shadow-pixel-sm)' : 'none',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    0{idx + 1} · {TOPIC_SLOT_LABELS[idx]}
                  </span>
                  <span
                    className="rounded-sm border px-1.5 py-0.5 font-mono text-[10px] leading-none"
                    style={{
                      borderColor: isUsed ? palette.badge : 'var(--border-subtle)',
                      color: isUsed ? palette.badge : 'var(--text-muted)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    {isUsed ? `已入文 ×${item.count}` : '待写入'}
                  </span>
                </div>

                <div className="mt-3 font-serif text-xl font-semibold tracking-wide text-[var(--text-primary)]">
                  {displayWord}
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-3.5 text-xs text-[var(--text-muted)]">
          轻点任意题目纸片，即可把该词插入正文当前光标位置；写进正文后纸片会自动盖章。
        </p>
      </section>

      {/* 2. Manuscript Paper Writing & Highlight Preview */}
      <section className="surface-card overflow-hidden">
        {/* Optional Title & Summary */}
        <div className="grid grid-cols-1 gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-2 sm:p-5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="标题（可选，留空自动按三题命名）"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-serif text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="一句话简介（可选，留空自动截取首段）"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
            <span
              className="rounded border px-2 py-0.5 font-medium"
              style={{
                borderColor: detection.allMatched ? 'var(--success)' : 'var(--border-subtle)',
                backgroundColor: detection.allMatched ? 'var(--success-soft)' : 'var(--bg-surface)',
                color: detection.allMatched ? 'var(--success)' : 'var(--text-primary)',
              }}
            >
              已入文 {detection.matchedCount}/{detection.totalActive}
            </span>
            <span className="text-[var(--text-muted)]">{stats.chars} 字</span>
            <span className="text-[var(--text-muted)]">{stats.paragraphs} 段</span>
            {hydrated && saveStamp && (
              <span className="text-[var(--text-muted)]">· 本地已存 {saveStamp}</span>
            )}
          </div>

          <div className="flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('write')}
              className="touch-manipulation cursor-pointer rounded px-2.5 py-1 transition-colors"
              style={{
                backgroundColor: viewMode === 'write' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'write' ? 'var(--text-primary)' : 'var(--text-muted)',
                fontWeight: viewMode === 'write' ? 600 : 400,
              }}
            >
              写作模式
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className="touch-manipulation cursor-pointer rounded px-2.5 py-1 transition-colors"
              style={{
                backgroundColor: viewMode === 'preview' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'preview' ? 'var(--text-primary)' : 'var(--text-muted)',
                fontWeight: viewMode === 'preview' ? 600 : 400,
              }}
            >
              高亮预览
            </button>
          </div>
        </div>

        {/* Paper Body */}
        <div
          className="p-4 sm:p-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0px, transparent calc(1.9em - 1px), var(--dot-grid-color) calc(1.9em - 1px), var(--dot-grid-color) 1.9em)',
            backgroundOrigin: 'content-box',
          }}
        >
          {viewMode === 'write' ? (
            <textarea
              ref={textareaRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="在此落笔……试着把上面的三个词自然地揉进同一个午后、一场雨，或一句没说出口的谎言里。"
              className="min-h-[280px] w-full resize-y bg-transparent font-serif text-[16px] leading-[1.9] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
          ) : (
            <div className="min-h-[280px] font-serif text-[16px] leading-[1.9] text-[var(--text-primary)]">
              {body.trim() ? (
                previewParagraphs.map((segments, pIdx) => (
                  <p key={pIdx} className="min-h-[1.9em] break-words whitespace-pre-wrap">
                    {segments.length === 0 ? (
                      '\u00a0'
                    ) : (
                      segments.map((seg, sIdx) => {
                        if (seg.topicIndex === null) {
                          return <span key={sIdx}>{seg.text}</span>;
                        }
                        const palette = HIGHLIGHT_STYLES[seg.topicIndex] ?? HIGHLIGHT_STYLES[0];
                        return (
                          <mark
                            key={sIdx}
                            className="rounded-sm border-b-2 px-0.5 text-[var(--text-primary)]"
                            style={{
                              backgroundColor: palette.bg,
                              borderBottomColor: palette.border,
                            }}
                          >
                            {seg.text}
                          </mark>
                        );
                      })
                    )}
                  </p>
                ))
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  稿纸还是空白的，切回「写作模式」写几行字再来看看高亮效果吧。
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleCopyMdx}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md bg-[var(--accent)] px-3.5 py-1.5 font-medium text-[var(--bg-canvas)] hover:opacity-90"
            >
              复制 MDX
            </button>
            <button
              type="button"
              onClick={handleDownloadMdx}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
            >
              下载 .mdx
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
            >
              存入本地手稿本
            </button>
            <button
              type="button"
              onClick={handleClearClick}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md border px-3 py-1.5 transition-colors"
              style={{
                borderColor: confirmClear ? 'var(--celeste-berry)' : 'var(--border-subtle)',
                backgroundColor: confirmClear ? 'var(--celeste-berry-soft)' : 'transparent',
                color: confirmClear ? 'var(--celeste-berry)' : 'var(--text-muted)',
              }}
            >
              {confirmClear ? '再点一次确认清空' : '清空'}
            </button>
          </div>

          {feedback && (
            <span
              role="status"
              aria-live="polite"
              className="font-mono text-xs text-[var(--accent)]"
            >
              {feedback}
            </span>
          )}
        </div>
      </section>

      {/* 3. Local Drafts Notebook */}
      <section className="surface-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
              本地手稿本
            </h2>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {drafts.length}
            </span>
          </div>
          <span className="text-xs text-[var(--text-muted)]">仅保存在当前浏览器 localStorage</span>
        </div>

        {drafts.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-muted)]">
            还没有保存的练笔草稿。写完后点「存入本地手稿本」即可暂存在这里。
          </p>
        ) : (
          <div className="space-y-3">
            {drafts.map((draft) => {
              const isCurrent = draft.id === activeDraftId;
              return (
                <article
                  key={draft.id}
                  className="rounded-lg border p-4 transition-colors"
                  style={{
                    borderColor: isCurrent ? 'var(--accent)' : 'var(--border-subtle)',
                    backgroundColor: isCurrent ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                          {draft.title}
                        </h3>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                          {draft.dateStr}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {draft.topics.map((topic, tIdx) => (
                          <span
                            key={tIdx}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                          >
                            {topic || '（空）'}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                        {draft.body.trim() || '（暂无正文）'}
                      </p>
                      <div className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
                        更新于 {formatSavedTime(draft.updatedAt)} · {countStoryStats(draft.body).chars} 字
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleLoadDraft(draft)}
                        className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-primary)] hover:border-[var(--border-hover)]"
                      >
                        载入
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyDraftMdx(draft)}
                        className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                      >
                        复制 MDX
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(draft.id)}
                        className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-subtle)] bg-transparent px-2.5 py-1 text-[var(--text-muted)] hover:border-[var(--celeste-berry)] hover:text-[var(--celeste-berry)]"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
