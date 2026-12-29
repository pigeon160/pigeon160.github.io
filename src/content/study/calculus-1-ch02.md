---
title: "第 2 章：一元函数微分学"
description: "电子科技大学版《微积分（上）》第二章导数概念、反函数与高阶求导、微分中值定理、洛必达法则与泰勒公式。"
course: "微积分（上）"
term: "大一上"
chapter: 2
pubDate: 2026-12-29
tags: ["微积分", "高等数学", "大一上"]
math: true
draft: false
---
> **使用说明**：严格对标电子科技大学版《微积分（上）》第二章全部内容，汇总核心公式、证明推导与典型例题。考频标注：⭐⭐⭐高频必考 / ⭐⭐常规考点 / ⭐冷门了解。
> **重点标注说明**：文中带有 **🔥【重点难点/易错精讲】** 标记的内容，集中展开了核心推导、典型例题与高频避坑细节，考前建议优先回顾。

---

## 第二章 一元函数微分学

### 2.1 导数的概念与可导性（⭐⭐⭐）

* **核心结论/公式**：
  * **定义**：

    $$
    f'(x_0) = \lim_{\Delta x \to 0} \frac{f(x_0 + \Delta x) - f(x_0)}{\Delta x} = \lim_{x \to x_0} \frac{f(x) - f(x_0)}{x - x_0}
    $$

  * **充要条件**：可导 $\iff f'_-(x_0) = f'_+(x_0)$。
  * **关系**：**可导** $\iff$ **可微** $\implies$ **连续**（反之不成立，如 $y = |x|$ 在 $x = 0$ 连续但不可导）。
  * **几何意义**：切线方程 $y - y_0 = f'(x_0)(x - x_0)$；法线斜率 $-\dfrac{1}{f'(x_0)}$。
* **真题考法与解题套路**：
  1. **抽象极限凑导数定义**（前提：$f'(x_0)$ 存在）：

     $$
     \lim_{h \to 0} \frac{f(x_0 + ah) - f(x_0 + bh)}{h} = (a - b)f'(x_0)
     $$

  2. **含绝对值/分段函数判断可导性**：必须用定义算左右导数。结论：$f(x) = |x - x_0|\varphi(x)$（$\varphi$ 连续）在 $x_0$ 可导 $\iff \varphi(x_0) = 0$。

* **🔥【重点难点/易错精讲】含绝对值多项式的可导性——彻底因式分解**：
  * **秒杀结论**：设 $f(x) = |x - x_0|\varphi(x)$，其中 $\varphi(x)$ 在 $x_0$ 处连续，则 $f(x)$ 在 $x_0$ 处可导 $\iff \varphi(x_0) = 0$。
  * **避坑操作**：遇到多项式乘以绝对值（如典型例题 $f(x) = (x^2 - 1)|x^2 - 3x + 2|$），**必须把绝对值内外的所有多项式彻底因式分解**：

    $$
    f(x) = (x - 1)(x + 1)|x - 1| \cdot |x - 2|
    $$

    * **检验 $x = 1$**：$\varphi_1(x) = (x - 1)(x + 1)|x - 2|$，因 $\varphi_1(1) = 0$，外面的 $(x - 1)$ 把 $|x - 1|$ 的尖点“磨平”，用定义验证：

      $$
      \lim_{x \to 1}\frac{f(x) - f(1)}{x - 1} = \lim_{x \to 1}(x + 1)|x - 1|\,|x - 2| = 0
      $$

      故 **$x = 1$ 处可导**。
    * **检验 $x = 2$**：$\varphi_2(x) = (x^2 - 1)|x - 1|$，$\varphi_2(2) = 3 \neq 0$（$f'_+(2) = 3,\ f'_-(2) = -3$），故 **$x = 2$ 处不可导**。
    * **结论**：$\mathbb{R}$ 上不可导点仅有 **$1$ 个**（$x = 2$）。切忌只分解绝对值内部而漏掉外部因式！

### 2.2 导数运算法则与基本公式（⭐⭐⭐）

* **核心结论/公式**：
  * **四则、复合与反函数求导法则**：

    $$
    \begin{aligned} &(uv)' = u'v + uv', \qquad \left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2} \\ &[f(g(x))]' = f'(g(x))g'(x), \qquad (f^{-1})'(y) = \frac{1}{f'(x)} \end{aligned}
    $$

  * **易忘基本公式**：

    $$
    \begin{aligned} &(\tan x)' = \sec^2 x, \qquad (\cot x)' = -\csc^2 x \\ &(\sec x)' = \sec x \tan x, \qquad (\csc x)' = -\csc x \cot x \\ &(\arcsin x)' = \frac{1}{\sqrt{1 - x^2}}, \qquad (\arctan x)' = \frac{1}{1 + x^2} \\ &\big[\ln\!\big(x + \sqrt{x^2 \pm a^2}\big)\big]' = \frac{1}{\sqrt{x^2 \pm a^2}} \end{aligned}
    $$

* **🔥【重点难点/易错精讲】反函数求导完整体系 & 双曲函数全套速查**：
  * **1. 反函数求导法则与基本初等函数公式推导（课本 §2.2 例 6–例 8）**：

| 待求反函数 $y=f^{-1}(x)$ | 对应原函数 $x=f(y)$ | 原函数区间 $I_y$ | 原函数导数 $f'(y)$ | 反函数导数 $(f^{-1})'(x)$ | 对应区间 $I_x$ |
| :--- | :--- | :--- | :--- | :--- | :--- |
| $y=\log_a x$ | $x=a^y$ | $(-\infty,+\infty)$ | $a^y \ln a$ | $\dfrac{1}{a^y \ln a} = \dfrac{1}{x \ln a}$ | $(0,+\infty)$ |
| $y=\arcsin x$ | $x=\sin y$ | $\left(-\frac{\pi}{2},\frac{\pi}{2}\right)$ | $\cos y > 0$ | $\dfrac{1}{\cos y} = \dfrac{1}{\sqrt{1-x^2}}$ | $(-1,1)$ |
| $y=\arccos x$ | $x=\cos y$ | $(0,\pi)$ | $-\sin y < 0$ | $-\dfrac{1}{\sqrt{1-x^2}}$ | $(-1,1)$ |
| $y=\arctan x$ | $x=\tan y$ | $\left(-\frac{\pi}{2},\frac{\pi}{2}\right)$ | $\sec^2 y = 1+\tan^2 y$ | $\dfrac{1}{1+x^2}$ | $(-\infty,+\infty)$ |

  * **符号与区间匹配细节**：以 $y = \arcsin x$ 为例，因 $y \in (-\frac{\pi}{2}, \frac{\pi}{2})$，故 $\cos y > 0$，开方取正号得 $\sqrt{1-x^2}$；且端点 $x = \pm 1$ 处 $\cos y = 0$ 导数不存在，所以对应开区间为 $(-1, 1)$。同理 $y = \arccos x$ 在 $(0, \pi)$ 内 $-\sin y < 0$，故导数带负号。
  * **2. 考场两大高频题型与三大避坑点**：
    * **题型一（求反函数在某点 $y_0$ 处的导数值，课本 §2.2 例 9）**：已知 $y = f(x) = \frac{1}{4}x^3 + x - 1$，求 $(f^{-1})'(3)$。
      1. **反求对应点 $x_0$**：令 $\frac{1}{4}x_0^3 + x_0 - 1 = 3$，观察得 $x_0 = 2$（因 $f'(x) = \frac{3}{4}x^2 + 1 > 0$ 严格单增，解唯一）；
      2. **算原函数导数**：$f'(2) = \frac{3}{4} \cdot 2^2 + 1 = 4$；
      3. **取倒数**：$(f^{-1})'(3) = \dfrac{1}{f'(2)} = \dfrac{1}{4}$。
    * **题型二（无法解出显式反函数，求导数表达式）**：如 $y = x + \ln x$，先算 $y' = 1 + \frac{1}{x} = \frac{x+1}{x}$，直接取倒数保留 $x$：

      $$
      \frac{\mathrm{d}x}{\mathrm{d}y} = \frac{x}{x + 1}
      $$

    * **三大避坑点**：
      * **坑 1**：切忌把 $y_0$ 直接代入 $f'(x)$ 算成 $\frac{1}{f'(y_0)}$，必须先解 $f(x_0) = y_0$ 找 $x_0$！
      * **坑 2**：盯紧自变量与因变量，看清题目给的是 $y = f(x)$（求 $\frac{\mathrm{d}x}{\mathrm{d}y}$）还是 $x = f(y)$（求 $\frac{\mathrm{d}y}{\mathrm{d}x}$）。
      * **坑 3（反函数的二阶导数绝不是直接取倒数！）**：设原函数 $x = f(y)$，反函数 $y = f^{-1}(x)$，一阶导 $\frac{\mathrm{d}y}{\mathrm{d}x} = \frac{1}{f'(y)}$。再对 $x$ 求导时，右端是关于 $y$ 的函数，必须套链式法则：

        $$
        \frac{\mathrm{d}^2 y}{\mathrm{d}x^2} = \frac{\mathrm{d}}{\mathrm{d}y}\left(\frac{1}{f'(y)}\right) \cdot \frac{\mathrm{d}y}{\mathrm{d}x} = -\frac{f''(y)}{[f'(y)]^2} \cdot \frac{1}{f'(y)} = -\frac{f''(y)}{[f'(y)]^3}
        $$

    * **【高频考点补充 · 反函数二阶导数代值模板】**：记忆口诀——**前面带负号，分母是三次方**；求 $\left.\frac{\mathrm{d}^2 y}{\mathrm{d}x^2}\right|_{x = x_0}$ 时，第一步先通过 $f(y_0) = x_0$ 找对应点 $y_0$，再代入 $-\dfrac{f''(y_0)}{[f'(y_0)]^3}$。
      * *例题示范*：已知 $x = f(y)$ 且 $f(1) = 2,\ f'(1) = 3,\ f''(1) = -9$，求 $\left.\frac{\mathrm{d}^2 y}{\mathrm{d}x^2}\right|_{x = 2}$：先定 $y_0 = 1$，再代入：

        $$
        \left.\frac{\mathrm{d}^2 y}{\mathrm{d}x^2}\right|_{x = 2} = -\frac{-9}{3^3} = \frac{9}{27} = \frac{1}{3}
        $$

  * **3. 双曲函数（$\sinh x, \cosh x$，教材亦记作 $\operatorname{sh} x, \operatorname{ch} x$）全套速查**：
    * **定义与拆分关系**（本质：把 $\mathrm{e}^x$ 拆成奇、偶两半）：

      $$
      \begin{aligned} \sinh x &= \frac{\mathrm{e}^x - \mathrm{e}^{-x}}{2}\quad (\text{奇},\ \sinh 0 = 0) \\ \cosh x &= \frac{\mathrm{e}^x + \mathrm{e}^{-x}}{2}\quad (\text{偶},\ \cosh 0 = 1,\ \text{值域 } [1, +\infty)) \end{aligned}
      $$

      $$
      \cosh x + \sinh x = \mathrm{e}^x, \qquad \cosh x - \sinh x = \mathrm{e}^{-x}
      $$

      两式相乘即得核心平方关系：$\cosh^2 x - \sinh^2 x = \mathrm{e}^x \cdot \mathrm{e}^{-x} = 1$。
    * **恒等式万能变号口诀**：照抄三角函数公式，**凡出现两个 $\sinh$ 相乘（如 $\sinh^2 x$ 或 $\sinh x\sinh y$），该项正负号取反，其余不变**：

      $$
      \begin{aligned} \cosh 2x &= \cosh^2 x + \sinh^2 x = 2\cosh^2 x - 1 = 1 + 2\sinh^2 x \\ \sinh 2x &= 2\sinh x\cosh x \\ \cosh(x \pm y) &= \cosh x\cosh y \pm \sinh x\sinh y \\ \sinh(x \pm y) &= \sinh x\cosh y \pm \cosh x\sinh y \\ \cosh^2 x &= \frac{\cosh 2x + 1}{2}, \qquad \sinh^2 x = \frac{\cosh 2x - 1}{2} \end{aligned}
      $$

    * **求导与积分（全正号，切忌手滑加负号！）**：

      $$
      \begin{aligned} (\sinh x)' &= \cosh x, \qquad (\cosh x)' = +\sinh x \\ \int \sinh x\,\mathrm{d}x &= \cosh x + C, \qquad \int \cosh x\,\mathrm{d}x = \sinh x + C \end{aligned}
      $$

    * **麦克劳林展开与等价无穷小（$x \to 0$，全正号）**：

      $$
      \begin{aligned} \sinh x &= x + \frac{x^3}{3!} + \frac{x^5}{5!} + \cdots \implies \sinh x \sim x,\quad \sinh x - x \sim \frac{1}{6}x^3 \\ \cosh x &= 1 + \frac{x^2}{2!} + \frac{x^4}{4!} + \cdots \implies \cosh x - 1 \sim \frac{1}{2}x^2 \end{aligned}
      $$

    * **反双曲函数**：

      $$
      \operatorname{arsinh} x = \ln\!\big(x + \sqrt{x^2 + 1}\big), \qquad \operatorname{arcosh} x = \ln\!\big(x + \sqrt{x^2 - 1}\big)\quad (x \ge 1)
      $$

### 2.3 隐函数、参数方程与对数求导法（⭐⭐⭐）

* **核心结论/公式**：
  * **隐函数** $F(x, y) = 0$：两边同时对 $x$ 求导，把 $y$ 看作 $x$ 的函数（遇 $y$ 求导后必乘 $y'$），解出 $y'$。
  * **参数方程求导**：

    $$
    \begin{cases} x = \varphi(t) \\ y = \psi(t) \end{cases} \implies \frac{\mathrm{d}y}{\mathrm{d}x} = \frac{\psi'(t)}{\varphi'(t)}, \qquad \frac{\mathrm{d}^2y}{\mathrm{d}x^2} = \frac{\dfrac{\mathrm{d}}{\mathrm{d}t}\!\left(\dfrac{\psi'(t)}{\varphi'(t)}\right)}{\varphi'(t)} = \frac{\psi''(t)\varphi'(t) - \psi'(t)\varphi''(t)}{[\varphi'(t)]^3}
    $$

  * **对数求导法**：适用于幂指函数 $u(x)^{v(x)}$ 或多因式乘除开方。步骤：两边取 $\ln \to$ 化乘除幂为加减乘 $\to$ 两边对 $x$ 求导 $\to$ 乘回 $y$。
* **避坑/易错点**：参数方程求二阶导时，**千万不要漏掉最后除以** $\varphi'(t)$！

* **🔥【重点难点/易错精讲】反函数遇上隐函数（详细推导与实战模板）**：
  * **1. 求隐函数所确定反函数的导数 $\frac{\mathrm{d}x}{\mathrm{d}y}$ 与 $\frac{\mathrm{d}^2x}{\mathrm{d}y^2}$**：
    * **路线 A（直接对 $y$ 连求两次导，最稳）**：把 $x$ 看成 $y$ 的函数（记 $x' = \frac{\mathrm{d}x}{\mathrm{d}y}$），先代 $y_0$ 反求 $x_0$，再对 $y$ 连求两次导并直接代入数值。
    * *例题示范*（求 $\mathrm{e}^y + xy - \mathrm{e} = 0$ 在 $y = 1$ 处的 $x'(1)$ 与 $x''(1)$）：

      $$
      \begin{aligned} &(1)\ \text{代 } y = 1: && \mathrm{e} + x - \mathrm{e} = 0 \implies x = 0 \\ &(2)\ \text{一阶导}: && \mathrm{e}^y + x'y + x = 0 \;\xrightarrow{(0,1)}\; x'(1) = -\mathrm{e} \\ &(3)\ \text{二阶导}: && \mathrm{e}^y + 2x' + yx'' = 0 \;\xrightarrow{(0,1)}\; \mathrm{e} - 2\mathrm{e} + x''(1) = 0 \implies x''(1) = \mathrm{e} \end{aligned}
      $$

    * **路线 B（两边取微分，一阶导极快）**：$\mathrm{e}^y\mathrm{d}y + y\mathrm{d}x + x\mathrm{d}y = 0 \implies (\mathrm{e}^y + x)\mathrm{d}y = -y\mathrm{d}x$，要 $\frac{\mathrm{d}y}{\mathrm{d}x}$ 就除 $\mathrm{d}x$，要 $\frac{\mathrm{d}x}{\mathrm{d}y}$ 就除 $\mathrm{d}y$。
  * **2. 含抽象反函数的隐函数（如 $f^{-1}(y) + xy = 1$）——“符号惯性”坑与双法推导**：
    * **致命陷阱**：严禁直接把 $f^{-1}(y)$ 当成 $x$！$x = f^{-1}(y)$ 仅在 $y = f(x)$ 时成立；此处由原方程可知 $u = f^{-1}(y) = 1 - xy$。
    * **方法一（直接对 $x$ 求导，通用但易算错通分）**：

      $$
      \frac{\mathrm{d}}{\mathrm{d}x}\big[f^{-1}(y)\big] + (xy)' = 0 \implies \frac{1}{f'(u)}y' + y + xy' = 0
      $$

      代回 $u = 1 - xy$ 并通分得 $y' = -\dfrac{y f'(1 - xy)}{1 + x f'(1 - xy)}$（若方程同时出现两个 $f^{-1}$ 项，必须用此法）。
    * **方法二（考场推荐：孤立脱壳法）**：当方程只有一个 $f^{-1}$ 项时，先孤立为 $f^{-1}(y) = 1 - xy$，两边同时作用 $f$ 利用 $f[f^{-1}(y)] = y$ 脱壳得 $y = f(1 - xy)$，再对 $x$ 求导：

      $$
      y' = f'(1 - xy)(-y - xy') \implies \big[1 + xf'(1 - xy)\big]y' = -yf'(1 - xy) \implies y' = -\frac{y f'(1 - xy)}{1 + x f'(1 - xy)}
      $$

    * *实战代入*：若给 $f(0) = 1,\ f'(0) = 2$ 求 $y'(1)$，先代 $x = 1$ 得 $y = f(1 - y)$，试探 $y = 1$ 满足 $f(0) = 1$，再代入上式得：

      $$
      y'(1) = -\frac{1 \times 2}{1 + 1 \times 2} = -\frac{2}{3}
      $$

    * *典型例题（防“漏取倒数”误区）*：已知 $f(1) = 2,\ f'(1) = 3$，$f^{-1}(y) + xy = 3$，求 $y'(1)$。
      ① 定点：代 $x = 1$ 得 $f^{-1}(y) + y = 3$，试 $y = 2$ 满足 $f^{-1}(2) + 2 = 1 + 2 = 3$；
      ② 孤立脱壳：$f^{-1}(y) = 3 - xy \implies y = f(3 - xy)$；
      ③ 对 $x$ 求导并代入 $(1, 2)$：

      $$
      y' = f'(3 - xy)(-y - xy') \implies y'(1) = 3\big(-2 - y'(1)\big) \implies 4y'(1) = -6 \implies y'(1) = -\frac{3}{2}
      $$

      *(警示：若直接硬对原式求导，极易把 $[f^{-1}(y)]'$ 错写成 $f'(1)y'$ 而漏取倒数 $\frac{1}{f'(1)}y'$，导致误算成 $-\frac{1}{2}$。只要方程里只有一个 $f^{-1}$，一律优先孤立脱壳！)*

### 2.4 高阶导数与微分（⭐⭐）

* **核心结论/公式**：
  * **常用 $n$ 阶导**：

    $$
    \begin{aligned} (\mathrm{e}^{ax})^{(n)} &= a^n \mathrm{e}^{ax}, \qquad [\ln(1 + x)]^{(n)} = (-1)^{n-1}\frac{(n - 1)!}{(1 + x)^n} \\ (\sin x)^{(n)} &= \sin\!\left(x + \frac{n\pi}{2}\right), \qquad (\cos x)^{(n)} = \cos\!\left(x + \frac{n\pi}{2}\right) \end{aligned}
    $$

  * **莱布尼茨公式**（真题常考 $x^2 \mathrm{e}^x$ 或 $x^2 \cos x$ 的高阶导，把多项式设为 $v$，只需展开前 3 项）：

    $$
    (uv)^{(n)} = \sum_{k=0}^n \mathrm{C}_n^k u^{(n-k)} v^{(k)}
    $$

  * **微分**：$\mathrm{d}y = f'(x)\,\mathrm{d}x$；**一阶微分形式不变性**：无论 $u$ 是自变量还是中间变量 $u = \varphi(x)$，恒有 $\mathrm{d}y = f'(u)\,\mathrm{d}u$。近似计算：$f(x_0 + \Delta x) \approx f(x_0) + f'(x_0)\Delta x$。

* **🔥【重点难点/易错精讲】一阶微分形式不变性证明 + 导数/微分/积分底层打通**：
  * **1. 一阶微分形式不变性（两步证明与本质）**：
    * 若 $u$ 是自变量，由定义直接有 $\mathrm{d}y = f'(u)\,\mathrm{d}u$；
    * 若 $u = \varphi(x)$ 是中间变量，由链式法则 $\mathrm{d}y = y'_x\,\mathrm{d}x = f'(u)\varphi'(x)\,\mathrm{d}x$，而 $\varphi'(x)\,\mathrm{d}x$ 恰好等于 $\mathrm{d}u$，打包替换即得 $\mathrm{d}y = f'(u)\,\mathrm{d}u$。
    * **本质区别（形式没变，含义变了）**：$u$ 为自变量时 $\mathrm{d}u = \Delta u$；$u$ 为中间变量时 $\mathrm{d}u = \varphi'(x)\,\mathrm{d}x$（线性主部）。
    * **三大应用场景**：①复合函数逐层“剥 $\mathrm{d}$”求微分（如 $\mathrm{d}[\arctan(y')] = \frac{1}{1+(y')^2}\mathrm{d}(y') = \frac{y''}{1+y'^2}\mathrm{d}x$）；②隐函数两边直接取微分求导；③第三章不定积分“凑微分法”的合法性保障。
  * **2. 彻底分清导数、微分、积分（开车类比表）**：

| 概念 | 符号 | 一句话本质 | 开车类比（时间 $t$，路程 $s$） |
| :--- | :--- | :--- | :--- |
| **导数** | $f'(x)$ 或 $\dfrac{\mathrm{d}y}{\mathrm{d}x}$ | 瞬间的变化率（切线斜率） | 仪表盘上的**瞬时速度** $v(t)$ |
| **微分** | $\mathrm{d}y = f'(x)\,\mathrm{d}x$ | 沿切线迈出一小步的近似变化量（切片） | 极短时间 $\mathrm{d}t$ 内的**微小路程** $\mathrm{d}s = v(t)\,\mathrm{d}t$ |
| **积分** | $\int f(x)\,\mathrm{d}x$ | 把无数个微小变化量重新粘合回整体 | 把无数小段 $\mathrm{d}s$ 加起来算出**总路程** |

  * **3. 高频坑点（二阶微分无形式不变性！）**：
    当 $u = \varphi(x)$ 为中间变量时，对 $\mathrm{d}y = f'(u)\,\mathrm{d}u$ 再取一次微分，必须用乘积法则（$\mathrm{d}u$ 也是 $x$ 的函数）：

    $$
    \mathrm{d}^2 y = \mathrm{d}[f'(u)]\,\mathrm{d}u + f'(u)\,\mathrm{d}(\mathrm{d}u) = f''(u)(\mathrm{d}u)^2 + f'(u)\,\mathrm{d}^2 u
    $$

    （多出 $+f'(u)\,\mathrm{d}^2 u$ 一项！）

### 2.5 微分中值定理（⭐⭐⭐压轴证明必考）

* **核心结论/公式**（前提均为 $f \in C[a, b] \cap D(a, b)$）：
  * **费马引理**：$x_0$ 为极值点且可导 $\implies f'(x_0) = 0$。
  * **罗尔定理**：增加 $f(a) = f(b) \implies \exists \xi \in (a, b)$ 使 $f'(\xi) = 0$。
  * **拉格朗日中值定理**：$\exists \xi \in (a, b)$ 使 $f(b) - f(a) = f'(\xi)(b - a)$。
  * **柯西中值定理**：增加 $g \in C[a, b] \cap D(a, b)$ 且 $g'(x) \neq 0 \implies \exists \xi \in (a, b)$ 使：

    $$
    \frac{f(b) - f(a)}{g(b) - g(a)} = \frac{f'(\xi)}{g'(\xi)}
    $$

* **真题考法与解题套路（构造辅助函数口诀）**：
  1. 证 $f'(\xi) + g'(\xi)f(\xi) = 0$ $\to$ 构造 $F(x) = \mathrm{e}^{g(x)}f(x)$（特例：$f' + kf = 0 \Rightarrow \mathrm{e}^{kx}f(x)$；$xf' + nf = 0 \Rightarrow x^n f(x)$）。
  2. 结论含 $f(b) - f(a)$ 与 $b - a$ $\to$ 拉格朗日；含两个函数差之比 $\to$ 柯西。
  3. 结论含双中值 $\xi, \eta$ $\to$ 拆分大区间 $[a, b]$ 为 $[a, c]$ 与 $[c, b]$ 分别用拉格朗日，或对同一区间同时用拉格朗日与柯西。

### 2.6 洛必达法则与泰勒公式（⭐⭐⭐极限计算核武器）

* **核心结论/公式**：
  * **洛必达法则**：仅适用于 $\frac{0}{0}$ 或 $\frac{\infty}{\infty}$ 型。若 $\lim \frac{f'(x)}{g'(x)} = A$（或 $\infty$），则 $\lim \frac{f(x)}{g(x)} = A$。其他型转化：$0 \cdot \infty$ 化分式；$\infty - \infty$ 通分；$1^\infty, 0^0, \infty^0$ 取 $\mathrm{e}^{\ln(\cdot)}$。
  * **泰勒公式**：

    $$
    f(x) = \sum_{k=0}^n \frac{f^{(k)}(x_0)}{k!}(x - x_0)^k + R_n(x)
    $$

    * 佩亚诺余项（求极限用）：$R_n(x) = o\big((x - x_0)^n\big)$。
    * 拉格朗日余项（证明不等式/高阶中值用）：$R_n(x) = \dfrac{f^{(n+1)}(\xi)}{(n + 1)!}(x - x_0)^{n+1}$。
  * **必背麦克劳林展开式**（$x \to 0$）：

    $$
    \begin{aligned} \mathrm{e}^x &= 1 + x + \frac{x^2}{2!} + \frac{x^3}{3!} + o(x^3) \\ \sin x &= x - \frac{x^3}{3!} + \frac{x^5}{5!} + o(x^5) \\ \cos x &= 1 - \frac{x^2}{2!} + \frac{x^4}{4!} + o(x^4) \\ \ln(1 + x) &= x - \frac{x^2}{2} + \frac{x^3}{3} + o(x^3) \\ (1 + x)^\alpha &= 1 + \alpha x + \frac{\alpha(\alpha - 1)}{2!}x^2 + o(x^2) \\ \frac{1}{1 - x} &= 1 + x + x^2 + o(x^2) \end{aligned}
    $$

* **避坑/易错点**：洛必达法则若求导后极限**不存在且不为** $\infty$，不能说明原极限不存在；泰勒展开遵循**上下同阶原则**（分母是 $x^k$，分子就展开到 $x^k$）。

* **🔥【重点难点/易错精讲】麦克劳林展开式“3 个老祖宗 + 2 秒互推”详解**：
  考场绝对不要靠求 $n$ 阶导硬推，死记 3 个老祖宗，其余全靠**求导/积分/替换** 2 秒现推：
  1. **3 个老祖宗**：
     * $\mathrm{e}^x = 1 + x + \frac{x^2}{2!} + \frac{x^3}{3!} + \cdots$（全正、分母带阶乘）
     * $\frac{1}{1 - x} = 1 + x + x^2 + x^3 + \cdots$（等比数列求和，全正、分母无阶乘）
     * $(1 + x)^\alpha = 1 + \alpha x + \frac{\alpha(\alpha - 1)}{2!}x^2 + \cdots$（广义二项式定理）
  2. **2 秒互推亲戚**：
     * **$\sin x$ 与 $\cos x$**：取 $\mathrm{e}^x$ 的奇次项/偶次项，正负交替即可（且 $(\sin x)' = \cos x$ 互相验算）。
     * **$\ln(1 + x)$**：把 $\frac{1}{1 - x}$ 里的 $x$ 换成 $-x$ 得 $\frac{1}{1 + x} = 1 - x + x^2 - x^3 + \cdots$，两边从 $0$ 到 $x$ 逐项积分即得（所以分母没有阶乘！）：

       $$
       \ln(1 + x) = x - \frac{x^2}{2} + \frac{x^3}{3} - \cdots
       $$

     * **$\arctan x$**：把 $\frac{1}{1 - x}$ 里的 $x$ 换成 $-x^2$ 得 $\frac{1}{1 + x^2} = 1 - x^2 + x^4 - \cdots$，逐项积分即得：

       $$
       \arctan x = x - \frac{x^3}{3} + \frac{x^5}{5} - \cdots
       $$

     * **$\tan x$（到 $x^3$）**：

       $$
       \tan x = \frac{\sin x}{\cos x} = \frac{x - \frac{1}{6}x^3 + o(x^3)}{1 - \frac{1}{2}x^2 + o(x^2)} = \left(x - \frac{1}{6}x^3\right)\left(1 + \frac{1}{2}x^2\right) + o(x^3) = x + \frac{1}{3}x^3 + o(x^3)
       $$

     * **$\arcsin x$（到 $x^3$）**：对 $(1 - x^2)^{-\frac{1}{2}} = 1 + \frac{1}{2}x^2 + o(x^2)$ 逐项积分即得：

       $$
       \arcsin x = x + \frac{1}{6}x^3 + o(x^3)
       $$

### 2.7 单调性、极值、凹凸性、拐点与渐近线（⭐⭐⭐）

* **核心结论/公式**：
  * **单调性**：$f'(x) > 0 \Rightarrow$ 单增；$f'(x) < 0 \Rightarrow$ 单减。
  * **极值判定**：找驻点（$f' = 0$）和不可导点。第一充分条件：左右 $f'$ 变号；第二充分条件：$f'(x_0) = 0$ 且 $f''(x_0) > 0$（极小）/ $< 0$（极大）。
  * **凹凸性与拐点**：$f''(x) > 0 \Rightarrow$ 下凸（凹 $\cup$）；$f''(x) < 0 \Rightarrow$ 上凸（凸 $\cap$）。拐点：$(x_0, f(x_0))$ 两侧 $f''(x)$ 变号。
  * **渐近线**：
    * 铅直渐近线：$\lim_{x \to x_0} f(x) = \infty \Rightarrow x = x_0$。
    * 水平渐近线：$\lim_{x \to \infty} f(x) = C \Rightarrow y = C$。
    * 斜渐近线：$y = kx + b$，其中：

      $$
      k = \lim_{x \to \infty} \frac{f(x)}{x} \neq 0, \qquad b = \lim_{x \to \infty} [f(x) - kx]
      $$

* **避坑/易错点**：极值点只需写 $x_0$，**拐点必须写坐标** $(x_0, f(x_0))$；求水平/斜渐近线时注意区分 $x \to +\infty$ 和 $x \to -\infty$。

### 2.8 曲线的曲率（⭐，对应课本 §2.12）

* **核心结论/公式**：

  $$
  \mathrm{d}s = \sqrt{1 + (y')^2}\,\mathrm{d}x, \qquad K = \left|\frac{\mathrm{d}\alpha}{\mathrm{d}s}\right|, \qquad R = \frac{1}{K}
  $$

  （$K$ 为走单位弧长切线偏转的角度；$R$ 为曲率半径。）

* **🔥【重点难点/易错精讲】曲率公式 3 行推导 + 曲率中心双法推导**：

| 名称 | 公式 | 考场防错记忆锚点 |
| :--- | :--- | :--- |
| **直角坐标曲率** | $K = \dfrac{\lvert y''\rvert}{(1+y'^2)^{\frac{3}{2}}}$ | $\mathrm{d}\alpha$ 贡献分母 $1$ 次方，$\mathrm{d}s$ 贡献 $\frac{1}{2}$ 次方 |
| **参数方程曲率** | $K = \dfrac{\lvert x'y'' - x''y'\rvert}{(x'^2+y'^2)^{\frac{3}{2}}}$ | 联动《线代》外积：$\dfrac{\lVert\mathbf{v} \times \mathbf{a}\rVert}{\lVert\mathbf{v}\rVert^3}$ |
| **曲率半径** | $R = \dfrac{1}{K}$ | 圆越大越不弯，互为倒数 |
| **曲率中心** | $\beta = y + \dfrac{1+y'^2}{y''}$，$\alpha = x - y'(\beta - y)$ | 用 $y=\frac{1}{2}x^2$ 在 $(1,\frac{1}{2})$ 验符号：圆心在左上方（$\alpha$ 减、$\beta$ 加） |

  * **1. 直角坐标曲率公式（为何分母是 $\frac{3}{2}$ 次方？）**：
    ① 由 $\tan\alpha = y' \implies \alpha = \arctan(y')$，求微分得 $\mathrm{d}\alpha = \dfrac{y''}{1 + y'^2}\,\mathrm{d}x$（贡献分母 $1$ 次方）；
    ② 由勾股定理 $\mathrm{d}s = \sqrt{(\mathrm{d}x)^2 + (\mathrm{d}y)^2} = \sqrt{1 + y'^2}\,\mathrm{d}x$（贡献分母 $\frac{1}{2}$ 次方）；
    ③ 两式相除消去 $\mathrm{d}x$，分母指数 $1 + \frac{1}{2} = \frac{3}{2}$，即得：

    $$
    K = \frac{|y''|}{(1 + y'^2)^{\frac{3}{2}}}
    $$

  * **2. 曲率中心的几何意义与“一减一加”速记**：
    * 开车沿曲线行驶到点 $M$ 时锁死方向盘，车子画出的圆即**曲率圆**，其圆心 $D(\alpha, \beta)$ 即**曲率中心**（位于切点法线上、曲线凹侧，距离为 $R = \frac{1}{K}$）。
    * **只记 $\beta$，推 $\alpha$**：开口向上抛物线 $y = x^2$（$y'' > 0$）圆心在上方，故 $\beta - y = +\dfrac{1 + y'^2}{y''}$；再由法线斜率 $\dfrac{\beta - y}{\alpha - x} = -\dfrac{1}{y'}$ 直接乘 $-y'$ 得：

      $$
      \alpha = x - y'(\beta - y) = x - \frac{y'(1 + y'^2)}{y''}
      $$

  * **3. 曲率中心双法推导**：
    * **推法 1（3 行隐函数秒推，考场忘公式原地复现，避开正负号讨论）**：曲率圆 $(x - \alpha)^2 + (y - \beta)^2 = R^2$ 与原曲线在切点处 $y, y', y''$ 完全相等，两边连续对 $x$ 求两次导：

      $$
      \begin{aligned} &(1)\ \text{一阶导（除以 } 2\text{）}: && (x - \alpha) + (y - \beta)y' = 0 \\ &(2)\ \text{二阶导}: && 1 + (y')^2 + (y - \beta)y'' = 0 \implies \beta = y + \frac{1 + y'^2}{y''} \\ &(3)\ \text{代回一阶导}: && \alpha = x + (y - \beta)y' = x - \frac{y'(1 + y'^2)}{y''} \end{aligned}
      $$

    * **推法 2（几何定位法）**：由法线垂直条件 $(\alpha - x) + y'(\beta - y) = 0$ 联立距离公式 $(\alpha - x)^2 + (\beta - y)^2 = R^2 = \dfrac{(1 + y'^2)^3}{(y'')^2}$，解得 $\beta - y = \pm\dfrac{1 + y'^2}{y''}$；无论 $y'' > 0$（下凸，圆心在上 $\beta - y > 0$）还是 $y'' < 0$（上凸，圆心在下 $\beta - y < 0$），$\beta - y$ 恒与 $y''$ 同号，故统一取正号。

  * **4. 🔥【重点难点/易错精讲】曲率高频题型、三级避坑与二级结论**：
    * **① 参数方程分母“三次方”避坑（椭圆顶点二级结论）**：
      * 当 $x' = 0$ 时，分母 $\big[(x')^2 + (y')^2\big]^{\frac{3}{2}} = |y'|^3$ 是**三次方**，绝非平方（如 $(0^2 + 2^2)^{\frac{3}{2}} = 4^{\frac{3}{2}} = 8$，绝不是 $4$）。
      * **椭圆顶点曲率二级结论**：对标准椭圆 $\dfrac{x^2}{a^2} + \dfrac{y^2}{b^2} = 1$（参数式 $x = a\cos t,\ y = b\sin t$）：
        * 长轴顶点 $(\pm a, 0)$ 处：$K = \dfrac{a}{b^2}$；短轴顶点 $(0, \pm b)$ 处：$K = \dfrac{b}{a^2}$。
        * *例题示范*：$x = 3\cos t,\ y = 2\sin t$ 在 $(3, 0)$（$t = 0$）处，$x'(0) = 0,\ x''(0) = -3,\ y'(0) = 2,\ y''(0) = 0$：

          $$
          K = \frac{|0 - (-3) \cdot 2|}{(0^2 + 2^2)^{\frac{3}{2}}} = \frac{6}{8} = \frac{3}{4} \qquad \left(\text{用 } \frac{a}{b^2} = \frac{3}{4} \text{ 1 秒复核}\right)
          $$

      * **摆线典型点**：$x = a(t - \sin t),\ y = a(1 - \cos t)$（$a > 0$）在最高点 $t = \pi$ 处，$x'(\pi) = 2a,\ x''(\pi) = 0,\ y'(\pi) = 0,\ y''(\pi) = -a$：

        $$
        K = \frac{|2a(-a) - 0|}{[(2a)^2 + 0]^{\frac{3}{2}}} = \frac{2a^2}{8a^3} = \frac{1}{4a}
        $$

        （注意分母是 $8a^3$，不是 $4a^3$！）
    * **② 上凸曲线（$y'' < 0$）的曲率中心符号防错**：
      * 核心块 $\Delta = \dfrac{1 + (y')^2}{y''}$ 的分母 **$y''$ 不带绝对值**！当曲线**上凸**（$y'' < 0$）时，$\Delta < 0$，圆心位于曲线**下方**；若同时 $y' > 0$，则 $\alpha = x - y'\Delta > x$，圆心在切点**右下方**。
      * *例题示范*：$y = \ln x$ 在 $(1, 0)$ 处，$y'(1) = 1,\ y''(1) = -1$：

        $$
        \Delta = \frac{1 + 1^2}{-1} = -2 \implies \beta = 0 + (-2) = -2, \qquad \alpha = 1 - 1 \cdot (-2) = 3
        $$

        故曲率中心为 $(3, -2)$（切忌惯性判成左上方 $(-1, 2)$）。
      * *下凸对照示例*：$y = \mathrm{e}^x$ 在 $(0, 1)$ 处：$y'(0) = 1,\ y''(0) = 1 \implies \Delta = 2 \implies \beta = 3,\ \alpha = -2 \implies (-2, 3)$；$y = \frac{1}{2}x^2$ 在 $(1, \frac{1}{2})$ 处：$y' = 1,\ y'' = 1 \implies R = \frac{(1 + 1^2)^{3/2}}{|1|} = 2\sqrt{2}$。
    * **③ 曲率最值 1 秒几何防反技巧**：
      * 化简 $K(x)$ 时**切忌与曲率半径 $R(x) = \frac{1}{K(x)}$ 混淆**（$K$ 最大之处恰是 $R$ 最小之处）。
      * *例题示范 1（指数函数最大曲率点）*：$y = \mathrm{e}^x \implies K(x) = \dfrac{\mathrm{e}^x}{(1 + \mathrm{e}^{2x})^{\frac{3}{2}}}$。令 $u = \mathrm{e}^{2x} > 0$，只需最大化 $\dfrac{u}{(1 + u)^3}$：

        $$
        \frac{1 - 2u}{(1 + u)^4} = 0 \implies u = \frac{1}{2} \implies x = -\frac{1}{2}\ln 2, \quad y = \frac{\sqrt{2}}{2}
        $$

        故最大曲率点为 $\left(-\frac{1}{2}\ln 2,\ \frac{\sqrt{2}}{2}\right)$（不是 $(0, 1)$！）。
      * *例题示范 2（$y = \ln(\cos x)$ 最值）*：$x \in \left(-\frac{\pi}{2}, \frac{\pi}{2}\right)$ 时 $y' = -\tan x,\ y'' = -\sec^2 x$：

        $$
        K(x) = \frac{\sec^2 x}{\sec^3 x} = \cos x \in (0, 1]
        $$

        故在 $(0, 0)$ 处取**最大值** $K_{\max} = 1$（而 $R(x) = \sec x$ 在此处取最小值 $1$）。
      * **草图直觉验算**：拱门顶部拐弯最急 $\implies K$ **最大**；越贴近渐近线越平直 $\implies K \to 0$。
