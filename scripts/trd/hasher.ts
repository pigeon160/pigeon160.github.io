import { createMd5Hex, fs, nodeProcess, path, spawnSync, url } from './_node.ts';

export interface TrdHashChunk {
  label?: string;
  startLine: number;
  endLine: number;
  hash: string;
}

export interface TrdHashReport {
  full: string;
  chunks: TrdHashChunk[];
  lineCount: number;
  effectiveLineCount: number;
}

export interface HasherOptions {
  cppBin?: string;
  timeoutMs?: number;
  chunkThreshold?: number;
}

const HEADER_LINE_RE = /^\/\/\s*@[a-zA-Z]+/;
const SECTION_MARKER_RE = /^\s*\/\/\s*---(?:\s*(.*?))?\s*$/;

function countLines(content: string): number {
  const normalized = content.replace(/\r\n/g, '\n');
  const trimmedEnd = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized;
  if (!trimmedEnd) return 0;
  return trimmedEnd.split('\n').length;
}

/**
 * Strips the standard consecutive `// @...` metadata header block at the top
 * of a template file (plus a single trailing blank line if present).
 */
export function stripStandardHeader(source: string): {
  body: string;
  headerLineCount: number;
} {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  let i = 0;
  while (i < lines.length && HEADER_LINE_RE.test(lines[i])) {
    i += 1;
  }
  if (i === 0) {
    return { body: normalized, headerLineCount: 0 };
  }
  if (i < lines.length && lines[i].trim() === '') {
    i += 1;
  }
  return {
    body: lines.slice(i).join('\n'),
    headerLineCount: i,
  };
}

/**
 * Runs `cpp -dD -P -fpreprocessed` identically to the on-site KACTL command:
 *   cpp -dD -P -fpreprocessed <file> | tr -d '[:space:]' | md5sum | cut -c-6
 */
export function preprocessCppStripComments(
  source: string,
  options: { cppBin?: string; timeoutMs?: number } = {},
): string {
  const cppBin = options.cppBin ?? 'cpp';
  const timeoutMs = options.timeoutMs ?? 10000;

  const res = spawnSync(cppBin, ['-dD', '-P', '-fpreprocessed'], {
    encoding: 'utf8',
    input: source,
    timeout: timeoutMs,
    stdio: 'pipe',
  });

  if (res.error) {
    const code = res.error.code;
    if (code === 'ENOENT') {
      throw new Error(
        `未找到预处理器 "${cppBin}"。在 Ubuntu/WSL 下请先安装：sudo apt update && sudo apt install -y g++`,
      );
    }
    throw new Error(`执行 ${cppBin} 失败：${res.error.message}`);
  }

  if (res.status !== 0) {
    throw new Error(
      `${cppBin} 预处理返回非零退出码 (${res.status ?? 'unknown'})：${(res.stderr || '').trim().slice(0, 240)}`,
    );
  }

  return res.stdout ?? '';
}

/**
 * Computes the exact KACTL 6-char lowercase MD5 hash matching:
 *   cpp -dD -P -fpreprocessed | tr -d '[:space:]' | md5sum | cut -c-6
 */
export function computeKactlHash(
  source: string,
  options: { cppBin?: string; timeoutMs?: number } = {},
): string {
  const preprocessed = preprocessCppStripComments(source, options);
  const compact = preprocessed.replace(/\s+/g, '');
  return createMd5Hex(compact).slice(0, 6);
}

function computePlainTextHash(source: string): string {
  const compact = source.replace(/\s+/g, '');
  return createMd5Hex(compact).slice(0, 6);
}

/**
 * Computes the full KACTL hash and optional per-section chunk hashes when
 * effective code (excluding standard 5-line header) exceeds 60 lines and
 * contains `// ---` section markers.
 */
export function computeTemplateHashReport(
  source: string,
  options: HasherOptions = {},
): TrdHashReport {
  const normalized = source.replace(/\r\n/g, '\n');
  const lineCount = countLines(normalized);
  const { body, headerLineCount } = stripStandardHeader(normalized);
  const effectiveLineCount = countLines(body);
  const threshold = options.chunkThreshold ?? 60;
  const full = computeKactlHash(normalized, options);

  const chunks: TrdHashChunk[] = [];
  if (effectiveLineCount > threshold) {
    const bodyLines = body.endsWith('\n') ? body.slice(0, -1).split('\n') : body.split('\n');
    const markers: Array<{ bodyIdx: number; label: string }> = [];

    for (let i = 0; i < bodyLines.length; i += 1) {
      const m = SECTION_MARKER_RE.exec(bodyLines[i]);
      if (m) {
        markers.push({
          bodyIdx: i,
          label: (m[1] ?? '').trim() || `Part ${markers.length + 1}`,
        });
      }
    }

    if (markers.length > 0) {
      // Optional leading segment before the first marker if it contains non-blank lines.
      if (markers[0].bodyIdx > 0) {
        const leadingSlice = bodyLines.slice(0, markers[0].bodyIdx);
        if (leadingSlice.some((l) => l.trim().length > 0)) {
          const text = `${leadingSlice.join('\n')}\n`;
          chunks.push({
            label: 'init',
            startLine: headerLineCount + 1,
            endLine: headerLineCount + markers[0].bodyIdx,
            hash: computeKactlHash(text, options),
          });
        }
      }

      for (let mIdx = 0; mIdx < markers.length; mIdx += 1) {
        const cur = markers[mIdx];
        const nextIdx = mIdx + 1 < markers.length ? markers[mIdx + 1].bodyIdx : bodyLines.length;
        const segLines = bodyLines.slice(cur.bodyIdx, nextIdx);
        const startLine = headerLineCount + cur.bodyIdx + 1;
        const endLine = headerLineCount + nextIdx;
        const text = `${segLines.join('\n')}\n`;
        chunks.push({
          label: cur.label,
          startLine,
          endLine,
          hash: computeKactlHash(text, options),
        });
      }
    }
  }

  return {
    full,
    chunks,
    lineCount,
    effectiveLineCount,
  };
}

interface ManifestEntryLite {
  id: string;
  kind: 'code' | 'appendix';
  status: string;
  filePath: string;
  lineCount: number;
  hash: {
    full: string;
    chunks: TrdHashChunk[];
  };
}

interface ManifestLite {
  entries: ManifestEntryLite[];
  [key: string]: unknown;
}

function writeFileAtomic(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${nodeProcess.pid}-${Date.now()}`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.renameSync(tempPath, filePath);
}

export function refreshManifestHashes(options: {
  rootDir?: string;
  manifestPath?: string;
  cppBin?: string;
} = {}): Array<{ id: string; kind: string; lineCount: number; hash: string; chunkCount: number }> {
  const rootDir = options.rootDir ?? nodeProcess.cwd();
  const manifestPath = options.manifestPath ?? path.join(rootDir, 'trd', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as ManifestLite;

  const updated: Array<{
    id: string;
    kind: string;
    lineCount: number;
    hash: string;
    chunkCount: number;
  }> = [];

  for (const entry of manifest.entries) {
    if (entry.status !== 'approved') continue;
    const absPath = path.join(rootDir, entry.filePath);
    if (!fs.existsSync(absPath)) continue;

    const raw = fs.readFileSync(absPath, 'utf8');
    if (entry.kind === 'code') {
      const report = computeTemplateHashReport(raw, { cppBin: options.cppBin });
      entry.lineCount = report.lineCount;
      entry.hash = {
        full: report.full,
        chunks: report.chunks,
      };
      updated.push({
        id: entry.id,
        kind: entry.kind,
        lineCount: report.lineCount,
        hash: report.full,
        chunkCount: report.chunks.length,
      });
    } else {
      const hash = computePlainTextHash(raw);
      const lineCount = countLines(raw);
      entry.lineCount = lineCount;
      entry.hash = {
        full: hash,
        chunks: [],
      };
      updated.push({
        id: entry.id,
        kind: entry.kind,
        lineCount,
        hash,
        chunkCount: 0,
      });
    }
  }

  writeFileAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return updated;
}

const isEntrypoint =
  Boolean(nodeProcess.argv[1]) &&
  url.fileURLToPath(import.meta.url) === path.resolve(nodeProcess.argv[1]);

if (isEntrypoint) {
  try {
    const items = refreshManifestHashes();
    console.log(`[trd:hash] 已刷新 ${items.length} 条已入库板子/附录的 KACTL 6 位 MD5：`);
    for (const item of items) {
      console.log(
        `  - ${item.id} (${item.kind}): #${item.hash} | ${item.lineCount} 行${
          item.chunkCount > 0 ? ` | 分段 ${item.chunkCount}` : ''
        }`,
      );
    }
  } catch (err) {
    console.error(`[trd:hash] 错误：${err instanceof Error ? err.message : String(err)}`);
    nodeProcess.exit(1);
  }
}
