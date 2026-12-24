import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  PUBLIC_IMAGES_DIR,
  UPLOAD_IMAGES_DIR,
  COLLECTIONS,
  assertCollection,
  safeResolve,
  listEntries,
  readEntry,
  writeEntry,
  deleteEntry,
  readMedia,
  writeMedia,
  readFriends,
  writeFriends,
  normalizeFriendEntry,
  parseFriendIssue,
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

function serveStaticFile(res, baseDir, relPath) {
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
    'Cache-Control': 'no-cache',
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

    // Content collections API
    if (pathname === '/api/posts' && method === 'GET') {
      const collection = assertCollection(reqUrl.searchParams.get('collection') || 'notes');
      sendJson(res, 200, { collection, entries: listEntries(collection) });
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

    // Image upload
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

    // Git & Publish API
    if (pathname === '/api/git/status' && method === 'GET') {
      sendJson(res, 200, await handleGetGitStatus());
      return;
    }

    if (pathname === '/api/git/check' && method === 'POST') {
      const started = Date.now();
      const checkRes = await runCmd('npx', ['astro', 'check'], { ASTRO_TELEMETRY_DISABLED: '1' });
      const buildRes = checkRes.ok
        ? await runCmd('npm', ['run', 'build'], { ASTRO_TELEMETRY_DISABLED: '1' })
        : { ok: false, output: '跳过 build：请先修复 astro check 报错。' };
      sendJson(res, 200, {
        ok: checkRes.ok && buildRes.ok,
        durationMs: Date.now() - started,
        checkOk: checkRes.ok,
        buildOk: buildRes.ok,
        checkOutput: checkRes.output,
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
