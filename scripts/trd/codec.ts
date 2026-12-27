/**
 * Pure TypeScript lossless codec for encoding/decoding TRD submissions
 * into private GitHub Issue bodies.
 *
 * Constraints: zero DOM / Astro / Node-only imports so it runs identically in
 * Cloudflare Pages Functions, Vitest, and the local Phase 2 Node CLI.
 */

export type TrdPriority = 'P0' | 'P1' | 'P2' | 'APPENDIX';
export type TrdKind = 'code' | 'appendix';
export type TrdStatus = 'empty' | 'pending' | 'ai-passed' | 'needs-fix' | 'approved';

export interface TrdMeta {
  time: string;
  space: string;
  indexing: string;
  reset: string;
  notes: string;
  guide?: string;
}

export interface TrdSubmissionPayload {
  id: string;
  category: string;
  name: string;
  priority: TrdPriority;
  kind: TrdKind;
  author: string;
  acUrl: string;
  meta: TrdMeta;
  code: string;
}

export interface TrdDecodedSubmission extends TrdSubmissionPayload {
  schemaVersion: 1;
}

const META_START = '<!-- TRD-SUBMISSION-META:START -->';
const META_END = '<!-- TRD-SUBMISSION-META:END -->';
const CODE_START = '<!-- TRD-SUBMISSION-CODE:START -->';
const CODE_END = '<!-- TRD-SUBMISSION-CODE:END -->';

const TITLE_ID_RE = /^\[trd:([a-z0-9/_-]+)\]/i;
const VALID_PRIORITIES = new Set<TrdPriority>(['P0', 'P1', 'P2', 'APPENDIX']);
const VALID_KINDS = new Set<TrdKind>(['code', 'appendix']);

export function buildIssueTitle(id: string, name: string, author: string): string {
  return `[trd:${id}] ${name} (${author})`;
}

export function extractEntryIdFromTitle(title: string): string | null {
  const match = TITLE_ID_RE.exec(title.trim());
  return match ? match[1] : null;
}

/**
 * Returns a tilde fence of length at least 4, guaranteed to be strictly longer
 * than any contiguous run of '~' characters inside `code`.
 */
export function computeSafeTildeFence(code: string): string {
  let maxRun = 0;
  let currentRun = 0;
  for (let i = 0; i < code.length; i += 1) {
    if (code.charCodeAt(i) === 126 /* '~' */) {
      currentRun += 1;
      if (currentRun > maxRun) maxRun = currentRun;
    } else {
      currentRun = 0;
    }
  }
  return '~'.repeat(Math.max(4, maxRun + 1));
}

function normalizeNewlines(input: string): string {
  return input.replace(/\r\n/g, '\n');
}

function asString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new Error(`Invalid TRD metadata field "${field}": expected string`);
  }
  return value;
}

function parseMetaObject(raw: unknown): TrdMeta {
  if (!raw || typeof raw !== 'object') {
    return { time: '', space: '', indexing: '', reset: '', notes: '' };
  }
  const obj = raw as Record<string, unknown>;
  const meta: TrdMeta = {
    time: typeof obj.time === 'string' ? obj.time : '',
    space: typeof obj.space === 'string' ? obj.space : '',
    indexing: typeof obj.indexing === 'string' ? obj.indexing : '',
    reset: typeof obj.reset === 'string' ? obj.reset : '',
    notes: typeof obj.notes === 'string' ? obj.notes : '',
  };
  if (typeof obj.guide === 'string' && obj.guide.length > 0) {
    meta.guide = obj.guide;
  }
  return meta;
}

/**
 * Encodes a TRD submission into a structured, human-readable GitHub Issue body.
 * No HTML or Markdown escaping is performed on `payload.code`.
 */
export function encodeTrdIssueBody(payload: TrdSubmissionPayload): string {
  const lang = payload.kind === 'appendix' ? 'md' : 'cpp';
  const rawCode = normalizeNewlines(payload.code);
  const fence = computeSafeTildeFence(rawCode);

  const metaJson = JSON.stringify(
    {
      schemaVersion: 1,
      id: payload.id,
      category: payload.category,
      name: payload.name,
      priority: payload.priority,
      kind: payload.kind,
      author: payload.author,
      acUrl: payload.acUrl,
      meta: {
        time: payload.meta.time,
        space: payload.meta.space,
        indexing: payload.meta.indexing,
        reset: payload.meta.reset,
        notes: payload.meta.notes,
        ...(typeof payload.meta.guide === 'string' && payload.meta.guide.length > 0
          ? { guide: payload.meta.guide }
          : {}),
      },
    },
    null,
    2,
  );

  const jsonFence = computeSafeTildeFence(metaJson);

  const lines = [
    META_START,
    `${jsonFence}json`,
    metaJson,
    jsonFence,
    META_END,
    '',
    CODE_START,
    `${fence}${lang}`,
    rawCode,
    fence,
    CODE_END,
  ];

  return lines.join('\n');
}

function extractFencedPayloadAfterMarker(
  normalizedBody: string,
  startMarker: string,
  endMarker: string,
  label: string,
): string {
  const markerIdx = normalizedBody.indexOf(startMarker);
  if (markerIdx === -1) {
    throw new Error(`Missing TRD ${label} start marker`);
  }

  let cursor = markerIdx + startMarker.length;
  if (normalizedBody[cursor] === '\n') cursor += 1;

  const openLineEnd = normalizedBody.indexOf('\n', cursor);
  if (openLineEnd === -1) {
    throw new Error(`Missing TRD ${label} opening fence line`);
  }

  const openLine = normalizedBody.slice(cursor, openLineEnd);
  const openMatch = /^(~{4,})([a-z0-9_-]*)$/i.exec(openLine);
  if (!openMatch) {
    throw new Error(`Invalid TRD ${label} opening fence: "${openLine}"`);
  }

  const fenceLen = openMatch[1].length;
  const exactCloseFence = '~'.repeat(fenceLen);
  const contentStart = openLineEnd + 1;

  // Walk line-by-line to find the exact matching closing fence line.
  // This ensures embedded shorter/longer tildes and even fake end markers
  // inside the payload never terminate parsing early.
  let lineStart = contentStart;
  while (lineStart <= normalizedBody.length) {
    const nextNl = normalizedBody.indexOf('\n', lineStart);
    const lineEnd = nextNl === -1 ? normalizedBody.length : nextNl;
    const line = normalizedBody.slice(lineStart, lineEnd);

    if (line === exactCloseFence) {
      // The newline directly preceding the closing fence is the encoder separator,
      // not part of the payload.
      const contentEnd = lineStart > contentStart ? lineStart - 1 : contentStart;
      const afterClose = normalizedBody.slice(lineEnd);
      if (!afterClose.includes(endMarker)) {
        throw new Error(`Missing TRD ${label} end marker after closing fence`);
      }
      return normalizedBody.slice(contentStart, contentEnd);
    }

    if (nextNl === -1) break;
    lineStart = nextNl + 1;
  }

  throw new Error(`Unclosed TRD ${label} fence (expected ${fenceLen} tildes)`);
}

/**
 * Decodes a GitHub Issue body produced by `encodeTrdIssueBody` losslessly.
 */
export function decodeTrdIssueBody(body: string): TrdDecodedSubmission {
  const normalized = normalizeNewlines(body);

  const metaRaw = extractFencedPayloadAfterMarker(normalized, META_START, META_END, 'metadata');
  let parsedMeta: unknown;
  try {
    parsedMeta = JSON.parse(metaRaw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse TRD metadata JSON: ${msg}`);
  }

  if (!parsedMeta || typeof parsedMeta !== 'object') {
    throw new Error('Invalid TRD metadata: expected JSON object');
  }

  const obj = parsedMeta as Record<string, unknown>;
  const priority = asString(obj.priority, 'priority') as TrdPriority;
  if (!VALID_PRIORITIES.has(priority)) {
    throw new Error(`Invalid TRD priority: "${priority}"`);
  }

  const kind = asString(obj.kind, 'kind') as TrdKind;
  if (!VALID_KINDS.has(kind)) {
    throw new Error(`Invalid TRD kind: "${kind}"`);
  }

  const code = extractFencedPayloadAfterMarker(normalized, CODE_START, CODE_END, 'code');

  return {
    schemaVersion: 1,
    id: asString(obj.id, 'id'),
    category: asString(obj.category, 'category'),
    name: asString(obj.name, 'name'),
    priority,
    kind,
    author: asString(obj.author, 'author'),
    acUrl: typeof obj.acUrl === 'string' ? obj.acUrl : '',
    meta: parseMetaObject(obj.meta),
    code,
  };
}
