import { fs, nodeProcess, path, url } from './_node.ts';
import { decodeTrdIssueBody, type TrdDecodedSubmission } from './codec.ts';
import { validateAndCompileSubmission, type CompileCheckOptions } from './compiler.ts';
import { loadTrdEnv } from './env.ts';
import {
  createGitHubClient,
  type TrdGitHubClient,
  type TrdGitHubIssue,
} from './github.ts';
import { parseIssueNumbersArg } from './prepare-review.ts';

interface ManifestHashChunk {
  startLine: number;
  endLine: number;
  hash: string;
}

interface ManifestEntry {
  id: string;
  category: string;
  name: string;
  priority: string;
  kind: 'code' | 'appendix';
  status: string;
  author: string;
  acUrl: string;
  issueNumber: number | null;
  meta: {
    time: string;
    space: string;
    indexing: string;
    reset: string;
    notes: string;
  };
  filePath: string;
  lineCount: number;
  hash: {
    full: string;
    chunks: ManifestHashChunk[];
  };
  updatedAt: string;
}

interface ManifestDoc {
  schemaVersion: number;
  totalWeight: number;
  priorityWeights: Record<string, number>;
  pdfPath: string;
  categories: unknown[];
  entries: ManifestEntry[];
}

export interface ApproveOptions {
  issueNumbers?: number[];
  rootDir?: string;
  manifestPath?: string;
  dryRun?: boolean;
  compileOptions?: CompileCheckOptions;
  now?: string;
}

export interface ApprovedRecord {
  issueNumber: number;
  entryId: string;
  filePath: string;
  lineCount: number;
  author: string;
}

function countLines(content: string): number {
  const normalized = content.replace(/\r\n/g, '\n');
  const trimmedEnd = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
  if (!trimmedEnd) return 0;
  return trimmedEnd.split('\n').length;
}

function oneLine(value: string, fallback = '—'): string {
  const cleaned = value.replace(/\r?\n/g, ' ').trim();
  return cleaned || fallback;
}

/**
 * Prepends or updates the standard 5-line `// @...` metadata header for C++20
 * templates without altering a single byte of the template body.
 */
export function upsertStandardHeader(code: string, submission: TrdDecodedSubmission): string {
  const normalized = code.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  let headerEnd = 0;
  while (headerEnd < lines.length && /^\/\/\s*@[a-zA-Z]+/.test(lines[headerEnd])) {
    headerEnd += 1;
  }

  let body: string;
  if (headerEnd > 0) {
    // Skip a single blank separator line right after an existing standard header block.
    if (headerEnd < lines.length && lines[headerEnd].trim() === '') {
      headerEnd += 1;
    }
    body = lines.slice(headerEnd).join('\n');
  } else {
    body = normalized;
  }

  const headerLines = [
    `// @name ${oneLine(submission.name)} (${oneLine(submission.category)})`,
    `// @author ${oneLine(submission.author)} | AC: ${oneLine(submission.acUrl, 'N/A')}`,
    `// @complexity Time: ${oneLine(submission.meta.time)} | Space: ${oneLine(submission.meta.space)}`,
    `// @indexing ${oneLine(submission.meta.indexing)} | Reset: ${oneLine(submission.meta.reset)}`,
    `// @notes ${oneLine(submission.meta.notes)}`,
  ];

  const ensuredBody = body.endsWith('\n') ? body : `${body}\n`;
  return `${headerLines.join('\n')}\n\n${ensuredBody}`;
}

function writeFileAtomic(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${nodeProcess.pid}-${Date.now()}`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.renameSync(tempPath, filePath);
}

export async function runApprove(
  client: TrdGitHubClient,
  options: ApproveOptions = {},
): Promise<ApprovedRecord[]> {
  const rootDir = options.rootDir ?? nodeProcess.cwd();
  const manifestPath = options.manifestPath ?? path.join(rootDir, 'trd', 'manifest.json');
  const dryRun = Boolean(options.dryRun);
  const updatedAt = (options.now ?? new Date().toISOString()).slice(0, 10);

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`未找到 manifest 文件：${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as ManifestDoc;
  const entryById = new Map<string, ManifestEntry>();
  for (const entry of manifest.entries) {
    entryById.set(entry.id, entry);
  }

  let issues: TrdGitHubIssue[];
  if (options.issueNumbers && options.issueNumbers.length > 0) {
    issues = await Promise.all(options.issueNumbers.map((num) => client.getIssue(num)));
  } else {
    issues = await client.listOpenIssuesByLabel('trd:approved');
  }

  if (issues.length === 0) {
    return [];
  }

  const records: ApprovedRecord[] = [];
  let manifestDirty = false;

  for (const issue of issues) {
    const submission = decodeTrdIssueBody(issue.body);
    const entry = entryById.get(submission.id);
    if (!entry) {
      throw new Error(
        `Issue #${issue.number} 的 entryId "${submission.id}" 不在 ${manifestPath} 中`,
      );
    }

    const finalContent =
      submission.kind === 'code'
        ? upsertStandardHeader(submission.code, submission)
        : submission.code.replace(/\r\n/g, '\n');

    const check = validateAndCompileSubmission(
      {
        id: submission.id,
        kind: submission.kind,
        acUrl: submission.acUrl,
        code: finalContent,
      },
      options.compileOptions,
    );

    if (!check.ok) {
      const reasons = [...check.hardErrors, ...check.compileErrors].join('；');
      throw new Error(`Issue #${issue.number} (${submission.id}) 终审编译/硬校验未通过，已阻断归档：${reasons}`);
    }

    const lineCount = countLines(finalContent);
    const targetAbs = path.join(rootDir, entry.filePath);

    if (!dryRun) {
      fs.mkdirSync(path.dirname(targetAbs), { recursive: true });
      fs.writeFileSync(targetAbs, finalContent, 'utf8');

      // Preserve existing hash structure for Phase 3.
      entry.status = 'approved';
      entry.author = submission.author;
      entry.acUrl = submission.acUrl;
      entry.meta = {
        time: submission.meta.time,
        space: submission.meta.space,
        indexing: submission.meta.indexing,
        reset: submission.meta.reset,
        notes: submission.meta.notes,
      };
      entry.lineCount = lineCount;
      entry.issueNumber = issue.number;
      entry.updatedAt = updatedAt;
      manifestDirty = true;
    }

    records.push({
      issueNumber: issue.number,
      entryId: submission.id,
      filePath: entry.filePath,
      lineCount,
      author: submission.author,
    });
  }

  if (!dryRun && manifestDirty) {
    writeFileAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    for (const rec of records) {
      const comment = [
        '### 已正式归档入库',
        '',
        `- 板子 ID：\`${rec.entryId}\``,
        `- 归档路径：\`${rec.filePath}\``,
        `- 总行数：${rec.lineCount} 行（含标准 5 行元信息头）`,
        `- 贡献者：\`${rec.author}\``,
        '',
        '> `trd/manifest.json` 已原子更新；KACTL 6 位 MD5 与 Typst PDF 将在 Phase 3 构建时自动刷新。',
      ].join('\n');

      await client.addComment(rec.issueNumber, comment);
      await client.setStatusLabel(rec.issueNumber, 'trd:approved');
      await client.closeIssue(rec.issueNumber);
    }
  }

  return records;
}

async function main(): Promise<void> {
  const argv = nodeProcess.argv.slice(2);
  const dryRun = argv.includes('--dry-run');
  const issueNumbers = parseIssueNumbersArg(argv);

  const env = loadTrdEnv();
  const client = createGitHubClient(env);

  console.log(
    `[trd:approve] ${dryRun ? 'DRY-RUN 预览' : '执行归档'}：目标为${
      issueNumbers.length > 0
        ? `指定 Issue (${issueNumbers.join(', ')})`
        : '所有 trd:approved Open Issues'
    }...`,
  );

  const records = await runApprove(client, { issueNumbers, dryRun });
  if (records.length === 0) {
    console.log('[trd:approve] 没有找到待归档的 Issue。');
    return;
  }

  console.log(`[trd:approve] ${dryRun ? '通过终审预检' : '成功归档并关单'} ${records.length} 条：`);
  for (const rec of records) {
    console.log(
      `  - #${rec.issueNumber} ${rec.entryId} -> ${rec.filePath} (${rec.lineCount} 行, @${rec.author})`,
    );
  }
}

const isEntrypoint =
  Boolean(nodeProcess.argv[1]) &&
  url.fileURLToPath(import.meta.url) === path.resolve(nodeProcess.argv[1]);

if (isEntrypoint) {
  main().catch((err) => {
    console.error(`[trd:approve] 错误：${err instanceof Error ? err.message : String(err)}`);
    nodeProcess.exit(1);
  });
}
