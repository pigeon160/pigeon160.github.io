import { fs, nodeProcess, path, url } from './_node.ts';
import {
  computeSafeTildeFence,
  decodeTrdIssueBody,
  extractEntryIdFromTitle,
  type TrdDecodedSubmission,
} from './codec.ts';
import {
  validateAndCompileSubmission,
  type CompileCheckOptions,
} from './compiler.ts';
import { loadTrdEnv } from './env.ts';
import {
  createGitHubClient,
  type TrdGitHubClient,
  type TrdGitHubIssue,
} from './github.ts';

export interface TrdSnapshotItem {
  issueNumber: number;
  entryId: string;
  name: string;
  category: string;
  priority: string;
  kind: 'code' | 'appendix';
  author: string;
  acUrl: string;
  hardCheckPassed: boolean;
  hardErrors: string[];
  compileErrors: string[];
  compileWarnings: string[];
  injectedPrelude: boolean;
}

export interface TrdSnapshotFile {
  schemaVersion: 1;
  generatedAt: string;
  repo: string;
  items: TrdSnapshotItem[];
}

export interface PrepareReviewOptions {
  issueNumbers?: number[];
  workDir?: string;
  compileOptions?: CompileCheckOptions;
}

export interface PrepareReviewResult {
  workDir: string;
  snapshotPath: string;
  reviewPackPath: string;
  templatePath: string;
  snapshot: TrdSnapshotFile;
  failedItems: TrdSnapshotItem[];
}

export function parseIssueNumbersArg(argv: string[]): number[] {
  const nums: number[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--issue' && i + 1 < argv.length) {
      const next = argv[i + 1];
      i += 1;
      for (const part of next.split(',')) {
        const parsed = Number.parseInt(part.trim(), 10);
        if (!Number.isInteger(parsed) || parsed <= 0) {
          throw new Error(`非法的 --issue 参数值: "${part}"`);
        }
        nums.push(parsed);
      }
    } else if (arg.startsWith('--issue=')) {
      const raw = arg.slice('--issue='.length);
      for (const part of raw.split(',')) {
        const parsed = Number.parseInt(part.trim(), 10);
        if (!Number.isInteger(parsed) || parsed <= 0) {
          throw new Error(`非法的 --issue 参数值: "${part}"`);
        }
        nums.push(parsed);
      }
    }
  }
  return Array.from(new Set(nums));
}

function buildReviewPackMarkdown(
  snapshot: TrdSnapshotFile,
  entries: Array<{
    item: TrdSnapshotItem;
    submission: TrdDecodedSubmission | null;
    rawBodyFallback: string;
  }>,
): string {
  const lines: string[] = [
    '# ICPC TRD 待审板子审校提示包（Review Pack）',
    '',
    `> 生成时间：${snapshot.generatedAt}  `,
    `> 队列仓库：\`${snapshot.repo}\`  `,
    `> 本批数量：**${snapshot.items.length}** 条`,
    '',
    '## 你需要执行的审校任务',
    '',
    '请作为 ICPC/CCPC 金牌级算法审校员，逐条审查下方全部待审板子，并严格围绕以下 **5 项审查维度** 给出客观意见：',
    '',
    '1. **多测清空与全局状态污染**：检查多组测试下容器/数组/计数器/标志位是否彻底清空或推荐每次重建实例，是否存在跨用例残留状态。',
    '2. **隐式 `int` / `INF` 溢出与数组空间倍数**：检查边权、流量、前缀和、乘法中间值是否可能溢出 `int`，`INF` 是否过小或相加溢出，线段树/建图/倍增等数组空间倍数是否安全。',
    '3. **极端边界条件**：检查 `n = 0 / 1`、孤立点、重边/自环、负权/零权、全相等元素、空区间查询、不连通图等边界是否安全。',
    '4. **队内代码契约**：检查是否采用 `struct` 封装、是否严禁 `#define int long long`、下标约定（0-based / 1-based）与元信息 `meta` 是否严格一致、是否存在明显与题目/算法名不符的缺陷。',
    '5. **代码冗余与压行建议（服务 25 页上限）**：指出明显的冗余模板代码、无用宏或可精简片段，在保证可读性与不丢安全性的前提下给出简洁建议。',
    '',
    '## 严格输出格式（仅输出合法 JSON 数组）',
    '',
    '请直接输出一个符合以下结构的 JSON 数组（可包裹在 ```` ```json ```` 代码块中），**不要漏掉任何条目**，且务必原样保留每条的 `issueNumber` 与 `entryId`：',
    '',
    '```json',
    '[',
    '  {',
    '    "issueNumber": 12,',
    '    "entryId": "01-graph/dinic",',
    '    "verdict": "pass",',
    '    "summary": "整体实现规范，当前弧优化正确，无明显边界或溢出风险。",',
    '    "findings": [',
    '      {',
    '        "dimension": "5. 代码冗余与压行建议",',
    '        "severity": "minor",',
    '        "line": 42,',
    '        "message": "某个辅助变量可内联以减少行数。",',
    '        "suggestion": "可直接返回表达式。"',
    '      }',
    '    ]',
    '  }',
    ']',
    '```',
    '',
    '字段约束：',
    '- `verdict`: 仅允许 `"pass"` 或 `"needs-fix"`。',
    '- `severity`: 仅允许 `"blocker"` | `"major"` | `"minor"`。',
    '- 若本条已在上方的「硬校验 / `g++` 编译结果」中标记为 **失败**，请将 `verdict` 设为 `"needs-fix"` 并结合错误给出修改建议。',
    '',
    '---',
    '',
  ];

  for (const { item, submission, rawBodyFallback } of entries) {
    const statusBadge = item.hardCheckPassed ? '通过（0 Error）' : '**未通过（阻断）**';
    lines.push(`## Issue #${item.issueNumber} · \`${item.entryId}\` — ${item.name}`);
    lines.push('');
    lines.push(`- 板块 / 优先级 / 类型：\`${item.category}\` / \`${item.priority}\` / \`${item.kind}\``);
    lines.push(`- 提交人：\`${item.author || '未知'}\``);
    lines.push(`- AC 链接：${item.acUrl || '（未填写）'}`);
    if (submission) {
      lines.push(
        `- 元信息：时间 \`${submission.meta.time || '—'}\` · 空间 \`${submission.meta.space || '—'}\` · 下标 \`${submission.meta.indexing || '—'}\` · 清空 \`${submission.meta.reset || '—'}\``,
      );
      if (submission.meta.notes) {
        lines.push(`- 避坑笔记：${submission.meta.notes}`);
      }
    }
    lines.push(`- 硬校验 / \`g++ -std=c++20\` 编译结果：${statusBadge}`);
    if (item.injectedPrelude) {
      lines.push('- 编译壳说明：源码省略了 `#include`，已自动注入最小前置头并加 `#line 1` 对齐行号。');
    }
    if (item.hardErrors.length > 0) {
      lines.push('- **硬校验错误**：');
      for (const err of item.hardErrors) lines.push(`  - ${err}`);
    }
    if (item.compileErrors.length > 0) {
      lines.push('- **`g++` 编译错误**：');
      for (const err of item.compileErrors) lines.push(`  - \`${err}\``);
    }
    if (item.compileWarnings.length > 0) {
      lines.push('- **`g++` 编译警告**：');
      for (const warn of item.compileWarnings) lines.push(`  - \`${warn}\``);
    }
    lines.push('');

    const codeContent = submission ? submission.code : rawBodyFallback;
    const lang = submission?.kind === 'appendix' ? 'md' : submission ? 'cpp' : 'text';
    const fence = computeSafeTildeFence(codeContent);
    lines.push(`${fence}${lang}`);
    lines.push(codeContent);
    lines.push(fence);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export async function runPrepareReview(
  client: TrdGitHubClient,
  options: PrepareReviewOptions = {},
): Promise<PrepareReviewResult> {
  const workDir = options.workDir ?? path.join(nodeProcess.cwd(), '.trd-work');
  fs.mkdirSync(workDir, { recursive: true });

  let issues: TrdGitHubIssue[];
  if (options.issueNumbers && options.issueNumbers.length > 0) {
    issues = await Promise.all(options.issueNumbers.map((num) => client.getIssue(num)));
  } else {
    issues = await client.listOpenIssuesByLabel('trd:pending');
  }

  const snapshotItems: TrdSnapshotItem[] = [];
  const packEntries: Array<{
    item: TrdSnapshotItem;
    submission: TrdDecodedSubmission | null;
    rawBodyFallback: string;
  }> = [];

  for (const issue of issues) {
    const fallbackId = extractEntryIdFromTitle(issue.title) ?? `issue-${issue.number}`;
    let submission: TrdDecodedSubmission | null = null;
    let hardErrors: string[] = [];
    let compileErrors: string[] = [];
    let compileWarnings: string[] = [];
    let injectedPrelude = false;

    try {
      submission = decodeTrdIssueBody(issue.body);
      const check = validateAndCompileSubmission(submission, options.compileOptions);
      hardErrors = check.hardErrors;
      compileErrors = check.compileErrors;
      compileWarnings = check.compileWarnings;
      injectedPrelude = check.injectedPrelude;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      hardErrors = [`Issue 正文解码失败：${msg}`];
    }

    const item: TrdSnapshotItem = {
      issueNumber: issue.number,
      entryId: submission?.id ?? fallbackId,
      name: submission?.name ?? issue.title,
      category: submission?.category ?? 'unknown',
      priority: submission?.priority ?? 'P2',
      kind: submission?.kind ?? 'code',
      author: submission?.author ?? '',
      acUrl: submission?.acUrl ?? '',
      hardCheckPassed: hardErrors.length === 0 && compileErrors.length === 0,
      hardErrors,
      compileErrors,
      compileWarnings,
      injectedPrelude,
    };

    snapshotItems.push(item);
    packEntries.push({
      item,
      submission,
      rawBodyFallback: issue.body,
    });
  }

  const snapshot: TrdSnapshotFile = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repo: client.repo,
    items: snapshotItems,
  };

  const reviewPackMd = buildReviewPackMarkdown(snapshot, packEntries);

  const templateResults = snapshotItems.map((item) => {
    if (!item.hardCheckPassed) {
      const findings = [
        ...item.hardErrors.map((msg) => ({
          dimension: '4. 队内代码契约',
          severity: 'blocker' as const,
          line: null,
          message: msg,
          suggestion: '请修复上述硬校验错误后重新提交。',
        })),
        ...item.compileErrors.map((msg) => ({
          dimension: 'g++ 编译检查',
          severity: 'blocker' as const,
          line: null,
          message: msg,
          suggestion: '请确保在 g++ -std=c++20 下零错误通过。',
        })),
      ];
      return {
        issueNumber: item.issueNumber,
        entryId: item.entryId,
        verdict: 'needs-fix' as const,
        summary: '本地硬校验或 g++ 编译检查未通过，已预置为 needs-fix。',
        findings,
      };
    }

    return {
      issueNumber: item.issueNumber,
      entryId: item.entryId,
      verdict: 'pass' as const,
      summary: '待填入模型审校总结。',
      findings: [],
    };
  });

  const snapshotPath = path.join(workDir, 'snapshot.json');
  const reviewPackPath = path.join(workDir, 'review-pack.md');
  const templatePath = path.join(workDir, 'review-results.template.json');

  fs.writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  fs.writeFileSync(reviewPackPath, reviewPackMd, 'utf8');
  fs.writeFileSync(templatePath, `${JSON.stringify(templateResults, null, 2)}\n`, 'utf8');

  return {
    workDir,
    snapshotPath,
    reviewPackPath,
    templatePath,
    snapshot,
    failedItems: snapshotItems.filter((item) => !item.hardCheckPassed),
  };
}

async function main(): Promise<void> {
  const issueNumbers = parseIssueNumbersArg(nodeProcess.argv.slice(2));
  const env = loadTrdEnv();
  const client = createGitHubClient(env);

  console.log(
    `[trd:prepare] 正在从 ${env.repo} 只读拉取${
      issueNumbers.length > 0 ? `指定 Issue (${issueNumbers.join(', ')})` : '所有 trd:pending Open Issues'
    }...`,
  );

  const result = await runPrepareReview(client, { issueNumbers });

  console.log(`[trd:prepare] 完成！共导出 ${result.snapshot.items.length} 条待审板子：`);
  console.log(`  - 快照文件：${result.snapshotPath}`);
  console.log(`  - 审校提示包：${result.reviewPackPath}`);
  console.log(`  - 结果骨架：${result.templatePath}`);

  if (result.failedItems.length > 0) {
    console.log('');
    console.log(`[trd:prepare] ⚠️ 发现 ${result.failedItems.length} 条硬校验/编译未通过（已预置为 needs-fix）：`);
    for (const item of result.failedItems) {
      console.log(`  - #${item.issueNumber} ${item.entryId} (${item.author || '未知'})`);
      for (const e of [...item.hardErrors, ...item.compileErrors]) {
        console.log(`      × ${e}`);
      }
    }
  }

  console.log('');
  console.log('下一步：将 .trd-work/review-pack.md 整份发给任意模型审校，把返回的 JSON 保存为 .trd-work/review-results.json 后运行 `npm run trd:apply-review -- --dry-run`。');
}

const isEntrypoint =
  Boolean(nodeProcess.argv[1]) &&
  url.fileURLToPath(import.meta.url) === path.resolve(nodeProcess.argv[1]);

if (isEntrypoint) {
  main().catch((err) => {
    console.error(`[trd:prepare] 错误：${err instanceof Error ? err.message : String(err)}`);
    nodeProcess.exit(1);
  });
}
