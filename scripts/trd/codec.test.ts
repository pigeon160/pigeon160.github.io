import { describe, expect, it } from 'vitest';
import {
  buildIssueTitle,
  computeSafeTildeFence,
  decodeTrdIssueBody,
  encodeTrdIssueBody,
  extractEntryIdFromTitle,
  type TrdSubmissionPayload,
} from './codec';

function makePayload(overrides: Partial<TrdSubmissionPayload> = {}): TrdSubmissionPayload {
  return {
    id: '01-graph/dinic',
    category: '01-graph',
    name: 'Dinic 最大流',
    priority: 'P0',
    kind: 'code',
    author: 'pigeon',
    acUrl: 'https://www.luogu.com.cn/problem/P3376',
    meta: {
      time: 'O(V^2 E)',
      space: 'O(V + E)',
      indexing: '0-based',
      reset: '构造新实例',
      notes: '注意 << 与 >> 以及 __int128 溢出保护',
    },
    code: '',
    ...overrides,
  };
}

describe('trd codec', () => {
  it('builds and extracts entry IDs from issue titles', () => {
    const title = buildIssueTitle('01-graph/mcmf-dijkstra', '费用流（Dijkstra）', 'alice');
    expect(title).toBe('[trd:01-graph/mcmf-dijkstra] 费用流（Dijkstra） (alice)');
    expect(extractEntryIdFromTitle(title)).toBe('01-graph/mcmf-dijkstra');
    expect(extractEntryIdFromTitle('unrelated issue title')).toBeNull();
    expect(extractEntryIdFromTitle('  [trd:appendix/front-init] 首页小抄 (bob)')).toBe(
      'appendix/front-init',
    );
  });

  it('computes dynamic tilde fences safely', () => {
    expect(computeSafeTildeFence('int x = 1;')).toBe('~~~~');
    expect(computeSafeTildeFence('~~~')).toBe('~~~~');
    expect(computeSafeTildeFence('~~~~')).toBe('~~~~~');
    expect(computeSafeTildeFence('a ~~~~~ b ~~~ c')).toBe('~~~~~~');
  });

  it('round-trips complex C++20 code byte-for-byte without escaping', () => {
    const trickyCpp = [
      '#include <bits/stdc++.h>',
      '// backtick `inline` and ```triple``` comment with <tag>&"\'',
      'using i128 = __int128;',
      'using namespace std;',
      '',
      'int main() {',
      '\tios::sync_with_stdio(false);',
      '\tvector<pair<int,int>> edges;',
      '\tvector<vector<pair<int, pair<long long, int>>>> g(5);',
      '\tint x = 1 << 20;',
      '\tint y = x >> 3;',
      '\tauto cmp = [&](const pair<int,int>& a, const pair<int,int>& b) {',
      '\t\treturn a.first < b.first && a.second <= b.second || (a.first == b.first && a.second > b.second);',
      '\t};',
      '\ti128 big = static_cast<i128>(x) * y;',
      '\tsort(edges.begin(), edges.end(), cmp);',
      '\tcout << (big > 0 ? "ok" : "no") << "\\n";',
      '\treturn 0;',
      '}',
    ].join('\n');

    const payload = makePayload({ code: trickyCpp });
    const body = encodeTrdIssueBody(payload);

    // Ensure raw C++ syntax was not HTML/Markdown escaped
    expect(body).toContain('#include <bits/stdc++.h>');
    expect(body).toContain('vector<pair<int,int>>');
    expect(body).toContain('1 << 20');
    expect(body).toContain('x >> 3');
    expect(body).toContain('__int128');

    const decoded = decodeTrdIssueBody(body);
    expect(decoded.schemaVersion).toBe(1);
    expect(decoded.id).toBe(payload.id);
    expect(decoded.category).toBe(payload.category);
    expect(decoded.name).toBe(payload.name);
    expect(decoded.priority).toBe(payload.priority);
    expect(decoded.kind).toBe(payload.kind);
    expect(decoded.author).toBe(payload.author);
    expect(decoded.acUrl).toBe(payload.acUrl);
    expect(decoded.meta).toEqual(payload.meta);
    expect(decoded.code).toBe(trickyCpp);
  });

  it('expands tilde fence when code contains ~~~~ and ~~~~~ sequences', () => {
    const codeWithTildes = [
      '// ~~~~',
      '~~~~',
      '// ~~~~~',
      '~~~~~',
      'int mask = ~0;',
      'const char* s = "~~~~~~~~";',
    ].join('\n');

    const body = encodeTrdIssueBody(makePayload({ code: codeWithTildes }));
    expect(body).toContain('~~~~~~~~~cpp');

    const decoded = decodeTrdIssueBody(body);
    expect(decoded.code).toBe(codeWithTildes);
  });

  it('preserves leading and trailing blank lines and CRLF normalization', () => {
    const codeWithBlanks = '\n\n  int a = 1;\n\tint b = 2;\n\n';
    const body = encodeTrdIssueBody(makePayload({ code: codeWithBlanks }));
    const crlfBody = body.replace(/\n/g, '\r\n');

    const decoded = decodeTrdIssueBody(crlfBody);
    expect(decoded.code).toBe(codeWithBlanks);
  });

  it('is immune to forged end markers inside code', () => {
    const adversarial = [
      '// <!-- TRD-SUBMISSION-CODE:END -->',
      '<!-- TRD-SUBMISSION-META:END -->',
      '~~~~',
      'int answer = 42;',
    ].join('\n');

    const body = encodeTrdIssueBody(makePayload({ code: adversarial }));
    const decoded = decodeTrdIssueBody(body);
    expect(decoded.code).toBe(adversarial);
  });

  it('round-trips markdown appendix entries containing fenced code blocks', () => {
    const md = [
      '# 终端初始化',
      '',
      '```bash',
      'h() { cpp -dD -P -fpreprocessed "$1" | tr -d "[:space:]" | md5sum | cut -c1-6; }',
      '```',
      '',
      '~~~~cpp',
      'int x = 1 << 10;',
      '~~~~',
    ].join('\n');

    const body = encodeTrdIssueBody(
      makePayload({
        id: 'appendix/front-init',
        category: 'appendix',
        name: '首页小抄',
        priority: 'APPENDIX',
        kind: 'appendix',
        code: md,
      }),
    );

    const decoded = decodeTrdIssueBody(body);
    expect(decoded.kind).toBe('appendix');
    expect(decoded.priority).toBe('APPENDIX');
    expect(decoded.code).toBe(md);
  });

  it('throws on malformed bodies', () => {
    expect(() => decodeTrdIssueBody('not a valid body')).toThrow();
    expect(() =>
      decodeTrdIssueBody(
        '<!-- TRD-SUBMISSION-META:START -->\n~~~~json\n{bad json\n~~~~\n<!-- TRD-SUBMISSION-META:END -->',
      ),
    ).toThrow(/JSON/i);
  });
});
