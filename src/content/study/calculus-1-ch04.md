---
title: "第 4 章：常微分方程"
description: "电子科技大学版《微积分（上）》第四章一阶微分方程、可降阶高阶方程与二阶常系数线性微分方程求解套路。"
course: "微积分（上）"
term: "大一上"
chapter: 4
pubDate: 2026-12-29
tags: ["微积分", "高等数学", "大一上"]
math: true
draft: false
---
> **使用说明**：严格对标电子科技大学版《微积分（上）》第四章全部内容，汇总核心解法、公式推导、经典例题与五大踩坑清单。考频标注：⭐⭐⭐高频必考 / ⭐⭐常规考点 / ⭐冷门了解。
> **重点标注说明**：文中带有 **🔥【重点难点/易错精讲】** 标记的内容，集中展开了核心推导、典型例题与高频避坑细节，考前建议优先回顾。

---

## 第四章 常微分方程

### 4.1 一阶微分方程（⭐⭐⭐）

* **题型与解法速查表**：

| 方程类型 | 标准形式 | 解题套路 |
| :--- | :--- | :--- |
| **可分离变量** | $y' = f(x)g(y)$ | 分离 $\dfrac{\mathrm{d}y}{g(y)} = f(x)\,\mathrm{d}x$，两边积分 |
| **齐次方程** | $y' = \varphi\!\left(\dfrac{y}{x}\right)$ | 令 $u = \dfrac{y}{x} \Rightarrow y = ux,\ y' = u + xu'$，化为可分离变量 |
| **一阶线性** | $y' + P(x)y = Q(x)$ | 套用下方积分因子通解公式 |
| **伯努利方程**（⭐） | $y' + P(x)y = Q(x)y^n$ | 两边除 $y^n$，令 $z = y^{1-n}$，化为 $z$ 的一阶线性方程 |

* **一阶线性通解公式**：

  $$
  y = \mathrm{e}^{-\int P(x)\,\mathrm{d}x}\left(\int Q(x)\mathrm{e}^{\int P(x)\,\mathrm{d}x}\,\mathrm{d}x + C\right)
  $$

* **避坑/易错点**：一阶线性方程套公式前，**必须先把** $y'$ **的系数化为** $1$；若方程对 $y$ 非线性但对 $x$ 线性，把 $x$ 看作 $y$ 的函数（求 $\frac{\mathrm{d}x}{\mathrm{d}y}$）。

* **🔥【重点难点/易错精讲】符号辨析、$+C$ 推导来源与四步决策法**：
  * **1. 符号与概念辨析**：$Q(x) \equiv 0$ 读作“恒等于 $0$”（对所有 $x$ 均为 $0$，即右端是零函数，为齐次线性方程）；区分 $\varphi(\frac{y}{x})$ 型齐次方程与线性齐次方程。
  * **2. 一阶线性通解公式与 $+C$ 位置的详细推导（积分因子法）**：
    原方程 $y' + P(x)y = Q(x)$ 两边同乘积分因子 $\mathrm{e}^{\int P(x)\,\mathrm{d}x}$，左边恰好凑成乘积导数：

    $$
    \begin{aligned} \left[y \cdot \mathrm{e}^{\int P(x)\,\mathrm{d}x}\right]' &= Q(x)\mathrm{e}^{\int P(x)\,\mathrm{d}x} \\ y \cdot \mathrm{e}^{\int P(x)\,\mathrm{d}x} &= \int Q(x)\mathrm{e}^{\int P(x)\,\mathrm{d}x}\,\mathrm{d}x + C \end{aligned}
    $$

    两边同乘 $\mathrm{e}^{-\int P(x)\,\mathrm{d}x}$ 时，右边**整体**相乘，故 $+C$ **必须留在括号里**（算 $\int P(x)\,\mathrm{d}x$ 时不加 $+C$，遇 $\ln|x|$ 可去绝对值）。
  * **3. 考场四步决策**：①可分离变量 $\to$ ②关于 $y$ 或反客为主关于 $x$（取倒数 $\frac{\mathrm{d}x}{\mathrm{d}y}$）的一阶线性 $\to$ ③齐次 / 伯努利 $\to$ ④整体换元（如 $u = ax + by + c$）。除以 $g(y)$ 时必验 $g(y) = 0$ 是否漏解。

### 4.2 可降阶的高阶微分方程（⭐⭐）

* **核心结论/公式**：
  1. $y^{(n)} = f(x)$：连续积分 $n$ 次，每积一次分立刻加独立常数。
  2. **不显含 $y$**：$y'' = f(x, y')$ $\to$ 令 $p = y'$，则 $y'' = p'$，化为一阶方程。
  3. **不显含 $x$**：$y'' = f(y, y')$ $\to$ 令 $p = y'$，则 $y'' = p\dfrac{\mathrm{d}p}{\mathrm{d}y}$，化为一阶方程。

* **🔥【重点难点/易错精讲】降阶核心表、经典例题与凑全导数**：
  * **1. 降阶速查总表**（钉死：**二阶方程通解必含 2 个独立任意常数 $C_1, C_2$**）：

| 方程类型 | 标准形式 | 缺失项特征 | 核心降阶招式 |
| :--- | :--- | :--- | :--- |
| **连续积分型** | $y^{(n)} = f(x)$ | 只含最高阶导数和 $x$ | 直接连续积分 $n$ 次，每步加一个独立常数 |
| **不显含 $y$ 型** | $y'' = f(x, y')$ | 找不到光秃秃的 $y$ | 令 $p = y'$，$y'' = \dfrac{\mathrm{d}p}{\mathrm{d}x}$ |
| **不显含 $x$ 型** | $y'' = f(y, y')$ | 找不到自变量 $x$ | 令 $p = y'$，$y'' = p\dfrac{\mathrm{d}p}{\mathrm{d}y}$（链式法则赶走 $x$） |
| **全导数型** | 左边可凑成 $[\cdots]'$ | $x, y$ 可能都在 | 逆用乘积/商求导法则直接降一阶 |

  * **2. 实战例题示范**：
    * **例 1（连续积分型 + 初值）**：求 $y'' = \mathrm{e}^{2x} - \cos x$，满足 $y(0) = 1,\ y'(0) = 0$。

      $$
      \begin{aligned} y' &= \frac{1}{2}\mathrm{e}^{2x} - \sin x + C_1 \;\xrightarrow{y'(0)=0}\; C_1 = -\frac{1}{2} \\ y &= \frac{1}{4}\mathrm{e}^{2x} + \cos x - \frac{1}{2}x + C_2 \;\xrightarrow{y(0)=1}\; C_2 = -\frac{1}{4} \end{aligned}
      $$

    * **例 2（不显含 $y$ 型）**：求 $y'' = \dfrac{y'}{x} + x\ (x > 0)$ 的通解。令 $p = y'$ 化为一阶线性 $p' - \frac{1}{x}p = x$：

      $$
      p = x\left(\int 1\,\mathrm{d}x + C_1\right) = x^2 + C_1 x \implies y = \frac{1}{3}x^3 + \tilde{C}_1 x^2 + C_2
      $$

      （$+C_1$ 务必留在括号内！）
  * **3. 带初值必杀技与凑全导数**：
    * **边积边定常数**：积出 $p^2 = \dots + C_1$ 后**先别开根号**，立刻代入初值 $y(x_0), y'(x_0)$ 定 $C_1$，并用 $y'(x_0)$ 的符号敲定开方正负号。同除 $p$ 时必验 $p \equiv 0$（$y = C$）是否漏解。
    * **凑全导数秒杀**：

      $$
      yy'' + (y')^2 = (yy')', \qquad xy'' + y' = (xy')', \qquad y'' + xy' + y = (y' + xy)'
      $$

### 4.3 二阶常系数线性微分方程（⭐⭐⭐必考大题）

* **核心结论/公式**：
  * **齐次方程** $y'' + py' + qy = 0$，特征方程 $r^2 + pr + q = 0$：

    $$
    Y = \begin{cases} C_1 \mathrm{e}^{r_1 x} + C_2 \mathrm{e}^{r_2 x}, & \Delta > 0\text{（不等实根 } r_1 \neq r_2\text{）} \\ (C_1 + C_2 x)\mathrm{e}^{rx}, & \Delta = 0\text{（二重实根 } r_1 = r_2 = r\text{）} \\ \mathrm{e}^{\alpha x}(C_1 \cos\beta x + C_2 \sin\beta x), & \Delta < 0\text{（共轭复根 } \alpha \pm \beta \mathrm{i}\text{）} \end{cases}
    $$

  * **非齐次方程** $y'' + py' + qy = f(x)$：**通解 = 齐次通解 $Y$ + 非齐次特解 $y^*$**。
  * **特解 $y^*$ 设法**：
    1. 若 $f(x) = P_m(x)\mathrm{e}^{\lambda x}$（$k$ 为 $\lambda$ 在特征根中的重数，取 $0, 1, 2$）：

       $$
       y^* = x^k Q_m(x)\mathrm{e}^{\lambda x}
       $$

    2. 若 $f(x) = \mathrm{e}^{\alpha x}[P_l(x)\cos\beta x + P_n(x)\sin\beta x]$（$m = \max\{l, n\}$；$\alpha \pm \beta \mathrm{i}$ 不是根取 $k = 0$，是根取 $k = 1$）：

       $$
       y^* = x^k \mathrm{e}^{\alpha x}\big[R_m^{(1)}(x)\cos\beta x + R_m^{(2)}(x)\sin\beta x\big]
       $$

  * **叠加原理**：若 $f(x) = f_1(x) + f_2(x)$，则 $y^* = y_1^* + y_2^*$。
* **欧拉方程**（⭐）：$x^2 y'' + p x y' + q y = f(x)$ $\to$ 令 $x = \mathrm{e}^t$，$D = \frac{\mathrm{d}}{\mathrm{d}t}$，则

  $$
  xy' = Dy, \qquad x^2 y'' = D(D - 1)y
  $$

* **🔥【重点难点/易错精讲】齐次通解详细推导、$k$ 值判定与五大踩坑清单**：
  * **1. 推导 1：重根（$\Delta = 0$）为何多乘一个 $x$？**
    * *常数变易法*：设 $y = u(x)\mathrm{e}^{rx}$，求导代入原方程并约掉 $\mathrm{e}^{rx}$ 得 $u'' + (2r+p)u' + (r^2+pr+q)u = 0$。因 $r$ 是特征方程二重根，$r^2 + pr + q = 0$ 且 $2r + p = 0$ 双重抵消，化为：

      $$
      u'' = 0 \implies u(x) = C_1 + C_2 x \implies Y = (C_1 + C_2 x)\mathrm{e}^{rx}
      $$

    * *极限直觉*（两根相撞）：

      $$
      \lim_{r_2 \to r_1} \frac{\mathrm{e}^{r_2 x} - \mathrm{e}^{r_1 x}}{r_2 - r_1} = \left.\frac{\mathrm{d}}{\mathrm{d}r}(\mathrm{e}^{rx})\right|_{r=r_1} = x\mathrm{e}^{r_1 x}
      $$

  * **2. 推导 2：复根（$\Delta < 0$）为何出现 $\cos\beta x, \sin\beta x$？**
    * 由欧拉公式 $\mathrm{e}^{\pm\mathrm{i}\theta} = \cos\theta \pm \mathrm{i}\sin\theta$，两复解为 $z_{1,2} = \mathrm{e}^{\alpha x}(\cos\beta x \pm \mathrm{i}\sin\beta x)$。
    * 对两复解作线性组合消去 $\mathrm{i}$：

      $$
      y_1 = \frac{z_1 + z_2}{2} = \mathrm{e}^{\alpha x}\cos\beta x, \qquad y_2 = \frac{z_1 - z_2}{2\mathrm{i}} = \mathrm{e}^{\alpha x}\sin\beta x
      $$

      且 $\frac{y_2}{y_1} = \tan\beta x \neq \text{常数}$，线性无关。
  * **3. $k$ 值判定口诀**：**别单盯 $\Delta$，直接数右端 $\lambda$ 在特征根名单 $\{r_1, r_2\}$ 里出现了几次**：
    * 出现 $0$ 次（未撞根）$\implies k = 0$；出现 $1$ 次（仅 $\Delta > 0$ 撞单根）$\implies k = 1$；出现 $2$ 次（仅 $\Delta = 0$ 撞二重根）$\implies k = 2$。
  * **4. 期末高频伪装与五大致命踩坑清单**：
    * **伪装 1（先变形再叠加）**：遇 $\sin^2 x, \cos^2 x$ 先降幂；遇 $\sinh x, \cosh x$ 先拆成 $\frac{\mathrm{e}^x \mp \mathrm{e}^{-x}}{2}$ 再叠加。
    * **伪装 2（只给三个特解反求通解）**：已知非齐次方程三个特解 $y_1, y_2, y_3$，两两作差得齐次解 $y_2 - y_1,\ y_3 - y_1$，通解直接写：

      $$
      y = y_1 + C_1(y_2 - y_1) + C_2(y_3 - y_1)
      $$

    * **坑 1（缺 $y'$ 写错特征方程）**：$y'' + 4y = 0 \implies r^2 + 4 = 0$（常数项 $q$ 不带 $r$）。
    * **坑 2（初值代太早）**：必须拼出完整通解 $y = Y + y^*$ 之后，再去代初值定 $C_1, C_2$！
    * **坑 3（漏乘 $x^k$ 警报）**：代入比系数时若待定系数全消掉出现 $0 = 2$ 矛盾等式，99% 是漏乘了 $x^k$。
    * **坑 4（特解多项式漏写低次项）**：右端只要是 $m$ 次多项式（哪怕只有 $x^2$），设的 $Q_m(x)$ 必须从 $x^m$ 写到常数项。
    * **坑 5（三阶常系数推广）**：三重根 $r_1 = r_2 = r_3 = r$ 时，齐次通解为 $(C_1 + C_2 x + C_3 x^2)\mathrm{e}^{rx}$。

  * **5. 【进阶强化 · 齐次常系数三道速算示范】**：
    * **不等实根**：$y'' - 3y' + 2y = 0 \implies r^2 - 3r + 2 = 0 \implies r_1 = 1,\ r_2 = 2$：

      $$
      Y = C_1\mathrm{e}^x + C_2\mathrm{e}^{2x}
      $$

    * **二重实根**：$y'' - 4y' + 4y = 0 \implies (r - 2)^2 = 0 \implies r_1 = r_2 = 2$：

      $$
      Y = (C_1 + C_2 x)\mathrm{e}^{2x}
      $$

    * **共轭复根**：$y'' + 2y' + 5y = 0 \implies r^2 + 2r + 5 = 0 \implies r = -1 \pm 2\mathrm{i}$：

      $$
      Y = \mathrm{e}^{-x}(C_1\cos 2x + C_2\sin 2x)
      $$
