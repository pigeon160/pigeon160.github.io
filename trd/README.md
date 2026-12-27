# ICPC TRD 模板收集、审阅与构建目录

本目录存放 ICPC 队伍算法板子（Team Reference Document）的全量清单、已入库 C++20 源码与首尾速查附录。

## 目录结构

- `trd/manifest.json`：全量坑位清单（10 大正文板块权重总计 `120` 分 + 1 个附录板块）。
- `trd/templates/<category>/<slug>.cpp`：已入库（`approved`）的规范 C++20 板子源码（顶部含 5 行标准 `// @...` 元信息头，严禁 `#define int long long`）。
- `trd/appendix/<slug>.md`：TRD 首页/末页速查小抄 Markdown 文件。

## `manifest.json` 字段约定

顶层字段：
- `schemaVersion`: 当前为 `1`。
- `totalWeight`: 正文总权重（固定 `120`）。
- `priorityWeights`: 板块内归一化权重 `{ P0: 3, P1: 2, P2: 1, APPENDIX: 0 }`。
- `pdfPath`: 最新构建 PDF 下载路径（约定为 `/trd/icpc-trd-latest.pdf`，对应静态文件 `public/trd/icpc-trd-latest.pdf`）。
- `categories`: 板块列表（`id`, `name`, `shortName`, `weight`, `isAppendix`）。
- `entries`: 单文件粒度坑位列表，每条包含：
  - `id`: 唯一键，格式 `<category>/<slug>`。
  - `category` / `name` / `priority`（`P0` | `P1` | `P2` | `APPENDIX`） / `kind`（`code` | `appendix`）。
  - `status`: `empty` | `pending` | `ai-passed` | `needs-fix` | `approved`。
  - `author` / `acUrl` / `issueNumber`（对应私有仓库队列 Issue 编号，归档后可留存或置空）/ `updatedAt`。
  - `meta`: `{ time, space, indexing, reset, notes }`。
  - `filePath`: 相对仓库根目录的归档文件路径。
  - `lineCount`: 源码行数（Phase 3 分段哈希阈值参考为 `>60` 行）。
  - `hash`: `{ full: string, chunks: Array<{ startLine: number, endLine: number, hash: string }> }`（KACTL 风格 6 位无空白无注释 MD5）。

## 私有 GitHub 队列仓库状态机（Phase 1 / 2）

Issue 标题统一格式：`[trd:<entryId>] <name> (<author>)`。

Issue 标签（互斥）：
- `trd:pending`：已提交或重交，等待本地 CLI 编译与 AI Review。
- `trd:ai-passed`：本地 `g++ -std=c++20` 编译检查与 AI Review 均通过，等待队长人工拍板归档。
- `trd:needs-fix`：编译报错或 AI Review 发现缺陷，等待队友在站内原地修改重交。

正文采用 `scripts/trd/codec.ts` 无损动态波浪线围栏格式编解码（至少 4 个 `~`，自动避让代码内连续波浪线）。

## 环境变量约定（Cloudflare Pages / 本地 `.dev.vars`）

| 变量名 | 说明 |
| :--- | :--- |
| `TRD_PASSCODE` | 队内共用提交/解锁口令（服务端使用 SHA-256 恒定时间比对） |
| `TRD_QUEUE_REPO` | 私有队列 GitHub 仓库，格式 `owner/repo` |
| `TRD_GITHUB_TOKEN` | 最小权限 Fine-grained PAT，仅授予目标私有仓库 `Issues: Read and write` |

## 后续阶段交接说明

### Phase 2（已完成：离线编译校验、手动 Review 与一键归档 CLI）

本阶段**不集成任何 AI API**，采用「本地打包导出 → 手动发给任意模型审校 → 本地批量回写 → 队长拍板一键归档」三段式解耦工作流。

先将根目录 [.env.trd.example](file:///home/pigeon/my_blog/.env.trd.example) 复制为 `.env.trd.local`（或复用 `.dev.vars`）并填入 `TRD_QUEUE_REPO`（`TRD_GITHUB_TOKEN` 留空时会自动尝试回退 `gh auth token`）：

```bash
# 1. 只读拉取 trd:pending Issues，运行硬校验与 g++ -std=c++20 编译检查并导出审校包
npm run trd:prepare
# 仅导出指定单条：npm run trd:prepare -- --issue 12

# 2. 将 .trd-work/review-pack.md 整份发给任意模型，把返回的 JSON（可带 ```json 围栏）
#    保存为 .trd-work/review-results.json

# 3. 先 dry-run 预览评论与标签变更，确认无误后正式回写私有 GitHub 队列
npm run trd:apply-review -- --dry-run
npm run trd:apply-review
# （若快照中某条未通过硬校验/g++ 编译，无论模型写 pass 还是 needs-fix，都会强制打回为 trd:needs-fix）

# 4. 队长人工拍板后一键归档（默认拉取 trd:approved Open Issues，也可用 --issue 指定）
npm run trd:approve -- --dry-run
npm run trd:approve -- --issue 12
```

- 临时工作目录 `.trd-work/` 与本地密钥文件 `.env.trd.local` / `.dev.vars` 均已在 `.gitignore` 中忽略，切勿强制提交。
- 归档脚本会自动为 `.cpp` 写入/更新标准 5 行 `// @...` 元信息头、终审编译通过后写入目标路径、原子更新 `trd/manifest.json`（保留 `hash` 字段给 Phase 3），并在原 Issue 发表确认评论后打 `trd:approved` 并关闭。

### Phase 3（已完成：KACTL 6 位 MD5、中文讲解与 Typst 25 页双栏 PDF）

1. **KACTL 6 位无空白无注释 MD5 校验**：
   - 与 Linux 考场命令逐字节一致：`cpp -dD -P -fpreprocessed <file> | tr -d '[:space:]' | md5sum | cut -c-6`
   - 仅刷新 `manifest.json` 哈希：`npm run trd:hash`
   - 长板子分段哈希：有效代码（剥离顶部连续 `// @...` 头后）超过 `60` 行且包含 `// --- <标签>` 标记时，自动生成每段起止行号与 6 位 MD5。
2. **板子中文讲解字段**：
   - `manifest.json` 中每条 `meta` 支持可选 `guide` 字段，用于填写核心原理、适用场景与调用步骤，自动同步到网页弹窗与 Typst PDF 中。
3. **Typst 安装与 25 页 PDF 构建**：
   - 零 LaTeX 依赖，在 Ubuntu / WSL 下安装 Typst CLI：
     ```bash
     curl -fsSL https://typst.community/typst-install/install.sh | sh
     # 或：cargo install --locked typst-cli
     ```
   - 一键刷新哈希 + 编译 `public/downloads/icpc-trd.pdf` + 25 页硬门禁：
     ```bash
     npm run trd:build
     # 调试超页预览：npm run trd:build -- --allow-overflow
     ```
   - 构建完成后 `manifest.json` 会自动回写 `pageCount` 与 `pdfUpdatedAt`，看板顶部「下载 PDF 册子」按钮自动激活。
