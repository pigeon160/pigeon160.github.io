---
title: "第 3 章：几何空间"
description: "《线性代数与空间解析几何（第 5 版）》第 3 章核心知识点：向量内积/外积/混合积、平面与空间直线方程、夹角与距离、平面束与投影直线。"
course: "线性代数"
term: "大一上"
chapter: 3
pubDate: 2026-12-31
tags: ["线性代数", "空间解析几何", "大一上"]
math: true
draft: false
---
> **使用说明**：本文对应《线性代数与空间解析几何（第 5 版）》（黄廷祝、成孝予编著）**第 3 章**核心知识点整理，涵盖空间向量的内积/外积/混合积、平面方程、空间直线方程与位置关系，适合期末复习速查与系统巩固。考频标注：⭐⭐⭐高频必考 / ⭐⭐常规考点 / ⭐冷门了解。

---

## 3.1 向量的内积、外积与混合积（⭐⭐⭐）

* **核心结论/公式**（设 $\mathbf{a} = (a_1, a_2, a_3), \mathbf{b} = (b_1, b_2, b_3)$）：
  * **内积（点乘）**：$\mathbf{a}\cdot\mathbf{b} = \|\mathbf{a}\|\|\mathbf{b}\|\cos\theta = a_1b_1 + a_2b_2 + a_3b_3$。垂直 $\iff \mathbf{a}\cdot\mathbf{b} = 0$。
  * **外积（叉乘）**（几何意义：$\|\mathbf{a}\times\mathbf{b}\|$ 为平行四边形面积，方向垂直于 $\mathbf{a}, \mathbf{b}$；平行 $\iff \mathbf{a}\times\mathbf{b} = \mathbf{0}$）：

    $$
    \mathbf{a}\times\mathbf{b} = \begin{vmatrix} \mathbf{i} & \mathbf{j} & \mathbf{k} \\ a_1 & a_2 & a_3 \\ b_1 & b_2 & b_3 \end{vmatrix}
    $$

  * **混合积**（共面 $\iff [\mathbf{a}\mathbf{b}\mathbf{c}] = 0$；平行六面体体积 $V = |[\mathbf{a}\mathbf{b}\mathbf{c}]|$）：

    $$
    [\mathbf{a}\mathbf{b}\mathbf{c}] = (\mathbf{a}\times\mathbf{b})\cdot\mathbf{c} = \begin{vmatrix} a_1 & a_2 & a_3 \\ b_1 & b_2 & b_3 \\ c_1 & c_2 & c_3 \end{vmatrix}
    $$

* **🔥【重点难点/易错精讲】**
  * **1. 外积（结果是向量）的防粗心细节与运算律**：
    * **展开防错与 3 秒验算**：按第 1 行展开时，中间 $\mathbf{j}$ 分量前面**一定带负号**（因为 $(-1)^{1+2} = -1$）。算完结果向量 $\mathbf{c} = \mathbf{a}\times\mathbf{b}$ 后，顺手心算 $\mathbf{c}\cdot\mathbf{a}$ 和 $\mathbf{c}\cdot\mathbf{b}$，**两个点积都等于 $0$ 才说明 100% 没算错**！
    * **两条反直觉运算律**：①**反交换律** $\mathbf{b}\times\mathbf{a} = -(\mathbf{a}\times\mathbf{b})$（对调顺序必变号）；②**自叉为零** $\mathbf{a}\times\mathbf{a} = \mathbf{0}$。分配律照常成立，题目不给坐标只给模长和夹角时，直接像多项式一样展开化简（如 $(\mathbf{a}-2\mathbf{b})\times(3\mathbf{a}+2\mathbf{b}) = 2(\mathbf{a}\times\mathbf{b}) - 6(\mathbf{b}\times\mathbf{a}) = 8(\mathbf{a}\times\mathbf{b})$）。
    * **面积变形公式**：三角形面积 $= \frac{1}{2}\|\mathbf{a}\times\mathbf{b}\|$；若题目给的是平行四边形两条**对角线**向量 $\mathbf{c}, \mathbf{d}$，面积公式同样带 $\frac{1}{2}$：$S = \frac{1}{2}\|\mathbf{c}\times\mathbf{d}\|$。
  * **2. 混合积（结果是实数）的轮换性与体积系数**：
    * **轮换不变性**：$[\mathbf{a}\ \mathbf{b}\ \mathbf{c}] = [\mathbf{b}\ \mathbf{c}\ \mathbf{a}] = [\mathbf{c}\ \mathbf{a}\ \mathbf{b}]$（相当于行列式换两次行，值不变；但只对调任意两个向量就会变号）。
    * **四面体（三棱锥）$ABCD$ 体积（必背系数 $\frac{1}{6}$）**：底面三角形面积是平行四边形的 $\frac{1}{2}$，棱锥体积再乘 $\frac{1}{3}$，合计 $\frac{1}{6}$：

      $$
      V_{ABCD} = \frac{1}{6}\left|[\overrightarrow{AB}\ \overrightarrow{AC}\ \overrightarrow{AD}]\right|
      $$

## 3.2 平面与空间直线（⭐⭐⭐必考计算）

* **核心结论/公式**：
  * **平面方程**：
    * 点法式：$A(x-x_0) + B(y-y_0) + C(z-z_0) = 0$，法向量 $\mathbf{n} = (A, B, C)$。
    * 一般式：$Ax + By + Cz + D = 0$；截距式：$\frac{x}{a} + \frac{y}{b} + \frac{z}{c} = 1$。
    * 点 $P_0(x_0, y_0, z_0)$ 到平面距离：

      $$
      d = \frac{|Ax_0 + By_0 + Cz_0 + D|}{\sqrt{A^2 + B^2 + C^2}}
      $$

  * **空间直线方程**：
    * 点向式（对称式）：$\frac{x-x_0}{m} = \frac{y-y_0}{n} = \frac{z-z_0}{p}$，方向向量 $\mathbf{s} = (m, n, p)$。
    * 参数式：$x = x_0+mt, y = y_0+nt, z = z_0+pt$。
    * 一般式（两平面交线）：方向向量 $\mathbf{s} = \mathbf{n}_1 \times \mathbf{n}_2$。
  * **位置关系与夹角**：
    * 两平面夹角 / 两直线夹角 / **线面夹角（注意是 $\sin$）**：

      $$
      \cos\theta_{\text{面面}} = \frac{|\mathbf{n}_1\cdot\mathbf{n}_2|}{\|\mathbf{n}_1\|\|\mathbf{n}_2\|}, \qquad \cos\theta_{\text{线线}} = \frac{|\mathbf{s}_1\cdot\mathbf{s}_2|}{\|\mathbf{s}_1\|\|\mathbf{s}_2\|}, \qquad \sin\theta_{\text{线面}} = \frac{|\mathbf{n}\cdot\mathbf{s}|}{\|\mathbf{n}\|\|\mathbf{s}\|}
      $$

    * 点 $P_0$ 到直线 $l$（过 $M_0$，方向 $\mathbf{s}$）的距离：

      $$
      d = \frac{\|\overrightarrow{M_0 P_0} \times \mathbf{s}\|}{\|\mathbf{s}\|}
      $$

    * **平面束方程**：过直线 $\begin{cases} \pi_1 = 0 \\ \pi_2 = 0 \end{cases}$ 的平面束为 $\pi_1 + \lambda \pi_2 = 0$（求投影直线/过直线平面神器）。
* **避坑/易错点**：线面夹角用 $\sin\theta$，线线、面面夹角用 $\cos\theta$；使用平面束方程时，需单独验证被遗漏的 $\pi_2 = 0$ 是否满足题意。

* **🔥【重点难点/易错精讲】**
  * **1. 平面缺项速认口诀与构面**：
    * **缺谁平行谁**（如缺 $x$ 平行 $x$ 轴，缺 $x,y$ 平行 $Oxy$ 面）；**缺常数项 $D=0$ 过原点**；三维空间里**任何三元一次方程（哪怕缺字母）都代表平面**，绝不是直线。
    * **三点定平面**：已知不共线三点 $M_1, M_2, M_3$，直接叉乘 $\mathbf{n} = \overrightarrow{M_1M_2}\times\overrightarrow{M_1M_3}$，配点 $M_1$ 写点法式即可。
  * **2. 直线一般式化点向式通法**：
    * ①**找定点**：随便令 $z=0$（若无解换 $x=0$ 或 $y=0$）解二元一次方程组得一点 $M_0$；②**求方向向量**：$\mathbf{s} = \mathbf{n}_1\times\mathbf{n}_2$；③**写点向式**（允许分母为 $0$，表示对应分子为 $0$，如 $\frac{x-1}{0}$ 表示 $x=1$）。
  * **3. 线面关系反转与异面直线距离**：
    * 因为平面法向量 $\mathbf{n}$ 垂直于平面，所以线面关系与直觉全反着来：**线面平行 $\iff \mathbf{s}\cdot\mathbf{n} = 0$**（且直线上一点不在面内）；**线面垂直 $\iff \mathbf{s}\parallel\mathbf{n}$**；线面夹角用 $\sin\theta$。
    * 两直线不平行（$\mathbf{s}_1\nparallel\mathbf{s}_2$）时，算混合积 $[\mathbf{s}_1\ \mathbf{s}_2\ \overrightarrow{M_1M_2}]$：$=0$ **相交**，$\neq 0$ **异面**。
    * **两异面直线距离**（几何本质是平行六面体的“体积 $\div$ 底面积”）：

      $$
      d = \frac{\left|[\mathbf{s}_1\ \mathbf{s}_2\ \overrightarrow{M_1M_2}]\right|}{\|\mathbf{s}_1\times\mathbf{s}_2\|}
      $$

  * **4. 距离公式里的点 $M_0$（及 $M_1, M_2$）可以随便选吗？**
    * **是的，可以是直线上的任意一点！** 几何上平行四边形“等底等高”，换点不改变高（距离）；代数上换点多出的位移 $t\mathbf{s}$ 满足 $(t\mathbf{s})\times\mathbf{s} = \mathbf{0}$，会被外积直接消掉。给点向式直接抄现成点；给一般式令 $z=0$ 凑最简整数点即可。
  * **5. 招式一：参数方程一键求交点 / 垂足 / 对称点**：
    * 求点 $P$ 在平面 $\pi$ 上的垂足 $H$ 与对称点 $P'$：过 $P$ 作垂线（方向向量直接取平面法向量 $\mathbf{n}$），写出参数式 $x=x_0+At, y=y_0+Bt, z=z_0+Ct$ 代入平面方程解出唯一 $t$。**代 $t$ 得垂足 $H$，代 $2t$ 得对称点 $P'$**！
  * **6. 招式二：求投影直线 $l'$ 的完整套路（几何画面 + 两种情形 + 数值例题）**：
    * **几何画面**：想象正上方灯光垂直照过空中细杆 $l$ 落到桌面 $\pi$ 上，这片竖直光幕就是**过 $l$ 且垂直于 $\pi$ 的投影平面 $\pi'$**；光幕与桌面的接缝（$\pi'$ 与 $\pi$ 的交线）就是投影直线 $l'$。
    * **情形 A（给一般式直线 $l$，用平面束秒杀）**：
      1. 设过 $l$ 的平面束 $\pi': \pi_1 + \lambda\pi_2 = 0$（像沿书脊 $l$ 翻页，凡 $l$ 上点均使两括号同时为 $0$，恒过 $l$）；
      2. 合并 $x, y, z$ 系数读出法向量 $\mathbf{n}'$，令 $\mathbf{n}'\cdot\mathbf{n} = 0$ 解一元一次方程得 $\lambda$；
      3. 代回得 $\pi'$，与 $\pi$ 联立成方程组即得 $l'$。
      * *例*：求 $l: \begin{cases} x+y-z-1=0 \\ x-y+z+1=0 \end{cases}$ 在 $\pi: x+y+z=0$ 上的投影。设 $(1+\lambda)x+(1-\lambda)y+(\lambda-1)z+(\lambda-1)=0$，由 $\mathbf{n}'\cdot(1,1,1)=0 \implies \lambda+1=0 \implies \lambda=-1$，代回得 $\pi': y-z-1=0$，联立得：

        $$
        l': \begin{cases} y - z - 1 = 0 \\ x + y + z = 0 \end{cases}
        $$

      * *特判*：若解 $\lambda$ 时出现“$0\cdot\lambda + \text{非零常数}=0$（无解）”，说明被漏掉的 $\pi_2$ 本身就垂直 $\pi$，直接取 $\pi'=\pi_2$；若出现“$0\cdot\lambda=0$（恒成立）”，说明 $l\perp\pi$，投影缩成一个点。
    * **情形 B（给点向式直线 $l$，不用转一般式）**：光幕 $\pi'$ 同时平行于 $\mathbf{s}$ 和 $\mathbf{n}$，直接叉乘 $\mathbf{n}' = \mathbf{s}\times\mathbf{n}$，配直线上定点 $M_0$ 写点法式得 $\pi'$，再与 $\pi$ 联立即可。
