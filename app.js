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
  let tags = []
  try { tags = await api('/api/tags') } catch (e) { /* ignore */ }
  state.posts = posts

  const params = new URLSearchParams(location.hash.split('?')[1] || '')
  const activeTag = params.get('tag') || ''
  const filtered = activeTag ? posts.filter((p) => (p.tags || []).includes(activeTag)) : posts

  const tagCloud = tags.length
    ? `<div class="tag-cloud">
        <button class="tag-chip ${activeTag ? '' : 'active'}" data-tag="">全部</button>
        ${tags.map((t) => `<button class="tag-chip ${activeTag === t.name ? 'active' : ''}" data-tag="${esc(t.name)}">${esc(t.name)} <em>${t.count}</em></button>`).join('')}
      </div>`
    : ''

  app.innerHTML = `
    <div class="wrap">
      <header class="site">
        <div>
          <h1><a href="#" data-nav="list">Pigeon's Blog</a></h1>
          <div class="sub">${filtered.length} 篇文章${activeTag ? ` · 标签「${esc(activeTag)}」` : ''}</div>
        </div>
        <div class="head-ops">
          <button class="btn" id="btn-deploy">部署到 GitHub</button>
          <button class="btn" id="btn-new">写文章</button>
          <button class="btn danger" id="btn-shutdown" title="停止本地服务">停止服务</button>
        </div>
      </header>

      ${tagCloud}

      <div class="drop-zone" id="drop-zone">点击或拖拽 .md 文件上传文章</div>
      <input type="file" id="file-input" accept=".md,.markdown,.txt" hidden>

      <div class="list" id="list">
        ${filtered.length
          ? filtered.map((p) => `
            <a class="post" href="#/post/${esc(p.id)}">
              <div class="card">
                <div class="title">${esc(p.title)}</div>
                <div class="meta">${esc(fmtDate(p.date))}</div>
                ${p.tags && p.tags.length ? `<div class="post-tags">${p.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
                ${p.preview ? `<div class="preview">${esc(p.preview)}</div>` : ''}
              </div>
            </a>`).join('')
          : `<div class="empty">${activeTag ? `没有「${esc(activeTag)}」标签的文章` : '还没有文章，点击右上角「写文章」或上传一个 .md 文件开始吧'}</div>`}
      </div>
    </div>`

  document.getElementById('btn-new').onclick = () => (location.hash = '#/edit')
  document.getElementById('btn-deploy').onclick = () => openDeployModal()
  document.getElementById('btn-shutdown').onclick = async () => {
    if (!confirm('确定停止本地博客服务吗？')) return
    try {
      await api('/api/shutdown', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      toast('服务已停止')
      setTimeout(() => { document.body.innerHTML = '<div class="wrap"><div class="empty">服务已停止，可重新双击 PigeonBlog.exe 启动</div></div>' }, 300)
    } catch (err) { toast(err.message) }
  }
  app.querySelectorAll('.tag-chip').forEach((btn) => {
    btn.onclick = () => {
      const t = btn.dataset.tag
      if (t) location.hash = `#/list?tag=${encodeURIComponent(t)}`
      else location.hash = '#/list'
    }
  })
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
    const parsed = parseFrontMatter(content)
    const title = parsed.title || file.name.replace(/\.(md|markdown|txt)$/i, '').trim() || '未命名文章'
    showUploadConfirm(file.name, title, parsed.body)
  } catch (err) {
    toast(err.message)
  }
}

function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text)
  if (!m) return { title: '', body: text }
  const meta = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^\s*([^:]+?)\s*:\s*(.*)$/.exec(line)
    if (kv) meta[kv[1].trim().toLowerCase()] = kv[2].trim()
  }
  return { title: meta.title || '', body: m[2] }
}

function showUploadConfirm(filename, title, body) {
  const overlay = document.createElement('div')
  overlay.className = 'overlay'
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <h3>确认上传「${esc(filename)}」</h3>
        <button class="btn" id="upload-cancel">取消</button>
      </div>
      <label>标题</label>
      <input type="text" id="upload-title" value="${esc(title)}">
      <label>预览</label>
      <div class="markdown preview-box" id="upload-preview">加载中…</div>
      <div class="modal-foot">
        <button class="btn primary" id="upload-confirm">上传</button>
      </div>
    </div>`
  document.body.appendChild(overlay)

  let html = '预览渲染失败'
  api('/api/render', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: body })
  }).then((r) => {
    html = r.html
    overlay.querySelector('#upload-preview').innerHTML = html
  }).catch(() => {})

  overlay.querySelector('#upload-cancel').onclick = () => overlay.remove()
  overlay.querySelector('#upload-confirm').onclick = async () => {
    const t = overlay.querySelector('#upload-title').value.trim() || title
    const btn = overlay.querySelector('#upload-confirm')
    btn.disabled = true
    try {
      const { id } = await api('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, content: `---\ntitle: ${t}\n---\n\n${body}` })
      })
      overlay.remove()
      toast(`已上传「${t}」`)
      location.hash = `#/post/${id}`
    } catch (err) {
      toast(err.message)
      btn.disabled = false
    }
  }
}

// 部署弹窗：未配置时要求输入 PAT
async function openDeployModal() {
  let cfg = { configured: false, owner: '', repo: '' }
  try { cfg = await api('/api/config') } catch (e) { /* ignore */ }

  const overlay = document.createElement('div')
  overlay.className = 'overlay'
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <h3>部署到 GitHub Pages</h3>
        <button class="btn" id="deploy-close">关闭</button>
      </div>
      ${cfg.configured
        ? `<div class="deploy-info">仓库：${esc(cfg.owner)}/${esc(cfg.repo)}</div>
           <div class="modal-foot">
             <button class="btn primary" id="deploy-run">立即部署</button>
           </div>
           <div class="deploy-log" id="deploy-log"></div>`
        : `<div class="deploy-info">首次使用需要配置 GitHub Token：
             <ol class="deploy-steps">
               <li>打开 <a href="https://github.com/settings/tokens" target="_blank" rel="noopener">github.com/settings/tokens</a></li>
               <li>点 <b>Generate new token</b>，勾选 <b>repo</b> 权限</li>
               <li>把 token 粘贴到下方</li>
             </ol>
           </div>
           <label>GitHub Token</label>
           <input type="password" id="deploy-token" placeholder="ghp_...">
           <label>仓库（可留空，自动读取）</label>
           <input type="text" id="deploy-repo" placeholder="pigeon160/pigeon160.github.io" value="${cfg.configured ? esc(cfg.owner) + '/' + esc(cfg.repo) : 'pigeon160/pigeon160.github.io'}">
           <div class="modal-foot">
             <button class="btn primary" id="deploy-save">保存并部署</button>
           </div>`
      }
    </div>`
  document.body.appendChild(overlay)

  overlay.querySelector('#deploy-close').onclick = () => overlay.remove()

  const logEl = overlay.querySelector('#deploy-log')
  function logLine(text) {
    if (!logEl) return
    logEl.innerHTML += `<div>${esc(text)}</div>`
    logEl.scrollTop = logEl.scrollHeight
  }

  async function runDeploy() {
    const runBtn = overlay.querySelector('#deploy-run, #deploy-save')
    if (runBtn) runBtn.disabled = true
    logLine('正在部署…')
    try {
      const r = await api('/api/deploy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      logLine(`完成：新增 ${r.added.length}，更新 ${r.updated.length}，删除 ${r.removed.length}`)
      logLine(`查看构建：${r.actionsUrl}`)
      toast('部署成功，等待线上构建')
    } catch (err) {
      logLine(`部署失败：${err.message}`)
      toast('部署失败')
    }
    if (runBtn) runBtn.disabled = false
  }

  if (cfg.configured) {
    overlay.querySelector('#deploy-run').onclick = runDeploy
  } else {
    overlay.querySelector('#deploy-save').onclick = async () => {
      const token = overlay.querySelector('#deploy-token').value.trim()
      const repo = overlay.querySelector('#deploy-repo').value.trim() || 'pigeon160/pigeon160.github.io'
      const [owner, r] = repo.split('/')
      if (!token) return toast('请输入 Token')
      try {
        await api('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, owner, repo: r })
        })
        toast('已保存配置')
        runDeploy()
      } catch (err) { toast(err.message) }
    }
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
        ${post.tags && post.tags.length ? `<div class="post-tags">${post.tags.map((t) => `<a class="chip" href="#/list?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>` : ''}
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
    } catch (e) { /* 新建 */ }
  }
  document.title = id ? '编辑文章' : '写文章'

  const draftKey = id ? `draft:${id}` : 'draft:new'
  let draft = null
  try { draft = JSON.parse(localStorage.getItem(draftKey) || 'null') } catch (e) { /* ignore */ }

  if (draft && draft.body != null) {
    post.title = draft.title || post.title
    post.body = draft.body
  }

  app.innerHTML = `
    <div class="wrap wide">
      <header class="site">
        <h1><a href="#" data-nav="list">Pigeon's Blog</a></h1>
        <div class="head-ops">
          ${draft ? '<span class="hint draft-hint">已恢复未保存的草稿</span>' : ''}
          <a class="btn" href="${id ? `#/post/${id}` : '#/list'}">取消</a>
        </div>
      </header>
      <div class="editor card">
        <div class="editor-bar">
          <button class="tb" data-fn="bold" title="加粗 (Ctrl+B)"><b>B</b></button>
          <button class="tb" data-fn="italic" title="斜体 (Ctrl+I)"><i>I</i></button>
          <button class="tb" data-fn="strike" title="删除线">S̶</button>
          <span class="tb-sep"></span>
          <button class="tb" data-fn="h1" title="一级标题">H1</button>
          <button class="tb" data-fn="h2" title="二级标题">H2</button>
          <button class="tb" data-fn="h3" title="三级标题">H3</button>
          <span class="tb-sep"></span>
          <button class="tb" data-fn="quote" title="引用">&gt;</button>
          <button class="tb" data-fn="ul" title="无序列表">•≡</button>
          <button class="tb" data-fn="ol" title="有序列表">1≡</button>
          <span class="tb-sep"></span>
          <button class="tb" data-fn="link" title="链接 (Ctrl+K)">🔗</button>
          <button class="tb" data-fn="image" title="图片">🖼</button>
          <button class="tb" data-fn="code" title="行内代码">&lt;/&gt;</button>
          <button class="tb" data-fn="codeblock" title="代码块 (Ctrl+Shift+C)">⧩</button>
          <span class="tb-sep"></span>
          <button class="tb" data-fn="table" title="表格">▦</button>
          <button class="tb" data-fn="hr" title="分割线">—</button>
        </div>
        <div class="editor-body">
          <div class="pane">
            <textarea id="body" spellcheck="false" placeholder="用 Markdown 写正文…">${esc(post.body)}</textarea>
            <div class="drop-mask" id="drop-mask">松开以插入图片</div>
          </div>
          <div class="pane preview-pane">
            <div class="pane-title">预览</div>
            <div class="markdown" id="preview"></div>
          </div>
        </div>
        <div class="editor-foot">
          <input type="text" id="title" class="title-input" value="${esc(post.title)}" placeholder="文章标题">
          <span class="spacer"></span>
          <span class="hint" id="wc"></span>
          <button class="btn primary" id="btn-save">保存</button>
        </div>
        <div class="editor-tags">
          <label for="tag-input">标签</label>
          <div class="tag-editor" id="tag-editor">
            ${post.tags && post.tags.length ? post.tags.map((t) => `<span class="chip" data-tag="${esc(t)}">${esc(t)} <b>x</b></span>`).join('') : ''}
            <input type="text" id="tag-input" placeholder="输入标签，逗号/回车分隔" autocomplete="off">
          </div>
        </div>
      </div>
    </div>`

  const titleEl = document.getElementById('title')
  const bodyEl = document.getElementById('body')
  const previewEl = document.getElementById('preview')
  const wcEl = document.getElementById('wc')
  const dropMask = document.getElementById('drop-mask')
  let timer, saveTimer

  function render() {
    const content = bodyEl.value
    const chars = content.length
    const words = content.replace(/\s/g, '').length
    wcEl.textContent = `${words} 字 · ${chars} 字符`
    clearTimeout(timer)
    timer = setTimeout(async () => {
      if (!content.trim()) { previewEl.innerHTML = '<span class="empty-tip">预览将显示在这里</span>'; return }
      try {
        const { html } = await api('/api/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content })
        })
        previewEl.innerHTML = html
      } catch (e) { /* ignore */ }
    }, 300)
  }

  function autosave() {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ title: titleEl.value, body: bodyEl.value }))
      } catch (e) { /* ignore */ }
    }, 500)
  }

  function setSel(start, end) { bodyEl.focus(); bodyEl.setSelectionRange(start, end) }
  function sel() { return { s: bodyEl.selectionStart, e: bodyEl.selectionEnd, v: bodyEl.value } }
  function apply(start, end, value) {
    const el = bodyEl
    el.setSelectionRange(start, end)
    document.execCommand('insertText', false, value)
    render()
  }
  function wrap(prefix, suffix, fallback) {
    const { s, e, v } = sel()
    const selText = v.slice(s, e) || fallback
    apply(s, e, prefix + selText + suffix)
    setSel(s + prefix.length, s + prefix.length + selText.length)
  }
  function linePrefix(prefix) {
    const { s, e, v } = sel()
    const startLine = v.lastIndexOf('\n', s - 1) + 1
    const endLine = v.indexOf('\n', e)
    const block = v.slice(startLine, endLine === -1 ? v.length : endLine)
    const lines = block.split('\n').map((l) => prefix + l)
    apply(startLine, endLine === -1 ? v.length : endLine, lines.join('\n'))
    setSel(startLine + prefix.length, startLine + lines.join('\n').length)
  }

  const tools = {
    bold: () => wrap('**', '**', '加粗文字'),
    italic: () => wrap('*', '*', '斜体文字'),
    strike: () => wrap('~~', '~~', '删除线'),
    h1: () => linePrefix('# '),
    h2: () => linePrefix('## '),
    h3: () => linePrefix('### '),
    quote: () => linePrefix('> '),
    ul: () => linePrefix('- '),
    ol: () => linePrefix('1. '),
    link: () => {
      const { s, e, v } = sel()
      const text = v.slice(s, e) || '链接文字'
      apply(s, e, `[${text}](https://)`)
      setSel(s + text.length + 3, s + text.length + 12)
    },
    image: () => {
      const { s, e, v } = sel()
      const text = v.slice(s, e) || '图片描述'
      apply(s, e, `![${text}](/images/图片.png)`)
      setSel(s + text.length + 10, s + text.length + 10 + 7)
    },
    code: () => wrap('`', '`', 'code'),
    codeblock: () => {
      const { s, e, v } = sel()
      apply(s, e, `\`\`\`js\n${v.slice(s, e) || '// code'}\n\`\`\``)
    },
    table: () => {
      const t = '| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |'
      const { s, e } = sel()
      apply(s, e, t)
    },
    hr: () => { const { s, e } = sel(); apply(s, e, '\n---\n') }
  }

  app.querySelectorAll('.tb').forEach((btn) => {
    btn.onclick = () => { const fn = tools[btn.dataset.fn]; if (fn) { fn(); autosave() } }
  })

  bodyEl.addEventListener('input', () => { render(); autosave() })
  titleEl.addEventListener('input', autosave)

  bodyEl.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); tools.bold() }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); tools.italic() }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); tools.link() }
    else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') { e.preventDefault(); tools.codeblock() }
  })

  // 粘贴/拖拽图片上传
  bodyEl.addEventListener('paste', (e) => {
    const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'))
    if (files.length) { e.preventDefault(); files.forEach(uploadImage) }
  })
  bodyEl.addEventListener('dragover', (e) => { e.preventDefault(); dropMask.classList.add('show') })
  bodyEl.addEventListener('dragleave', () => dropMask.classList.remove('show'))
  bodyEl.addEventListener('drop', (e) => {
    e.preventDefault()
    dropMask.classList.remove('show')
    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'))
    if (files.length) files.forEach(uploadImage)
  })

  async function uploadImage(file) {
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const { url } = await api('/api/images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: file.name.replace(/\.[^.]+$/, ''), data: reader.result })
        })
        insertAtCursor(`\n![${esc(file.name.replace(/\.[^.]+$/, ''))}](${url})\n`)
        toast('图片已插入')
      } catch (err) { toast(err.message) }
    }
    reader.readAsDataURL(file)
  }

  function insertAtCursor(text) {
    const { s, e } = sel()
    apply(s, e, text)
    autosave()
  }

  // 标签编辑
  const tagInput = document.getElementById('tag-input')
  const tagEditor = document.getElementById('tag-editor')
  let tagList = (post.tags || []).slice()

  function renderTags() {
    tagEditor.querySelectorAll('.chip').forEach((c) => c.remove())
    const input = tagEditor.querySelector('#tag-input')
    for (const t of tagList) {
      const span = document.createElement('span')
      span.className = 'chip'
      span.dataset.tag = t
      span.innerHTML = `${esc(t)} <b title="移除">x</b>`
      span.querySelector('b').onclick = () => {
        tagList = tagList.filter((x) => x !== t)
        renderTags()
        autosave()
      }
      tagEditor.insertBefore(span, input)
    }
  }

  tagInput.addEventListener('input', () => {
    if (/[,，、]/.test(tagInput.value)) {
      commitTagInput()
    }
  })
  tagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commitTagInput() }
    else if (e.key === 'Backspace' && !tagInput.value && tagList.length) {
      tagList.pop()
      renderTags()
    }
  })
  tagInput.addEventListener('blur', commitTagInput)

  function commitTagInput() {
    const raw = tagInput.value.replace(/[,，、]/g, ' ')
    const parts = raw.split(/\s+/).map((s) => s.trim()).filter(Boolean)
    if (parts.length) {
      for (const p of parts) {
        if (p && !tagList.includes(p)) tagList.push(p)
      }
      tagInput.value = ''
      renderTags()
      autosave()
    }
  }
  renderTags()

  document.getElementById('btn-save').onclick = async () => {
    const title = titleEl.value.trim()
    if (!title) return toast('请填写标题')
    const content = bodyEl.value
    const tags = tagList
    const saveBtn = document.getElementById('btn-save')
    saveBtn.disabled = true
    try {
      if (post.id) {
        await api(`/api/posts/${post.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content, tags })
        })
      } else {
        const created = await api('/api/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content, tags })
        })
        post.id = created.id
      }
      localStorage.removeItem(draftKey)
      toast('已保存')
      location.hash = `#/post/${post.id}`
    } catch (err) {
      toast(err.message)
      saveBtn.disabled = false
    }
  }

  render()
}

// ---------- 路由 ----------
function route() {
  const hash = location.hash || '#/list'
  const path = hash.split('?')[0]
  const [_, view, id] = path.split('/')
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
