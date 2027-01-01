import { fs, nodeProcess, path, spawnSync, url } from './_node.ts';
import { refreshManifestHashes } from './hasher.ts';

export interface CategoryPageUsage {
  id: string;
  name: string;
  pages: number;
}

export interface TopTemplateInfo {
  id: string;
  name: string;
  lineCount: number;
}

export interface PageBudgetInput {
  pageCount: number;
  maxPages: number;
  categoryPages: CategoryPageUsage[];
  topTemplates: TopTemplateInfo[];
  allowOverflow?: boolean;
}

export interface PageBudgetReport {
  ok: boolean;
  blocked: boolean;
  overflowPages: number;
  summaryLines: string[];
}

/**
 * Pure page-budget gate evaluator for the 25-page ICPC TRD hard limit.
 */
export function evaluatePageBudget(input: PageBudgetInput): PageBudgetReport {
  const overflowPages = Math.max(0, input.pageCount - input.maxPages);
  const overLimit = overflowPages > 0;
  const blocked = overLimit && !input.allowOverflow;

  const lines: string[] = [
    `[trd:build] 页数预算报告：${input.pageCount} / ${input.maxPages} 页${
      overLimit ? `（超出 ${overflowPages} 页！）` : '（在硬上限内 ✓）'
    }`,
  ];

  if (input.categoryPages.length > 0) {
    lines.push('  各板块占页明细：');
    for (const cat of input.categoryPages) {
      lines.push(`    - ${cat.name}: ${cat.pages} 页`);
    }
  }

  if (input.topTemplates.length > 0) {
    lines.push('  最占行数 Top 5 板子：');
    for (const tpl of input.topTemplates.slice(0, 5)) {
      lines.push(`    - ${tpl.id} (${tpl.name}): ${tpl.lineCount} 行`);
    }
  }

  if (blocked) {
    lines.push(
      `  × 已触发 ${input.maxPages} 页硬门禁阻断。请精简冗余代码或使用 --allow-overflow 调试预览。`,
    );
  } else if (overLimit && input.allowOverflow) {
    lines.push('  ! 当前已通过 --allow-overflow 放行，仅供本地预览调试。');
  }

  return {
    ok: !overLimit,
    blocked,
    overflowPages,
    summaryLines: lines,
  };
}

function writeFileAtomic(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${nodeProcess.pid}-${Date.now()}`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.renameSync(tempPath, filePath);
}

function detectTypstFontArgs(): string[] {
  const fc = spawnSync('fc-list', [':lang=zh'], {
    encoding: 'utf8',
    timeout: 5000,
    stdio: 'pipe',
  });
  const hasLocalZh = !fc.error && fc.status === 0 && (fc.stdout || '').trim().length > 0;
  if (!hasLocalZh && fs.existsSync('/mnt/c/Windows/Fonts')) {
    return ['--font-path', '/mnt/c/Windows/Fonts'];
  }
  return [];
}

function checkTypstInstalled(): void {
  const ver = spawnSync('typst', ['--version'], {
    encoding: 'utf8',
    timeout: 5000,
    stdio: 'pipe',
  });
  if (ver.error || ver.status !== 0) {
    throw new Error(
      [
        '未检测到 `typst` CLI，无法编译 PDF。请先安装 Typst（零 LaTeX 依赖）：',
        '  Linux / WSL 一行安装：curl -fsSL https://typst.community/typst-install/install.sh | sh',
        '  或使用 Cargo 安装：cargo install --locked typst-cli',
        '  安装完成后重新运行：npm run trd:build',
      ].join('\n'),
    );
  }
}

interface ManifestEntryForPdf {
  id: string;
  name: string;
  kind: 'code' | 'appendix';
  status: string;
  lineCount: number;
}

interface ManifestForPdf {
  maxPages?: number;
  pageCount?: number;
  pdfUpdatedAt?: string;
  pdfPath?: string;
  entries: ManifestEntryForPdf[];
  [key: string]: unknown;
}

interface TypstStatsPayload {
  total?: number;
  categories?: Array<{ id?: string; name?: string; startPage?: number }>;
}

function queryDocumentStats(
  rootDir: string,
  typPath: string,
  fontArgs: string[],
): { total: number | null; categories: Array<{ id: string; name: string; startPage: number }> } {
  const res = spawnSync(
    'typst',
    ['query', '--root', rootDir, ...fontArgs, typPath, '<trd-stats>', '--field', 'value'],
    {
      encoding: 'utf8',
      timeout: 30000,
      stdio: 'pipe',
    },
  );
  if (res.error || res.status !== 0) return { total: null, categories: [] };
  try {
    const parsed = JSON.parse(res.stdout || '[]') as TypstStatsPayload[];
    const first = parsed[0];
    if (!first) return { total: null, categories: [] };
    const categories = (first.categories ?? [])
      .filter((c) => typeof c.startPage === 'number' && c.startPage > 0)
      .map((c) => ({
        id: c.id ?? 'unknown',
        name: c.name ?? '未知板块',
        startPage: c.startPage as number,
      }));
    return {
      total: typeof first.total === 'number' && first.total > 0 ? first.total : null,
      categories,
    };
  } catch {
    return { total: null, categories: [] };
  }
}

function queryPdfPageCount(pdfPath: string): number | null {
  // Prefer lightweight `pdfinfo` if available in WSL/Linux.
  const res = spawnSync('pdfinfo', [pdfPath], {
    encoding: 'utf8',
    timeout: 5000,
    stdio: 'pipe',
  });
  if (!res.error && res.status === 0) {
    const m = /^Pages:\s*(\d+)/m.exec(res.stdout || '');
    if (m) return Number.parseInt(m[1], 10);
  }
  return null;
}

function countPagesFromPdfBytes(pdfPath: string): number {
  const raw = fs.readFileSync(pdfPath, 'utf8');
  const matches = raw.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 1;
}

export interface BuildPdfOptions {
  rootDir?: string;
  allowOverflow?: boolean;
}

export function runBuildPdf(options: BuildPdfOptions = {}): PageBudgetReport {
  const rootDir = options.rootDir ?? nodeProcess.cwd();
  const manifestPath = path.join(rootDir, 'trd', 'manifest.json');
  const typPath = path.join(rootDir, 'trd', 'pdf', 'main.typ');
  const outPdfPath = path.join(rootDir, 'public', 'downloads', 'icpc-trd.pdf');

  // 1. Refresh exact KACTL 6-char hashes & line counts before compiling Typst.
  const hashSummary = refreshManifestHashes({ rootDir, manifestPath });
  console.log(`[trd:build] 已刷新 ${hashSummary.length} 条已入库条目的 KACTL 6 位 MD5。`);

  // 2. Ensure Typst CLI is installed.
  checkTypstInstalled();

  // 3. Auto-detect WSL2 Windows Fonts if local Linux has no CJK fonts.
  const fontArgs = detectTypstFontArgs();
  if (fontArgs.length > 0) {
    console.log('[trd:build] 检测到本地缺少中文字体，已自动启用 --font-path /mnt/c/Windows/Fonts。');
  }

  // 4. Compile PDF.
  fs.mkdirSync(path.dirname(outPdfPath), { recursive: true });
  const compileRes = spawnSync(
    'typst',
    ['compile', '--root', rootDir, ...fontArgs, typPath, outPdfPath],
    {
      encoding: 'utf8',
      timeout: 60000,
      stdio: 'pipe',
    },
  );
  if (compileRes.error || compileRes.status !== 0) {
    throw new Error(
      `Typst 编译失败：${(compileRes.stderr || compileRes.error?.message || '').trim().slice(0, 600)}`,
    );
  }

  // 5. Extract exact page count and per-category page spans.
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as ManifestForPdf;
  const maxPages = typeof manifest.maxPages === 'number' && manifest.maxPages > 0 ? manifest.maxPages : 25;
  const stats = queryDocumentStats(rootDir, typPath, fontArgs);
  const pageCount = stats.total ?? queryPdfPageCount(outPdfPath) ?? countPagesFromPdfBytes(outPdfPath);

  const categoryPages: CategoryPageUsage[] = stats.categories.map((cat, idx) => {
    const nextStart = stats.categories[idx + 1]?.startPage ?? pageCount + 1;
    const pages = Math.max(1, nextStart - cat.startPage);
    return {
      id: cat.id,
      name: `${cat.name} (p.${cat.startPage}${pages > 1 ? `–${cat.startPage + pages - 1}` : ''})`,
      pages,
    };
  });

  const topTemplates: TopTemplateInfo[] = manifest.entries
    .filter((e) => e.status === 'approved' && e.kind === 'code')
    .sort((a, b) => b.lineCount - a.lineCount)
    .slice(0, 5)
    .map((e) => ({ id: e.id, name: e.name, lineCount: e.lineCount }));

  const report = evaluatePageBudget({
    pageCount,
    maxPages,
    categoryPages,
    topTemplates,
    allowOverflow: options.allowOverflow,
  });

  for (const line of report.summaryLines) {
    console.log(line);
  }

  if (report.blocked) {
    throw new Error(`PDF 总页数 (${pageCount}) 超过硬上限 (${maxPages})，构建已阻断。`);
  }

  // 6. Write back pageCount & pdfUpdatedAt atomically.
  manifest.pageCount = pageCount;
  manifest.pdfUpdatedAt = new Date().toISOString().slice(0, 10);
  manifest.pdfPath = '/downloads/icpc-trd.pdf';
  writeFileAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(`[trd:build] 构建成功：${outPdfPath}（${pageCount} / ${maxPages} 页）`);
  return report;
}

const isEntrypoint =
  Boolean(nodeProcess.argv[1]) &&
  url.fileURLToPath(import.meta.url) === path.resolve(nodeProcess.argv[1]);

if (isEntrypoint) {
  try {
    const allowOverflow = nodeProcess.argv.includes('--allow-overflow');
    runBuildPdf({ allowOverflow });
  } catch (err) {
    console.error(`[trd:build] 错误：${err instanceof Error ? err.message : String(err)}`);
    nodeProcess.exit(1);
  }
}
