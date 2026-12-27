import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  PUBLIC_DIR,
  PUBLIC_IMAGES_DIR,
  UPLOAD_IMAGES_DIR,
  COLLECTIONS,
  assertCollection,
  safeResolve,
  todayStr,
  listEntries,
  readEntry,
  writeEntry,
  deleteEntry,
  renameEntry,
  listUploadedImages,
  deleteUploadedImage,
  parseImportedMarkdown,
  readMedia,
  writeMedia,
  readFriends,
  writeFriends,
  normalizeFriendEntry,
  parseFriendIssue,
  parseThreeTopicsIssue,
  readSiteConfig,
  writeSiteConfig,
  saveSiteAvatar,
} from './content.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KATEX_DIST_DIR = path.join(REPO_ROOT, 'node_modules/katex/dist');

const HOST = process.env.STUDIO_HOST || '0.0.0.0';
const PORT = Number(process.env.STUDIO_PORT || process.env.PORT || 4322);
const REPO_OWNER = 'pigeon160';
const REPO_NAME = 'pigeon160.github.io';
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
const MAX_BODY_BYTES = 16 * 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMG_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function loadEnvLocalToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  const envPath = path.join(REPO_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return '';
  const text = fs.readFileSync(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const m = trimmed.match(/^GITHUB_TOKEN\s*=\s*(.*)$/);
    if (m) {
      return m[1].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

function saveEnvLocalToken(token) {
  const envPath = path.join(REPO_ROOT, '.env.local');
  const clean = String(token || '').trim();
  const existingLines = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
    : [];
  const kept = existingLines.filter((line) => !/^\s*GITHUB_TOKEN\s*=/.test(line));
  while (kept.length > 0 && kept[kept.length - 1] === '') kept.pop();

  if (clean) {
    kept.push(`GITHUB_TOKEN=${clean}`);
    fs.writeFileSync(envPath, `${kept.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
    try { fs.chmodSync(envPath, 0o600); } catch {}
  } else if (kept.length > 0) {
    fs.writeFileSync(envPath, `${kept.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
  } else if (fs.existsSync(envPath)) {
    fs.unlinkSync(envPath);
  }

  delete process.env.GITHUB_TOKEN;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('请求体过大（上限 16MB）。'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('无效的 JSON 请求体。'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, baseDir, relPath, cacheControl = 'no-cache') {
  let target;
  try {
    target = safeResolve(baseDir, relPath);
  } catch {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(target).pipe(res);
}

async function githubRequest(method, apiPath, body) {
  const token = loadEnvLocalToken();
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'pigeon-blog-local-studio',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`https://api.github.com${apiPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const msg = json?.message || text || `HTTP ${response.status}`;
    const err = new Error(`GitHub API 请求失败 (${response.status}): ${msg}`);
    err.status = response.status;
    throw err;
  }
  return json;
}

async function runCmd(cmd, args, extraEnv = {}) {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      cwd: REPO_ROOT,
      env: { ...process.env, ...extraEnv },
      maxBuffer: 8 * 1024 * 1024,
      timeout: 120000,
    });
    return { ok: true, output: `${stdout}${stderr}`.trim() };
  } catch (err) {
    const output = `${err.stdout || ''}${err.stderr || ''}${err.message ? `\n${err.message}` : ''}`.trim();
    return { ok: false, output };
  }
}

function isSensitiveRelPath(relPath) {
  const norm = String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '');
  const parts = norm.split('/');
  if (parts.includes('.git')) return true;
  const base = path.basename(norm);
  if (/^\.env/i.test(base)) return true;
  if (/\.(pem|key)$/i.test(base)) return true;
  return false;
}

function suggestCommitMessage(files) {
  const date = todayStr();
  if (!Array.isArray(files) || files.length === 0) {
    return `chore: update blog content (${date})`;
  }
  const paths = files.map((f) => f.path.replace(/^"+|"+$/g, ''));
  if (paths.every((p) => p === 'src/content/friends.json')) {
    return 'chore(friends): update friend links';
  }
  if (paths.every((p) => p === 'src/content/media.json')) {
    return 'chore(media): update media log';
  }
  if (paths.every((p) => p === 'src/config/site.ts' || /^public\/avatar\.(jpg|jpeg|png|webp|gif|svg)$/i.test(p))) {
    return 'chore(site): update site profile and avatar';
  }
  const noteMatches = paths.map((p) => p.match(/^src\/content\/notes\/([^/]+)\.(md|mdx)$/));
  if (paths.length === 1 && noteMatches[0]) {
    return `docs(notes): update ${noteMatches[0][1]}`;
  }
  if (paths.every((p) => p.startsWith('src/content/notes/') || p.startsWith('public/images/'))) {
    return `docs(notes): update notes and assets (${date})`;
  }
  for (const col of ['writing', 'garden', 'projects']) {
    if (paths.every((p) => p.startsWith(`src/content/${col}/`) || p.startsWith('public/images/'))) {
      const single = paths.length === 1 ? paths[0].match(new RegExp(`^src/content/${col}/([^/]+)\\.(md|mdx)$`)) : null;
      return single ? `docs(${col}): update ${single[1]}` : `docs(${col}): update ${col} (${date})`;
    }
  }
  if (paths.every((p) => p.startsWith('tools/studio/'))) {
    return `feat(studio): update local studio (${date})`;
  }
  return `chore: update blog content (${date})`;
}

async function handleGetGitDiff(rawPath) {
  const MAX_DIFF_CHARS = 120000;
  const reqPath = String(rawPath || '').trim();

  if (reqPath) {
    const cleanRel = reqPath.replace(/^"+|"+$/g, '').replace(/\\/g, '/');
    if (isSensitiveRelPath(cleanRel)) {
      const err = new Error('禁止预览敏感文件 Diff。');
      err.status = 403;
      throw err;
    }
    const target = safeResolve(REPO_ROOT, cleanRel);
    const statusRes = await runCmd('git', ['status', '--porcelain', '--', cleanRel]);
    const isUntracked = statusRes.ok && statusRes.output.trim().startsWith('??');

    let diff = '';
    if (isUntracked) {
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
        const buf = fs.readFileSync(target);
        if (buf.includes(0)) {
          diff = `[binary file] ${cleanRel} (${buf.length} bytes)`;
        } else {
          const allLines = buf.toString('utf8').replace(/\r\n/g, '\n').split('\n');
          const shown = allLines.slice(0, 250);
          diff = [
            `--- /dev/null`,
            `+++ b/${cleanRel}`,
            `@@ -0,0 +1,${shown.length} @@ (untracked${allLines.length > 250 ? `, truncated from ${allLines.length} lines` : ''})`,
            ...shown.map((l) => `+${l}`),
          ].join('\n');
        }
      } else {
        diff = `[untracked path] ${cleanRel}`;
      }
    } else {
      let diffRes = await runCmd('git', ['diff', '--', cleanRel]);
      diff = diffRes.ok ? diffRes.output : '';
      if (!diff) {
        diffRes = await runCmd('git', ['diff', '--cached', '--', cleanRel]);
        diff = diffRes.ok ? diffRes.output : '';
      }
    }

    if (diff.length > MAX_DIFF_CHARS) {
      diff = `${diff.slice(0, MAX_DIFF_CHARS)}\n\n... (diff truncated)`;
    }
    return { path: cleanRel, diff: diff || '（无文本差异，可能为二进制文件或仅权限变更）' };
  }

  const parts = [];
  let diffRes = await runCmd('git', ['diff']);
  if (diffRes.ok && diffRes.output) parts.push(diffRes.output);
  if (parts.length === 0) {
    const cachedRes = await runCmd('git', ['diff', '--cached']);
    if (cachedRes.ok && cachedRes.output) parts.push(cachedRes.output);
  }
  const stRes = await runCmd('git', ['status', '--porcelain']);
  if (stRes.ok && stRes.output) {
    const untracked = stRes.output
      .split('\n')
      .filter((l) => l.startsWith('?? '))
      .map((l) => l.slice(3).trim());
    if (untracked.length > 0) {
      parts.push(`=== Untracked files (${untracked.length}) ===\n${untracked.map((f) => `+ ${f}`).join('\n')}`);
    }
  }
  let diff = parts.join('\n\n') || '工作区干净，暂无差异。';
  if (diff.length > MAX_DIFF_CHARS) {
    diff = `${diff.slice(0, MAX_DIFF_CHARS)}\n\n... (diff truncated)`;
  }
  return { path: '', diff };
}

async function handleGetGitStatus() {
  const branchRes = await runCmd('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
  const statusRes = await runCmd('git', ['status', '--porcelain']);
  const logRes = await runCmd('git', ['log', '-n', '5', '--pretty=format:%h|%s|%ad', '--date=short']);
  const abRes = await runCmd('git', ['rev-list', '--left-right', '--count', 'origin/main...HEAD']);

  const files = statusRes.ok && statusRes.output
    ? statusRes.output
        .split('\n')
        .filter(Boolean)
        .map((line) => ({
          status: line.slice(0, 2).trim() || '?',
          path: line.slice(3).trim(),
        }))
    : [];

  const commits = logRes.ok && logRes.output
    ? logRes.output
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [hash, message, date] = line.split('|');
          return { hash, message, date };
        })
    : [];

  let behind = 0;
  let ahead = 0;
  if (abRes.ok && abRes.output) {
    const parts = abRes.output.trim().split(/\s+/);
    if (parts.length === 2) {
      behind = Number(parts[0]) || 0;
      ahead = Number(parts[1]) || 0;
    }
  }

  return {
    branch: branchRes.ok ? branchRes.output.trim() : 'main',
    files,
    commits,
    ahead,
    behind,
    hasGithubToken: Boolean(loadEnvLocalToken()),
    suggestedCommit: suggestCommitMessage(files),
  };
}

function handleUploadImage(payload) {
  const filename = String(payload?.filename || '').trim();
  const dataBase64 = String(payload?.dataBase64 || '').trim();
  if (!filename || !dataBase64) {
    throw new Error('缺少文件名或图片内容。');
  }
  const rawExt = path.extname(filename).toLowerCase();
  const ext = ALLOWED_IMG_EXTS.has(rawExt) ? rawExt : '.png';
  const cleanBase = path
    .basename(filename, rawExt)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'image';

  const pureB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
  const imgBuf = globalThis.Buffer.from(pureB64, 'base64');
  if (!imgBuf.length) throw new Error('图片数据为空。');
  if (imgBuf.length > MAX_IMAGE_BYTES) throw new Error('图片体积超过 10MB 上限。');

  fs.mkdirSync(UPLOAD_IMAGES_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 6);
  const savedName = `${stamp}-${cleanBase}-${rand}${ext}`;
  const target = safeResolve(UPLOAD_IMAGES_DIR, savedName);
  fs.writeFileSync(target, imgBuf);

  return {
    filename: savedName,
    url: `/images/uploads/${savedName}`,
    bytes: imgBuf.length,
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);
    const method = req.method || 'GET';

    // Static assets
    if (method === 'GET' && pathname === '/') {
      serveStaticFile(res, __dirname, 'index.html');
      return;
    }
    if (method === 'GET' && pathname.startsWith('/vendor/katex/')) {
      serveStaticFile(res, KATEX_DIST_DIR, pathname.slice('/vendor/katex/'.length));
      return;
    }
    if (method === 'GET' && pathname.startsWith('/images/')) {
      serveStaticFile(res, PUBLIC_IMAGES_DIR, pathname.slice('/images/'.length));
      return;
    }
    if (method === 'GET' && /^\/avatar\.(jpg|jpeg|png|webp|gif|svg)$/i.test(pathname)) {
      serveStaticFile(res, PUBLIC_DIR, pathname.slice(1), 'no-store');
      return;
    }

    // Site config & avatar API
    if (pathname === '/api/site') {
      if (method === 'GET') {
        sendJson(res, 200, readSiteConfig());
        return;
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const site = writeSiteConfig(body);
        sendJson(res, 200, { ok: true, site });
        return;
      }
    }

    if (pathname === '/api/site/avatar' && method === 'POST') {
      const body = await readJsonBody(req);
      const saved = saveSiteAvatar(body.filename, body.dataBase64);
      sendJson(res, 200, { ok: true, ...saved });
      return;
    }

    // Content collections API
    if (pathname === '/api/posts' && method === 'GET') {
      const collection = assertCollection(reqUrl.searchParams.get('collection') || 'notes');
      sendJson(res, 200, { collection, entries: listEntries(collection) });
      return;
    }

    const renameMatch = pathname.match(/^\/api\/posts\/([a-z]+)\/([a-z0-9-]+)\/rename$/);
    if (renameMatch && method === 'POST') {
      const collection = assertCollection(renameMatch[1]);
      const oldId = renameMatch[2];
      const body = await readJsonBody(req);
      const newId = String(body.newId || '').trim().toLowerCase();
      const entry = renameEntry(collection, oldId, newId);
      sendJson(res, 200, entry);
      return;
    }

    const postMatch = pathname.match(/^\/api\/posts\/([a-z]+)\/([a-z0-9-]+)$/);
    if (postMatch) {
      const collection = assertCollection(postMatch[1]);
      const id = postMatch[2];
      if (method === 'GET') {
        const entry = readEntry(collection, id);
        if (!entry) {
          sendJson(res, 404, { error: '文章不存在。' });
          return;
        }
        sendJson(res, 200, entry);
        return;
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const saved = writeEntry(collection, id, body.meta || {}, body.body || '', body.ext || '.md');
        sendJson(res, 200, saved);
        return;
      }
      if (method === 'DELETE') {
        const removed = deleteEntry(collection, id);
        sendJson(res, removed ? 200 : 404, removed ? { ok: true } : { error: '文章不存在。' });
        return;
      }
    }

    // Import markdown parser
    if (pathname === '/api/import/parse' && method === 'POST') {
      const body = await readJsonBody(req);
      sendJson(res, 200, parseImportedMarkdown(body.raw ?? '', body.filename ?? ''));
      return;
    }

    // Image library & upload
    if (pathname === '/api/images') {
      if (method === 'GET') {
        sendJson(res, 200, { images: listUploadedImages() });
        return;
      }
      if (method === 'DELETE') {
        let relPath = reqUrl.searchParams.get('relPath') || '';
        if (!relPath) {
          const body = await readJsonBody(req);
          relPath = body.relPath || '';
        }
        const removed = deleteUploadedImage(relPath);
        sendJson(res, removed ? 200 : 404, removed ? { ok: true } : { error: '图片不存在。' });
        return;
      }
    }

    if (pathname === '/api/upload/image' && method === 'POST') {
      const body = await readJsonBody(req);
      sendJson(res, 200, handleUploadImage(body));
      return;
    }

    // Media API
    if (pathname === '/api/media') {
      if (method === 'GET') {
        sendJson(res, 200, { items: readMedia() });
        return;
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const items = writeMedia(body.items ?? []);
        sendJson(res, 200, { ok: true, items });
        return;
      }
    }

    // Friends API
    if (pathname === '/api/friends') {
      if (method === 'GET') {
        sendJson(res, 200, {
          friends: readFriends(),
          hasGithubToken: Boolean(loadEnvLocalToken()),
          repoUrl: REPO_URL,
        });
        return;
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const friends = writeFriends(body.friends ?? []);
        sendJson(res, 200, { ok: true, friends });
        return;
      }
    }

    if (pathname === '/api/friends/applications' && method === 'GET') {
      const issues = await githubRequest(
        'GET',
        `/repos/${REPO_OWNER}/${REPO_NAME}/issues?state=open&per_page=100`
      );
      const existing = readFriends();
      const existingUrls = new Set(existing.map((f) => f.url.replace(/\/$/, '').toLowerCase()));
      const existingIds = new Set(existing.map((f) => f.id));

      const isFriendApplication = (it) => {
        if (!it || it.pull_request) return false;
        const labels = Array.isArray(it.labels) ? it.labels.map((l) => (typeof l === 'string' ? l : l?.name || '')) : [];
        if (labels.includes('friend-link')) return true;
        const title = String(it.title || '');
        const body = String(it.body || '');
        if (title.includes('友链申请')) return true;
        if (body.includes('### 站点名称') && body.includes('### 站点链接')) return true;
        return false;
      };

      const applications = (Array.isArray(issues) ? issues : [])
        .filter(isFriendApplication)
        .map((it) => {
          const parsed = parseFriendIssue(it);
          const normUrl = String(parsed.entry.url || '').replace(/\/$/, '').toLowerCase();
          return {
            ...parsed,
            alreadyApproved: existingIds.has(parsed.entry.id) || (normUrl && existingUrls.has(normUrl)),
          };
        });

      sendJson(res, 200, {
        applications,
        hasGithubToken: Boolean(loadEnvLocalToken()),
        issueQueueUrl: `${REPO_URL}/issues?q=is%3Aissue+is%3Aopen`,
      });
      return;
    }

    if (pathname === '/api/friends/approve' && method === 'POST') {
      const body = await readJsonBody(req);
      const entry = normalizeFriendEntry(body.entry || {});
      const friends = readFriends();
      const idx = friends.findIndex(
        (f) => f.id === entry.id || f.url.replace(/\/$/, '').toLowerCase() === entry.url.replace(/\/$/, '').toLowerCase()
      );
      if (idx >= 0) friends[idx] = entry;
      else friends.push(entry);
      const savedFriends = writeFriends(friends);

      let issueClosed = false;
      let issueNote = '';
      const issueNumber = Number(body.issueNumber);
      const hasToken = Boolean(loadEnvLocalToken());
      const issueUrl = issueNumber ? `${REPO_URL}/issues/${issueNumber}` : '';

      if (issueNumber && body.closeIssue !== false) {
        if (hasToken) {
          const comment =
            String(body.comment || '').trim() ||
            `审核已通过！**${entry.name}** 已收录至 [pigeon的拟态日常 · 友情链接](https://pigeon-blog-4es.pages.dev/friends/)，欢迎随时回访～`;
          await githubRequest('POST', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}/comments`, {
            body: comment,
          });
          await githubRequest('PATCH', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`, {
            state: 'closed',
          });
          issueClosed = true;
          issueNote = '已自动回复并关闭原 GitHub Issue。';
        } else {
          issueNote = '已写入 friends.json；未配置 GITHUB_TOKEN，请前往 GitHub 手动关闭原 Issue。';
        }
      }

      sendJson(res, 200, {
        ok: true,
        entry,
        friends: savedFriends,
        issueClosed,
        issueUrl,
        issueNote,
        needTokenForClose: Boolean(issueNumber && !hasToken),
      });
      return;
    }

    if (pathname === '/api/friends/reject' && method === 'POST') {
      const body = await readJsonBody(req);
      const issueNumber = Number(body.issueNumber);
      if (!issueNumber) throw new Error('缺少 issueNumber。');
      const issueUrl = `${REPO_URL}/issues/${issueNumber}`;
      if (!loadEnvLocalToken()) {
        sendJson(res, 200, {
          ok: false,
          needToken: true,
          issueUrl,
          message: '本地未配置 GITHUB_TOKEN，请直接打开 GitHub Issue 手动回复并关闭。',
        });
        return;
      }
      const reason =
        String(body.reason || '').trim() ||
        '感谢申请！暂时未能通过本次友链审核，欢迎站点完善后随时再次提交～';
      await githubRequest('POST', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}/comments`, {
        body: reason,
      });
      await githubRequest('PATCH', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`, {
        state: 'closed',
      });
      sendJson(res, 200, { ok: true, issueUrl, message: '已回复并关闭该申请 Issue。' });
      return;
    }

    // Settings: local GITHUB_TOKEN (saved only to gitignored .env.local)
    if (pathname === '/api/settings/token' && method === 'POST') {
      const body = await readJsonBody(req);
      const token = String(body.token || '').trim();
      if (!token) {
        saveEnvLocalToken('');
        sendJson(res, 200, {
          ok: true,
          hasGithubToken: false,
          message: '已清除本地 GITHUB_TOKEN。',
        });
        return;
      }

      // Verify token against repo before persisting
      const verifyRes = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`, {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'pigeon-blog-local-studio',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!verifyRes.ok) {
        sendJson(res, 400, {
          ok: false,
          hasGithubToken: Boolean(loadEnvLocalToken()),
          error: `Token 校验失败（GitHub 返回 HTTP ${verifyRes.status}），未写入本地文件。`,
        });
        return;
      }

      saveEnvLocalToken(token);
      sendJson(res, 200, {
        ok: true,
        hasGithubToken: true,
        message: 'Token 校验通过并已仅保存到本地 .env.local（不会提交到 Git）。',
      });
      return;
    }

    if (pathname === '/api/friends/close-approved' && method === 'POST') {
      const body = await readJsonBody(req);
      const issueNumber = Number(body.issueNumber);
      const name = String(body.name || '').trim() || '你的站点';
      if (!issueNumber) throw new Error('缺少 issueNumber。');
      const issueUrl = `${REPO_URL}/issues/${issueNumber}`;
      if (!loadEnvLocalToken()) {
        sendJson(res, 200, {
          ok: false,
          needToken: true,
          issueUrl,
          message: '本地未配置 GITHUB_TOKEN，请先配置 Token 或前往 GitHub 手动关闭。',
        });
        return;
      }
      const comment =
        String(body.comment || '').trim() ||
        `审核已通过！**${name}** 已收录至 [pigeon的拟态日常 · 友情链接](https://pigeon-blog-4es.pages.dev/friends/)，欢迎随时回访～`;
      await githubRequest('POST', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}/comments`, {
        body: comment,
      });
      await githubRequest('PATCH', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`, {
        state: 'closed',
      });
      sendJson(res, 200, { ok: true, issueUrl, message: `已自动回复并关闭 #${issueNumber}。` });
      return;
    }

    // Three-Topics (三題噺) submission review API
    if (pathname === '/api/three-topics/applications' && method === 'GET') {
      const issues = await githubRequest(
        'GET',
        `/repos/${REPO_OWNER}/${REPO_NAME}/issues?state=open&per_page=100`
      );
      const existingWriting = listEntries('writing');
      const existingIds = new Set(existingWriting.map((w) => w.id));
      const published = existingWriting
        .filter((w) => Array.isArray(w.meta?.topics) && w.meta.topics.length === 3)
        .map((w) => ({
          id: w.id,
          title: w.meta.title || w.id,
          pubDate: w.meta.pubDate || '',
          topics: w.meta.topics,
          draft: Boolean(w.meta.draft),
          preview: w.preview || '',
        }));

      const isThreeTopicsIssue = (it) => {
        if (!it || it.pull_request) return false;
        const labels = Array.isArray(it.labels)
          ? it.labels.map((l) => (typeof l === 'string' ? l : l?.name || ''))
          : [];
        if (labels.includes('three-topics')) return true;
        const title = String(it.title || '');
        const body = String(it.body || '');
        if (title.includes('三题投稿')) return true;
        if (body.includes('### 当日三题') && body.includes('### 故事正文')) return true;
        return false;
      };

      const applications = (Array.isArray(issues) ? issues : [])
        .filter(isThreeTopicsIssue)
        .map((it) => {
          const parsed = parseThreeTopicsIssue(it);
          return {
            ...parsed,
            alreadyApproved: existingIds.has(parsed.entry.id),
          };
        });

      sendJson(res, 200, {
        applications,
        published,
        hasGithubToken: Boolean(loadEnvLocalToken()),
        issueQueueUrl: `${REPO_URL}/issues?q=is%3Aissue+is%3Aopen+label%3Athree-topics`,
      });
      return;
    }

    if (pathname === '/api/three-topics/approve' && method === 'POST') {
      const body = await readJsonBody(req);
      const raw = body.entry || {};
      const id = String(raw.id || '').trim().toLowerCase();
      const title = String(raw.title || '').trim();
      const pubDate = String(raw.pubDate || todayStr()).trim();
      const penName = String(raw.penName || '').trim();
      const rawTopics = Array.isArray(raw.topics)
        ? raw.topics
        : String(raw.topics || '').split(/[,，、・/|\n]+/);
      const topics = rawTopics.map((t) => String(t).trim()).filter(Boolean);
      let storyBody = String(raw.body || '')
        .replace(/\r\n/g, '\n')
        .split(/\n+/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join('\n\n');

      if (!id) throw new Error('文章 slug (id) 不能为空。');
      if (!title) throw new Error('故事标题不能为空。');
      if (topics.length !== 3) throw new Error('当日三题必须正好包含 3 个词。');
      if (!storyBody) throw new Error('故事正文不能为空。');

      if (penName && !storyBody.includes(`文 / ${penName}`) && !storyBody.endsWith(penName)) {
        storyBody = `${storyBody}\n\n---\n\n*文 / ${penName}*`;
      }

      const firstParagraph =
        storyBody
          .split(/\r?\n+/)
          .map((line) => line.trim())
          .find((line) => line.length > 0) || '';
      const description =
        String(raw.description || '').trim() ||
        (firstParagraph.length > 60 ? `${firstParagraph.slice(0, 60)}…` : firstParagraph) ||
        title;

      const saved = writeEntry(
        'writing',
        id,
        {
          title,
          description,
          pubDate,
          kind: 'fiction',
          series: '每日三题',
          topics,
          draft: false,
        },
        storyBody,
        '.mdx'
      );

      let issueClosed = false;
      let issueNote = '';
      const issueNumber = Number(body.issueNumber);
      const hasToken = Boolean(loadEnvLocalToken());
      const issueUrl = issueNumber ? `${REPO_URL}/issues/${issueNumber}` : '';

      if (issueNumber && body.closeIssue !== false) {
        if (hasToken) {
          const comment =
            String(body.comment || '').trim() ||
            `投稿已收录！**《${title}》** 已加入 [pigeon的拟态日常 · 每日三题故事](https://pigeon-blog-4es.pages.dev/writing/${id})，感谢来稿～`;
          await githubRequest('POST', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}/comments`, {
            body: comment,
          });
          await githubRequest('PATCH', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`, {
            state: 'closed',
          });
          issueClosed = true;
          issueNote = '已收录至 src/content/writing/ 并自动回复关闭原 GitHub Issue。';
        } else {
          issueNote = '已写入 src/content/writing/；未配置 GITHUB_TOKEN，请前往 GitHub 手动关闭原 Issue。';
        }
      }

      sendJson(res, 200, {
        ok: true,
        entry: saved,
        issueClosed,
        issueUrl,
        issueNote,
        needTokenForClose: Boolean(issueNumber && !hasToken),
      });
      return;
    }

    if (pathname === '/api/three-topics/reject' && method === 'POST') {
      const body = await readJsonBody(req);
      const issueNumber = Number(body.issueNumber);
      if (!issueNumber) throw new Error('缺少 issueNumber。');
      const issueUrl = `${REPO_URL}/issues/${issueNumber}`;
      if (!loadEnvLocalToken()) {
        sendJson(res, 200, {
          ok: false,
          needToken: true,
          issueUrl,
          message: '本地未配置 GITHUB_TOKEN，请直接打开 GitHub Issue 手动回复并关闭。',
        });
        return;
      }
      const reason =
        String(body.reason || '').trim() ||
        '感谢投稿！这篇故事暂时未能收录，欢迎下次继续参与每日三题～';
      await githubRequest('POST', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}/comments`, {
        body: reason,
      });
      await githubRequest('PATCH', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`, {
        state: 'closed',
      });
      sendJson(res, 200, { ok: true, issueUrl, message: '已回复并关闭该投稿 Issue。' });
      return;
    }

    if (pathname === '/api/three-topics/close-approved' && method === 'POST') {
      const body = await readJsonBody(req);
      const issueNumber = Number(body.issueNumber);
      const id = String(body.id || '').trim();
      const title = String(body.title || '').trim() || '你的三题故事';
      if (!issueNumber) throw new Error('缺少 issueNumber。');
      const issueUrl = `${REPO_URL}/issues/${issueNumber}`;
      if (!loadEnvLocalToken()) {
        sendJson(res, 200, {
          ok: false,
          needToken: true,
          issueUrl,
          message: '本地未配置 GITHUB_TOKEN，请先配置 Token 或前往 GitHub 手动关闭。',
        });
        return;
      }
      const link = id
        ? `https://pigeon-blog-4es.pages.dev/writing/${id}`
        : 'https://pigeon-blog-4es.pages.dev/writing/three-topics';
      const comment =
        String(body.comment || '').trim() ||
        `投稿已收录！**《${title}》** 已加入 [pigeon的拟态日常 · 每日三题故事](${link})，感谢来稿～`;
      await githubRequest('POST', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}/comments`, {
        body: comment,
      });
      await githubRequest('PATCH', `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`, {
        state: 'closed',
      });
      sendJson(res, 200, { ok: true, issueUrl, message: `已自动回复并关闭 #${issueNumber}。` });
      return;
    }

    // Git & Publish API
    if (pathname === '/api/git/status' && method === 'GET') {
      sendJson(res, 200, await handleGetGitStatus());
      return;
    }

    if (pathname === '/api/git/diff' && method === 'GET') {
      const targetPath = reqUrl.searchParams.get('path') || '';
      sendJson(res, 200, await handleGetGitDiff(targetPath));
      return;
    }

    if (pathname === '/api/git/check' && method === 'POST') {
      const body = await readJsonBody(req);
      const runTests = body.runTests !== false;
      const started = Date.now();
      const testRes = runTests
        ? await runCmd('npm', ['run', 'test'])
        : { ok: true, output: '已跳过 Vitest 单测。' };
      const checkRes = testRes.ok
        ? await runCmd('npx', ['astro', 'check'], { ASTRO_TELEMETRY_DISABLED: '1' })
        : { ok: false, output: '跳过 astro check：请先修复 Vitest 失败用例。' };
      const buildRes = testRes.ok && checkRes.ok
        ? await runCmd('npm', ['run', 'build'], { ASTRO_TELEMETRY_DISABLED: '1' })
        : { ok: false, output: '跳过 build：请先修复前面的检查报错。' };
      sendJson(res, 200, {
        ok: testRes.ok && checkRes.ok && buildRes.ok,
        durationMs: Date.now() - started,
        ranTests: runTests,
        testOk: testRes.ok,
        testOutput: testRes.output,
        checkOk: checkRes.ok,
        checkOutput: checkRes.output,
        buildOk: buildRes.ok,
        buildOutput: buildRes.output,
      });
      return;
    }

    if (pathname === '/api/git/publish' && method === 'POST') {
      const body = await readJsonBody(req);
      const message = String(body.message || '').trim() || `chore: update blog content (${new Date().toISOString().slice(0, 10)})`;

      const addRes = await runCmd('git', ['add', '-A']);
      if (!addRes.ok) {
        sendJson(res, 500, { ok: false, output: `git add 失败：\n${addRes.output}` });
        return;
      }

      const stagedRes = await runCmd('git', ['diff', '--cached', '--name-only']);
      const stagedFiles = stagedRes.ok && stagedRes.output ? stagedRes.output.split('\n').filter(Boolean) : [];
      const forbidden = stagedFiles.filter((f) => /^\.env/.test(f) || /\.(pem|key)$/.test(f));
      if (forbidden.length > 0) {
        await runCmd('git', ['reset']);
        sendJson(res, 400, { ok: false, output: `检测到敏感文件，已中止提交：${forbidden.join(', ')}` });
        return;
      }

      const outputs = [];
      if (stagedFiles.length > 0) {
        const commitRes = await runCmd('git', ['commit', '-m', message]);
        if (!commitRes.ok) {
          sendJson(res, 500, { ok: false, output: `git commit 失败：\n${commitRes.output}` });
          return;
        }
        outputs.push(commitRes.output);
      } else {
        outputs.push('工作区无新变更，尝试推送本地领先提交…');
      }

      const pushRes = await runCmd('git', ['push', 'origin', 'main']);
      if (!pushRes.ok) {
        sendJson(res, 500, { ok: false, output: `${outputs.join('\n')}\n\ngit push 失败：\n${pushRes.output}` });
        return;
      }
      outputs.push(pushRes.output || '推送成功（Cloudflare Pages 将自动开始构建）。');

      const hashRes = await runCmd('git', ['rev-parse', '--short', 'HEAD']);
      sendJson(res, 200, {
        ok: true,
        commitHash: hashRes.ok ? hashRes.output.trim() : '',
        output: outputs.join('\n\n'),
      });
      return;
    }

    if (pathname === '/api/health' && method === 'GET') {
      sendJson(res, 200, { ok: true, collections: COLLECTIONS });
      return;
    }

    sendJson(res, 404, { error: `未知接口：${method} ${pathname}` });
  } catch (err) {
    sendJson(res, err.status || 400, { error: err.message || '请求处理失败。' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n  pigeon的拟态日常 · Local Studio (仅限本地/内网)`);
  console.log(`  ➜  Local:  http://127.0.0.1:${PORT}/`);
  console.log(`  ➜  Bind:   http://${HOST}:${PORT}/`);
  console.log(`  ➜  GitHub: ${REPO_URL} (Token: ${loadEnvLocalToken() ? '已配置，可自动关闭 Issue' : '未配置，只读拉取申请'})\n`);
});
