# Pigeon's Blog

最简洁的个人博客：在线写文章、看文章、上传 Markdown 文件。

## 技术栈

- 后端：Node.js + Express（文章以 `.md` 文件存储在 `content/`）
- 前端：原生 HTML/CSS/JS 单页应用（无框架）
- 部署：`build.js` 生成静态站点到 `public/`，经 GitHub Actions 推送到 GitHub Pages（只读展示）

## 本地运行

```bash
npm install
npm start
```

打开 http://localhost:3000

- **写文章**：右上角「写文章」，支持 Markdown，带实时预览
- **看文章**：点击列表中的文章查看渲染效果
- **上传**：点击/拖拽 `.md` 文件上传，支持 front-matter 标题

## 部署到 GitHub Pages

```bash
npm run build
```

构建产物在 `public/`，推送到仓库后由 `.github/workflows/deploy.yml` 自动部署（只读展示；写/传需本地运行）。
