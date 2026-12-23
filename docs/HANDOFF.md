# 项目状态交接文档（HANDOFF）

> 最后更新时间：2026-12-23  
> 工作区路径：`/home/pigeon/my_blog`  
> 语言规范：全程使用**简体中文**与用户沟通（见全局规则）。

---

## 1. 项目定位与视觉体系

- **架构模式**：**Spatial Dispatch（首页 12 列 Bento Grid）+ Reading Isolation（五大内页阅读隔离）**。
- **视觉风格**：**Precision Kinetic Lab（精密交互实验室）**
  - 默认**深色优先**（`dark`：`#090b10` 画布、电光青 `#38bdf8`、靛蓝 `#6366f1`、信号橙 `#f97316`）；
  - 浅色版采用 **冰川银实验室风 Silver Lab**（`#e6ecf4` 冷银底、微透冰川白卡 + 顶部高光、`#0284c7` + `#1d4ed8`）；
  - 桌面宽屏容器：`max-w-[90rem]`（首页/顶栏/页脚/Canvas/NoteLayout）与 `max-w-7xl`（列表/项目/花园），**`WritingLayout.astro` 严格保留 `max-w-[64ch]` 阅读隔离**。
- **技术栈**：Node.js `v22.23.2`、Astro `v6.4.8`（`output: 'static'`）、Tailwind CSS v4（`@tailwindcss/vite`）、`@astrojs/mdx`（已显式开启 **`mdx({ gfm: true })`**）、`@astrojs/react`（React 19）、TypeScript strict、`astro-expressive-code`、`remark-math` + `rehype-katex` + `katex`、Vitest `v3.2.7`、Pagefind `v1.6.0`（`postbuild` 自动生成）。

---

## 2. 当前保留模块 vs. 已明确砍掉的模块

### 保留（精品收口）
- **博客主站**：首页 Bento Grid、`/notes`、`/writing`、`/garden`、`/projects`、`/rss.xml`、Pagefind `Cmd/Ctrl+K` 命令面板。
- **交互实验室（`/lab/` 仅保留 2 个精品解谜）**：
  1. **Lights Out 熄灯矩阵**（`/lab/lights-out/`）：`src/components/interactive/lights-out/` + `src/content/lab/lights-out.mdx`。
  2. **Mobius Tactics · 莫反推柿子**（`/lab/mobius-tactics/`）：`src/components/interactive/nt/mobius/` + `src/lib/nt/{spnf,bigint}/` + `src/content/lab/mobius-tactics.mdx`。
- **深度数论实战笔记**（`/notes/number-theory-interactive-guide/`）：`src/content/notes/number-theory-interactive-guide.mdx`（含 exGCD/exCRT、欧拉线性筛、数论分块、莫反四步法 + 内嵌 `compact` 版 `MobiusGame`、杜教筛 / PN 筛 / Min_25 筛专题及 4 张 GFM 表格）。

### 已明确砍掉（切勿在后续任务中无故恢复）
以下模块经用户实测后认为不如推柿子有用，**已彻底删除**：
- `src/components/interactive/nt/{sieve,blocks,crt,inspector,dag,sieve-adv}/`
- `src/components/interactive/nt/shared/{CppTemplateBox,PitfallBanner,progress,KatexMath}.tsx`
- `src/lib/nt/{viz,dsl,sieve-adv}/`
- `src/pages/lab/number-theory/`
- `src/content/lab/{number-theory-suite,sublinear-sieves}.mdx`

> 提示：`src/lib/nt/bigint/` 必须保留，因为 `src/lib/nt/spnf/oracle.ts` 依赖其中的 `bigGcd`、`bigLcm`、`divisorBlocks`、`sieve` 进行精确求值。

---

## 3. Mobius Tactics · 莫反推柿子核心架构

### 纯 TypeScript 数论内核（`src/lib/nt/spnf/`）
硬边界：**零 `react` / `astro` / `window.` / `document.` / 全局 `eval(` / `new Function`**。

| 文件 | 职责 |
| :--- | :--- |
| `ast.ts` | 受限 SPNF（Sum-Product Normal Form）AST 类型、构造器、克隆、变量替换、遍历与唯一 ID 维护；`ComplexityClass` 含 `'O(N^(2/3))'` |
| `normalizer.ts` | 自动规范化器（压平 `Prod`、消除因子 `1`、合并嵌套 `floor(floor(N/a)/b) -> floor(N/(a*b))`、约分 `gcd(k*a, k*b)`、守卫去重） |
| `oracle.ts` | 6 组固定样本 `(N,M) ∈ [(6,8),(12,12),(15,10),(1,7),(18,21),(10,14)]`（可附 `K`）的精确 BigInt 有理数求值器；每次战术变换强制校验等价 |
| `complexity.ts` | `{ precomp, query }` 结构化复杂度推导器（含 `O(N^(2/3))`、多项式系数 `isPurePolyOfVar`、单层约数求和 `∑_{d\|N}` 识别），零硬编码步骤脚本 |
| `tactics.ts` | **11 张核心战术卡** + `detectDujiaoTarget` + `applyTacticVerified`（强制过 Oracle 守恒） |
| `levels.ts` | **18 道经典 OI / 洛谷 / 省选推柿子与杜教筛关卡**（保留全部历史 `id` 兼容 `localStorage` 存档） |
| `spnf.test.ts` | 战术卡 Oracle 守恒测试 + **全部 18 关 / 20 条独立路径**的全自动通关回归测试 |

### 11 张核心战术卡
1. `extract-factor`：提公因式（支持从 `int_atom` 中拆分提取无关乘数因子，如从 `d·i` 单独提取 `d`）
2. `scale-gcd`：公约数缩放（$i = k i', j = k j'$）
3. `mobius-expand`：莫比乌斯展开（$[\gcd=1]$ 或 $\varepsilon(x)$）
4. `euler-expand`：欧拉展开（$\gcd(a,b)$ 或 $\mathrm{id}(x)$）
5. `apply-identity`：数论恒等式（`lcm`、$d(ij)$、枚举质数 $p=\gcd\in\mathbb{P}$、枚举一般 $k=\gcd$，含 $\mathrm{id}_2(\gcd)$）
6. `split-div-gcd`：拆分整除（同时支持 `d \| gcd(i, j)` 与单维 `d \| gcd(i, N)`）
7. `swap-sums`：交换相邻两层求和号（支持 `Range ↔ Divisors`）
8. `multiple-subst`：倍数代换（消除 `[d \| i]` 并缩放上界为 $\lfloor U/d\rfloor$）
9. `merge-product`：换元合并 $T = a\cdot b$
10. `fold-or-collapse`：折叠闭式 $S_0/S_1/S_2/D$ 或识别卷积（$\varphi(T)$、$J_2(T)$、$g(T)$、$1(T)=(d*\mu)(T)$、$\mathrm{id}(T)=(\sigma_1*\mu)(T)$、$(\varphi*\mu)(T)$）
11. `dujiao-sieve`：杜教筛前缀和降维（覆盖 `μ`、`φ`、`dμ`、`dφ`、`d²μ`、`d²φ` 全部 6 种配对，降预处理至 `O(N^(2/3))`）

### 前端交互 UI（`src/components/interactive/nt/mobius/`）
- `SemanticFormula.tsx`：**严格遵守方案 A**，`katex.renderToString()` 仅用于叶节点数学符号（JSX 属性统一写 `tex={'\\...'}` 防双反斜杠），每个 AST 节点保持独立 React Flexbox 命中框；支持点击空白取消选中、`Shift+Click` 双选相邻 `∑`。
- `AstBreadcrumb.tsx`：实时 AST 父链选择器，与悬停/选中双向联动。
- `tacticCatalog.ts`：上下文 KaTeX 变形公式与两段式中文讲解（「变形」+「作用」）。
- `MobiusGame.tsx`：仅在选中公式项后显示当前项真正可用的战术卡片；按「基础莫反 / 省选进阶 / 杜教筛 10¹⁰」三组展示关卡，显示题源徽章与 `已通关 X/18`；`localStorage` key 为 `blog_lab_v1:nt:mobius`。

---

## 4. 18 关经典推柿子题单（来源：铃悬 / command_block / Luckyblock / OI-Wiki / 洛谷）

| 分组 | 关卡 | ID | 题源 | 目标复杂度 |
| :--- | :--- | :--- | :--- | :--- |
| 基础莫反 | L1 | `coprime-pairs` | 莫反入门模板 | `(O(N), O(sqrt(N)))` |
| 基础莫反 | L2 | `fixed-gcd` | 洛谷 P3455 / P2522 | `(O(N), O(sqrt(N)))` |
| 基础莫反 | L3 | `gcd-sum` | 洛谷 P1390 / P1447（双路径） | `(O(N), O(sqrt(N)))` |
| 基础莫反 | L4 | `yy-gcd` | 洛谷 P2257 / BZOJ 2820 | `(O(N log log N), O(sqrt(N)))` |
| 基础莫反 | L5 | `sdoi2012-longge` | 洛谷 P2303 [SDOI 2012] Longge 的问题 | `(O(N), O(sqrt(N)))` |
| 省选进阶 | L6 | `crash-digital-table` | 洛谷 P1829 [集训队] Crash 的数字表格 | `(O(N), O(sqrt(N)))` |
| 省选进阶 | L7 | `divisor-count-sum` | 洛谷 P3327 [SDOI 2015] 约数个数和 | `(O(N), O(sqrt(N)))` |
| 省选进阶 | L8 | `coprime-weighted-ij` | BZOJ / SP26017 加权互质对 | `(O(N), O(sqrt(N)))` |
| 省选进阶 | L9 | `gcd-square-sum` | 洛谷 P4449 / BZOJ 4407 于神之怒加强版 ($K=2$) | `(O(N), O(sqrt(N)))` |
| 省选进阶 | L10 | `sdoi2014-table` | 洛谷 P3312 [SDOI 2014] 数表核心式 | `(O(N), O(sqrt(N)))` |
| 省选进阶 | L11 | `divisor-of-gcd` | 铃悬讲义 · $\sum d(\gcd(i,j))$ | **`(O(1), O(sqrt(N)))`** |
| 省选进阶 | L12 | `phi-gcd-sum` | 铃悬 / Luckyblock · $\sum \varphi(\gcd(i,j))$ | `(O(N), O(sqrt(N)))` |
| 杜教筛 10¹⁰ | L13 | `dujiao-coprime` | 洛谷 P4213 杜教筛（`μ` 配 `1`） | `(O(N^(2/3)), O(sqrt(N)))` |
| 杜教筛 10¹⁰ | L14 | `dujiao-gcd-sum` | 洛谷 P4213 杜教筛（`φ` 配 `1`，双路径） | `(O(N^(2/3)), O(sqrt(N)))` |
| 杜教筛 10¹⁰ | L15 | `dujiao-weighted-i-coprime` | 杜教筛进阶（`dμ` 配 `id`） | `(O(N^(2/3)), O(sqrt(N)))` |
| 杜教筛 10¹⁰ | L16 | `dujiao-weighted-i-gcd` | 杜教筛进阶（`dφ` 配 `id`） | `(O(N^(2/3)), O(sqrt(N)))` |
| 杜教筛 10¹⁰ | L17 | `dujiao-weighted-ij-coprime` | 杜教筛进阶（`d²μ` 配 `id₂`） | `(O(N^(2/3)), O(sqrt(N)))` |
| 杜教筛 10¹⁰ | L18 | `luogu-p3768` | **洛谷 P3768 简单的数学题**（`d²φ` 配 `id₂`） | `(O(N^(2/3)), O(sqrt(N)))` |

---

## 5. 新增推柿子关卡标准 SOP

1. 在 `src/lib/nt/spnf/levels.ts` 新增一条 `MobiusLevelDefinition`（确保 `id` 唯一、填写 `tier`、`sourceTag`、`latexPrompt`、`buildInitialAst`、`targetComplexity`、`hints`）；
2. 若涉及新的原语或卷积恒等式，**仅在通用层**扩展 `tactics.ts` / `complexity.ts`，严禁硬编码关卡步骤；
3. 在 `src/lib/nt/spnf/spnf.test.ts` 中新增全自动通关回归测试，每步强制走 `applyTacticVerified` 过 6 样本 Oracle 守恒；
4. 若新增了战术语义分支，同步更新 `src/components/interactive/nt/mobius/tacticCatalog.ts`；
5. 运行下方完整验收门禁并重启预览服务。

---

## 6. 已知环境约束与避坑手册

1. **Astro Telemetry 沙箱限制**：运行任何 `astro` CLI 命令**必须**加前缀 `ASTRO_TELEMETRY_DISABLED=1`。
2. **WSL2 + Windows 宿主机 Chrome**：WSL 内无 Chrome，预览服务**必须**以 `--host 0.0.0.0 --port 4321` 监听，用户在 Windows Chrome 访问 `http://127.0.0.1:4321/`。
3. **JSX KaTeX 属性转义**：在 TSX 中传 LaTeX 给组件属性时必须用 `tex={'\\cdot'}`（不要写双引号 `tex="\\cdot"`，否则会原样传递两个反斜杠）。
4. **MDX GFM 表格**：`astro.config.mjs` 中**必须保持 `mdx({ gfm: true })`**，否则 Astro 6 下 MDX 里的 Markdown 表格不会解析成 `<table>`。
5. **标准验收命令**：
   ```bash
   # 1. src/lib/nt/ 纯净性扫描
   grep -rnE "(from ['\"](react|astro)|window\.|document\.|[^.]\beval\(|^\s*eval\(|new Function)" src/lib/nt/
   # 2. Vitest 全量单测与 SPNF 回归
   npm run test
   # 3. Astro 类型检查（要求 0 errors / 0 warnings / 0 hints）
   ASTRO_TELEMETRY_DISABLED=1 npx astro check
   # 4. 静态构建 + Pagefind 索引
   ASTRO_TELEMETRY_DISABLED=1 npm run build
   # 5. 重启预览服务
   ASTRO_TELEMETRY_DISABLED=1 npx astro preview --host 0.0.0.0 --port 4321
   ```
6. **待办 / 后续可选方向**：
   - 如需继续从 OI 题单扩充（如 `P3704 数字表格` 连乘指数反演、`P6156 简单题` 二项式展开、`P2568` 等），需先为 SPNF 增加 `Prod` / `Pow` 或 `is_prime` 相关原语。
   - 用户确认满意后，可提交一次干净的 Git Commit，并在 Windows Chrome 验收桌面端/390px 移动端及深浅双主题。
