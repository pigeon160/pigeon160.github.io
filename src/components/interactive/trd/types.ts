import type { TrdKind, TrdMeta, TrdPriority, TrdStatus } from '../../../../scripts/trd/codec';

export type { TrdKind, TrdMeta, TrdPriority, TrdStatus };

export interface TrdHashChunk {
  label?: string;
  startLine: number;
  endLine: number;
  codeStartLine?: number;
  codeEndLine?: number;
  hash: string;
}

export interface TrdHashInfo {
  full: string;
  chunks: TrdHashChunk[];
}

export interface TrdCategory {
  id: string;
  name: string;
  shortName: string;
  weight: number;
  isAppendix: boolean;
}

export interface TrdManifestEntry {
  id: string;
  category: string;
  name: string;
  priority: TrdPriority;
  kind: TrdKind;
  status: TrdStatus;
  author: string;
  acUrl: string;
  issueNumber: number | null;
  meta: TrdMeta;
  filePath: string;
  lineCount: number;
  hash: TrdHashInfo;
  updatedAt: string;
}

export interface TrdManifestData {
  schemaVersion: number;
  teamName?: string;
  maxPages?: number;
  pageCount?: number;
  pdfUpdatedAt?: string;
  totalWeight: number;
  priorityWeights: Record<TrdPriority, number>;
  pdfPath: string;
  categories: TrdCategory[];
  entries: TrdManifestEntry[];
}

export interface TrdApprovedAsset {
  rawCode: string;
  highlightedHtml: string;
}

export interface TrdLiveStatusItem {
  id: string;
  status: 'pending' | 'ai-passed' | 'needs-fix';
  author: string;
  acUrl: string;
  updatedAt: string;
}

export interface TrdSubmissionDetail {
  ok: boolean;
  issueNumber?: number;
  status?: 'pending' | 'ai-passed' | 'needs-fix';
  updatedAt?: string;
  submission?: {
    id: string;
    category: string;
    name: string;
    priority: TrdPriority;
    kind: TrdKind;
    author: string;
    acUrl: string;
    meta: TrdMeta;
    code: string;
  } | null;
  latestComment?: {
    author: string;
    body: string;
    createdAt: string;
  } | null;
  error?: string;
}

export const STATUS_LABEL: Record<TrdStatus, string> = {
  approved: '已入库',
  'ai-passed': 'AI 通过',
  pending: '待审核',
  'needs-fix': '需修改',
  empty: '待认领',
};

export const PRIORITY_LABEL: Record<TrdPriority, string> = {
  P0: 'P0 核心',
  P1: 'P1 进阶',
  P2: 'P2 高阶',
  APPENDIX: '附录',
};
