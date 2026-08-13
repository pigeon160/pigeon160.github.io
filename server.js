const express = require('express')
const fs = require('fs')
const path = require('path')
const fm = require('front-matter')
const MarkdownIt = require('markdown-it')

const PORT = process.env.PORT || 3000
const CONTENT_DIR = path.join(__dirname, 'content')
fs.mkdirSync(CONTENT_DIR, { recursive: true })

const md = new MarkdownIt({ html: true, linkify: true, breaks: false })

const app = express()
app.use(express.json({ limit: '20mb' }))
app.use(express.static(__dirname))

function listFiles() {
  return fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.md'))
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

function serialize(title, body) {
  const clean = (body || '').replace(/^\s+/, '')
  const date = new Date().toISOString().replace('T', ' ').slice(0, 19)
  return `---\ntitle: ${String(title || '').replace(/\n/g, ' ').trim()}\ndate: ${date}\n---\n\n${clean}\n`
}

function parseUploadTitle(filename) {
  const base = path.basename(filename, path.extname(filename))
  return base.trim() || '未命名文章'
}

// 文章列表
app.get('/api/posts', (req, res) => {
  const posts = listFiles()
    .map((f) => readPost(f.slice(0, -3)))
    .filter(Boolean)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map(({ id, title, date, body }) => ({ id, title, date, preview: (body || '').slice(0, 120) }))
  res.json(posts)
})

// 单篇文章（含渲染结果）
app.get('/api/posts/:id', (req, res) => {
  const post = readPost(req.params.id)
  if (!post) return res.status(404).json({ error: '文章不存在' })
  res.json({ id: post.id, title: post.title, date: post.date, raw: post.raw, html: md.render(post.body || '') })
})

// 新建文章
app.post('/api/posts', (req, res) => {
  const { title, content } = req.body || {}
  if (!title || !String(title).trim()) return res.status(400).json({ error: '标题不能为空' })
  const id = newId()
  fs.writeFileSync(path.join(CONTENT_DIR, `${id}.md`), serialize(title, content), 'utf8')
  res.status(201).json({ id })
})

// 更新文章
app.put('/api/posts/:id', (req, res) => {
  const post = readPost(req.params.id)
  if (!post) return res.status(404).json({ error: '文章不存在' })
  const { title, content } = req.body || {}
  const t = (title && String(title).trim()) || post.title
  fs.writeFileSync(path.join(CONTENT_DIR, `${post.id}.md`), serialize(t, content), 'utf8')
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
  const id = newId()
  fs.writeFileSync(path.join(CONTENT_DIR, `${id}.md`), serialize(title, parsed.body), 'utf8')
  res.status(201).json({ id, title })
})

// 编辑器实时预览
app.post('/api/render', (req, res) => {
  res.json({ html: md.render((req.body && req.body.content) || '') })
})

app.listen(PORT, () => {
  console.log(`Blog 已启动: http://localhost:${PORT}`)
})
