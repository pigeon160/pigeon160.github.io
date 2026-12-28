import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildMdxExport,
  buildThreeTopicsIssueUrl,
  countStoryStats,
  detectTopics,
  getDailyTopics,
  getTopicDate,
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
  description?: string;
  author?: string;
  dateStr: string;
  topics: ThreeTopics;
  body: string;
  updatedAt: string;
}

interface CurrentWorkspaceState {
  dateStr: string;
  title: string;
  author?: string;
  description?: string;
  body: string;
  activeDraftId: string | null;
}

export interface ThreeTopicsStudioProps {
  initialDate?: string;
  issueBaseUrl?: string;
}

function isThreeTopics(value: unknown): value is ThreeTopics {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((item) => typeof item === 'string')
  );
}

function formatSavedTime(iso: unknown): string {
  if (typeof iso !== 'string' || !iso) return '未知时间';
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

export default function ThreeTopicsStudio({
  initialDate = '2026-01-01',
  issueBaseUrl = '',
}: ThreeTopicsStudioProps) {
  const safeInitialDate = /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : '2026-01-01';

  const [todayDate, setTodayDate] = useState<string>(safeInitialDate);
  const [dateStr, setDateStr] = useState<string>(safeInitialDate);
  const [draftTopicsOverride, setDraftTopicsOverride] = useState<ThreeTopics | null>(null);
  const [title, setTitle] = useState<string>('');
  const [author, setAuthor] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [viewMode, setViewMode] = useState<'write' | 'preview'>('write');
  const [focusedTopicIndex, setFocusedTopicIndex] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<SavedDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [saveStamp, setSaveStamp] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [submitNotice, setSubmitNotice] = useState<{
    url: string;
    storyTruncated: boolean;
    popupBlocked: boolean;
    copied: boolean | null;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const latestWorkspaceRef = useRef<CurrentWorkspaceState>({
    dateStr: safeInitialDate,
    title: '',
    author: '',
    body: '',
    activeDraftId: null,
  });
  const hasDraftOverrideRef = useRef<boolean>(false);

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
    const localToday = getTopicDate(new Date());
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
              typeof d.title === 'string' &&
              typeof d.dateStr === 'string' &&
              typeof d.body === 'string' &&
              typeof d.updatedAt === 'string' &&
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
              (parsed.title && parsed.title.trim())
          );

          // Always refresh empty workspaces to today's canonical fixed topics
          if (!hasContent && restoredDate !== localToday) {
            setDateStr(localToday);
            setDraftTopicsOverride(null);
            setActiveDraftId(null);
          } else {
            setDateStr(restoredDate);
            setTitle(typeof parsed.title === 'string' ? parsed.title : '');
            setAuthor(typeof parsed.author === 'string' ? parsed.author : '');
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

  // Keep latest workspace ref synced for unload flush & 04:00 rollover check
  useEffect(() => {
    latestWorkspaceRef.current = {
      dateStr,
      title,
      author,
      body,
      activeDraftId,
    };
  }, [dateStr, title, author, body, activeDraftId]);

  useEffect(() => {
    hasDraftOverrideRef.current = draftTopicsOverride !== null;
  }, [draftTopicsOverride]);

  // Lightweight minute check for the 04:00 daily rollover boundary
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setInterval(() => {
      const nextToday = getTopicDate(new Date());
      setTodayDate((prevToday) => {
        if (prevToday === nextToday) return prevToday;
        const latest = latestWorkspaceRef.current;
        const isIdleEmpty =
          !latest.body.trim() &&
          !latest.title.trim() &&
          !latest.activeDraftId &&
          !hasDraftOverrideRef.current;
        if (isIdleEmpty) {
          setDateStr(nextToday);
        }
        return nextToday;
      });
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [hydrated]);

  const flushWorkspaceSave = useCallback(() => {
    try {
      window.localStorage.setItem(
        CURRENT_STORAGE_KEY,
        JSON.stringify(latestWorkspaceRef.current)
      );
      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      setSaveStamp((prev) => (prev === stamp ? prev : stamp));
    } catch {
      // Ignore quota errors
    }
  }, []);

  // Debounced auto-save to localStorage (500ms) + immediate flush on pagehide/unmount
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      flushWorkspaceSave();
    }, 500);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [hydrated, dateStr, title, author, body, activeDraftId, flushWorkspaceSave]);

  useEffect(() => {
    if (!hydrated) return;
    const onPageHide = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      flushWorkspaceSave();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      onPageHide();
    };
  }, [hydrated, flushWorkspaceSave]);

  const detection = useMemo(() => detectTopics(body, topics), [body, topics]);
  const stats = useMemo(() => countStoryStats(body), [body]);

  // Only tokenize full text while preview mode is active
  const previewParagraphs = useMemo(() => {
    if (viewMode !== 'preview') return [];
    const lines = body.split(/\r?\n/);
    return lines.map((line) => tokenizeWithTopics(line, topics));
  }, [viewMode, body, topics]);

  // Precompute draft metadata so typing doesn't recompute stats/dates for all drafts
  const draftItems = useMemo(
    () =>
      drafts.map((draft) => ({
        draft,
        chars: countStoryStats(draft.body).chars,
        formattedTime: formatSavedTime(draft.updatedAt),
      })),
    [drafts]
  );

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
      description: '',
      dateStr,
      topics,
      author,
      body,
      series: '每日三题',
      draft: false,
    });

  const handleCopyMdx = async () => {
    const ok = await copyTextSafe(buildCurrentMdx());
    showFeedback(ok ? '已复制 MDX 源码到剪贴板' : '复制失败，请手动选中复制');
  };

  const handleSubmitIssue = () => {
    if (!body.trim()) {
      showFeedback('先写完故事正文再提交投稿吧');
      return;
    }
    if (!issueBaseUrl) {
      showFeedback('未配置投稿队列地址，请先使用「复制 MDX」');
      return;
    }
    const { url, storyTruncated } = buildThreeTopicsIssueUrl(issueBaseUrl, {
      title,
      dateStr,
      topics,
      author,
      body,
    });

    // Open synchronously inside the click gesture so Safari/mobile browsers never block the popup
    const popup = window.open(url, '_blank', 'noopener,noreferrer');
    const popupBlocked = popup === null;

    setSubmitNotice({
      url,
      storyTruncated,
      popupBlocked,
      copied: storyTruncated ? null : false,
    });

    if (storyTruncated) {
      void copyTextSafe(body.trim()).then((ok) => {
        setSubmitNotice((prev) => (prev && prev.url === url ? { ...prev, copied: ok } : prev));
        showFeedback(
          ok
            ? '正文较长已复制到剪贴板，请在 GitHub 投稿页粘贴正文后 Submit'
            : '正文较长未写入 URL，请点下方「复制正文」后粘贴到 GitHub 投稿页'
        );
      });
      return;
    }

    showFeedback(
      popupBlocked
        ? '浏览器拦截了新窗口，请点击下方「打开 GitHub 投稿页 ↗」'
        : '已打开 GitHub 投稿页，点击 Submit 即可进入站长审核队列'
    );
  };

  const handleCopyStoryBody = async () => {
    const ok = await copyTextSafe(body.trim());
    setSubmitNotice((prev) => (prev ? { ...prev, copied: ok } : prev));
    showFeedback(ok ? '已复制故事正文，可直接粘贴到 GitHub 投稿页' : '复制失败，请手动全选正文复制');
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
      title: title.trim() || topics.filter((t) => t.trim()).join('・') || '未命名',
      author: author.trim() || undefined,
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

  const handleSwitchMode = (nextMode: 'write' | 'preview') => {
    setViewMode(nextMode);
    if (nextMode === 'write') {
      setFocusedTopicIndex(null);
    }
  };

  const handleToggleFocusTopic = (index: number) => {
    setFocusedTopicIndex((prev) => (prev === index ? null : index));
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
    setAuthor('');
    setBody('');
    setActiveDraftId(null);
    setDraftTopicsOverride(null);
    setDateStr(todayDate);
    setFocusedTopicIndex(null);
    setSubmitNotice(null);
    setViewMode('write');
    showFeedback('已清空当前稿纸');
  };

  const handleLoadDraft = (draft: SavedDraft) => {
    setDateStr(draft.dateStr);
    setDraftTopicsOverride([draft.topics[0], draft.topics[1], draft.topics[2]]);
    setTitle(draft.title);
    setAuthor(draft.author ?? '');
    setBody(draft.body);
    setActiveDraftId(draft.id);
    setViewMode('write');
    showFeedback(`已载入「${draft.title}」`);
  };

  const handleCopyDraftMdx = async (draft: SavedDraft) => {
    const mdx = buildMdxExport({
      title: draft.title,
      description: draft.description ?? '',
      dateStr: draft.dateStr,
      topics: draft.topics,
      author: draft.author,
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
              {dateStr} · {isViewingPastDraft ? '往日手稿' : '每日固定三题（04:00 刷新）'}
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
            const isFocused = viewMode === 'preview' && focusedTopicIndex === idx;
            const isDimmed = viewMode === 'preview' && focusedTopicIndex !== null && focusedTopicIndex !== idx;
            const displayWord = item.topic || '（空题）';

            return (
              <button
                key={idx}
                type="button"
                data-topic={String(idx)}
                onClick={() => {
                  if (viewMode === 'preview' && isUsed) {
                    handleToggleFocusTopic(idx);
                  } else {
                    handleInsertTopic(item.topic);
                  }
                }}
                disabled={!item.topic}
                title={
                  !item.topic
                    ? '请先填写题目词'
                    : viewMode === 'preview' && isUsed
                      ? `点击切换「${item.topic}」聚光灯聚焦`
                      : `点击将「${item.topic}」插入正文光标处`
                }
                className={[
                  'group relative flex min-h-[96px] touch-manipulation cursor-pointer flex-col justify-between rounded-lg p-4 text-left transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60',
                  isUsed ? 'san-dai-slip-active' : '',
                  isFocused ? 'san-dai-slip-focus' : '',
                  isDimmed ? 'opacity-50' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  borderWidth: '1.5px',
                  borderStyle: isUsed ? 'solid' : 'dashed',
                  borderColor: isUsed ? palette.border : 'var(--border-subtle)',
                  backgroundColor: isUsed ? palette.bg : 'var(--bg-canvas)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    0{idx + 1} · {TOPIC_SLOT_LABELS[idx]}
                  </span>
                  <span
                    className={[
                      'rounded-sm border px-1.5 py-0.5 font-mono text-[10px] leading-none',
                      isUsed ? 'san-dai-stamp' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{
                      borderColor: isUsed ? palette.badge : 'var(--border-subtle)',
                      color: isUsed ? palette.badge : 'var(--text-muted)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    {isUsed ? `✦ 已入文 ×${item.count}` : '待写入'}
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
          {viewMode === 'preview'
            ? '高亮预览中：点击已入文纸片或正文流光词，即可打聚光灯单独聚焦该题。'
            : '轻点任意题目纸片，即可把该词插入正文当前光标位置；写进正文后纸片会自动盖章。'}
        </p>
      </section>

      {/* 2. Manuscript Paper Writing & Highlight Preview */}
      <section className="surface-card overflow-hidden">
        {/* Optional Title & Author */}
        <div className="grid grid-cols-1 gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-[1fr_180px] sm:p-5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="标题（可选，留空自动按三题命名）"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-serif text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="署名（可选）"
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
            <span
              className={[
                'rounded border px-2 py-0.5 font-medium',
                detection.allMatched ? 'san-dai-complete-badge' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={
                detection.allMatched
                  ? undefined
                  : {
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }
              }
            >
              {detection.allMatched
                ? `✦ 三题全入文 ${detection.matchedCount}/${detection.totalActive}`
                : `已入文 ${detection.matchedCount}/${detection.totalActive}`}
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
              onClick={() => handleSwitchMode('write')}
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
              onClick={() => handleSwitchMode('preview')}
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
                <>
                  {/* Spotlight Legend Strip */}
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[var(--border-subtle)] pb-3 font-sans text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {detection.matches.map((item, idx) => {
                        const isFocused = focusedTopicIndex === idx;
                        const isDimmed = focusedTopicIndex !== null && focusedTopicIndex !== idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            data-topic={String(idx)}
                            data-focused={isFocused ? 'true' : 'false'}
                            data-dimmed={isDimmed ? 'true' : 'false'}
                            disabled={!item.used}
                            onClick={() => handleToggleFocusTopic(idx)}
                            className="san-dai-legend-pill inline-flex touch-manipulation cursor-pointer items-center gap-1 rounded px-2 py-0.5 disabled:cursor-default disabled:opacity-45"
                          >
                            <span className="san-dai-mark-dot" aria-hidden="true">✦</span>
                            <span className="font-serif font-medium">{item.topic || '空题'}</span>
                            <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                              ×{item.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                      {focusedTopicIndex !== null ? '再点一次取消聚光灯' : '点击任意题词可打聚光灯'}
                    </span>
                  </div>

                  {previewParagraphs.map((segments, pIdx) => (
                    <p key={pIdx} className="min-h-[1.9em] break-words whitespace-pre-wrap">
                      {segments.length === 0 ? (
                        '\u00a0'
                      ) : (
                        segments.map((seg, sIdx) => {
                          if (seg.topicIndex === null) {
                            return <span key={sIdx}>{seg.text}</span>;
                          }
                          const isFocused = focusedTopicIndex === seg.topicIndex;
                          const isDimmed =
                            focusedTopicIndex !== null && focusedTopicIndex !== seg.topicIndex;
                          return (
                            <mark
                              key={sIdx}
                              data-topic={String(seg.topicIndex)}
                              title={`点击切换「${seg.text}」聚光灯`}
                              onClick={() => handleToggleFocusTopic(seg.topicIndex!)}
                              className={[
                                'san-dai-mark',
                                isFocused ? 'san-dai-mark-focus' : '',
                                isDimmed ? 'san-dai-mark-dim' : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <span className="san-dai-mark-dot" aria-hidden="true">✦</span>
                              <span>{seg.text}</span>
                            </mark>
                          );
                        })
                      )}
                    </p>
                  ))}
                </>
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
              onClick={handleSubmitIssue}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md bg-[var(--accent)] px-3.5 py-1.5 font-medium text-[var(--bg-canvas)] hover:opacity-90"
            >
              提交投稿 ↗
            </button>
            <button
              type="button"
              onClick={handleCopyMdx}
              className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
            >
              复制 MDX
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

        {/* Submission fallback / long-story helper banner */}
        {submitNotice && (submitNotice.storyTruncated || submitNotice.popupBlocked) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-xs sm:px-5">
            <div className="min-w-0 flex-1 leading-relaxed text-[var(--text-secondary)]">
              {submitNotice.popupBlocked && (
                <div className="font-medium text-[var(--text-primary)]">
                  浏览器拦截了新标签页，请点击右侧直达链接打开投稿页。
                </div>
              )}
              {submitNotice.storyTruncated && (
                <div>
                  {submitNotice.copied === true
                    ? '正文较长，为避免 GitHub 414 报错已自动省略 URL 中的正文并复制到剪贴板，请在投稿页「故事正文」框内粘贴后提交。'
                    : submitNotice.copied === false
                      ? '正文较长，为避免 GitHub 414 报错已省略 URL 中的正文，自动复制未成功，请点击「复制正文」后粘贴到投稿页。'
                      : '正文较长，为避免 GitHub 414 报错已省略 URL 中的正文，正在尝试复制到剪贴板…'}
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {submitNotice.storyTruncated && (
                <button
                  type="button"
                  onClick={handleCopyStoryBody}
                  className="kinetic-btn touch-manipulation cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
                >
                  复制正文
                </button>
              )}
              <a
                href={submitNotice.url}
                target="_blank"
                rel="noopener noreferrer"
                className="kinetic-btn rounded-md bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--bg-canvas)] hover:opacity-90"
              >
                打开 GitHub 投稿页 ↗
              </a>
              <button
                type="button"
                onClick={() => setSubmitNotice(null)}
                aria-label="关闭提示"
                className="cursor-pointer rounded px-1.5 py-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ×
              </button>
            </div>
          </div>
        )}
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
            {draftItems.map(({ draft, chars, formattedTime }) => {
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
                        更新于 {formattedTime} · {chars} 字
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
