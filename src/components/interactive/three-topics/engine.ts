/**
 * Pure logic engine for the "Daily Three Topics" (每日三题 / 三題噺) writing tool.
 * Strictly side-effect free and decoupled from UI/runtime globals.
 */

export type ThreeTopics = [string, string, string];

export interface TopicMatch {
  topic: string;
  count: number;
  used: boolean;
}

export interface TopicDetectionResult {
  matches: TopicMatch[];
  matchedCount: number;
  totalActive: number;
  allMatched: boolean;
}

export interface HighlightSegment {
  text: string;
  topicIndex: number | null;
}

export interface StoryStats {
  chars: number;
  paragraphs: number;
}

export interface MdxExportInput {
  title: string;
  description: string;
  dateStr: string;
  topics: readonly [string, string, string];
  author?: string;
  body: string;
  series?: string;
  draft?: boolean;
}

/** 器物 / 意象 */
export const OBJECT_POOL: readonly string[] = [
  '书签',
  '钥匙',
  '弹珠',
  '雨伞',
  '怀表',
  '车票',
  '饼干盒',
  '红茶',
  '风铃',
  '胶卷',
  '借书卡',
  '羽毛',
  '纸鹤',
  '钢笔',
  '信封',
  '八音盒',
  '磁带',
  '柠檬糖',
  '绷带',
  '干花',
  '手账',
  '镜子',
  '发夹',
  '耳机',
  '方糖',
  '火柴',
  '围巾',
  '牛奶盒',
  '明信片',
  '黑板擦',
  '玻璃瓶',
  '纽扣',
  '手电筒',
  '纸飞机',
  '巧乐兹',
  '硬币',
  '快递盒',
  '门票',
  '雨衣',
  '气球',
  '闹钟',
  '扑克牌',
  '口香糖',
  '收音机',
  '发票',
  '橡皮',
  '泡面',
  '猫粮',
  '徽章',
  '指南针',
];

/** 场景 / 时令 */
export const SCENE_POOL: readonly string[] = [
  '地铁',
  '天台',
  '末班车',
  '旧校舍',
  '车站',
  '初雪',
  '梅雨',
  '屋檐',
  '旧书店',
  '便利店',
  '教室',
  '图书室',
  '坂道',
  '贩卖机',
  '走廊',
  '夏夜',
  '晨雾',
  '长椅',
  '桥洞',
  '阁楼',
  '电影院',
  '河堤',
  '月台',
  '操场',
  '路灯',
  '楼梯间',
  '凌晨',
  '钟楼',
  '花店',
  '防波堤',
  '隧道',
  '温室',
  '广场',
  '电梯',
  '阳台',
  '候车室',
  '夜市',
  '水族馆',
  '天桥',
  '小卖部',
  '洗衣房',
  '候机厅',
  '台风',
  '日落',
  '停电',
  '午休',
  '地下室',
  '游乐园',
];

/** 动作 / 情绪 / 抽象 */
export const EMOTION_POOL: readonly string[] = [
  '抽奖',
  '说谎',
  '遗忘',
  '约定',
  '失眠',
  '重逢',
  '秘密',
  '迟到',
  '告别',
  '偷听',
  '沉默',
  '误解',
  '借口',
  '回声',
  '倒计时',
  '嫉妒',
  '妥协',
  '饶恕',
  '叹息',
  '等待',
  '伪装',
  '犹豫',
  '失约',
  '坦白',
  '偏爱',
  '错觉',
  '后悔',
  '逞强',
  '逃避',
  '悸动',
  '发呆',
  '梦游',
  '走神',
  '余温',
  '祈祷',
  '释怀',
  '打赌',
  '暗号',
  '迷路',
  '偶遇',
  '私奔',
  '换乘',
  '加班',
  '翘课',
  '许愿',
  '失联',
  '借条',
  '假装',
];

/**
 * Hour of day (local time, 0-23) when the daily three topics roll over.
 * Times from 00:00 to 03:59 belong to the previous day's topic set.
 */
export const DAILY_RESET_HOUR = 4;

/**
 * Format a Date object into local YYYY-MM-DD.
 */
export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Compute the effective topic date string (YYYY-MM-DD) using a daily rollover hour.
 * With the default resetHour = 4, 2026-12-28 03:59 still maps to '2026-12-27'.
 */
export function getTopicDate(date: Date, resetHour = DAILY_RESET_HOUR): string {
  const shifted = new Date(date.getTime() - resetHour * 3600 * 1000);
  return formatLocalDate(shifted);
}

/**
 * FNV-1a 32-bit string hash.
 */
function hashString(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * mulberry32 PRNG returning a float in [0, 1).
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Manually pinned daily topics by YYYY-MM-DD date string.
 * Dates listed here always return the exact configured three words.
 */
export const PINNED_DAILY_TOPICS: Readonly<Record<string, ThreeTopics>> = {
  '2026-12-27': ['地铁', '抽奖', '巧乐兹'],
};

/**
 * Deterministically pick three topics for a given date string and salt.
 * `salt = 0` checks `PINNED_DAILY_TOPICS` first, then falls back to the deterministic pool draw.
 */
export function getDailyTopics(dateStr: string, salt = 0): ThreeTopics {
  const safeSalt = Math.max(0, Math.floor(Number.isFinite(salt) ? salt : 0));
  if (safeSalt === 0) {
    const pinned = PINNED_DAILY_TOPICS[dateStr.trim()];
    if (pinned) {
      return [pinned[0], pinned[1], pinned[2]];
    }
  }

  const seed = hashString(`san-dai::${dateStr}::${safeSalt}`);
  const rng = createRng(seed);

  const obj = OBJECT_POOL[Math.floor(rng() * OBJECT_POOL.length)];
  const scene = SCENE_POOL[Math.floor(rng() * SCENE_POOL.length)];
  const emotion = EMOTION_POOL[Math.floor(rng() * EMOTION_POOL.length)];

  return [obj, scene, emotion];
}

/**
 * Count non-overlapping case-insensitive occurrences of needle in haystack.
 */
function countOccurrences(haystackLower: string, needleLower: string): number {
  if (!needleLower) return 0;
  let count = 0;
  let idx = 0;
  while (idx <= haystackLower.length - needleLower.length) {
    const found = haystackLower.indexOf(needleLower, idx);
    if (found === -1) break;
    count += 1;
    idx = found + needleLower.length;
  }
  return count;
}

/**
 * Detect how many times each topic appears in the story text (case-insensitive).
 */
export function detectTopics(text: string, topics: readonly string[]): TopicDetectionResult {
  const lowerText = text.toLowerCase();
  const matches: TopicMatch[] = topics.map((raw) => {
    const topic = raw.trim();
    if (!topic) {
      return { topic: '', count: 0, used: false };
    }
    const count = countOccurrences(lowerText, topic.toLowerCase());
    return { topic, count, used: count > 0 };
  });

  const activeMatches = matches.filter((m) => m.topic.length > 0);
  const matchedCount = activeMatches.filter((m) => m.used).length;
  const totalActive = activeMatches.length;

  return {
    matches,
    matchedCount,
    totalActive,
    allMatched: totalActive > 0 && matchedCount === totalActive,
  };
}

/**
 * Split text into plain and highlighted segments according to topic matches.
 * Longer topic strings take precedence to prevent shorter substrings from shadowing them.
 */
export function tokenizeWithTopics(text: string, topics: readonly string[]): HighlightSegment[] {
  if (!text) return [];

  const entries = topics
    .map((raw, topicIndex) => {
      const trimmed = raw.trim();
      return {
        lower: trimmed.toLowerCase(),
        length: trimmed.length,
        topicIndex,
      };
    })
    .filter((e) => e.length > 0)
    .sort((a, b) => b.length - a.length || a.topicIndex - b.topicIndex);

  if (entries.length === 0) {
    return [{ text, topicIndex: null }];
  }

  const lowerText = text.toLowerCase();
  const segments: HighlightSegment[] = [];
  let cursor = 0;
  let plainStart = 0;

  while (cursor < text.length) {
    let matched: { length: number; topicIndex: number } | null = null;
    for (const entry of entries) {
      if (lowerText.startsWith(entry.lower, cursor)) {
        matched = { length: entry.length, topicIndex: entry.topicIndex };
        break;
      }
    }

    if (matched) {
      if (cursor > plainStart) {
        segments.push({ text: text.slice(plainStart, cursor), topicIndex: null });
      }
      segments.push({
        text: text.slice(cursor, cursor + matched.length),
        topicIndex: matched.topicIndex,
      });
      cursor += matched.length;
      plainStart = cursor;
    } else {
      cursor += 1;
    }
  }

  if (plainStart < text.length) {
    segments.push({ text: text.slice(plainStart), topicIndex: null });
  }

  return segments;
}

/**
 * Count effective non-whitespace characters and non-empty paragraphs.
 */
export function countStoryStats(text: string): StoryStats {
  const chars = text.replace(/\s+/g, '').length;
  const paragraphs = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0).length;
  return { chars, paragraphs };
}

/**
 * Build the default MDX filename for a given local date string.
 */
export function buildMdxFilename(dateStr: string): string {
  const clean = dateStr.trim().replace(/[^0-9-]/g, '');
  return `san-dai-${clean || 'draft'}.mdx`;
}

/**
 * Escape a string for safe inclusion inside YAML double quotes.
 */
function escapeYamlDoubleQuoted(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

/**
 * Normalize single line breaks between paragraphs into Markdown blank lines (`\n\n`)
 * so exported stories never collapse into a single wall of text.
 */
export function normalizeStoryParagraphs(body: string): string {
  return body
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n\n');
}

/**
 * Build an Astro-compatible MDX file strictly matching the `writing` collection schema.
 */
export function buildMdxExport(input: MdxExportInput): string {
  const normalizedTopics: ThreeTopics = [
    input.topics[0].trim(),
    input.topics[1].trim(),
    input.topics[2].trim(),
  ];

  const fallbackTitle = normalizedTopics.filter(Boolean).join('・') || '未命名';
  const title = input.title.trim() || fallbackTitle;

  const trimmedBody = normalizeStoryParagraphs(input.body);
  const firstParagraph =
    trimmedBody
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? '';
  const autoDesc =
    firstParagraph.length > 60 ? `${firstParagraph.slice(0, 60)}…` : firstParagraph;
  const description = input.description.trim() || autoDesc || fallbackTitle;

  const pubDate = /^\d{4}-\d{2}-\d{2}$/.test(input.dateStr.trim())
    ? input.dateStr.trim()
    : '2026-01-01';
  const series = (input.series ?? '每日三题').trim() || '每日三题';
  const author = (input.author ?? '').trim();
  const draft = Boolean(input.draft);

  const lines = [
    '---',
    `title: "${escapeYamlDoubleQuoted(title)}"`,
    `description: "${escapeYamlDoubleQuoted(description)}"`,
    `pubDate: ${pubDate}`,
    'kind: "fiction"',
    `series: "${escapeYamlDoubleQuoted(series)}"`,
    ...(author ? [`author: "${escapeYamlDoubleQuoted(author)}"`] : []),
    'topics:',
    ...normalizedTopics.map((topic) => `  - "${escapeYamlDoubleQuoted(topic)}"`),
    `draft: ${draft ? 'true' : 'false'}`,
    '---',
    '',
    trimmedBody,
    '',
  ];

  return lines.join('\n');
}

export interface ThreeTopicsIssueInput {
  title: string;
  dateStr: string;
  topics: readonly [string, string, string];
  author?: string;
  body: string;
}

export interface ThreeTopicsIssueUrlResult {
  url: string;
  storyTruncated: boolean;
}

const MAX_ISSUE_URL_LENGTH = 3800;

/**
 * Build a prefilled GitHub Issue URL matching `.github/ISSUE_TEMPLATE/three-topics.yml`.
 * Measures the encoded URL length against MAX_ISSUE_URL_LENGTH so Chinese stories (9 bytes/char
 * after UTF-8 percent-encoding) and GitHub's `/login?return_to=...` double-encoding never trigger HTTP 414.
 */
export function buildThreeTopicsIssueUrl(
  issueBaseUrl: string,
  input: ThreeTopicsIssueInput
): ThreeTopicsIssueUrlResult {
  const normalizedTopics: ThreeTopics = [
    input.topics[0].trim(),
    input.topics[1].trim(),
    input.topics[2].trim(),
  ];
  const fallbackTitle = normalizedTopics.filter(Boolean).join('・') || '未命名';
  const finalTitle = input.title.trim() || fallbackTitle;
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(input.dateStr.trim())
    ? input.dateStr.trim()
    : '2026-01-01';
  const author = (input.author ?? '').trim();
  const trimmedBody = input.body.trim();

  const sep = issueBaseUrl.includes('?') ? '&' : '?';
  const params = new URLSearchParams({
    title: `[三题投稿] ${finalTitle} (${dateStr})`,
    title_text: finalTitle,
    date: dateStr,
    topics: normalizedTopics.filter(Boolean).join(', '),
  });
  if (author) {
    params.set('author', author);
  }

  const baseUrl = `${issueBaseUrl}${sep}${params.toString()}`;
  params.set('story', trimmedBody);
  const fullUrl = `${issueBaseUrl}${sep}${params.toString()}`;

  if (fullUrl.length <= MAX_ISSUE_URL_LENGTH) {
    return {
      url: fullUrl,
      storyTruncated: false,
    };
  }

  return {
    url: baseUrl,
    storyTruncated: true,
  };
}
