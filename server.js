const express = require('express')
const fs = require('fs')
const path = require('path')
const fm = require('front-matter')
const MarkdownIt = require('markdown-it')
const { exec } = require('child_process')
const { deploy } = require('./deploy')

const PORT = process.env.PORT || 3000

const IS_PKG = !!process.pkg
const BASE_DIR = IS_PKG ? path.dirname(process.execPath) : __dirname
const CONTENT_DIR = path.join(BASE_DIR, 'content')
const IMAGES_DIR = path.join(CONTENT_DIR, 'images')
const CONFIG_FILE = path.join(BASE_DIR, 'config.json')

fs.mkdirSync(CONTENT_DIR, { recursive: true })
fs.mkdirSync(IMAGES_DIR, { recursive: true })

const md = new MarkdownIt({ html: true, linkify: true, breaks: false })

const app = express()
app.use(express.json({ limit: '25mb' }))
app.use(express.static(__dirname))
app.use('/images', express.static(IMAGES_DIR))

function listFiles() {
  return fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.md'))
}

function parseTags(v) {
  if (!v) return []
  if (Array.isArray(v)) return v.map((t) => String(t).trim()).filter(Boolean)
  return String(v)
    .split(/[,，、]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

function readPost(id) {
  const file = path.join(CONTENT_DIR, id + '.md')
  if (!/^[a-z0-9-]+$/.test(id) || !fs.existsSync(file)) return null
  const raw = fs.readFileSync(file, 'utf8')
  const parsed = fm(raw)
  const stat = fs.statSync(file)
  return {
    id,
    title: parsed.attributes.title || id,
    date: parsed.attributes.date || stat.mtime.toISOString(),
    tags: parseTags(parsed.attributes.tags),
    body: parsed.body,
    raw
  }
}

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function newId() {
  return `post-${nowStamp()}-${Math.random().toString(36).slice(2, 6)}`
}

function serialize(title, body, tags) {
  const clean = (body || '').replace(/^\s+/, '')
  const date = new Date().toISOString().replace('T', ' ').slice(0, 19)
  const tagLine = tags && tags.length ? `\ntags: ${tags.join(', ')}` : ''
  return `---\ntitle: ${String(title || '').replace(/\n/g, ' ').trim()}${tagLine}\ndate: ${date}\n---\n\n${clean}\n`
}

function parseUploadTitle(filename) {
  const base = path.basename(filename, path.extname(filename))
  return base.trim() || '未命名文章'
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
  } catch (e) {
    return {}
  }
}

function writeConfig(cfg) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8')
}

function loadDeployConfig() {
  const cfg = readConfig()
  let owner = cfg.owner
  let repo = cfg.repo
  if (!owner || !repo) {
    const parts = (cfg.remote || '')
      .replace(/\.git$/, '')
      .replace(/^https?:\/\/[^/]+\//, '')
      .replace(/^git@[^:]+:/, '')
      .split('/')
    if (parts.length >= 2) {
      owner = owner || parts[0]
      repo = repo || parts[1]
    }
  }
  return { token: cfg.token, owner, repo }
}

// 文章列表
app.get('/api/posts', (req, res) => {
  const posts = listFiles()
    .map((f) => readPost(f.slice(0, -3)))
    .filter(Boolean)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map(({ id, title, date, tags, body }) => ({ id, title, date, tags, preview: (body || '').slice(0, 120) }))
  res.json(posts)
})

// 标签聚合
app.get('/api/tags', (req, res) => {
  const counts = {}
  for (const f of listFiles()) {
    const post = readPost(f.slice(0, -3))
    if (!post) continue
    for (const t of post.tags) counts[t] = (counts[t] || 0) + 1
  }
  res.json(Object.entries(counts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)))
})

// 单篇文章（含渲染结果）
app.get('/api/posts/:id', (req, res) => {
  const post = readPost(req.params.id)
  if (!post) return res.status(404).json({ error: '文章不存在' })
  res.json({ id: post.id, title: post.title, date: post.date, tags: post.tags, raw: post.raw, html: md.render(post.body || '') })
})

// 新建文章
app.post('/api/posts', (req, res) => {
  const { title, content, tags } = req.body || {}
  if (!title || !String(title).trim()) return res.status(400).json({ error: '标题不能为空' })
  const id = newId()
  fs.writeFileSync(path.join(CONTENT_DIR, `${id}.md`), serialize(title, content, parseTags(tags)), 'utf8')
  res.status(201).json({ id })
})

// 更新文章
app.put('/api/posts/:id', (req, res) => {
  const post = readPost(req.params.id)
  if (!post) return res.status(404).json({ error: '文章不存在' })
  const { title, content, tags } = req.body || {}
  const t = (title && String(title).trim()) || post.title
  const tg = tags !== undefined ? parseTags(tags) : post.tags
  fs.writeFileSync(path.join(CONTENT_DIR, `${post.id}.md`), serialize(t, content, tg), 'utf8')
  res.json({ id: post.id })
})

// 删除文章
app.delete('/api/posts/:id', (req, res) => {
  const file = path.join(CONTENT_DIR, req.params.id + '.md')
  if (!/^[a-z0-9-]+$/.test(req.params.id) || !fs.existsSync(file))
    return res.status(404).json({ error: '文章不存在' })
  fs.unlinkSync(file)
  res.json({ ok: true })
})

// 上传 Markdown 文件
app.post('/api/upload', (req, res) => {
  const { filename, content } = req.body || {}
  if (typeof content !== 'string' || !content.trim())
    return res.status(400).json({ error: '文件内容为空' })
  const parsed = fm(content)
  const title = parsed.attributes.title || parseUploadTitle(filename || '')
  const tags = parseTags(parsed.attributes.tags)
  const id = newId()
  fs.writeFileSync(path.join(CONTENT_DIR, `${id}.md`), serialize(title, parsed.body, tags), 'utf8')
  res.status(201).json({ id, title, tags })
})

// 编辑器实时预览
app.post('/api/render', (req, res) => {
  res.json({ html: md.render((req.body && req.body.content) || '') })
})

// 图片上传（base64），返回可访问 URL
app.post('/api/images', (req, res) => {
  const { name, data } = req.body || {}
  if (typeof data !== 'string' || !data) return res.status(400).json({ error: '缺少图片数据' })

  const match = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/i.exec(data)
  if (!match) return res.status(400).json({ error: '仅支持 png/jpg/gif/webp 图片' })

  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase()
  const buf = Buffer.from(match[2], 'base64')
  if (buf.length > 5 * 1024 * 1024) return res.status(400).json({ error: '图片不能超过 5MB' })

  const safeName = String(name || '')
    .replace(/[^a-zA-Z0-9-_]/g, '')
    .slice(0, 40)
  const id = `${nowStamp()}-${Math.random().toString(36).slice(2, 6)}${safeName ? '-' + safeName : ''}`
  const filename = `${id}.${ext}`
  fs.writeFileSync(path.join(IMAGES_DIR, filename), buf)
  res.status(201).json({ url: `/images/${filename}` })
})

// 配置读取/保存
app.get('/api/config', (req, res) => {
  const cfg = readConfig()
  res.json({
    configured: !!(cfg.token && cfg.owner && cfg.repo),
    owner: cfg.owner || '',
    repo: cfg.repo || ''
  })
})

app.post('/api/config', (req, res) => {
  const { token, owner, repo } = req.body || {}
  if (!token || !String(token).trim()) return res.status(400).json({ error: 'Token 不能为空' })
  const cfg = readConfig()
  const remote = cfg.remote || ''
  let o = (owner && String(owner).trim()) || cfg.owner
  let r = (repo && String(repo).trim()) || cfg.repo
  if (!o || !r) {
    const parts = remote.replace(/\.git$/, '').replace(/^https?:\/\/[^/]+\//, '').replace(/^git@[^:]+:/, '').split('/')
    o = o || parts[0]
    r = r || parts[1]
  }
  writeConfig({ ...cfg, token: String(token).trim(), owner: o, repo: r })
  res.json({ ok: true, owner: o, repo: r })
})

// 部署到 GitHub
app.post('/api/deploy', async (req, res) => {
  try {
    const cfg = { ...loadDeployConfig(), contentDir: CONTENT_DIR }
    const result = await deploy(cfg)
    res.json({ ok: true, ...result })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// 停止服务
app.post('/api/shutdown', (req, res) => {
  res.json({ ok: true })
  setTimeout(() => {
    process.exit(0)
  }, 300)
})

app.listen(PORT, () => {
  console.log(`Blog 已启动: http://localhost:${PORT}`)
  if (!process.env.BLOG_NO_OPEN) {
    const url = `http://localhost:${PORT}`
    const cmd = process.platform === 'win32' ? `start "" "${url}"` : `open "${url}"`
    exec(cmd, () => {})
  }
})
