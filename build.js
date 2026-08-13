const fs = require('fs')
const path = require('path')
const fm = require('front-matter')
const MarkdownIt = require('markdown-it')

const ROOT = __dirname
const CONTENT_DIR = path.join(ROOT, 'content')
const OUT_DIR = path.join(ROOT, 'public')

const md = new MarkdownIt({ html: true, linkify: true, breaks: false })

fs.mkdirSync(OUT_DIR, { recursive: true })

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  )
}

function fmtDate(d) {
  if (!d) return ''
  const t = new Date(d)
  if (isNaN(t)) return d
  const p = (n) => String(n).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

function readPosts() {
  if (!fs.existsSync(CONTENT_DIR)) return []
  return fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const id = f.slice(0, -3)
      const raw = fs.readFileSync(path.join(CONTENT_DIR, f), 'utf8')
      const parsed = fm(raw)
      const stat = fs.statSync(path.join(CONTENT_DIR, f))
      return {
        id,
        title: parsed.attributes.title || id,
        date: parsed.attributes.date || stat.mtime.toISOString(),
        body: parsed.body
      }
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

const posts = readPosts()

function page(title, content) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<link rel="stylesheet" href="style.css">
</head>
<body>
${content}
</body>
</html>`
}

// 首页：文章列表
const listItems = posts
  .map((p) => `
    <a class="post" href="posts/${esc(p.id)}.html">
      <div class="card">
        <div class="title">${esc(p.title)}</div>
        <div class="meta">${esc(fmtDate(p.date))}</div>
        ${p.body ? `<div class="preview">${esc(p.body.trim().slice(0, 120))}</div>` : ''}
      </div>
    </a>`)
  .join('')

fs.writeFileSync(
  path.join(OUT_DIR, 'index.html'),
  page("Pigeon's Blog", `
    <div class="wrap">
      <header class="site">
        <h1>Pigeon's Blog</h1>
        <div class="sub">${posts.length} 篇文章 · 本地编辑版请运行 npm start</div>
      </header>
      <div class="list">
        ${posts.length ? listItems : `<div class="empty">暂无文章</div>`}
      </div>
    </div>`),
  'utf8'
)

// 文章页
const postsDir = path.join(OUT_DIR, 'posts')
fs.mkdirSync(postsDir, { recursive: true })
for (const p of posts) {
  fs.writeFileSync(
    path.join(postsDir, `${p.id}.html`),
    page(`${p.title} · Pigeon's Blog`, `
      <div class="wrap">
        <header class="site">
          <h1><a href="../index.html">Pigeon's Blog</a></h1>
          <a class="btn" href="../index.html">返回列表</a>
        </header>
        <div class="card article">
          <h1 style="margin-top:0">${esc(p.title)}</h1>
          <div class="date">${esc(fmtDate(p.date))}</div>
          <div class="markdown">${md.render(p.body || '')}</div>
        </div>
      </div>`),
    'utf8'
  )
}

// 样式
fs.copyFileSync(path.join(ROOT, 'style.css'), path.join(OUT_DIR, 'style.css'))

console.log(`构建完成：${posts.length} 篇文章 -> public/`)
