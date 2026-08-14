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

function parseTags(v) {
  if (!v) return []
  if (Array.isArray(v)) return v.map((t) => String(t).trim()).filter(Boolean)
  return String(v)
    .split(/[,，、]/)
    .map((t) => t.trim())
    .filter(Boolean)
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
        tags: parseTags(parsed.attributes.tags),
        body: parsed.body
      }
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

const posts = readPosts()

function tagChips(tags, href) {
  return tags && tags.length
    ? `<div class="post-tags">${tags.map((t) => `<a class="chip" href="${href}">${esc(t)}</a>`).join('')}</div>`
    : ''
}

function page(title, content, cssPrefix = '') {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<link rel="stylesheet" href="${cssPrefix}style.css">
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
        ${tagChips(p.tags, '#')}
        ${p.body ? `<div class="preview">${esc(p.body.trim().slice(0, 120))}</div>` : ''}
      </div>
    </a>`)
  .join('')

const allTags = {}
for (const p of posts) for (const t of p.tags) allTags[t] = (allTags[t] || 0) + 1
const tagList = Object.entries(allTags).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
const tagCloud = tagList.length
  ? `<div class="tag-cloud">
      <a class="tag-chip" href="tags/">全部</a>
      ${tagList.map(([t, c]) => `<a class="tag-chip" href="tags/${encodeURIComponent(t)}.html">${esc(t)} <em>${c}</em></a>`).join('')}
    </div>`
  : ''

fs.writeFileSync(
  path.join(OUT_DIR, 'index.html'),
  page("Pigeon's Blog", `
    <div class="wrap">
      <header class="site">
        <h1>Pigeon's Blog</h1>
        <div class="sub">${posts.length} 篇文章 · 本地编辑版请运行 npm start</div>
      </header>
      ${tagCloud}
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
          ${tagChips(p.tags, '../tags/')}
          <div class="markdown">${md.render(p.body || '')}</div>
        </div>
      </div>`, '../'),
    'utf8'
  )
}

// 标签聚合页
const tagsDir = path.join(OUT_DIR, 'tags')
fs.mkdirSync(tagsDir, { recursive: true })
if (tagList.length) {
  fs.writeFileSync(
    path.join(tagsDir, 'index.html'),
    page('标签 · Pigeon\'s Blog', `
      <div class="wrap">
        <header class="site">
          <h1><a href="../index.html">Pigeon's Blog</a></h1>
          <a class="btn" href="../index.html">返回列表</a>
        </header>
        <div class="card">
          <div class="list">
            ${tagList.map(([t, c]) => `<a class="post" href="${encodeURIComponent(t)}.html"><div class="card"><div class="title">${esc(t)}</div><div class="meta">${c} 篇文章</div></div></a>`).join('')}
          </div>
        </div>
      </div>`, '../'),
    'utf8'
  )

  for (const [t] of tagList) {
    const tagPosts = posts.filter((p) => p.tags.includes(t))
    fs.writeFileSync(
      path.join(tagsDir, `${encodeURIComponent(t)}.html`),
      page(`${t} · Pigeon's Blog`, `
        <div class="wrap">
          <header class="site">
            <h1><a href="../index.html">Pigeon's Blog</a></h1>
            <a class="btn" href="index.html">所有标签</a>
          </header>
          <div class="sub" style="margin-bottom:16px">标签「${esc(t)}」· ${tagPosts.length} 篇</div>
          <div class="list">
            ${tagPosts.map((p) => `<a class="post" href="../posts/${esc(p.id)}.html"><div class="card"><div class="title">${esc(p.title)}</div><div class="meta">${esc(fmtDate(p.date))}</div></div></a>`).join('')}
          </div>
        </div>`, '../'),
      'utf8'
    )
  }
}

// 样式
fs.copyFileSync(path.join(ROOT, 'style.css'), path.join(OUT_DIR, 'style.css'))

// 图片
const imgSrc = path.join(CONTENT_DIR, 'images')
if (fs.existsSync(imgSrc)) {
  fs.cpSync(imgSrc, path.join(OUT_DIR, 'images'), { recursive: true })
}

console.log(`构建完成：${posts.length} 篇文章 -> public/`)
