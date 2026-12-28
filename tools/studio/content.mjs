import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../..');
export const CONTENT_DIR = path.join(REPO_ROOT, 'src/content');
export const MEDIA_FILE = path.join(CONTENT_DIR, 'media.json');
export const FRIENDS_FILE = path.join(CONTENT_DIR, 'friends.json');
export const PUBLIC_DIR = path.join(REPO_ROOT, 'public');
export const PUBLIC_IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
export const UPLOAD_IMAGES_DIR = path.join(PUBLIC_IMAGES_DIR, 'uploads');
export const SITE_CONFIG_FILE = path.join(REPO_ROOT, 'src/config/site.ts');

export const COLLECTIONS = ['notes', 'writing', 'garden', 'projects'];
const NOTE_CATEGORIES = ['tech', 'paper', 'algorithm'];
const WRITING_KINDS = ['essay', 'fiction', 'worldbuilding'];
const MEDIA_TYPES = ['book', 'anime', 'film', 'game'];
const MEDIA_STATUSES = ['watching', 'completed', 'recommended'];
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const AVATAR_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export function assertSafeId(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,80}$/.test(id)) {
    throw new Error('ID 格式不合法：仅允许小写字母、数字和连字符，且须以字母或数字开头。');
  }
  return id;
}

export function assertCollection(collection) {
  if (!COLLECTIONS.includes(collection)) {
    throw new Error(`不支持的内容集合：${collection}`);
  }
  return collection;
}

export function safeResolve(baseDir, ...segments) {
  const base = path.resolve(baseDir);
  const target = path.resolve(base, ...segments);
  if (target !== base && !target.startsWith(base + path.sep)) {
    throw new Error('非法路径访问。');
  }
  return target;
}

export function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function normalizeDate(val, fallback = '') {
  if (!val) return fallback;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.valueOf())) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  return fallback;
}

export function normalizeStringArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((x) => String(x).trim()).filter(Boolean);
  }
  return String(val)
    .split(/[,，、\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function isHttpUrl(val) {
  if (typeof val !== 'string' || !val.trim()) return false;
  try {
    const u = new URL(val.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyId(input, fallback = 'item') {
  const s = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (s && /^[a-z0-9]/.test(s)) return s;
  return fallback;
}

function unquote(val) {
  const s = val.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function parseScalar(raw) {
  const s = raw.trim();
  if (s === '') return '';
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (s.startsWith('[') && s.endsWith(']')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return inner.split(',').map((item) => unquote(item));
    }
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return unquote(s);
}

/**
 * Parse YAML frontmatter strictly without external dependencies.
 * Supports strings (quoted/unquoted), booleans, numbers, inline arrays, and multi-line `- item` lists.
 */
export function parseFrontmatter(raw) {
  const normalized = String(raw ?? '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) {
    return { data: {}, body: normalized };
  }
  const header = match[1];
  const body = normalized.slice(match[0].length);
  const data = {};
  const lines = header.split('\n');
  let activeListKey = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (/^\s*-\s+/.test(line) && activeListKey) {
      const itemText = line.replace(/^\s*-\s+/, '');
      if (!Array.isArray(data[activeListKey])) data[activeListKey] = [];
      data[activeListKey].push(parseScalar(itemText));
      continue;
    }

    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*)$/);
    if (!kv) {
      activeListKey = null;
      continue;
    }
    const key = kv[1];
    const rest = kv[2].trim();
    if (rest === '') {
      data[key] = [];
      activeListKey = key;
    } else {
      data[key] = parseScalar(rest);
      activeListKey = null;
    }
  }

  return { data, body: body.replace(/^\n+/, '') };
}

function pushStr(lines, key, val) {
  if (val !== undefined && val !== null && String(val).trim() !== '') {
    lines.push(`${key}: ${JSON.stringify(String(val).trim())}`);
  }
}

function pushDate(lines, key, val) {
  const d = normalizeDate(val);
  if (d) lines.push(`${key}: ${d}`);
}

export function serializeMarkdown(collection, meta = {}, body = '') {
  assertCollection(collection);
  const lines = ['---'];
  const pubDate = normalizeDate(meta.pubDate, todayStr());
  const draft = Boolean(meta.draft);

  if (collection === 'notes') {
    const title = String(meta.title || '').trim();
    const description = String(meta.description || '').trim();
    if (!title) throw new Error('笔记标题 (title) 不能为空。');
    if (!description) throw new Error('笔记摘要 (description) 不能为空。');
    const category = NOTE_CATEGORIES.includes(meta.category) ? meta.category : 'algorithm';
    const tags = normalizeStringArray(meta.tags);

    pushStr(lines, 'title', title);
    pushStr(lines, 'description', description);
    pushDate(lines, 'pubDate', pubDate);
    if (meta.updatedDate) pushDate(lines, 'updatedDate', meta.updatedDate);
    lines.push(`tags: ${JSON.stringify(tags)}`);
    lines.push(`category: ${JSON.stringify(category)}`);
    lines.push(`math: ${Boolean(meta.math)}`);
    lines.push(`draft: ${draft}`);
  } else if (collection === 'writing') {
    const title = String(meta.title || '').trim();
    const description = String(meta.description || '').trim();
    if (!title) throw new Error('写作标题 (title) 不能为空。');
    if (!description) throw new Error('写作简介 (description) 不能为空。');
    const kind = WRITING_KINDS.includes(meta.kind) ? meta.kind : 'essay';
    const relatedLore = normalizeStringArray(meta.relatedLore);
    const topics = normalizeStringArray(meta.topics);

    pushStr(lines, 'title', title);
    pushStr(lines, 'description', description);
    pushDate(lines, 'pubDate', pubDate);
    lines.push(`kind: ${JSON.stringify(kind)}`);
    if (meta.series) pushStr(lines, 'series', meta.series);
    if (meta.order !== undefined && meta.order !== null && meta.order !== '') {
      const ord = Number(meta.order);
      if (!Number.isFinite(ord)) throw new Error('序号 (order) 必须为数字。');
      lines.push(`order: ${ord}`);
    }
    if (relatedLore.length > 0) {
      lines.push(`relatedLore: ${JSON.stringify(relatedLore)}`);
    }
    if (meta.author) pushStr(lines, 'author', meta.author);
    if (topics.length === 3) {
      lines.push(`topics: ${JSON.stringify(topics)}`);
    }
    lines.push(`draft: ${draft}`);
  } else if (collection === 'garden') {
    const tags = normalizeStringArray(meta.tags);
    if (meta.title) pushStr(lines, 'title', meta.title);
    pushDate(lines, 'pubDate', pubDate);
    lines.push(`tags: ${JSON.stringify(tags)}`);
    if (meta.mood) pushStr(lines, 'mood', meta.mood);
    lines.push(`draft: ${draft}`);
  } else if (collection === 'projects') {
    const title = String(meta.title || '').trim();
    const summary = String(meta.summary || '').trim();
    if (!title) throw new Error('项目名称 (title) 不能为空。');
    if (!summary) throw new Error('项目简介 (summary) 不能为空。');
    const stack = normalizeStringArray(meta.stack);
    if (meta.repoUrl && !isHttpUrl(meta.repoUrl)) {
      throw new Error('仓库地址 (repoUrl) 需以 https:// 或 http:// 开头。');
    }
    if (meta.demoUrl && !isHttpUrl(meta.demoUrl)) {
      throw new Error('演示地址 (demoUrl) 需以 https:// 或 http:// 开头。');
    }

    pushStr(lines, 'title', title);
    pushStr(lines, 'summary', summary);
    lines.push(`stack: ${JSON.stringify(stack)}`);
    lines.push(`featured: ${Boolean(meta.featured)}`);
    if (meta.repoUrl) pushStr(lines, 'repoUrl', meta.repoUrl);
    if (meta.demoUrl) pushStr(lines, 'demoUrl', meta.demoUrl);
    pushDate(lines, 'pubDate', pubDate);
    if (meta.cover) pushStr(lines, 'cover', meta.cover);
    lines.push(`draft: ${draft}`);
  }

  lines.push('---', '');
  const cleanBody = String(body ?? '').replace(/\r\n/g, '\n').replace(/^\n+/, '').trimEnd();
  return `${lines.join('\n')}\n${cleanBody}\n`;
}

function findEntryFile(collection, id) {
  assertCollection(collection);
  assertSafeId(id);
  const dir = safeResolve(CONTENT_DIR, collection);
  for (const ext of ['.md', '.mdx']) {
    const candidate = safeResolve(dir, `${id}${ext}`);
    if (fs.existsSync(candidate)) {
      return { filePath: candidate, ext };
    }
  }
  return null;
}

export function listEntries(collection) {
  assertCollection(collection);
  const dir = safeResolve(CONTENT_DIR, collection);
  if (!fs.existsSync(dir)) return [];

  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.md') || name.endsWith('.mdx'));

  const entries = files.map((filename) => {
    const ext = filename.endsWith('.mdx') ? '.mdx' : '.md';
    const id = filename.slice(0, -ext.length);
    const fullPath = safeResolve(dir, filename);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const { data, body } = parseFrontmatter(raw);
    const stat = fs.statSync(fullPath);
    const pubDate = normalizeDate(data.pubDate, stat.mtime.toISOString().slice(0, 10));

    return {
      id,
      ext,
      meta: {
        ...data,
        pubDate,
        updatedDate: data.updatedDate ? normalizeDate(data.updatedDate) : undefined,
        draft: Boolean(data.draft),
      },
      preview: body.replace(/\s+/g, ' ').trim().slice(0, 110),
    };
  });

  return entries.sort((a, b) => (a.meta.pubDate < b.meta.pubDate ? 1 : a.meta.pubDate > b.meta.pubDate ? -1 : a.id.localeCompare(b.id)));
}

export function readEntry(collection, id) {
  const found = findEntryFile(collection, id);
  if (!found) return null;
  const raw = fs.readFileSync(found.filePath, 'utf8');
  const { data, body } = parseFrontmatter(raw);
  return {
    id,
    ext: found.ext,
    meta: {
      ...data,
      pubDate: normalizeDate(data.pubDate, todayStr()),
      updatedDate: data.updatedDate ? normalizeDate(data.updatedDate) : '',
      draft: Boolean(data.draft),
    },
    body,
    raw,
  };
}

export function writeEntry(collection, id, meta, body, preferredExt = '.md') {
  assertCollection(collection);
  assertSafeId(id);
  const dir = safeResolve(CONTENT_DIR, collection);
  fs.mkdirSync(dir, { recursive: true });

  const existing = findEntryFile(collection, id);
  const ext = existing ? existing.ext : preferredExt === '.mdx' ? '.mdx' : '.md';
  const filePath = existing ? existing.filePath : safeResolve(dir, `${id}${ext}`);
  const serialized = serializeMarkdown(collection, meta, body);
  fs.writeFileSync(filePath, serialized, 'utf8');

  return readEntry(collection, id);
}

export function deleteEntry(collection, id) {
  const found = findEntryFile(collection, id);
  if (!found) return false;
  fs.unlinkSync(found.filePath);
  return true;
}

export function renameEntry(collection, oldId, newId) {
  assertCollection(collection);
  assertSafeId(oldId);
  assertSafeId(newId);
  if (oldId === newId) {
    const existing = readEntry(collection, oldId);
    if (!existing) throw new Error('原文章不存在。');
    return existing;
  }
  const found = findEntryFile(collection, oldId);
  if (!found) throw new Error('原文章不存在。');
  if (findEntryFile(collection, newId)) {
    throw new Error(`目标 slug 已存在：${newId}`);
  }
  const dir = safeResolve(CONTENT_DIR, collection);
  const nextPath = safeResolve(dir, `${newId}${found.ext}`);
  fs.renameSync(found.filePath, nextPath);
  return readEntry(collection, newId);
}

export function listUploadedImages() {
  if (!fs.existsSync(PUBLIC_IMAGES_DIR)) return [];
  const results = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const dirent of entries) {
      const fullPath = path.join(currentDir, dirent.name);
      if (dirent.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!dirent.isFile()) continue;
      const ext = path.extname(dirent.name).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) continue;
      const stat = fs.statSync(fullPath);
      const relPath = path.relative(PUBLIC_IMAGES_DIR, fullPath).split(path.sep).join('/');
      const segments = relPath.split('/');
      const folder = segments.length > 1 ? segments[0] : 'root';
      results.push({
        relPath,
        url: `/images/${relPath}`,
        name: dirent.name,
        folder,
        size: stat.size,
        mtime: Math.round(stat.mtimeMs),
        canDelete: relPath.startsWith('uploads/'),
      });
    }
  }

  walk(PUBLIC_IMAGES_DIR);
  return results.sort((a, b) => b.mtime - a.mtime || a.relPath.localeCompare(b.relPath));
}

export function deleteUploadedImage(relPath) {
  const cleanRel = String(relPath || '').trim().replace(/^\/+/, '').replace(/\\/g, '/');
  if (!cleanRel || !cleanRel.startsWith('uploads/')) {
    throw new Error('仅允许删除 uploads/ 目录内的已上传图片。');
  }
  const subPath = cleanRel.slice('uploads/'.length);
  if (!subPath) throw new Error('无效的图片路径。');
  const target = safeResolve(UPLOAD_IMAGES_DIR, subPath);
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return false;
  }
  fs.unlinkSync(target);
  return true;
}

export function parseImportedMarkdown(rawText, filename = '') {
  const normalized = String(rawText ?? '').replace(/\r\n/g, '\n');
  const hadFrontmatter = /^---\n[\s\S]*?\n---(?:\n|$)/.test(normalized);
  const { data, body } = parseFrontmatter(normalized);

  const baseName = filename ? path.basename(filename).replace(/\.(md|mdx)$/i, '').trim() : '';
  let title = String(data.title || '').trim();
  if (!title) {
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1) title = h1[1].trim();
    else if (baseName) title = baseName;
  }

  const hasMath = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\(.+?\\\)|(?<!\\)\$(?!\s)[^$\n]+?(?<!\s)\$/.test(body);
  const math = data.math !== undefined ? Boolean(data.math) : hasMath;
  const fallbackSlug = slugifyId(title, 'import-post');
  const suggestedSlug = baseName ? slugifyId(baseName, fallbackSlug) : fallbackSlug;

  return {
    hadFrontmatter,
    suggestedSlug,
    meta: {
      ...data,
      title,
      pubDate: normalizeDate(data.pubDate, todayStr()),
      updatedDate: data.updatedDate ? normalizeDate(data.updatedDate) : '',
      math,
      draft: Boolean(data.draft),
    },
    body,
  };
}

export function readMedia() {
  if (!fs.existsSync(MEDIA_FILE)) return [];
  const parsed = JSON.parse(fs.readFileSync(MEDIA_FILE, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

export function writeMedia(items) {
  if (!Array.isArray(items)) throw new Error('书影音数据必须为数组。');
  const seen = new Set();
  const normalized = items.map((item, idx) => {
    const title = String(item?.title || '').trim();
    if (!title) throw new Error(`第 ${idx + 1} 条书影音缺少标题。`);
    const id = String(item?.id || slugifyId(title, `media-${idx + 1}`)).trim();
    if (!id || seen.has(id)) throw new Error(`书影音 ID 重复或为空：${id}`);
    seen.add(id);
    const type = MEDIA_TYPES.includes(item?.type) ? item.type : 'book';
    const status = MEDIA_STATUSES.includes(item?.status) ? item.status : 'completed';
    const rating = Math.round(Number(item?.rating));
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error(`「${title}」评分必须为 1–5 的整数。`);
    }
    const date = String(item?.date || todayStr().slice(0, 7)).trim();
    const note = String(item?.note || '').trim();
    const cover = String(item?.cover || '').trim();
    const out = { id, title, type, status, rating, date, note };
    if (cover) out.cover = cover;
    return out;
  });
  fs.writeFileSync(MEDIA_FILE, JSON.stringify(normalized, null, 2) + '\n', 'utf8');
  return normalized;
}

export function normalizeFriendEntry(item, fallbackId = 'friend-site') {
  const name = String(item?.name || '').trim();
  const url = String(item?.url || '').trim();
  const description = String(item?.description || '').trim();
  const avatar = String(item?.avatar || '').trim();
  const rss = String(item?.rss || '').trim();
  const tags = normalizeStringArray(item?.tags);

  if (!name) throw new Error('友链站点名称不能为空。');
  if (!isHttpUrl(url)) throw new Error(`「${name}」站点地址必须为合法的 http/https 链接。`);
  if (!description) throw new Error(`「${name}」站点简介不能为空。`);
  if (avatar && !isHttpUrl(avatar)) throw new Error(`「${name}」头像链接格式不合法。`);
  if (rss && !isHttpUrl(rss)) throw new Error(`「${name}」RSS 链接格式不合法。`);

  let idBase = String(item?.id || '').trim();
  if (!idBase) {
    try {
      idBase = slugifyId(name, slugifyId(new URL(url).hostname, fallbackId));
    } catch {
      idBase = slugifyId(name, fallbackId);
    }
  }
  const id = slugifyId(idBase, fallbackId);

  const out = { id, name, url, description };
  if (avatar) out.avatar = avatar;
  if (tags.length > 0) out.tags = tags;
  if (rss) out.rss = rss;
  return out;
}

export function readFriends() {
  if (!fs.existsSync(FRIENDS_FILE)) return [];
  const parsed = JSON.parse(fs.readFileSync(FRIENDS_FILE, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

export function writeFriends(items) {
  if (!Array.isArray(items)) throw new Error('友链数据必须为数组。');
  const seenIds = new Set();
  const normalized = items.map((item, idx) => {
    const entry = normalizeFriendEntry(item, `friend-${idx + 1}`);
    if (seenIds.has(entry.id)) {
      throw new Error(`友链 ID 重复：${entry.id}`);
    }
    seenIds.add(entry.id);
    return entry;
  });
  fs.writeFileSync(FRIENDS_FILE, JSON.stringify(normalized, null, 2) + '\n', 'utf8');
  return normalized;
}

function parseIssueSections(body) {
  const sections = {};
  const parts = String(body || '').replace(/\r\n/g, '\n').split(/^###\s+/m);
  for (const part of parts.slice(1)) {
    const nl = part.indexOf('\n');
    if (nl === -1) continue;
    const heading = part.slice(0, nl).trim();
    const content = part.slice(nl + 1).trim();
    sections[heading] = content === '_No response_' ? '' : content;
  }
  return sections;
}

function pickSection(sections, keywords) {
  for (const [heading, content] of Object.entries(sections)) {
    if (keywords.some((kw) => heading.includes(kw))) {
      return content;
    }
  }
  return '';
}

/**
 * Parse a GitHub Issue created via .github/ISSUE_TEMPLATE/friend-link.yml
 */
export function parseFriendIssue(issue) {
  const body = String(issue?.body || '');
  const sections = parseIssueSections(body);

  let jsonCandidate = null;
  const jsonBlockMatch = body.match(/```json\s*([\s\S]*?)```/i);
  if (jsonBlockMatch) {
    try {
      jsonCandidate = JSON.parse(jsonBlockMatch[1].trim());
    } catch {
      jsonCandidate = null;
    }
  }

  const name =
    String(jsonCandidate?.name || '').trim() ||
    pickSection(sections, ['站点名称', 'Name']).trim() ||
    String(issue?.title || '').replace(/^\[友链申请\]\s*/, '').trim();
  const url =
    String(jsonCandidate?.url || '').trim() ||
    pickSection(sections, ['站点链接', '站点地址', 'URL']).trim();
  const description =
    String(jsonCandidate?.description || '').trim() ||
    pickSection(sections, ['简介', 'Description']).trim();
  const avatar =
    String(jsonCandidate?.avatar || '').trim() ||
    pickSection(sections, ['头像', 'Avatar']).trim();
  const rss =
    String(jsonCandidate?.rss || '').trim() ||
    pickSection(sections, ['RSS']).trim();
  const rawTags = jsonCandidate?.tags ?? pickSection(sections, ['标签', 'Tags']);
  const tags = normalizeStringArray(rawTags);

  let id = String(jsonCandidate?.id || '').trim();
  if (!id) {
    try {
      id = slugifyId(name, slugifyId(new URL(url).hostname, `friend-${issue?.number || 'new'}`));
    } catch {
      id = slugifyId(name, `friend-${issue?.number || 'new'}`);
    }
  }

  const valid = Boolean(name && isHttpUrl(url) && description);

  return {
    issueNumber: issue?.number ?? null,
    issueTitle: String(issue?.title || ''),
    issueUrl: String(issue?.html_url || ''),
    author: String(issue?.user?.login || 'anonymous'),
    createdAt: String(issue?.created_at || ''),
    valid,
    entry: {
      id: slugifyId(id, `friend-${issue?.number || 'new'}`),
      name,
      url,
      description,
      ...(avatar ? { avatar } : {}),
      ...(tags.length ? { tags } : {}),
      ...(rss ? { rss } : {}),
    },
  };
}

/**
 * Parse a GitHub Issue created via .github/ISSUE_TEMPLATE/three-topics.yml
 */
export function parseThreeTopicsIssue(issue) {
  const rawBody = String(issue?.body || '');
  const sections = parseIssueSections(rawBody);

  const issueTitle = String(issue?.title || '');
  const strippedIssueTitle = issueTitle
    .replace(/^\[三题投稿\]\s*/, '')
    .replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '')
    .trim();

  const rawDate = pickSection(sections, ['题目日期', '日期', 'Date']).trim();
  const createdDate = String(issue?.created_at || '').slice(0, 10);
  const pubDate = normalizeDate(
    /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : createdDate,
    todayStr()
  );

  const rawTopics = pickSection(sections, ['当日三题', '三题', 'Topics']).trim();
  const topics = rawTopics
    .split(/[,，、・/|\n]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 3);

  const fallbackTitle = topics.length
    ? topics.join('・')
    : strippedIssueTitle || '未命名';
  const title =
    pickSection(sections, ['故事标题', '标题', 'Title']).trim() ||
    strippedIssueTitle ||
    fallbackTitle;

  const penName = pickSection(sections, ['署名', '昵称', 'Author']).trim();
  const storyBody = pickSection(sections, ['故事正文', '正文', 'Story']).trim();

  const firstParagraph =
    storyBody
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) || '';
  const description =
    firstParagraph.length > 60
      ? `${firstParagraph.slice(0, 60)}…`
      : firstParagraph || fallbackTitle;

  const issueNo = issue?.number ? String(issue.number) : 'draft';
  const id = slugifyId(`san-dai-${pubDate}-${issueNo}`, `san-dai-${issueNo}`);
  const valid = Boolean(title && topics.length === 3 && storyBody);

  return {
    issueNumber: issue?.number ?? null,
    issueTitle,
    issueUrl: String(issue?.html_url || ''),
    author: String(issue?.user?.login || 'anonymous'),
    createdAt: String(issue?.created_at || ''),
    valid,
    entry: {
      id,
      title,
      description,
      pubDate,
      topics,
      penName,
      body: storyBody,
    },
  };
}

function unescapeTsString(quote, body) {
  let out = '';
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '\\' && i + 1 < body.length) {
      const next = body[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === '\\') out += '\\';
      else if (next === quote) out += quote;
      else out += next;
      i += 1;
    } else {
      out += ch;
    }
  }
  return out;
}

function extractTsStringField(block, key, fallback = '') {
  const re = new RegExp(`(?:^|[,{\\s])${key}\\s*:\\s*(['"])((?:\\\\.|(?!\\1).)*)\\1`, 'm');
  const m = block.match(re);
  if (!m) return fallback;
  return unescapeTsString(m[1], m[2]);
}

function tsSingleQuote(val) {
  const s = String(val ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '')
    .replace(/\n/g, '\\n');
  return `'${s}'`;
}

export function readSiteConfig() {
  const defaults = {
    name: 'pigeon的拟态日常',
    author: 'Pigeon',
    tagline: '',
    description: '',
    avatar: '/avatar.jpg',
    url: 'https://pigeon-blog-4es.pages.dev',
    repoUrl: 'https://github.com/pigeon160/pigeon160.github.io',
    locale: 'zh-CN',
    social: {
      github: '',
      email: '',
    },
  };
  if (!fs.existsSync(SITE_CONFIG_FILE)) return defaults;

  const text = fs.readFileSync(SITE_CONFIG_FILE, 'utf8');
  const siteBlockMatch = text.match(/export\s+const\s+SITE(?:\s*:\s*SiteConfig)?\s*=\s*\{([\s\S]*?)\};/);
  const block = siteBlockMatch ? siteBlockMatch[1] : text;
  const socialMatch = block.match(/social\s*:\s*\{([\s\S]*?)\}/);
  const socialBlock = socialMatch ? socialMatch[1] : '';

  return {
    name: extractTsStringField(block, 'name', defaults.name),
    author: extractTsStringField(block, 'author', defaults.author),
    tagline: extractTsStringField(block, 'tagline', defaults.tagline),
    description: extractTsStringField(block, 'description', defaults.description),
    avatar: extractTsStringField(block, 'avatar', defaults.avatar),
    url: extractTsStringField(block, 'url', defaults.url),
    repoUrl: extractTsStringField(block, 'repoUrl', defaults.repoUrl),
    locale: extractTsStringField(block, 'locale', defaults.locale),
    social: {
      github: extractTsStringField(socialBlock, 'github', defaults.social.github),
      email: extractTsStringField(socialBlock, 'email', defaults.social.email),
    },
  };
}

export function writeSiteConfig(input = {}) {
  const current = readSiteConfig();
  const name = String(input.name ?? current.name).trim();
  const author = String(input.author ?? current.author).trim();
  const tagline = String(input.tagline ?? current.tagline).trim();
  const description = String(input.description ?? current.description).trim();
  const avatar = String(input.avatar ?? current.avatar).trim() || '/avatar.jpg';
  const url = String(input.url ?? current.url).trim();
  const repoUrl = String(input.repoUrl ?? current.repoUrl).trim();
  const locale = String(input.locale ?? current.locale).trim() || 'zh-CN';
  const socialInput = input.social && typeof input.social === 'object' ? input.social : {};
  const github = String(socialInput.github ?? current.social.github).trim();
  const email = String(socialInput.email ?? current.social.email).trim();

  if (!name) throw new Error('站点名称 (name) 不能为空。');
  if (!author) throw new Error('作者名 (author) 不能为空。');
  if (!isHttpUrl(url)) throw new Error('线上地址 (url) 必须为合法的 http/https 链接。');
  if (!isHttpUrl(repoUrl)) throw new Error('仓库地址 (repoUrl) 必须为合法的 http/https 链接。');
  if (github && !isHttpUrl(github)) throw new Error('GitHub 链接必须为合法的 http/https 链接。');
  if (email && (!email.includes('@') || /\s/.test(email))) {
    throw new Error('邮箱格式不合法。');
  }

  const output = [
    'export interface SiteConfig {',
    '  name: string;',
    '  author: string;',
    '  tagline: string;',
    '  description: string;',
    '  avatar: string;',
    '  url: string;',
    '  repoUrl: string;',
    '  locale: string;',
    '  social: {',
    '    // 留空字符串即可自动隐藏对应图标，不留死链',
    '    github: string;',
    '    email: string;',
    '  };',
    '}',
    '',
    'export const SITE: SiteConfig = {',
    `  name: ${tsSingleQuote(name)},`,
    `  author: ${tsSingleQuote(author)},`,
    `  tagline: ${tsSingleQuote(tagline)},`,
    `  description: ${tsSingleQuote(description)},`,
    `  avatar: ${tsSingleQuote(avatar)},`,
    `  url: ${tsSingleQuote(url)},`,
    `  repoUrl: ${tsSingleQuote(repoUrl)},`,
    `  locale: ${tsSingleQuote(locale)},`,
    '  social: {',
    `    github: ${tsSingleQuote(github)},`,
    `    email: ${tsSingleQuote(email)},`,
    '  },',
    '};',
    '',
  ].join('\n');

  fs.mkdirSync(path.dirname(SITE_CONFIG_FILE), { recursive: true });
  fs.writeFileSync(SITE_CONFIG_FILE, output, 'utf8');
  return readSiteConfig();
}

export function saveSiteAvatar(filename, dataBase64) {
  const rawName = String(filename || 'avatar.jpg').trim();
  const data = String(dataBase64 || '').trim();
  if (!data) throw new Error('头像图片数据为空。');

  const rawExt = path.extname(rawName).toLowerCase();
  const ext = AVATAR_EXTS.has(rawExt) ? rawExt : '.jpg';
  const savedExt = ext === '.jpeg' ? '.jpg' : ext;

  const pureB64 = data.replace(/^data:[^;]+;base64,/, '');
  const buf = globalThis.Buffer.from(pureB64, 'base64');
  if (!buf.length) throw new Error('头像图片解析为空。');
  if (buf.length > MAX_AVATAR_BYTES) throw new Error('头像体积超过 5MB 上限。');

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  const targetName = `avatar${savedExt}`;
  const targetPath = safeResolve(PUBLIC_DIR, targetName);
  fs.writeFileSync(targetPath, buf);

  const avatarUrl = `/${targetName}`;
  const site = writeSiteConfig({ ...readSiteConfig(), avatar: avatarUrl });
  return {
    avatar: avatarUrl,
    bytes: buf.length,
    site,
  };
}
