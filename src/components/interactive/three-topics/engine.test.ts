import { describe, expect, it } from 'vitest';
import {
  DAILY_RESET_HOUR,
  EMOTION_POOL,
  OBJECT_POOL,
  SCENE_POOL,
  buildMdxExport,
  buildMdxFilename,
  buildThreeTopicsIssueUrl,
  countStoryStats,
  detectTopics,
  formatLocalDate,
  getDailyTopics,
  getTopicDate,
  normalizeStoryParagraphs,
  tokenizeWithTopics,
} from './engine';

describe('three-topics engine', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatLocalDate(new Date(2026, 11, 27))).toBe('2026-12-27');
  });

  it('rolls over daily topic date at 04:00 local time', () => {
    expect(DAILY_RESET_HOUR).toBe(4);
    expect(getTopicDate(new Date(2026, 11, 28, 0, 0, 0))).toBe('2026-12-27');
    expect(getTopicDate(new Date(2026, 11, 28, 3, 59, 59))).toBe('2026-12-27');
    expect(getTopicDate(new Date(2026, 11, 28, 4, 0, 0))).toBe('2026-12-28');
    expect(getTopicDate(new Date(2026, 11, 28, 22, 30, 0))).toBe('2026-12-28');
  });

  it('returns pinned daily topics for configured dates and deterministic fallback otherwise', () => {
    expect(getDailyTopics('2026-12-27')).toEqual(['地铁', '抽奖', '巧乐兹']);
    expect(getDailyTopics('2026-12-27', 0)).toEqual(['地铁', '抽奖', '巧乐兹']);

    const a = getDailyTopics('2026-12-28', 0);
    const b = getDailyTopics('2026-12-28', 0);
    const c = getDailyTopics('2026-12-28', 1);
    const d = getDailyTopics('2026-12-29', 0);

    expect(a).toEqual(b);
    expect(OBJECT_POOL).toContain(a[0]);
    expect(SCENE_POOL).toContain(a[1]);
    expect(EMOTION_POOL).toContain(a[2]);
    expect(new Set(a).size).toBe(3);

    // Different salt or date should produce a different tuple
    expect(c).not.toEqual(a);
    expect(d).not.toEqual(a);
  });

  it('detects topic occurrences case-insensitively and computes completion', () => {
    const text = '午后三点，我把旧书签夹进书页里。那个旧书签还带着红茶的香气。';
    const result = detectTopics(text, ['旧书签', '午后三点', '约定']);

    expect(result.matches[0]).toEqual({ topic: '旧书签', count: 2, used: true });
    expect(result.matches[1]).toEqual({ topic: '午后三点', count: 1, used: true });
    expect(result.matches[2]).toEqual({ topic: '约定', count: 0, used: false });
    expect(result.matchedCount).toBe(2);
    expect(result.totalActive).toBe(3);
    expect(result.allMatched).toBe(false);

    const caseResult = detectTopics('Hello WORLD, hello!', ['HELLO', 'world', '']);
    expect(caseResult.matches[0].count).toBe(2);
    expect(caseResult.matches[1].count).toBe(1);
    expect(caseResult.totalActive).toBe(2);
    expect(caseResult.allMatched).toBe(true);
  });

  it('tokenizes text losslessly and prefers longer topic matches', () => {
    const source = '在告别信里写下最后一次告别，风吹过窗台。';
    const segments = tokenizeWithTopics(source, ['告别', '告别信', '风']);

    expect(segments.map((s) => s.text).join('')).toBe(source);
    expect(segments).toEqual([
      { text: '在', topicIndex: null },
      { text: '告别信', topicIndex: 1 },
      { text: '里写下最后一次', topicIndex: null },
      { text: '告别', topicIndex: 0 },
      { text: '，', topicIndex: null },
      { text: '风', topicIndex: 2 },
      { text: '吹过窗台。', topicIndex: null },
    ]);

    expect(tokenizeWithTopics('', ['告别'])).toEqual([]);
    expect(tokenizeWithTopics('纯文本', ['', '  '])).toEqual([{ text: '纯文本', topicIndex: null }]);
  });

  it('counts effective characters and paragraphs accurately', () => {
    expect(countStoryStats('')).toEqual({ chars: 0, paragraphs: 0 });
    expect(countStoryStats('   \n\n  ')).toEqual({ chars: 0, paragraphs: 0 });
    expect(countStoryStats('第一段 有空格。\n\n第二段。\r\n第三段')).toEqual({
      chars: 14,
      paragraphs: 3,
    });
  });

  it('builds safe filenames and Astro-compatible MDX exports', () => {
    expect(buildMdxFilename('2026-12-27')).toBe('san-dai-2026-12-27.mdx');

    const mdx = buildMdxExport({
      title: '下雨天的"旧书签" \\ 残页',
      description: '',
      dateStr: '2026-12-27',
      topics: ['旧书签', '梅雨季', '未寄出的信'],
      body: '梅雨季的空气潮湿得仿佛能拧出水来，我翻开借来的小说，发现一枚旧书签。上面写着一句关于未寄出的信的涂鸦，字迹已经被水汽晕开了许多。\n\n第二段。',
    });

    expect(mdx).toContain('title: "下雨天的\\"旧书签\\" \\\\ 残页"');
    expect(mdx).toContain('pubDate: 2026-12-27');
    expect(mdx).toContain('kind: "fiction"');
    expect(mdx).toContain('series: "每日三题"');
    expect(mdx).toContain('topics:\n  - "旧书签"\n  - "梅雨季"\n  - "未寄出的信"');
    expect(mdx).toContain('draft: false');
    expect(mdx).toContain('。\n\n第二段。');
    // Description truncated from first paragraph at 60 chars + ellipsis
    const descMatch = mdx.match(/^description: "([^"]+)"$/m);
    expect(descMatch).not.toBeNull();
    expect(descMatch![1].endsWith('…')).toBe(true);
    expect(descMatch![1].length).toBe(61);

    // Single newlines are converted into Markdown blank lines
    expect(normalizeStoryParagraphs('第一段\n第二段\r\n\r\n\r\n  第三段  ')).toBe(
      '第一段\n\n第二段\n\n第三段'
    );
    const singleBreakMdx = buildMdxExport({
      title: '测试分段',
      description: '',
      dateStr: '2026-12-27',
      topics: ['地铁', '抽奖', '巧乐兹'],
      body: '第一行\n第二行\n第三行',
    });
    expect(singleBreakMdx).toContain('第一行\n\n第二行\n\n第三行');

    const fallbackMdx = buildMdxExport({
      title: '   ',
      description: '手动简介',
      dateStr: '2026-12-27',
      topics: ['风铃', '初雪', '秘密'],
      author: 'pigeon',
      body: '正文内容。',
      draft: true,
    });
    expect(fallbackMdx).toContain('title: "风铃・初雪・秘密"');
    expect(fallbackMdx).toContain('author: "pigeon"');
    expect(fallbackMdx).toContain('description: "手动简介"');
    expect(fallbackMdx).toContain('draft: true');
  });

  it('keeps all topic pools crisp, unique, and free of "的" phrases', () => {
    const allWords = [...OBJECT_POOL, ...SCENE_POOL, ...EMOTION_POOL];
    expect(new Set(allWords).size).toBe(allWords.length);
    for (const word of allWords) {
      expect(word).not.toContain('的');
      expect(word.length).toBeGreaterThanOrEqual(2);
      expect(word.length).toBeLessThanOrEqual(4);
    }
  });

  it('builds prefilled GitHub Issue URLs and flags oversized stories', () => {
    const base = 'https://github.com/pigeon160/pigeon160.github.io/issues/new?template=three-topics.yml';
    const normal = buildThreeTopicsIssueUrl(base, {
      title: '末班车与巧乐兹',
      dateStr: '2026-12-27',
      topics: ['地铁', '抽奖', '巧乐兹'],
      author: '路人甲',
      body: '我在地铁口抽奖赢了一根巧乐兹。',
    });

    expect(normal.storyTruncated).toBe(false);
    expect(normal.url.length).toBeLessThanOrEqual(3800);
    const parsed = new URL(normal.url);
    expect(parsed.searchParams.get('template')).toBe('three-topics.yml');
    expect(parsed.searchParams.get('title')).toBe('[三题投稿] 末班车与巧乐兹 (2026-12-27)');
    expect(parsed.searchParams.get('title_text')).toBe('末班车与巧乐兹');
    expect(parsed.searchParams.get('date')).toBe('2026-12-27');
    expect(parsed.searchParams.get('topics')).toBe('地铁, 抽奖, 巧乐兹');
    expect(parsed.searchParams.get('author')).toBe('路人甲');
    expect(parsed.searchParams.get('story')).toBe('我在地铁口抽奖赢了一根巧乐兹。');

    // 900 Chinese chars expand to >8000 bytes after UTF-8 percent-encoding (triggers GitHub HTTP 414)
    const fallback = buildThreeTopicsIssueUrl(base, {
      title: '  ',
      dateStr: '2026-12-27',
      topics: ['地铁', '抽奖', '巧乐兹'],
      body: '字'.repeat(900),
    });
    expect(fallback.storyTruncated).toBe(true);
    expect(fallback.url.length).toBeLessThanOrEqual(3800);
    const parsedFallback = new URL(fallback.url);
    expect(parsedFallback.searchParams.get('title_text')).toBe('地铁・抽奖・巧乐兹');
    expect(parsedFallback.searchParams.get('author')).toBeNull();
    expect(parsedFallback.searchParams.get('story')).toBeNull();
  });
});
