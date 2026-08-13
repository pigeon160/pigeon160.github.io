const app = document.getElementById('app')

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

async function api(url, opts) {
  const res = await fetch(url, opts)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || '请求失败')
  return data
}

function toast(msg) {
  let el = document.querySelector('.toast')
  if (!el) {
    el = document.createElement('div')
    el.className = 'toast'
    document.body.appendChild(el)
  }
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(el._t)
  el._t = setTimeout(() => el.classList.remove('show'), 1800)
}

const state = { posts: [] }

// ---------- 视图：文章列表 ----------
async function viewList() {
  document.title = "Pigeon's Blog"
  const posts = await api('/api/posts')
  state.posts = posts

  app.innerHTML = `
    <div class="wrap">
      <header class="site">
        <div>
          <h1><a href="#" data-nav="list">Pigeon's Blog</a></h1>
          <div class="sub">${posts.length} 篇文章</div>
        </div>
        <button class="btn primary" id="btn-new">写文章</button>
      </header>

      <div class="drop-zone" id="drop-zone">点击或拖拽 .md 文件上传文章</div>
      <input type="file" id="file-input" accept=".md,.markdown,.txt" hidden>

      <div class="list" id="list">
        ${posts.length
          ? posts.map((p) => `
            <a class="post" href="#/post/${esc(p.id)}">
              <div class="card">
                <div class="title">${esc(p.title)}</div>
                <div class="meta">${esc(fmtDate(p.date))}</div>
                ${p.preview ? `<div class="preview">${esc(p.preview)}</div>` : ''}
              </div>
            </a>`).join('')
          : `<div class="empty">还没有文章，点击右上角「写文章」或上传一个 .md 文件开始吧</div>`}
      </div>
    </div>`

  document.getElementById('btn-new').onclick = () => (location.hash = '#/edit')
  const zone = document.getElementById('drop-zone')
  const input = document.getElementById('file-input')
  zone.onclick = () => input.click()
  zone.ondragover = (e) => { e.preventDefault(); zone.classList.add('drag') }
  zone.ondragleave = () => zone.classList.remove('drag')
  zone.ondrop = (e) => {
    e.preventDefault()
    zone.classList.remove('drag')
    const file = e.dataTransfer.files[0]
    if (file) uploadFile(file)
  }
  input.onchange = () => {
    if (input.files[0]) uploadFile(input.files[0])
    input.value = ''
  }
}

async function uploadFile(file) {
  try {
    const content = await file.text()
    const { id, title } = await api('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, content })
    })
    toast(`已上传「${title}」`)
    location.hash = `#/post/${id}`
  } catch (err) {
    toast(err.message)
  }
}

// ---------- 视图：查看文章 ----------
async function viewPost(id) {
  let post
  try {
    post = await api(`/api/posts/${id}`)
  } catch (err) {
    return viewList()
  }
  document.title = post.title
  app.innerHTML = `
    <div class="wrap">
      <header class="site">
        <h1><a href="#" data-nav="list">Pigeon's Blog</a></h1>
        <a class="btn" href="#/list">返回列表</a>
      </header>
      <div class="card article">
        <h1 style="margin-top:0">${esc(post.title)}</h1>
        <div class="date">${esc(fmtDate(post.date))}</div>
        <div class="ops">
          <button class="btn" id="btn-edit">编辑</button>
          <button class="btn danger" id="btn-del">删除</button>
        </div>
        <div class="markdown">${post.html}</div>
      </div>
    </div>`
  document.getElementById('btn-edit').onclick = () => (location.hash = `#/edit/${id}`)
  document.getElementById('btn-del').onclick = async () => {
    if (!confirm('确定删除这篇文章吗？')) return
    await api(`/api/posts/${id}`, { method: 'DELETE' })
    toast('已删除')
    location.hash = '#/list'
  }
}

// ---------- 视图：编辑器 ----------
async function viewEdit(id) {
  let post = { id: '', title: '', body: '' }
  if (id) {
    try {
      post = await api(`/api/posts/${id}`)
      post.body = post.raw
    } catch (e) { /* 新建 */ }
  }
  document.title = id ? '编辑文章' : '写文章'

  app.innerHTML = `
    <div class="wrap">
      <header class="site">
        <h1><a href="#" data-nav="list">Pigeon's Blog</a></h1>
        <a class="btn" href="${id ? `#/post/${id}` : '#/list'}">取消</a>
      </header>
      <div class="card editor">
        <label>标题</label>
        <input type="text" id="title" value="${esc(post.title)}" placeholder="文章标题">
        <label>正文（Markdown）</label>
        <textarea id="body" placeholder="用 Markdown 写正文…">${esc(post.body)}</textarea>
        <div class="ops">
          <button class="btn primary" id="btn-save">保存</button>
          <span class="hint" id="hint"></span>
        </div>
        <div class="preview" id="preview" hidden></div>
      </div>
    </div>`

  const titleEl = document.getElementById('title')
  const bodyEl = document.getElementById('body')
  const previewEl = document.getElementById('preview')
  let timer

  async function preview() {
    if (!bodyEl.value.trim()) { previewEl.hidden = true; return }
    try {
      const { html } = await api('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: bodyEl.value })
      })
      previewEl.innerHTML = `<hr><h3 style="margin-top:0">预览</h3><div class="markdown">${html}</div>`
      previewEl.hidden = false
    } catch (e) { /* 忽略 */ }
  }
  bodyEl.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(preview, 400) })
  preview()

  document.getElementById('btn-save').onclick = async () => {
    const title = titleEl.value.trim()
    if (!title) return toast('请填写标题')
    const content = bodyEl.value
    const saveBtn = document.getElementById('btn-save')
    saveBtn.disabled = true
    try {
      if (post.id) {
        await api(`/api/posts/${post.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content })
        })
      } else {
        const created = await api('/api/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content })
        })
        post.id = created.id
      }
      toast('已保存')
      location.hash = `#/post/${post.id}`
    } catch (err) {
      toast(err.message)
      saveBtn.disabled = false
    }
  }
}

// ---------- 路由 ----------
function route() {
  const hash = location.hash || '#/list'
  const [_, view, id] = hash.split('/')
  if (view === 'post' && id) viewPost(id)
  else if (view === 'edit') viewEdit(id)
  else viewList()
}

window.addEventListener('hashchange', route)
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]')
  if (nav) { e.preventDefault(); location.hash = '#/list' }
})

route()
