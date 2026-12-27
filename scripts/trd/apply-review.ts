import { fs, nodeProcess, path, url } from './_node.ts';
import { loadTrdEnv } from './env.ts';
import { createGitHubClient, type TrdGitHubClient, type TrdQueueLabel } from './github.ts';
import type { TrdSnapshotFile, TrdSnapshotItem } from './prepare-review.ts';

export type ReviewFindingSeverity = 'blocker' | 'major' | 'minor';

export interface ReviewFinding {
  dimension: string;
  severity: ReviewFindingSeverity;
  line?: number | null;
  message: string;
  suggestion?: string;
}

export interface ModelReviewItem {
  issueNumber: number;
  entryId: string;
  verdict: 'pass' | 'needs-fix';
  summary: string;
  findings: ReviewFinding[];
}

export interface ApplyReviewAction {
  issueNumber: number;
  entryId: string;
  originalVerdict: 'pass' | 'needs-fix';
  finalVerdict: 'pass' | 'needs-fix';
  forcedReject: boolean;
  nextLabel: TrdQueueLabel;
  commentBody: string;
}

export interface ApplyReviewOptions {
  workDir?: string;
  resultsFile?: string;
  snapshotFile?: string;
  dryRun?: boolean;
}

const VALID_SEVERITIES = new Set<ReviewFindingSeverity>(['blocker', 'major', 'minor']);

/**
 * Strips an optional outer Markdown code fence (```json ... ``` or ~~~~json ... ~~~~)
 * and validates the parsed review results array.
 */
export function parseReviewResultsJson(rawText: string): ModelReviewItem[] {
  let cleaned = rawText.replace(/\r\n/g, '\n').trim();

  // Strip outer backtick or tilde fence if the user pasted the model reply verbatim.
  const fenceMatch = /^(`{3,}|~{3,})[a-z0-9_-]*\n([\s\S]*?)\n\1$/i.exec(cleaned);
  if (fenceMatch) {
    cleaned = fenceMatch[2].trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`无法解析审校结果 JSON：${msg}`);
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('审校结果 JSON 必须为非空数组');
  }

  return parsed.map((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error(`第 ${idx + 1} 项不是合法对象`);
    }
    const obj = raw as Record<string, unknown>;
    const issueNumber = obj.issueNumber;
    const entryId = obj.entryId;
    const verdict = obj.verdict;
    const summary = obj.summary;

    if (typeof issueNumber !== 'number' || !Number.isInteger(issueNumber) || issueNumber <= 0) {
      throw new Error(`第 ${idx + 1} 项 issueNumber 非法`);
    }
    if (typeof entryId !== 'string' || entryId.trim().length === 0) {
      throw new Error(`第 ${idx + 1} 项 entryId 非法`);
    }
    if (verdict !== 'pass' && verdict !== 'needs-fix') {
      throw new Error(`第 ${idx + 1} 项 verdict 必须为 "pass" 或 "needs-fix"`);
    }
    if (typeof summary !== 'string' || summary.trim().length === 0) {
      throw new Error(`第 ${idx + 1} 项 summary 不能为空`);
    }

    const rawFindings = Array.isArray(obj.findings) ? obj.findings : [];
    const findings: ReviewFinding[] = rawFindings.map((f, fIdx) => {
      if (!f || typeof f !== 'object') {
        throw new Error(`第 ${idx + 1} 项 findings[${fIdx}] 不是合法对象`);
      }
      const fObj = f as Record<string, unknown>;
      const severityRaw = typeof fObj.severity === 'string' ? fObj.severity : 'minor';
      if (!VALID_SEVERITIES.has(severityRaw as ReviewFindingSeverity)) {
        throw new Error(`第 ${idx + 1} 项 findings[${fIdx}].severity 非法: "${severityRaw}"`);
      }
      return {
        dimension: typeof fObj.dimension === 'string' ? fObj.dimension : '综合审校',
        severity: severityRaw as ReviewFindingSeverity,
        line: typeof fObj.line === 'number' ? fObj.line : null,
        message: typeof fObj.message === 'string' ? fObj.message : '',
        suggestion: typeof fObj.suggestion === 'string' ? fObj.suggestion : undefined,
      };
    });

    return {
      issueNumber,
      entryId: entryId.trim(),
      verdict,
      summary: summary.trim(),
      findings,
    };
  });
}

function severityBadge(severity: ReviewFindingSeverity): string {
  if (severity === 'blocker') return '[阻断]';
  if (severity === 'major') return '[重要]';
  return '[建议]';
}

export function formatReviewComment(
  review: ModelReviewItem,
  snap: TrdSnapshotItem,
  finalVerdict: 'pass' | 'needs-fix',
  forcedReject: boolean,
): string {
  const headline =
    finalVerdict === 'pass'
      ? '### AI Review 结论：通过（待队长终审）'
      : '### AI Review 结论：需修改打回';

  const lines: string[] = [headline, ''];

  if (forcedReject) {
    lines.push(
      '> **[硬校验拦截]** 本条未通过硬校验或 `g++ -std=c++20` 编译检查；即使模型输出了 `pass`，系统已强制判定为 `needs-fix`。',
      '',
    );
  }

  lines.push('#### 1. 本地硬校验与编译摘要');
  lines.push(
    `- 状态：${snap.hardCheckPassed ? '通过（0 Error）' : '**未通过**'}（\`${snap.entryId}\`）`,
  );
  if (snap.injectedPrelude) {
    lines.push('- 说明：源码省略了 `#include`，校验时已自动注入最小前置头并用 `#line 1` 对齐行号。');
  }
  if (snap.hardErrors.length > 0) {
    for (const err of snap.hardErrors) {
      lines.push(`- 硬校验错误：${err}`);
    }
  }
  if (snap.compileErrors.length > 0) {
    for (const err of snap.compileErrors) {
      lines.push(`- 编译错误：\`${err}\``);
    }
  }
  if (snap.compileWarnings.length > 0) {
    for (const warn of snap.compileWarnings) {
      lines.push(`- 编译警告：\`${warn}\``);
    }
  }

  lines.push('');
  lines.push('#### 2. 模型 5 维度审校意见');
  lines.push(review.summary);

  if (review.findings.length > 0) {
    lines.push('');
    for (const f of review.findings) {
      const loc = f.line !== null && f.line !== undefined ? `（第 ${f.line} 行）` : '';
      lines.push(`- **${severityBadge(f.severity)} ${f.dimension}${loc}**：${f.message}`);
      if (f.suggestion) {
        lines.push(`  - 建议：${f.suggestion}`);
      }
    }
  }

  lines.push('');
  lines.push(
    finalVerdict === 'pass'
      ? '> 下一步：等待队长人工拍板后归档入库（标签已更新为 `trd:ai-passed`）。'
      : '> 下一步：请在博客看板解锁「队友通道」后点击此条目「修改重交」（标签已更新为 `trd:needs-fix`）。',
  );

  return lines.join('\n');
}

export async function runApplyReview(
  client: TrdGitHubClient,
  options: ApplyReviewOptions = {},
): Promise<ApplyReviewAction[]> {
  const workDir = options.workDir ?? path.join(nodeProcess.cwd(), '.trd-work');
  const snapshotPath = options.snapshotFile ?? path.join(workDir, 'snapshot.json');
  const resultsPath = options.resultsFile ?? path.join(workDir, 'review-results.json');

  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`未找到快照文件：${snapshotPath}。请先运行 \`npm run trd:prepare\`。`);
  }
  if (!fs.existsSync(resultsPath)) {
    throw new Error(`未找到审校结果文件：${resultsPath}。请将模型输出的 JSON 保存到该路径（或用 --file 指定）。`);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as TrdSnapshotFile;
  const reviews = parseReviewResultsJson(fs.readFileSync(resultsPath, 'utf8'));

  const snapByIssue = new Map<number, TrdSnapshotItem>();
  for (const item of snapshot.items) {
    snapByIssue.set(item.issueNumber, item);
  }

  const actions: ApplyReviewAction[] = [];
  const seenIssues = new Set<number>();

  for (const review of reviews) {
    if (seenIssues.has(review.issueNumber)) {
      throw new Error(`审校结果中存在重复的 issueNumber: #${review.issueNumber}`);
    }
    seenIssues.add(review.issueNumber);

    const snap = snapByIssue.get(review.issueNumber);
    if (!snap) {
      throw new Error(
        `Issue #${review.issueNumber} 不在当前 snapshot.json 中，已中止以防写错目标。`,
      );
    }
    if (snap.entryId !== review.entryId) {
      throw new Error(
        `Issue #${review.issueNumber} 的 entryId 不匹配：结果 "${review.entryId}" != 快照 "${snap.entryId}"`,
      );
    }

    const forcedReject = !snap.hardCheckPassed && review.verdict === 'pass';
    const finalVerdict: 'pass' | 'needs-fix' = snap.hardCheckPassed ? review.verdict : 'needs-fix';
    const nextLabel: TrdQueueLabel = finalVerdict === 'pass' ? 'trd:ai-passed' : 'trd:needs-fix';
    const commentBody = formatReviewComment(review, snap, finalVerdict, forcedReject);

    actions.push({
      issueNumber: review.issueNumber,
      entryId: review.entryId,
      originalVerdict: review.verdict,
      finalVerdict,
      forcedReject,
      nextLabel,
      commentBody,
    });
  }

  if (!options.dryRun) {
    for (const action of actions) {
      await client.addComment(action.issueNumber, action.commentBody);
      await client.setStatusLabel(action.issueNumber, action.nextLabel);
    }
  }

  return actions;
}

function parseApplyCliArgs(argv: string[]): { resultsFile?: string; dryRun: boolean } {
  let resultsFile: string | undefined;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--file' && i + 1 < argv.length) {
      resultsFile = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--file=')) {
      resultsFile = path.resolve(arg.slice('--file='.length));
    }
  }

  return { resultsFile, dryRun };
}

async function main(): Promise<void> {
  const { resultsFile, dryRun } = parseApplyCliArgs(nodeProcess.argv.slice(2));
  const env = loadTrdEnv();
  const client = createGitHubClient(env);

  const actions = await runApplyReview(client, { resultsFile, dryRun });

  console.log(
    `[trd:apply-review] ${dryRun ? 'DRY-RUN 预览' : '已回写 GitHub'}：共 ${actions.length} 条。`,
  );
  for (const action of actions) {
    console.log(
      `  - #${action.issueNumber} ${action.entryId} -> ${action.nextLabel}${
        action.forcedReject ? '（硬校验强制打回！）' : ''
      }`,
    );
    if (dryRun) {
      console.log('--- 评论预览 ---');
      console.log(action.commentBody);
      console.log('----------------');
    }
  }
}

const isEntrypoint =
  Boolean(nodeProcess.argv[1]) &&
  url.fileURLToPath(import.meta.url) === path.resolve(nodeProcess.argv[1]);

if (isEntrypoint) {
  main().catch((err) => {
    console.error(`[trd:apply-review] 错误：${err instanceof Error ? err.message : String(err)}`);
    nodeProcess.exit(1);
  });
}
