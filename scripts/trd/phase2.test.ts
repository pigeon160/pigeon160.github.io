import { fs, os, path } from './_node.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { parseReviewResultsJson, runApplyReview } from './apply-review.ts';
import { runApprove, upsertStandardHeader } from './approve.ts';
import { buildIssueTitle, encodeTrdIssueBody, type TrdSubmissionPayload } from './codec.ts';
import { validateAndCompileSubmission } from './compiler.ts';
import { parseDotEnv } from './env.ts';
import type { TrdGitHubClient, TrdGitHubIssue, TrdQueueLabel } from './github.ts';
import { runPrepareReview } from './prepare-review.ts';

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function createMockGitHub(initialIssues: TrdGitHubIssue[]) {
  const issues = new Map<number, TrdGitHubIssue>(
    initialIssues.map((issue) => [issue.number, { ...issue, labels: [...issue.labels] }]),
  );
  const comments: Array<{ issueNumber: number; body: string }> = [];
  const labelEvents: Array<{ issueNumber: number; label: TrdQueueLabel }> = [];
  const closedIssues: number[] = [];

  const client: TrdGitHubClient = {
    repo: 'team/icpc-trd-queue',
    async listOpenIssuesByLabel(label: TrdQueueLabel): Promise<TrdGitHubIssue[]> {
      return Array.from(issues.values())
        .filter((i) => i.state === 'open' && i.labels.includes(label))
        .map((i) => ({ ...i, labels: [...i.labels] }));
    },
    async getIssue(issueNumber: number): Promise<TrdGitHubIssue> {
      const found = issues.get(issueNumber);
      if (!found) throw new Error(`Mock issue #${issueNumber} not found`);
      return { ...found, labels: [...found.labels] };
    },
    async addComment(issueNumber: number, body: string): Promise<void> {
      comments.push({ issueNumber, body });
    },
    async setStatusLabel(issueNumber: number, nextLabel: TrdQueueLabel): Promise<void> {
      const found = issues.get(issueNumber);
      if (!found) throw new Error(`Mock issue #${issueNumber} not found`);
      const preserved = found.labels.filter((l) => !l.startsWith('trd:'));
      found.labels = [...preserved, nextLabel];
      labelEvents.push({ issueNumber, label: nextLabel });
    },
    async closeIssue(issueNumber: number): Promise<void> {
      const found = issues.get(issueNumber);
      if (!found) throw new Error(`Mock issue #${issueNumber} not found`);
      found.state = 'closed';
      closedIssues.push(issueNumber);
    },
  };

  return { client, issues, comments, labelEvents, closedIssues };
}

function makeSubmission(overrides: Partial<TrdSubmissionPayload> = {}): TrdSubmissionPayload {
  return {
    id: '02-ds/fenwick-bit',
    category: '02-ds',
    name: '树状数组 BIT',
    priority: 'P0',
    kind: 'code',
    author: 'alice',
    acUrl: 'https://www.luogu.com.cn/problem/P3374',
    meta: {
      time: 'O(log n)',
      space: 'O(n)',
      indexing: '1-based',
      reset: '构造新实例',
      notes: '下标从 1 开始，注意 n 上界。',
    },
    code: [
      'struct BIT {',
      '  int n;',
      '  vector<long long> t;',
      '  explicit BIT(int n) : n(n), t(n + 1, 0) {}',
      '  void add(int i, long long v) { for (; i <= n; i += i & -i) t[i] += v; }',
      '  long long sum(int i) const { long long s = 0; for (; i > 0; i -= i & -i) s += t[i]; return s; }',
      '};',
    ].join('\n'),
    ...overrides,
  };
}

describe('trd phase2 — env parser', () => {
  it('parses comments, export prefix, and quoted values', () => {
    const parsed = parseDotEnv(`
      # comment
      TRD_QUEUE_REPO="team/trd-queue"
      export TRD_GITHUB_TOKEN='ghp_example_placeholder'
      EMPTY=
    `);
    expect(parsed.TRD_QUEUE_REPO).toBe('team/trd-queue');
    expect(parsed.TRD_GITHUB_TOKEN).toBe('ghp_example_placeholder');
    expect(parsed.EMPTY).toBe('');
  });
});

describe('trd phase2 — compiler & hard checks (real g++)', () => {
  it('accepts compact struct without #include via auto-injected prelude', () => {
    const res = validateAndCompileSubmission(makeSubmission());
    expect(res.ok).toBe(true);
    expect(res.injectedPrelude).toBe(true);
    expect(res.hardErrors).toEqual([]);
    expect(res.compileErrors).toEqual([]);
  });

  it('catches syntax errors with #line-aligned line numbers', () => {
    const badCode = [
      'struct Broken {',
      '  int x;',
      '  int f() { return unknown_identifier; }',
      '};',
    ].join('\n');
    const res = validateAndCompileSubmission(makeSubmission({ code: badCode }));
    expect(res.ok).toBe(false);
    expect(res.compileErrors.length).toBeGreaterThan(0);
    // Line 3 in original source should remain line 3 thanks to `#line 1`.
    expect(res.compileErrors.some((line) => line.includes(':3:'))).toBe(true);
  });

  it('reports -Wshadow warning without failing compilation', () => {
    const shadowCode = [
      'struct ShadowDemo {',
      '  int x = 1;',
      '  int f(int x) { return x + 1; }',
      '};',
    ].join('\n');
    const res = validateAndCompileSubmission(makeSubmission({ code: shadowCode }));
    expect(res.ok).toBe(true);
    expect(res.compileWarnings.some((w) => w.includes('-Wshadow'))).toBe(true);
  });

  it('rejects banned #define int long long and invalid acUrl for code entries', () => {
    const res = validateAndCompileSubmission(
      makeSubmission({
        acUrl: 'not-a-url',
        code: '#define int long long\nstruct A {};',
      }),
    );
    expect(res.ok).toBe(false);
    expect(res.hardErrors.some((e) => e.includes('AC 题目链接'))).toBe(true);
    expect(res.hardErrors.some((e) => e.includes('#define int long long'))).toBe(true);
  });

  it('allows N/A acUrl for appendix entries and skips g++ compilation', () => {
    const res = validateAndCompileSubmission({
      id: 'appendix/back-math-date',
      kind: 'appendix',
      acUrl: 'N/A',
      code: '# 末页小抄\n\nS = I + B/2 - 1',
    });
    expect(res.ok).toBe(true);
    expect(res.injectedPrelude).toBe(false);
    expect(res.compileErrors).toEqual([]);
  });
});

describe('trd phase2 — full prepare -> apply-review -> approve workflow', () => {
  it('parses fenced model JSON output cleanly', () => {
    const fenced = [
      '```json',
      JSON.stringify([
        {
          issueNumber: 1,
          entryId: '02-ds/fenwick-bit',
          verdict: 'pass',
          summary: 'OK',
          findings: [],
        },
      ]),
      '```',
    ].join('\n');
    const parsed = parseReviewResultsJson(fenced);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].verdict).toBe('pass');
  });

  it('runs prepare -> apply (forced reject on compile error) -> approve end-to-end in temp dir', async () => {
    const workDir = createTempDir('trd-work-');
    const rootDir = createTempDir('trd-root-');

    const goodSub = makeSubmission();
    const badSub = makeSubmission({
      id: '01-graph/dijkstra',
      category: '01-graph',
      name: 'Dijkstra 最短路',
      author: 'bob',
      code: 'struct Bad { int f() { return ; } };',
    });

    const mock = createMockGitHub([
      {
        number: 101,
        title: buildIssueTitle(goodSub.id, goodSub.name, goodSub.author),
        body: encodeTrdIssueBody(goodSub),
        state: 'open',
        labels: ['trd:pending', 'priority:p0'],
        updatedAt: '2026-12-27T12:00:00Z',
      },
      {
        number: 102,
        title: buildIssueTitle(badSub.id, badSub.name, badSub.author),
        body: encodeTrdIssueBody(badSub),
        state: 'open',
        labels: ['trd:pending'],
        updatedAt: '2026-12-27T12:01:00Z',
      },
    ]);

    // 1. Prepare review pack (read-only)
    const prepared = await runPrepareReview(mock.client, { workDir });
    expect(prepared.snapshot.items).toHaveLength(2);
    expect(prepared.failedItems.map((i) => i.issueNumber)).toEqual([102]);
    expect(fs.existsSync(prepared.reviewPackPath)).toBe(true);
    expect(fs.existsSync(prepared.templatePath)).toBe(true);
    expect(mock.comments).toHaveLength(0);
    expect(mock.labelEvents).toHaveLength(0);

    const packContent = fs.readFileSync(prepared.reviewPackPath, 'utf8');
    expect(packContent).toContain('5 项审查维度');
    expect(packContent).toContain('02-ds/fenwick-bit');
    expect(packContent).toContain('01-graph/dijkstra');

    // 2. Apply review results (model mistakenly says "pass" for #102 — must be forced to needs-fix!)
    const modelReplyPath = path.join(workDir, 'review-results.json');
    const fencedReply = [
      '```json',
      JSON.stringify(
        [
          {
            issueNumber: 101,
            entryId: goodSub.id,
            verdict: 'pass',
            summary: '结构紧凑清晰，无明显边界问题。',
            findings: [
              {
                dimension: '5. 代码冗余与压行建议',
                severity: 'minor',
                line: 5,
                message: '可按需补区间查询辅助函数。',
              },
            ],
          },
          {
            issueNumber: 102,
            entryId: badSub.id,
            verdict: 'pass',
            summary: '模型误判为通过。',
            findings: [],
          },
        ],
        null,
        2,
      ),
      '```',
    ].join('\n');
    fs.writeFileSync(modelReplyPath, fencedReply, 'utf8');

    const actions = await runApplyReview(mock.client, {
      workDir,
      resultsFile: modelReplyPath,
    });
    expect(actions).toHaveLength(2);
    expect(actions[0].nextLabel).toBe('trd:ai-passed');
    expect(actions[0].forcedReject).toBe(false);
    expect(actions[1].nextLabel).toBe('trd:needs-fix');
    expect(actions[1].forcedReject).toBe(true);

    expect(mock.issues.get(101)?.labels).toEqual(['priority:p0', 'trd:ai-passed']);
    expect(mock.issues.get(102)?.labels).toEqual(['trd:needs-fix']);
    expect(mock.comments[1].body).toContain('硬校验拦截');

    // 3. Approve #101 with 5-line header injection & atomic manifest update
    const manifestPath = path.join(rootDir, 'trd', 'manifest.json');
    const initialManifest = {
      schemaVersion: 1,
      totalWeight: 120,
      priorityWeights: { P0: 3, P1: 2, P2: 1, APPENDIX: 0 },
      pdfPath: '/trd/icpc-trd-latest.pdf',
      categories: [],
      entries: [
        {
          id: goodSub.id,
          category: goodSub.category,
          name: goodSub.name,
          priority: goodSub.priority,
          kind: 'code',
          status: 'empty',
          author: '',
          acUrl: '',
          issueNumber: null,
          meta: { time: '', space: '', indexing: '', reset: '', notes: '' },
          filePath: 'trd/templates/02-ds/fenwick-bit.cpp',
          lineCount: 0,
          hash: { full: '', chunks: [] },
          updatedAt: '',
        },
      ],
    };
    const manifestDir = path.join(rootDir, 'trd');
    fs.mkdirSync(manifestDir, { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(initialManifest, null, 2), 'utf8');

    const approved = await runApprove(mock.client, {
      issueNumbers: [101],
      rootDir,
      manifestPath,
      now: '2026-12-27T21:10:00Z',
    });

    expect(approved).toHaveLength(1);
    expect(approved[0].entryId).toBe(goodSub.id);

    const savedCpp = fs.readFileSync(path.join(rootDir, 'trd/templates/02-ds/fenwick-bit.cpp'), 'utf8');
    expect(savedCpp).toContain('// @name 树状数组 BIT (02-ds)');
    expect(savedCpp).toContain('// @author alice | AC: https://www.luogu.com.cn/problem/P3374');
    expect(savedCpp).toContain(goodSub.code);

    const updatedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(updatedManifest.entries[0].status).toBe('approved');
    expect(updatedManifest.entries[0].author).toBe('alice');
    expect(updatedManifest.entries[0].issueNumber).toBe(101);
    expect(updatedManifest.entries[0].hash).toEqual({ full: '', chunks: [] });
    expect(updatedManifest.entries[0].updatedAt).toBe('2026-12-27');

    expect(mock.closedIssues).toEqual([101]);
    expect(mock.issues.get(101)?.state).toBe('closed');
    expect(mock.issues.get(101)?.labels).toEqual(['priority:p0', 'trd:approved']);
  });

  it('updates existing 5-line header without altering template body bytes', () => {
    const body = 'struct Foo {\n  int x = 1 << 3;\n};\n';
    const withOldHeader = [
      '// @name Old Name',
      '// @author old',
      '',
      body,
    ].join('\n');
    const updated = upsertStandardHeader(withOldHeader, {
      schemaVersion: 1,
      ...makeSubmission({ name: 'New Name', author: 'carol' }),
    });
    expect(updated).toContain('// @name New Name (02-ds)');
    expect(updated).toContain('// @author carol | AC:');
    expect(updated).not.toContain('Old Name');
    expect(updated.endsWith(body)).toBe(true);
  });
});
