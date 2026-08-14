# Pigeon's Blog

最简洁的个人博客：在线写文章、看文章、上传 Markdown 文件，支持标签与图片，并可一键部署到 GitHub Pages。

## 功能

- **写文章**：Markdown 编辑器，分屏实时预览、格式工具栏（加粗/标题/列表/链接/代码块/表格等）、快捷键、字数统计、自动保存草稿
- **看文章**：文章列表、标签筛选、渲染阅读
- **传文章**：点击或拖拽 `.md` 文件上传，上传前可预览确认
- **图片**：编辑器中粘贴或拖拽图片自动上传并插入
- **标签**：文章打标签、标签云筛选、线上标签聚合页
- **一键部署**：网页按钮把本地文章推送到 GitHub，云端自动构建部署 GitHub Pages

## 快速开始（exe 版）

双击 `PigeonBlog.exe`（无需安装 Node）：

1. 双击启动，稍候自动打开浏览器（默认 http://localhost:3000）
2. 在网页写文章 / 传文章 / 打标签
3. 右上角「部署到 GitHub」一键发布到线上
4. 右上角「停止服务」退出

文章与配置存放在 exe 所在目录：`content/`（文章与图片）、`config.json`（部署 Token）。

## 源码运行

```bash
npm install
npm start
```

打开 http://localhost:3000

## 一键部署

首次部署需配置 GitHub Token：

1. 打开 https://github.com/settings/tokens → Generate new token (classic)
2. 勾选 `repo` 权限，生成并复制 `ghp_...`
3. 博客网页点「部署到 GitHub」，粘贴 Token，点「保存并部署」
4. 部署完成，1-2 分钟后线上 `https://pigeon160.github.io/` 更新

之后每次写完全部文章，点「部署到 GitHub」→「立即部署」即可。

## 重新打包 exe

```bash
npm run build-exe
```

生成 `PigeonBlog.exe`（首次打包会缓存 Node 运行时，之后离线可用）。

## 静态构建

```bash
npm run build
```

生成静态站点到 `public/`，推送到仓库后由 `.github/workflows/deploy.yml` 自动部署（GitHub Pages 只读展示；写/传需本地）。

## 目录结构

```
server.js         后端服务（写/看/传/部署 API）
app.js            前端单页应用
style.css         样式
build.js          静态站点构建
deploy.js         GitHub API 部署逻辑
build-exe.ps1     exe 打包脚本
content/          文章（.md）与图片（images/）
config.json       部署 Token（不入库）
PigeonBlog.exe    桌面版程序
```
