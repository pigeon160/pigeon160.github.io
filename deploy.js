const fs = require('fs')
const path = require('path')
const https = require('https')

const GITHUB_API = 'https://api.github.com'

function request(method, url, token, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const data = body ? JSON.stringify(body) : null
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'pigeon-blog',
          ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {})
        },
        timeout: 30000
      },
      (res) => {
        let raw = ''
        res.on('data', (c) => (raw += c))
        res.on('end', () => {
          let json = null
          try { json = JSON.parse(raw) } catch (e) { /* ignore */ }
          if (res.statusCode >= 400) {
            reject(new Error(`${res.statusCode} ${json && json.message ? json.message : raw}`))
          } else {
            resolve(json)
          }
        })
      }
    )
    req.on('timeout', () => req.destroy(new Error('请求超时')))
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

function walk(dir, prefix = '', out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const rel = prefix ? `${prefix}/${name}` : name
    if (fs.statSync(full).isDirectory()) walk(full, rel, out)
    else out.push(rel)
  }
  return out
}

/**
 * 把本地 content 目录全量推送到 GitHub 仓库 main 分支
 * @param {object} cfg { token, owner, repo, contentDir }
 * @returns {Promise<object>} { added, updated, removed, actionsUrl }
 */
async function deploy(cfg) {
  const { token, owner, repo, contentDir = path.join(__dirname, 'content') } = cfg
  if (!token) throw new Error('未配置 GitHub Token')
  if (!owner || !repo) throw new Error('未配置仓库信息')

  const localFiles = walk(contentDir)
    .filter((f) => f.endsWith('.md') || /^images\//.test(f))
    .map((f) => f.replace(/\\/g, '/'))
    .sort()

  const refRes = await request('GET', `${GITHUB_API}/repos/${owner}/${repo}/git/ref/heads/main`, token)
  const headSha = refRes.object.sha
  const commitRes = await request('GET', `${GITHUB_API}/repos/${owner}/${repo}/git/commits/${headSha}`, token)
  const baseTreeSha = commitRes.tree.sha
  const treeRes = await request('GET', `${GITHUB_API}/repos/${owner}/${repo}/git/trees/${baseTreeSha}?recursive=1`, token)

  const remoteFiles = {}
  for (const it of treeRes.tree || []) {
    if (it.type === 'blob' && (it.path.startsWith('content/') && (it.path.endsWith('.md') || it.path.includes('/images/')))) {
      remoteFiles[it.path.slice('content/'.length)] = it
    }
  }

  const ops = []
  for (const f of localFiles) {
    const remote = remoteFiles[f]
    const content = fs.readFileSync(path.join(contentDir, f))
    const isText = f.endsWith('.md')
    ops.push({
      type: remote ? 'update' : 'add',
      file: f,
      sha: remote ? remote.sha : null,
      content,
      isText
    })
  }
  for (const [f, it] of Object.entries(remoteFiles)) {
    if (!localFiles.includes(f)) ops.push({ type: 'remove', file: f, sha: it.sha })
  }

  const added = [], updated = [], removed = []
  for (const op of ops) {
    if (op.type === 'remove') {
      await request('DELETE', `${GITHUB_API}/repos/${owner}/${repo}/contents/content/${encodeURI(op.file)}`, token, {
        message: `blog: 删除 ${op.file}`,
        sha: op.sha
      })
      removed.push(op.file)
    } else {
      const body = {
        message: `blog: ${op.type === 'add' ? '新增' : '更新'} ${op.file}`,
        content: op.content.toString('base64')
      }
      if (op.sha) body.sha = op.sha
      await request('PUT', `${GITHUB_API}/repos/${owner}/${repo}/contents/content/${encodeURI(op.file)}`, token, body)
      op.type === 'add' ? added.push(op.file) : updated.push(op.file)
    }
  }

  return {
    added,
    updated,
    removed,
    actionsUrl: `https://github.com/${owner}/${repo}/actions`
  }
}

module.exports = { deploy }
