import { describe, expect, it } from 'vitest';
import {
  cleanTexForSlug,
  rehypeCollectCleanHeadingMath,
  rehypeKatexPagefindIgnore,
  slugifyHeading,
} from './math-plugins.mjs';
import { renderTocLabelHtml, resolveTocLabel } from './toc-math';

describe('cleanTexForSlug', () => {
  it('strips LaTeX formatting commands, braces, and backslashes', () => {
    expect(cleanTexForSlug('\\sum\\limits_{i=1}^n \\sum\\limits_{j=1}^m [\\gcd(i,j)=1]')).toBe(
      'sum i=1 n sum j=1 m [gcd(i,j)=1]'
    );
    expect(cleanTexForSlug('N \\le 10^{11}')).toBe('N <= 10 11');
    expect(cleanTexForSlug('\\operatorname{dist}(x,y)')).toBe('dist(x,y)');
    expect(cleanTexForSlug('O(N)')).toBe('O(N)');
  });
});

describe('slugifyHeading', () => {
  it('supports CJK + ASCII and deduplicates collisions', () => {
    const counts = new Map<string, number>();
    expect(slugifyHeading('为什么欧拉筛严格是 O(N)？', counts)).toBe('为什么欧拉筛严格是-o-n');
    expect(slugifyHeading('为什么欧拉筛严格是 O(N)？', counts)).toBe('为什么欧拉筛严格是-o-n-1');
    expect(slugifyHeading('为什么欧拉筛严格是 O(N)？', counts)).toBe('为什么欧拉筛严格是-o-n-2');
  });

  it('produces readable slug for summation headings', () => {
    const counts = new Map<string, number>();
    const plain = `求 ${cleanTexForSlug('\\sum_{i=1}^n \\gcd(i,n)')}`;
    expect(slugifyHeading(plain, counts)).toBe('求-sum-i-1-n-gcd-i-n');
  });
});

describe('rehypeCollectCleanHeadingMath', () => {
  it('captures raw math headings and assigns clean ids before rehype-katex', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'h3',
          properties: {},
          children: [
            { type: 'text', value: '求 ' },
            {
              type: 'element',
              tagName: 'code',
              properties: { className: ['language-math', 'math-inline'] },
              children: [{ type: 'text', value: '\\sum_{i=1}^n \\gcd(i,n)' }],
            },
          ],
        },
        {
          type: 'element',
          tagName: 'h2',
          properties: {},
          children: [{ type: 'text', value: '普通标题' }],
        },
      ],
    };
    const file: { data: { astro?: { frontmatter?: Record<string, unknown> } } } = { data: {} };

    rehypeCollectCleanHeadingMath()(tree, file);

    const h3 = tree.children[0];
    const h2 = tree.children[1];
    expect(h3.properties).toHaveProperty('id', '求-sum-i-1-n-gcd-i-n');
    expect(h2.properties).not.toHaveProperty('id');

    const map = file.data.astro?.frontmatter?.__headingRawMap as Record<string, string>;
    expect(map).toEqual({
      '求-sum-i-1-n-gcd-i-n': '求 $\\sum_{i=1}^n \\gcd(i,n)$',
    });
  });
});

describe('rehypeKatexPagefindIgnore', () => {
  it('marks .katex-mathml spans with data-pagefind-ignore="all"', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'span',
          properties: { className: ['katex'] },
          children: [
            {
              type: 'element',
              tagName: 'span',
              properties: { className: ['katex-mathml'] },
              children: [],
            },
            {
              type: 'element',
              tagName: 'span',
              properties: { className: ['katex-html'] },
              children: [],
            },
          ],
        },
      ],
    };

    rehypeKatexPagefindIgnore()(tree);

    const [mathml, html] = tree.children[0].children;
    expect(mathml.properties).toHaveProperty('data-pagefind-ignore', 'all');
    expect(html.properties).not.toHaveProperty('data-pagefind-ignore');
  });
});

describe('toc-math helpers', () => {
  it('prefers raw map over fallback text', () => {
    expect(resolveTocLabel('s1', 'fallback', { s1: '求 $O(N)$' })).toBe('求 $O(N)$');
    expect(resolveTocLabel('s2', 'fallback', { s1: '求 $O(N)$' })).toBe('fallback');
  });

  it('renders inline math as HTML-only KaTeX, strips \\limits, and escapes HTML', () => {
    const html = renderTocLabelHtml('A < B & 求 $\\sum\\limits_{i=1}^n \\gcd(i,n)$ 结束');
    expect(html).toContain('A &lt; B &amp; 求 ');
    expect(html).toContain('class="katex"');
    expect(html).not.toContain('katex-mathml');
    expect(html).not.toContain('\\sum');
    expect(html).not.toContain('op-limits');
    expect(html).toContain(' 结束');
  });

  it('escapes plain text labels without math', () => {
    expect(renderTocLabelHtml('<script>"test"</script>')).toBe(
      '&lt;script&gt;&quot;test&quot;&lt;/script&gt;'
    );
  });
});
