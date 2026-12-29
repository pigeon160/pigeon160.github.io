---
title: "第 1 章：函数、极限与连续"
description: "电子科技大学版《微积分（上）》第一章核心结论、极限存在准则、等价无穷小、间断点分类与闭区间连续函数性质。"
course: "微积分（上）"
term: "大一上"
chapter: 1
pubDate: 2026-12-29
tags: ["微积分", "高等数学", "大一上"]
math: true
draft: false
---
> **使用说明**：严格对标电子科技大学版《微积分（上）》第一章全部内容，梳理核心结论、解题套路与易错细节。考频标注：⭐⭐⭐高频必考 / ⭐⭐常规考点 / ⭐冷门了解。
> **重点标注说明**：文中带有 **🔥【重点难点/易错精讲】** 标记的内容，集中展开了核心推导、典型例题与高频避坑细节，考前建议优先回顾。

---

## 第一章 函数、极限与连续

### 1.1 极限的概念与基本性质（⭐⭐）

* **核心结论/公式**：
  * **充要条件**：

    $$
    \lim_{x \to x_0} f(x) = A \iff \lim_{x \to x_0^-} f(x) = \lim_{x \to x_0^+} f(x) = A
    $$

  * **保号性**：若 $\lim_{x \to x_0} f(x) = A > 0$，则存在 $x_0$ 的某去心邻域，使 $f(x) > 0$；反之若 $f(x) \ge 0$ 且极限存在，则 $A \ge 0$（注意严格不等号取极限后要加等号）。
  * **无穷小与有界量**：若 $\lim \alpha(x) = 0$ 且 $|f(x)| \le M$，则

    $$
    \lim \alpha(x)f(x) = 0 \qquad \left(\text{如 } \lim_{x \to 0} x \sin \frac{1}{x} = 0\right)
    $$

* **真题考法与解题套路**：分段函数分段点、含 $|x|$、$\arctan \frac{1}{x}$、$\mathrm{e}^{\frac{1}{x}}$、$[x]$ 的极限 $\to$ 必须分左右极限求。
* **避坑/易错点**：$x \to \infty$ 时需区分 $x \to +\infty$ 与 $x \to -\infty$（如 $\mathrm{e}^x, \arctan x$）；极限四则运算要求拆分的每一项极限都存在。

### 1.2 极限存在准则与两个重要极限（⭐⭐⭐）

* **核心结论/公式**：
  * **夹逼准则**：若 $g(x) \le f(x) \le h(x)$ 且 $\lim g(x) = \lim h(x) = A$，则 $\lim f(x) = A$。
  * **单调有界准则**：单调递增有上界（或单调递减有下界）的数列必有极限。
  * **两个重要极限**：

    $$
    \lim_{x \to 0} \frac{\sin x}{x} = 1, \qquad \lim_{x \to \infty} \left(1 + \frac{1}{x}\right)^x = \mathrm{e}, \qquad \lim_{x \to 0} (1 + x)^{\frac{1}{x}} = \mathrm{e}
    $$

  * **二级结论与 $1^\infty$ 型速算公式**（若 $\lim \alpha(x) = 0,\ \lim \beta(x) = \infty$）：

    $$
    \lim_{x \to \infty} \left(1 + \frac{k}{x}\right)^x = \mathrm{e}^k, \qquad \lim [1 + \alpha(x)]^{\beta(x)} = \mathrm{e}^{\lim \alpha(x)\beta(x)}
    $$

* **真题考法与解题套路**：
  1. $n$ 项和极限（如 $\sum \frac{1}{\sqrt{n^2+k}}$）或 $\sqrt[n]{a_1^n + \dots + a_k^n}$ $\to$ 夹逼准则（放缩分母或提最大项）。
  2. 递推数列 $x_{n+1} = f(x_n)$ 求极限 $\to$ ①数学归纳法证有界；②作差/作商或用 $f(x)$ 单调性证单调；③令 $\lim x_n = A$ 代入递推式解方程。
* **避坑/易错点**：递推数列解出多个 $A$ 时，必须结合初始值与单调性舍去不合题意的根。

### 1.3 无穷小的比较与等价代换（⭐⭐⭐）

* **核心结论/公式**：
  * 设 $\lim \frac{\alpha}{\beta} = l$：$l = 0 \Rightarrow \alpha = o(\beta)$（高阶）；$l = C \neq 0 \Rightarrow$ 同阶；$l = 1 \Rightarrow \alpha \sim \beta$（等价）。
  * **高频等价无穷小**（当 $x \to 0$ 时）：

    $$
    \begin{aligned} &\sin x \sim \tan x \sim \arcsin x \sim \arctan x \sim \ln(1 + x) \sim \mathrm{e}^x - 1 \sim \sinh x \sim x \\ &a^x - 1 \sim x \ln a, \qquad (1 + x)^\alpha - 1 \sim \alpha x, \qquad 1 - \cos x \sim \cosh x - 1 \sim \frac{1}{2}x^2 \end{aligned}
    $$

  * **二级速记**（$x \to 0$）：

    $$
    \begin{aligned} &x - \sin x \sim \frac{1}{6}x^3, \qquad \tan x - x \sim \frac{1}{3}x^3, \qquad \tan x - \sin x \sim \frac{1}{2}x^3 \\ &x - \ln(1 + x) \sim \frac{1}{2}x^2, \qquad \sinh x - x \sim \frac{1}{6}x^3 \end{aligned}
    $$

* **适用条件**：等价无穷小代换**只能在乘除因子中直接代换**。
* **避坑/易错点**：加减法中严禁盲目等价代换（若代换后分子/分母抵消为 $0$ 则必错，此时改用泰勒展开或洛必达法则）。

### 1.4 连续性与间断点分类（⭐⭐⭐）

* **核心结论/公式**：
  * **连续定义**：

    $$
    \lim_{x \to x_0} f(x) = f(x_0) \iff f(x_0^-) = f(x_0^+) = f(x_0)
    $$

  * **间断点分类表**：

| 大类 | 类型 | 判定条件 |
| :--- | :--- | :--- |
| **第一类**（左右极限均存在） | 可去间断点 | $f(x_0^-) = f(x_0^+) \neq f(x_0)$（或无定义） |
| | 跳跃间断点 | $f(x_0^-) \neq f(x_0^+)$ |
| **第二类**（左右极限至少一个不存在） | 无穷间断点 | 至少一侧极限为 $\infty$ |
| | 振荡间断点 | 极限振荡不存在（如 $\sin \frac{1}{x}$） |

* **真题考法与解题套路**：找分母为 $0$ 的点、分段点 $\to$ 算左右极限 $\to$ 对表归类。

* **🔥【重点难点/易错精讲】间断点分类避坑铁律 & 复合型真题示范**：
  * **头号避坑铁律**：看到分母为 $0$ **绝不能**直接判无穷间断点，必须先算极限！
  * 若分子恰好能与分母抵消成有限极限（如 $\lim_{x \to 0} \frac{\sin x}{x} = 1$、课本 §1.6 例 12 中 $\frac{x}{\sin x}$ 在 $x = 0$ 处极限为 $1$），则是**可去间断点**。
  * 含指数分式在 $x \to a^+$ 时分子分母同除 $\mathrm{e}^{\frac{1}{x-a}}$ 趋于 $1$，在 $x \to a^-$ 时 $\mathrm{e}^{\frac{1}{x-a}} \to 0$ 趋于 $-1$，属于典型的**跳跃间断点**：

    $$
    \frac{\mathrm{e}^{\frac{1}{x-a}} - 1}{\mathrm{e}^{\frac{1}{x-a}} + 1} \;\xrightarrow{x \to a^+}\; 1, \qquad \frac{\mathrm{e}^{\frac{1}{x-a}} - 1}{\mathrm{e}^{\frac{1}{x-a}} + 1} \;\xrightarrow{x \to a^-}\; -1
    $$

  * **典型例题示范**：判断下面函数在 $x = 0$ 与 $x = 1$ 处的间断点类型：

    $$
    f(x) = \frac{\mathrm{e}^{\frac{1}{x-1}} - 1}{\mathrm{e}^{\frac{1}{x-1}} + 1} \cdot \frac{\sin x}{x}
    $$

    1. **$x = 0$ 处**：

       $$
       \lim_{x \to 0} \frac{\sin x}{x} = 1, \qquad \lim_{x \to 0} \frac{\mathrm{e}^{\frac{1}{x-1}} - 1}{\mathrm{e}^{\frac{1}{x-1}} + 1} = \frac{\mathrm{e}^{-1} - 1}{\mathrm{e}^{-1} + 1} = \frac{1 - \mathrm{e}}{1 + \mathrm{e}}
       $$

       两者极限均有限，乘积极限为 $\frac{1 - \mathrm{e}}{1 + \mathrm{e}}$ $\implies$ **可去间断点**（切忌惯性判成无穷间断点）。
    2. **$x = 1$ 处**：

       $$
       f(1^+) = 1 \cdot \sin 1 = \sin 1, \qquad f(1^-) = (-1) \cdot \sin 1 = -\sin 1
       $$

       左右极限均存在但不相等 $\implies$ **跳跃间断点**。

### 1.5 闭区间上连续函数的性质（⭐⭐⭐）

* **核心结论/公式**：若 $f(x) \in C[a, b]$，则：
  1. **最值定理**：$f(x)$ 在 $[a, b]$ 上有界，且必取到最大值 $M$ 和最小值 $m$。
  2. **零点定理**：若 $f(a)f(b) < 0$，则 $\exists \xi \in (a, b)$ 使 $f(\xi) = 0$。
  3. **介值定理**：对任意 $C \in [m, M]$，$\exists \xi \in [a, b]$ 使 $f(\xi) = C$。
* **真题考法与解题套路**：证明方程在 $(a, b)$ 内有根 $\to$ 移项构造 $F(x) = 0$ $\to$ 验证 $F(x) \in C[a,b]$ 且 $F(a)F(b) < 0$ $\to$ 用零点定理（若证唯一性，再证 $F'(x)$ 恒正或恒负）。
