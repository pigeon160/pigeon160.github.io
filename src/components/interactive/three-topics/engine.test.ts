import { describe, expect, it } from 'vitest';
import {
  EMOTION_POOL,
  OBJECT_POOL,
  SCENE_POOL,
  buildMdxExport,
  buildMdxFilename,
  countStoryStats,
  detectTopics,
  formatLocalDate,
  getDailyTopics,
  tokenizeWithTopics,
} from './engine';

describe('three-topics engine', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatLocalDate(new Date(2026, 11, 27))).toBe('2026-12-27');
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
    // Description truncated from first paragraph at 60 chars + ellipsis
    const descMatch = mdx.match(/^description: "([^"]+)"$/m);
    expect(descMatch).not.toBeNull();
    expect(descMatch![1].endsWith('…')).toBe(true);
    expect(descMatch![1].length).toBe(61);

    const fallbackMdx = buildMdxExport({
      title: '   ',
      description: '手动简介',
      dateStr: '2026-12-27',
      topics: ['风铃', '初雪', '秘密'],
      body: '正文内容。',
      draft: true,
    });
    expect(fallbackMdx).toContain('title: "三题故事：风铃・初雪・秘密"');
    expect(fallbackMdx).toContain('description: "手动简介"');
    expect(fallbackMdx).toContain('draft: true');
  });
});
