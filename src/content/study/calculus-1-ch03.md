---
title: "第 3 章：一元函数积分学"
description: "电子科技大学版《微积分（上）》第三章定积分性质、变限积分求导、不定积分与反常积分核心方法及典型例题。"
course: "微积分（上）"
term: "大一上"
chapter: 3
pubDate: 2026-12-29
tags: ["微积分", "高等数学", "大一上"]
math: true
draft: false
---
> **使用说明**：严格对标电子科技大学版《微积分（上）》第三章全部内容，汇总核心结论、公式推导与典型例题。考频标注：⭐⭐⭐高频必考 / ⭐⭐常规考点 / ⭐冷门了解。
> **重点标注说明**：文中带有 **🔥【重点难点/易错精讲】** 标记的内容，集中展开了核心推导、典型例题与高频避坑细节，考前建议优先回顾。

---

## 第三章 一元函数积分学

### 3.1 定积分性质与微积分基本定理（⭐⭐⭐）

* **核心结论/公式**：
  * **积分中值定理**：$f \in C[a, b] \implies \exists \xi \in [a, b]$ 使 $\int_a^b f(x)\,\mathrm{d}x = f(\xi)(b - a)$。
  * **变限积分求导公式（必考）**：

    $$
    \frac{\mathrm{d}}{\mathrm{d}x} \int_{\varphi_1(x)}^{\varphi_2(x)} f(t)\,\mathrm{d}t = f[\varphi_2(x)]\varphi_2'(x) - f[\varphi_1(x)]\varphi_1'(x)
    $$

  * **牛顿-莱布尼茨公式**：$\int_a^b f(x)\,\mathrm{d}x = F(b) - F(a)$。
  * **对称区间与周期性质**：偶函数 $\int_{-a}^a = 2\int_0^a$；奇函数 $\int_{-a}^a = 0$；周期 $T$ 有 $\int_a^{a+T} = \int_0^T$。
  * **区间再现与华里士公式（点火公式）**：

    $$
    \int_0^{\frac{\pi}{2}} f(\sin x)\,\mathrm{d}x = \int_0^{\frac{\pi}{2}} f(\cos x)\,\mathrm{d}x, \qquad \int_0^\pi x f(\sin x)\,\mathrm{d}x = \frac{\pi}{2}\int_0^\pi f(\sin x)\,\mathrm{d}x
    $$

    $$
    \int_0^{\frac{\pi}{2}} \sin^n x\,\mathrm{d}x = \int_0^{\frac{\pi}{2}} \cos^n x\,\mathrm{d}x = \begin{cases} \dfrac{n - 1}{n}\cdot\dfrac{n - 3}{n - 2}\cdots\dfrac{1}{2}\cdot\dfrac{\pi}{2}, & n\text{ 为偶数} \\ \dfrac{n - 1}{n}\cdot\dfrac{n - 3}{n - 2}\cdots\dfrac{2}{3}\cdot 1, & n\text{ 为奇数} \end{cases}
    $$

* **避坑/易错点**：变限积分若被积函数含 $x$（如 $\int_0^x (x - t)f(t)\,\mathrm{d}t$），**必须先将** $x$ **提到积分号外或换元消去** $x$，才能用求导公式！

* **🔥【重点难点/易错精讲】变限积分求导推导、换元微分机制与间断点可导性**：
  * **1. 二级结论推导**：

    $$
    F(x) = \int_a^x (x - t)f(t)\,\mathrm{d}t = x\int_a^x f(t)\,\mathrm{d}t - \int_a^x t f(t)\,\mathrm{d}t
    $$

    两边对 $x$ 求导（第一项用乘法法则）：

    $$
    F'(x) = \int_a^x f(t)\,\mathrm{d}t + x f(x) - x f(x) = \int_a^x f(t)\,\mathrm{d}t \implies F''(x) = f(x)
    $$

    （别忘白嫖初值 $F(a) = 0,\ F'(a) = 0$。）
  * **2. 无初等原函数陷阱**：$\int_0^x \mathrm{e}^{t^2}\,\mathrm{d}t \neq \mathrm{e}^{x^2} - 1$！因为 $(\mathrm{e}^{x^2})' = 2x\mathrm{e}^{x^2}$（链式法则多出 $2x$），单独的 $\mathrm{e}^{t^2}$ 没有初等原函数，只能保留积分号等洛必达或再求导消去。
  * **3. 积分换元的微分换算机制（为何没有 $\mathrm{d}x$？）**：
    在 $\int_0^x f(x - t)\,\mathrm{d}t$ 中，$\mathrm{d}$ 后跟谁谁才是积分动变量，**外面的 $x$ 必须锁死当常数**！
    令 $u = x - t \implies t = x - u$，把 $t$ 对 $u$ 求导得 $t'(u) = 0 - 1 = -1$，补上 $\mathrm{d}u$ 得 $\mathrm{d}t = -\mathrm{d}u$；同时换限：$t = 0 \Rightarrow u = x$，$t = x \Rightarrow u = 0$，故：

    $$
    \int_0^x f(x - t)\,\mathrm{d}t = \int_x^0 f(u)(-\mathrm{d}u) = \int_0^x f(u)\,\mathrm{d}u
    $$

    （负号正好把颠倒的上下限翻正，彻底把 $x$ 赶出被积函数！）
  * **4. 被积函数有间断点时的可导性（概念选择题）**：
    设 $\Phi(x) = \int_a^x f(t)\,\mathrm{d}t$，只要 $f$ 可积，$\Phi(x)$ 必连续。进一步看导数：
    * $f(t)$ 在 $x_0$ 有**可去间断点**（左右极限相等 $= A$）$\implies \Phi(x)$ 在 $x_0$ **依然可导**，且 $\Phi'(x_0) = A = \lim_{t \to x_0} f(t)$（修改个别点不影响积分面积）；
    * $f(t)$ 在 $x_0$ 有**跳跃间断点**（$f(x_0^-) \neq f(x_0^+)$）$\implies \Phi'_-(x_0) = f(x_0^-) \neq f(x_0^+) = \Phi'_+(x_0)$，故 $\Phi(x)$ **连续但不可导**。

  * **5. 【高频考点补充 · 区间再现 + 华里士折半防漏乘 $2$】**：
    * **区间再现消 $x$ 公式**（推导核心：令 $t = \pi - x$，利用 $\sin(\pi - t) = \sin t$ 拆项移项合并 $2I$）：

      $$
      \int_0^{\pi} x f(\sin x)\,\mathrm{d}x = \frac{\pi}{2}\int_0^{\pi} f(\sin x)\,\mathrm{d}x
      $$

    * **折半防漏乘 $2$ 铁律**：华里士（点火）公式**只能在 $\left[0, \frac{\pi}{2}\right]$ 上使用**！由 $\sin(\pi - x) = \sin x$ 关于 $x = \frac{\pi}{2}$ 对称，把上限从 $\pi$ 折半到 $\frac{\pi}{2}$ 时，前面**必须乘 $2$**：

      $$
      \int_0^{\pi} \sin^n x\,\mathrm{d}x = 2\int_0^{\frac{\pi}{2}} \sin^n x\,\mathrm{d}x
      $$

    * **点火公式记忆口诀**：从 $\frac{n - 1}{n}$ 起，分子分母每次各减 $2$ 连乘，**偶乘 $\frac{\pi}{2}$，奇乘 $1$**。
    * *例题示范*：

      $$
      \int_0^{\pi} x \sin^3 x\,\mathrm{d}x = \frac{\pi}{2}\int_0^{\pi} \sin^3 x\,\mathrm{d}x = \frac{\pi}{2} \cdot 2\int_0^{\frac{\pi}{2}} \sin^3 x\,\mathrm{d}x = \pi \cdot \left(\frac{2}{3} \cdot 1\right) = \frac{2\pi}{3}
      $$

  * **6. 【高频考点补充 · 含间断点的变限积分可导性速查总表】**：
    * *核心原理*：孤立修改被积函数的一个点，对积分面积影响为 $0$（如 $f(x) = \frac{\sin x}{x}\ (x \neq 0),\ f(0) = 5$，令补洞连续函数 $g(x)$ 在 $0$ 处取 $1$，则 $\Phi(x) = \int_0^x f(t)\,\mathrm{d}t = \int_0^x g(t)\,\mathrm{d}t$，故 $\Phi$ 在 $0$ 处连续且可导，$\Phi'(0) = g(0) = 1$，**绝不是 $5$**！）。

| $f(t)$ 在 $x_0$ 处的状态 | $\Phi(x) = \int_a^x f(t)\,\mathrm{d}t$ 在 $x_0$ 的结论 | $\Phi'(x_0)$ 取值 |
| :--- | :--- | :--- |
| **连续** | 连续且可导 | $\Phi'(x_0) = f(x_0)$ |
| **可去间断点**（$f(x_0^-) = f(x_0^+) = A \neq f(x_0)$） | **连续且可导** | $\Phi'(x_0) = A$（取极限值，**不是** $f(x_0)$） |
| **跳跃间断点**（$f(x_0^-) \neq f(x_0^+)$） | **连续但不可导** | 左导数 $f(x_0^-)$ $\neq$ 右导数 $f(x_0^+)$ |

  * **7. 【高频考点补充 · 变限积分求极限 1 秒符号验算】**：

    $$
    \lim_{x \to 0} \frac{\int_0^x (x - t)\mathrm{e}^{t^2}\,\mathrm{d}t}{x^2} = \lim_{x \to 0} \frac{\int_0^x \mathrm{e}^{t^2}\,\mathrm{d}t}{2x} = \lim_{x \to 0} \frac{\mathrm{e}^{x^2}}{2} = \frac{1}{2}
    $$

    算完立即取极小 $x > 0$ 验算正负号：区间 $[0, x]$ 上 $x - t \ge 0$ 且 $\mathrm{e}^{t^2} > 0$，分子分母全正，极限绝不可能是负数（防止误写成 $-\frac{1}{2}$）。

### 3.2 不定积分基本公式与积分法（⭐⭐⭐）

* **高频易忘积分公式**：

  $$
  \begin{aligned} \int \frac{1}{x^2 + a^2}\,\mathrm{d}x &= \frac{1}{a}\arctan\frac{x}{a} + C, & \int \frac{1}{x^2 - a^2}\,\mathrm{d}x &= \frac{1}{2a}\ln\left|\frac{x - a}{x + a}\right| + C \\ \int \frac{1}{\sqrt{a^2 - x^2}}\,\mathrm{d}x &= \arcsin\frac{x}{a} + C, & \int \frac{1}{\sqrt{x^2 \pm a^2}}\,\mathrm{d}x &= \ln\!\big|x + \sqrt{x^2 \pm a^2}\big| + C \\ \int \tan x\,\mathrm{d}x &= -\ln|\cos x| + C, & \int \sec x\,\mathrm{d}x &= \ln|\sec x + \tan x| + C \\ \int \sec^2 x\,\mathrm{d}x &= \tan x + C, & \int \sec x \tan x\,\mathrm{d}x &= \sec x + C \end{aligned}
  $$

* **四大计算套路**：
  1. **第一类换元（凑微分）**：把 $f(\varphi(x))\varphi'(x)\,\mathrm{d}x$ 凑成 $f(\varphi(x))\,\mathrm{d}\varphi(x)$。
  2. **第二类换元**：含 $\sqrt{a^2 - x^2} \Rightarrow x = a\sin t$；$\sqrt{x^2 + a^2} \Rightarrow x = a\tan t$；$\sqrt{x^2 - a^2} \Rightarrow x = a\sec t$；万能代换 $t = \tan\frac{x}{2}$。
  3. **分部积分**：$\int u\,\mathrm{d}v = uv - \int v\,\mathrm{d}u$。选 $u$ 优先级口诀：**反、对、幂、指、三**（排后面的优先凑进 $\mathrm{d}v$）。
  4. **有理函数积分**：假分式先多项式除法化真分式 $\to$ 分母因式分解 $\to$ 待定系数裂项。
* **避坑/易错点**：不定积分结果**必须加** $+C$；定积分换元时**换元必换限**（且最后不需回代）。

* **🔥【重点难点/易错精讲】分部积分推导、循环移项与定积分防错**：
  * **1. 2 行秒推与本质**：由乘积微分法则 $\mathrm{d}(uv) = v\,\mathrm{d}u + u\,\mathrm{d}v$，移项得 $u\,\mathrm{d}v = \mathrm{d}(uv) - v\,\mathrm{d}u$，两边同时积分即得：

    $$
    \int u\,\mathrm{d}v = uv - \int v\,\mathrm{d}u
    $$

    （本质是“转移求导权”：把难积分的 $u$（如 $\ln x, \arctan x$）丢给微分变成容易算的 $u'\mathrm{d}x$。）
  * **2. 定积分版防漏**：

    $$
    \int_a^b u\,\mathrm{d}v = \big[uv\big]_a^b - \int_a^b v\,\mathrm{d}u
    $$

    （**千万别漏给第一项 $uv$ 代入上下限**。）
  * **3. 循环分部积分示范**（$I = \int \mathrm{e}^x \sin x\,\mathrm{d}x$）：连续两次把 $\mathrm{e}^x$ 凑进 $\mathrm{d}v$：

    $$
    I = \mathrm{e}^x\sin x - \mathrm{e}^x\cos x - I \implies 2I = \mathrm{e}^x(\sin x - \cos x) \implies I = \frac{1}{2}\mathrm{e}^x(\sin x - \cos x) + C
    $$

### 3.3 反常积分与 $\Gamma$ 函数（⭐⭐）

* **核心结论/公式**：
  * **审敛速查（$p$-积分）**：

    $$
    \begin{aligned} \int_a^{+\infty} \frac{1}{x^p}\,\mathrm{d}x\quad (a > 0) &: \quad p > 1\ \text{收敛}, \quad p \le 1\ \text{发散} \\ \int_a^b \frac{1}{(x - a)^p}\,\mathrm{d}x &: \quad p < 1\ \text{收敛}, \quad p \ge 1\ \text{发散} \end{aligned}
    $$

  * **$\Gamma$ 函数**（⭐）：

    $$
    \Gamma(s) = \int_0^{+\infty} x^{s-1}\mathrm{e}^{-x}\,\mathrm{d}x\quad (s > 0), \qquad \Gamma(n + 1) = n!, \qquad \Gamma\!\left(\frac{1}{2}\right) = \sqrt{\pi}
    $$

* **🔥【重点难点/易错精讲】审敛法速算、狄利克雷积分证明与三大雷区**：
  * **1. 审敛法速算**：
    * 直接比较法（$0 \le f \le g$）：**大收小收，小发大发**。
    * 极限比较法：无穷限**抓大头（最高次幂）**，瑕点处用**等价无穷小**，化为 $\frac{1}{x^p}$ 对照 $p$-积分秒判（$p = 1$ 两边全发散）。
  * **2. 狄利克雷积分 $\int_0^{+\infty}\frac{\sin x}{x}\,\mathrm{d}x = \frac{\pi}{2}$ 的收敛性证明（大一拔高题模板）**：
    * 大一上不考求值 $\frac{\pi}{2}$，死记它是“条件收敛（本身收敛但加绝对值发散）”的头号反例。
    * **证收敛两步**：① 在 $x = 1$ 处切开，$\int_0^1 \frac{\sin x}{x}\,\mathrm{d}x$ 在 $x = 0$ 处为可去间断点（极限为 $1$），是普通定积分必收敛；② 对 $\int_1^{+\infty} \frac{\sin x}{x}\,\mathrm{d}x$ 用一次分部积分（凑 $-\mathrm{d}(\cos x)$）：

      $$
      \int_1^{+\infty} \frac{\sin x}{x}\,\mathrm{d}x = \left[-\frac{\cos x}{x}\right]_1^{+\infty} - \int_1^{+\infty} \frac{\cos x}{x^2}\,\mathrm{d}x = \cos 1 - \int_1^{+\infty} \frac{\cos x}{x^2}\,\mathrm{d}x
      $$

      因 $\left|\frac{\cos x}{x^2}\right| \le \frac{1}{x^2}$ 且 $\int_1^{+\infty}\frac{\mathrm{d}x}{x^2}$ 收敛（$p = 2 > 1$），故原积分收敛。
  * **3. 三大高频雷区**：
    1. **奇函数对称区间积分为 $0$** 仅对**收敛**的反常积分成立（如 $\int_{-\infty}^{+\infty} x\,\mathrm{d}x$ 发散，不是 $0$）。
    2. **混合型反常积分**（如 $\int_0^{+\infty}\frac{\arctan x}{x^p(1 + x)}\,\mathrm{d}x$）必须拆成 $\int_0^1 + \int_1^{+\infty}$ 两段**同时收敛**（$x \to 0^+$ 时被积函数 $\sim \frac{x}{x^p} = \frac{1}{x^{p-1}}$ 要求 $p - 1 < 1 \Rightarrow p < 2$；$x \to +\infty$ 时 $\sim \frac{\pi/2}{x^{p+1}}$ 要求 $p + 1 > 1 \Rightarrow p > 0$，联立得 $0 < p < 2$）。
    3. **可去间断点不是瑕点**（如 $\int_0^1 \frac{\sin x}{x}\,\mathrm{d}x$ 是普通定积分）。

  * **4. 【高频考点补充 · 混合型与奇函数反常积分典型例题】**：
    * **混合型必拆两段示例**：判断 $\int_0^{+\infty} \dfrac{\arctan(x^2)}{x^p(1 + x^2)}\,\mathrm{d}x$ 收敛的充要条件：

      $$
      \begin{aligned} &x \to 0^+\text{ 瑕点端}: && \frac{\arctan(x^2)}{x^p(1 + x^2)} \sim \frac{x^2}{x^p} = \frac{1}{x^{p-2}} \implies p - 2 < 1 \implies p < 3 \\ &x \to +\infty\text{ 无穷限端}: && \frac{\arctan(x^2)}{x^p(1 + x^2)} \sim \frac{\frac{\pi}{2}}{x^{p+2}} \implies p + 2 > 1 \implies p > -1 \end{aligned}
      $$

      取交集得 **$-1 < p < 3$**（**考场警觉**：凡 $\int_0^{+\infty}$ 带 $x^p$ 的题答案几乎都是双边开区间 $(a, b)$，只算出单边不等式立刻检查是否漏审另一端！）。
    * **奇函数收敛/发散对照示例**：
      * $\int_{-\infty}^{+\infty} \dfrac{x}{(1 + x^2)^2}\,\mathrm{d}x$：因 $x \to +\infty$ 时被积函数 $\sim \frac{1}{x^3}$（$p = 3 > 1$），**收敛**（值为 $0$）；
      * $\int_{-\infty}^{+\infty} \dfrac{x}{1 + x^2}\,\mathrm{d}x$：因 $\int_0^{+\infty} \frac{x}{1 + x^2}\,\mathrm{d}x = \left[\frac{1}{2}\ln(1 + x^2)\right]_0^{+\infty} = +\infty$，**发散**（绝不能直接说“奇函数对称区间为 $0$”！）。

### 3.4 定积分的几何与物理应用（⭐⭐⭐）

* **核心结论/公式**：
  * **平面面积**：

    $$
    S = \int_a^b |f_1(x) - f_2(x)|\,\mathrm{d}x, \qquad S_{\text{极坐标}} = \frac{1}{2}\int_\alpha^\beta r^2(\theta)\,\mathrm{d}\theta
    $$

  * **旋转体体积**：

    $$
    V_x = \pi \int_a^b y^2\,\mathrm{d}x, \qquad V_y = 2\pi \int_a^b x |y|\,\mathrm{d}x\quad (\text{柱壳法},\ a \ge 0)
    $$

  * **平面曲线弧长**（⭐）：

    $$
    s = \int_a^b \sqrt{1 + (y')^2}\,\mathrm{d}x = \int_\alpha^\beta \sqrt{x'^2(t) + y'^2(t)}\,\mathrm{d}t = \int_\alpha^\beta \sqrt{r^2(\theta) + r'^2(\theta)}\,\mathrm{d}\theta
    $$

  * **物理应用**（⭐）：变力做功 $W = \int_a^b F(x)\,\mathrm{d}x$；水压力 $P = \int_a^b \rho g x \cdot L(x)\,\mathrm{d}x$；抽水做功 $W = \int_a^b \rho g h(x) A(x)\,\mathrm{d}x$。

* **🔥【重点难点/易错精讲】微元法底层推导、柱壳法变形与三大避坑**：
  * **1. 柱壳法推导与绕平移直线 $x = k$ 旋转**：
    把区间 $[x, x + \mathrm{d}x]$ 绕竖直线 $x = k$ 旋转一周，得到一个空心薄圆筒；沿竖线剪开摊平，变成一个长方体薄片：
    * **长（底面周长）** $= 2\pi |x - k|$；**宽（高度）** $= y_{\text{上}}(x) - y_{\text{下}}(x)$；**厚** $= \mathrm{d}x$。
    * 故积分得：

      $$
      V = 2\pi\int_a^b |x - k|\big[y_{\text{上}}(x) - y_{\text{下}}(x)\big]\,\mathrm{d}x
      $$

  * **2. 旋转体侧面积（为何乘 $\mathrm{d}s$ 而不是 $\mathrm{d}x$？）**：
    一小段曲线绕 $x$ 轴转出的是**斜圆台侧面**，摊平后宽是斜边弧微分 $\mathrm{d}s = \sqrt{1 + y'^2}\,\mathrm{d}x$，而非水平宽 $\mathrm{d}x$，故：

    $$
    S_x = 2\pi\int_a^b |y|\sqrt{1 + y'^2}\,\mathrm{d}x
    $$

  * **3. 几何/物理三大避坑**：
    1. **垫片法（两曲线绕 $x$ 轴）**：体积是 $\pi\int_a^b (y_{\text{上}}^2 - y_{\text{下}}^2)\,\mathrm{d}x$（**平方差**，绝非 $(y_{\text{上}} - y_{\text{下}})^2$）。
    2. **参数方程求面积**：$S = \int_{t_1}^{t_2} y(t)x'(t)\,\mathrm{d}t$，下限 $t_1$ 必须严格对应左端点 $x = a$，上限 $t_2$ 对应右端点 $x = b$（哪怕 $t_1 > t_2$ 也不能随意对调）。
    3. **细棒引力**：质点不在细棒延长线上时，严禁直接对标量 $\mathrm{d}F$ 积分，必须先分解为 $\mathrm{d}F_x, \mathrm{d}F_y$ 再分别积分。

  * **4. 【高频考点补充 · 柱壳法半径“右减左”口诀与例题示范】**：
    * 绕竖直线 $x = k$ 旋转时，先画草图标出区域与轴的左右位置，半径 $r = |x - k|$ 永远用“**右减左**”：轴在区域右侧（$k \ge x$）写 $k - x$；轴在区域左侧（$k \le x$）写 $x - k$。
    * *例题示范*：$y = x^2,\ y = 0,\ x = 1$ 绕直线 $x = 2$ 旋转一周（$x \in [0, 1]$ 在 $x = 2$ 左侧，故 $r = 2 - x$）：

      $$
      V = 2\pi\int_0^1 (2 - x)x^2\,\mathrm{d}x = 2\pi\left[\frac{2}{3}x^3 - \frac{1}{4}x^4\right]_0^1 = 2\pi\cdot\frac{5}{12} = \frac{5\pi}{6}
      $$

      *(警示：切忌把半径写成 $2 + x$ 或把减号算成加号而错得 $\frac{11\pi}{6}$！也可对 $y$ 用垫片法 $\pi\int_0^1[(2 - \sqrt{y})^2 - 1^2]\,\mathrm{d}y = \frac{5\pi}{6}$ 交叉验证。)*
