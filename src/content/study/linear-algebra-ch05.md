---
title: "第 5 章：特征值与特征向量"
description: "《线性代数与空间解析几何（第 5 版）》第 5 章核心知识点：特征值与特征向量、相似对角化充要条件、施密特正交化与实对称矩阵正交对角化。"
course: "线性代数"
term: "大一上"
chapter: 5
pubDate: 2026-12-31
tags: ["线性代数", "空间解析几何", "大一上"]
math: true
draft: false
---
> **使用说明**：本文对应《线性代数与空间解析几何（第 5 版）》（黄廷祝、成孝予编著）**第 5 章**核心知识点整理，涵盖特征值与特征向量、矩阵的相似对角化、施密特正交化与实对称矩阵的正交对角化，适合期末复习速查与系统巩固。考频标注：⭐⭐⭐高频必考 / ⭐⭐常规考点 / ⭐冷门了解。

---

## 5.1 特征值与特征向量（⭐⭐⭐）

* **核心结论/公式**：
  * 定义：$A\alpha = \lambda\alpha$（$\alpha \neq \mathbf{0}$）；特征方程 $|\lambda E - A| = 0$。
  * **两大黄金性质（填空选择秒杀）**：
    1. $\sum_{i=1}^n \lambda_i = \mathrm{tr}(A) = \sum_{i=1}^n a_{ii}$（迹等于特征值之和）。
    2. $\prod_{i=1}^n \lambda_i = |A|$（行列式等于特征值之积）。
  * **衍生矩阵特征值**：若 $A$ 的特征值为 $\lambda$，则 $f(A)$ 为 $f(\lambda)$，$A^{-1}$ 为 $\lambda^{-1}$，$A^*$ 为 $\frac{|A|}{\lambda}$，$A^T$ 与 $A$ 相同。
  * 不同特征值对应的特征向量**线性无关**。

* **🔥【重点难点/易错精讲】**
  * **1. 几何直觉与防坑铁律**：
    * 方阵 $A$ 是对空间施加的一次线性变换，绝大多数向量被作用后方向会变，唯有**特征向量**方向保持不变（或反向），长度只伸缩了 $\lambda$ 倍（**特征值**）。
    * **防坑铁律**：特征向量**必须非零**（$\alpha \neq \mathbf{0}$），但特征值 $\lambda$ **可以是 $0$**（事实上，$\lambda = 0$ 是特征值 $\iff \det A = 0 \iff A$ 不可逆）。
  * **2. 一个矩阵到底有几个特征值和特征向量？**
    * **特征值**：特征方程是一元 $n$ 次方程，**复数范围内算重根恰好 $n$ 个**（不算重复可能少于 $n$ 个）；普通实矩阵可能有虚根，但**实对称矩阵特征值必全为实数**。
    * **特征向量**：**按总数算无穷多个**（非零数乘 $k\alpha$ 全都是）；**按线性无关个数（基础解系）算至少 $1$ 个、最多 $n$ 个**（每个 $k$ 重根贡献 $s = n - R(\lambda_i I - A)$ 个，满足 $1 \le s \le k$）。
  * **3. 深度拆解：解 $(\lambda_i I - A)X = 0$ 求特征向量（4 步实操 + 3 大避坑点）**：
    * **底层逻辑**：$A\alpha = \lambda_i\alpha \iff (\lambda_i I - A)\alpha = 0$，即求该齐次方程组的全部非零解；解空间叫**特征子空间** $V_{\lambda_i}$，维数 $s = n - R(\lambda_i I - A)$。
    * **4 步实操（教材 p. 154 例 4）**：已知 $A = \begin{pmatrix} 1 & -2 & 2 \\ -2 & -2 & 4 \\ 2 & 4 & -2 \end{pmatrix}$，$\lambda_1 = 2$（2 重根），$\lambda_2 = -7$（单根）。
      1. **写 $\lambda_i I - A$**：主对角线用 $\lambda_i - a_{ii}$，其余位置全变号（嫌负号多也可解 $(A-\lambda_i I)X=0$）。代入 $\lambda_1=2$ 得 $2I-A = \begin{pmatrix} 1 & 2 & -2 \\ 2 & 4 & -4 \\ -2 & -4 & 4 \end{pmatrix}$。
      2. **初等行变换化简化行阶梯形**：化为 $\begin{pmatrix} 1 & 2 & -2 \\ 0 & 0 & 0 \\ 0 & 0 & 0 \end{pmatrix}$，秩 $R=1$，基础解系含 $3-1=2$ 个向量。
      3. **写同解方程组、赋单位值读基础解系**：$x_1 = -2x_2 + 2x_3$，令 $(x_2,x_3)^T=(1,0)^T$ 和 $(0,1)^T$ 得 $\alpha_1=(-2,1,0)^T,\ \alpha_2=(2,0,1)^T$（单根 $\lambda_2=-7$ 得 $x_1=-\frac{1}{2}x_3, x_2=-x_3$，可令 $x_3=-2$ 取整向量 $\alpha_3=(1,2,-2)^T$）。
      4. **规范结论**：属于 $\lambda_1=2$ 的全部特征向量为 $k_1\alpha_1 + k_2\alpha_2$（**务必注明 $k_1, k_2$ 不全为零**，否则包含零向量会扣分）。
    * **考场 3 大避坑点**：
      * **坑 1（未知量在方程组中“彻底消失”，教材 p. 155 例 5）**：化简后得 $\begin{cases} 3x_1-x_2=0 \\ 4x_1-x_2=0 \\ -x_1=0 \end{cases}$，没出现 $x_3$！千万别以为 $x_3=0$——没出现说明 $x_3$ 系数全为 $0$，不受约束，**正是自由未知量**！由前式得 $x_1=x_2=0$，令 $x_3=1$ 得 $\alpha_1=(0,0,1)^T$。
      * **坑 2（2 重根未必算出 2 个线性无关特征向量）**：一切以 $n - R(\lambda_i I - A)$ 为准，不能想当然。
      * **坑 3（3 秒心算验算）**：拿算出的 $\alpha$ 心算一遍 $A\alpha$，看是否恰好等于 $\lambda_i\alpha$。
  * **4. 【高频考点补充】伴随矩阵 $A^*$ 的特征值（含 $A$ 不可逆的终极通杀版）**：
    * **常规必背版（$A$ 可逆）**：特征值为 $\dfrac{\det A}{\lambda_1}, \dots, \dfrac{\det A}{\lambda_n}$，且**特征向量 $\alpha$ 完全不变**（两行秒推：$A\alpha=\lambda\alpha$ 左乘 $A^*$ 得 $(\det A)\alpha = \lambda A^*\alpha$）。
    * **终极防坑通杀版（无论 $A$ 可不可逆都成立，防 $\frac{0}{0}$ 坑）**：因 $\det A = \lambda_1\lambda_2\cdots\lambda_n$，**把 $\lambda_i$ 自己抠掉，剩下 $n-1$ 个特征值全部乘起来**：

      $$
      \mu_i = \prod_{j \neq i} \lambda_j \qquad (i = 1, 2, \dots, n)
      $$

      * *不可逆验坑*：3 阶阵特征值为 $0, 2, 3$（单零根，$R(A)=n-1$）$\implies A^*$ 特征值为 **$6, 0, 0$**；特征值为 $0, 0, 3$（两个及以上零根）$\implies A^*$ 特征值**全为 $0$**。

## 5.2 矩阵的相似对角化（⭐⭐⭐）

* **核心结论/公式**：
  * 相似定义：$P^{-1}AP = B$（记 $A \sim B$）。
  * **相似不变量**：$A \sim B \implies$ 秩、行列式、迹、特征多项式、特征值**全相同**。
  * **可对角化充要条件**：$n$ 阶矩阵 $A$ 可相似对角化 $\iff A$ 有 $n$ 个线性无关的特征向量 $\iff$ 对每个 $k_i$ 重特征值 $\lambda_i$，均有 $n - R(\lambda_i E - A) = k_i$。
  * 充分条件：$A$ 有 $n$ 个互不相同的特征值 $\implies$ 必可对角化。
* **真题考法与解题套路**：求可逆阵 $P$ 使 $P^{-1}AP = \Lambda$ $\to$ ①求特征值 $\lambda_i$；②解 $(\lambda_i E - A)x = 0$ 得基础解系；③按顺序拼成 $P = (\alpha_1, \dots, \alpha_n)$，$\Lambda = \operatorname{diag}(\lambda_1, \dots, \lambda_n)$（列与对角元必须一一对应）。

* **🔥【重点难点/易错精讲】**
  * **1. 彻底搞懂 $k$（代数重数）到底是什么？**
    * $k$（即 $k_1, \dots, k_m$）就是特征方程 $\det(\lambda I - A) = 0$ 因式分解后，**每个特征值对应括号的次数**（即该根重复出现了几次）。
    * *例子*：$(\lambda - 1)^2(\lambda - 10) = 0$ 中，$\lambda_1=1$ 是 2 重根（$k_1=2$），$\lambda_2=10$ 是单根（$k_2=1$）；6 阶阵 $(\lambda-2)^3(\lambda+5)^2(\lambda-7)=0$ 中 $k_1=3, k_2=2, k_3=1$。所有重数之和恒等于阶数 $n$（$\sum k_i = n$）。
  * **2. 两个充要条件的“为什么”完整逻辑链**：
    1. **为什么“可对角化 $\iff A$ 有 $n$ 个线性无关特征向量”？**
       把 $P^{-1}AP = \Lambda$ 左乘 $P$ 得 $AP = P\Lambda$，按列拆开 $P=(\alpha_1,\dots,\alpha_n)$ 展开即得 $A\alpha_1=\lambda_1\alpha_1, \dots, A\alpha_n=\lambda_n\alpha_n$；而 $P$ 可逆 $\iff P$ 的 $n$ 个列向量线性无关（自动保证 $\alpha_i \neq 0$）。
    2. **为什么等价于“对每个 $k_i$ 重特征值都满足 $n - R(\lambda_i I - A) = k_i$”？**
       把 $k_i$ 看作特征值 $\lambda_i$ 的“**名额上限**”。它实际贡献的线性无关特征向量个数 $s_i = n - R(\lambda_i I - A)$ 满足 $1 \le s_i \le k_i$，且不同特征值的特征向量合在一起仍线性无关。总个数 $\sum s_i \le \sum k_i = n$，要想刚好凑满 $n$ 个，**绝不能有任何一个特征值缺斤少两**，必须全部拉满 $s_i = k_i$！*(单根 $k_i=1$ 被 $1 \le s_i \le 1$ 夹死必拉满，所以做题**只需检查重根**！)*
  * **3. 核心辨析：一个 $k$ 重根一定对应 $k$ 个线性无关的 $\alpha$ 吗？**
    * **普通方阵：不一定！** 只保证 $1 \le s \le k$。*最简反例*：$A = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}$，特征方程 $(\lambda-1)^2=0$，$\lambda=1$ 是 **2 重根**，但解 $(I-A)X=0$ 只算出 **1 个**基础解系 $\alpha = (1,0)^T$，凑不够 2 个，故不可对角化。
    * **实对称矩阵（或已知可对角化的矩阵）：一定是！** 每个 $k$ 重根稳稳对应 $k$ 个线性无关特征向量。
  * **4. 防坑提醒（相似与特征值的关系）**：
    * 一般矩阵“特征值相同”只是相似的**必要条件**而非充分条件；但**两个实对称矩阵相似 $\iff$ 它们有相同的特征值**（教材 p. 175 例 2）。
  * **5. 相似对角化两大终极用途（期末大题高频）**：
    1. **求矩阵高次幂 $A^n$**：$A = P\Lambda P^{-1} \implies A^n = P\Lambda^n P^{-1} = P\operatorname{diag}(\lambda_1^n, \dots, \lambda_n^n)P^{-1}$（如教材 p. 178 马尔可夫人口转移矩阵求第 $n$ 年稳态分布）。
    2. **已知特征值与特征向量反求原矩阵 $A$**：拼出 $P, \Lambda$ 算 $A = P\Lambda P^{-1}$（实对称阵用正交阵 $C$ 直接算 $A = C\Lambda C^T$，连求逆都省了）。

## 5.3 正交性与实对称矩阵的对角化（⭐⭐⭐压轴必考）

* **核心结论/公式**：
  * **施密特正交化**（再单位化 $e_i = \frac{\beta_i}{\|\beta_i\|}$）：

    $$
    \beta_1 = \alpha_1, \quad \beta_2 = \alpha_2 - \frac{(\alpha_2, \beta_1)}{(\beta_1, \beta_1)}\beta_1, \quad \beta_3 = \alpha_3 - \frac{(\alpha_3, \beta_1)}{(\beta_1, \beta_1)}\beta_1 - \frac{(\alpha_3, \beta_2)}{(\beta_2, \beta_2)}\beta_2
    $$

  * **正交矩阵 $Q$**：$Q^T Q = E \iff Q^{-1} = Q^T \iff Q$ 的列（行）向量组是标准正交基；$|Q| = \pm 1$。
  * **实对称矩阵（$A^T = A$）的三大神级性质**：
    1. 特征值全为**实数**。
    2. 不同特征值对应的特征向量**必正交**。
    3. **必可用正交矩阵相似对角化**：$Q^T A Q = Q^{-1} A Q = \Lambda$。
* **真题考法与解题套路**：求正交阵 $Q$ 使 $Q^T A Q = \Lambda$ $\to$ ①求特征值；②求特征向量；③**仅对重特征值对应的特征向量做施密特正交化**；④全部单位化拼成 $Q$。

* **🔥【重点难点/易错精讲】**
  * **1. 符号确认、正交化提速技巧与正交矩阵性质**：
    * **圆括号 $(\beta, \alpha_j)$ 就是内积**（即 $\beta^T\alpha_j = \sum b_i a_i$）。在**标准正交基**下，把 $\beta = \sum x_i\alpha_i$ 两边与 $\alpha_j$ 做内积，因 $(\alpha_i, \alpha_j)=0\ (i\neq j)$ 且 $(\alpha_j, \alpha_j)=1$，直接秒出坐标 $x_j = (\beta, \alpha_j)$。
    * **施密特正交化去分母提速**：若算出 $\beta_2$ 带分数（如 $\frac{1}{3}(-1,2,-1)^T$），可直接去掉系数 $\frac{1}{3}$ 取整数向量 $(-1,2,-1)^T$ 代入下一步算 $\beta_3$，完全不影响正交性与最终单位化结果。
    * **正交矩阵四大核心性质**：①$A^{-1}=A^T$（只需验 $A^TA=I$ 或 $AA^T=I$ 之一）；②$\det A = \pm 1$；③正交矩阵乘积仍为正交矩阵；④行/列向量组为标准正交向量组（既要两两正交又要长度为 $1$，缺一不可）。
  * **2. 实对称矩阵三大定理的完整详细证明（定理 1、2 为期末高频证明原题）**：
    1. **定理 1（实对称矩阵的特征值都是实数）**：
       设 $A\alpha = \lambda\alpha$（$\alpha \neq \mathbf{0}$）。两边取共轭得 $\overline{A}\,\overline{\alpha} = \bar{\lambda}\overline{\alpha}$；因 $A$ 为实对称阵（$\overline{A}=A=A^T$），改写为 $A^T\overline{\alpha} = \bar{\lambda}\overline{\alpha}$；两边取转置得 $\overline{\alpha}^T A = \bar{\lambda}\overline{\alpha}^T$；右乘 $\alpha$ 并代入 $A\alpha=\lambda\alpha$ 得 $\lambda\overline{\alpha}^T\alpha = \bar{\lambda}\overline{\alpha}^T\alpha \implies (\lambda - \bar{\lambda})\overline{\alpha}^T\alpha = 0$。因 $\alpha \neq \mathbf{0}$，$\overline{\alpha}^T\alpha = \sum_{i=1}^n |a_i|^2 > 0$，故 $\lambda = \bar{\lambda}$，为实数。
    2. **定理 2（对应于不同特征值的特征向量彼此正交）**：
       设 $A\alpha_1 = \lambda_1\alpha_1,\ A\alpha_2 = \lambda_2\alpha_2$（$\lambda_1 \neq \lambda_2$）。对第一式转置并利用 $A^T=A$ 得 $\alpha_1^T A = \lambda_1\alpha_1^T$；右乘 $\alpha_2$ 得 $\lambda_1\alpha_1^T\alpha_2 = \alpha_1^T A\alpha_2 = \lambda_2\alpha_1^T\alpha_2 \implies (\lambda_1-\lambda_2)\alpha_1^T\alpha_2 = 0$。因 $\lambda_1 \neq \lambda_2$，故 $\alpha_1^T\alpha_2 = 0$，即正交。
    3. **定理 3（必存在正交矩阵 $C$ 使 $C^T AC = C^{-1}AC = \Lambda$——数学归纳法证明）**：
       * $n=1$ 显然成立；假设 $n-1$ 阶成立。
       * 对 $n$ 阶实对称阵 $A$，由定理 1 取实特征值 $\lambda_1$ 及对应单位实特征向量 $\gamma_1$，扩充为 $\mathbf{R}^n$ 的标准正交基 $\gamma_1, \gamma_2, \dots, \gamma_n$，拼成正交阵 $Q_1 = (\gamma_1, \dots, \gamma_n)$。
       * 算 $Q_1^T A Q_1$ 第一列为 $Q_1^T(\lambda_1\gamma_1) = (\lambda_1, 0, \dots, 0)^T$；又因 $(Q_1^T A Q_1)^T = Q_1^T A Q_1$ 对称，故第一行右边也全为 $0$，得 $Q_1^T A Q_1 = \begin{pmatrix} \lambda_1 & 0 \\ 0 & A_1 \end{pmatrix}$（$A_1$ 为 $n-1$ 阶实对称阵）。
       * 由归纳假设存在 $n-1$ 阶正交阵 $Q_2$ 使 $Q_2^T A_1 Q_2 = \operatorname{diag}(\lambda_2, \dots, \lambda_n)$。令 $P = \begin{pmatrix} 1 & 0 \\ 0 & Q_2 \end{pmatrix}$ 及 $C = Q_1 P$，则 $C$ 为正交矩阵且 $C^T A C = \operatorname{diag}(\lambda_1, \lambda_2, \dots, \lambda_n)$。
  * **3. 典型例题示范：实对称矩阵正交对角化（教材 p. 174 例 1）**：
    * 设 $A = \begin{pmatrix} 2 & 2 & -2 \\ 2 & 5 & -4 \\ -2 & -4 & 5 \end{pmatrix}$，求正交矩阵 $C$ 使 $C^{-1}AC$ 为对角矩阵。
    * **解**：
      1. **求特征值**：$\det(\lambda I - A) = (\lambda - 1)^2(\lambda - 10) = 0 \implies \lambda_1 = 1$（2 重），$\lambda_2 = 10$（验迹：$2+5+5=12=1+1+10$）。
      2. **重根 $\lambda_1=1$（基础解系 $\to$ 施密特正交化 $\to$ 单位化）**：解 $(I-A)X=0$ 得 $\alpha_1=(-2,1,0)^T,\ \alpha_2=(2,0,1)^T$。正交化：

         $$
         \beta_1 = \alpha_1 = (-2, 1, 0)^T, \qquad \beta_2 = \alpha_2 - \frac{(\alpha_2, \beta_1)}{(\beta_1, \beta_1)}\beta_1 = (2, 0, 1)^T - \frac{-4}{5}(-2, 1, 0)^T = \frac{1}{5}(2, 4, 5)^T
         $$

         单位化得 $\gamma_1 = \left(-\frac{2}{\sqrt{5}}, \frac{1}{\sqrt{5}}, 0\right)^T,\ \gamma_2 = \left(\frac{2}{3\sqrt{5}}, \frac{4}{3\sqrt{5}}, \frac{5}{3\sqrt{5}}\right)^T$。
      3. **单根 $\lambda_2=10$（直接单位化，无需跨特征值正交化）**：解 $(10I-A)X=0$ 得 $\alpha_3=(1,2,-2)^T$，单位化得 $\gamma_3 = \left(\frac{1}{3}, \frac{2}{3}, -\frac{2}{3}\right)^T$。
      4. **按列拼装**：$C = (\gamma_1, \gamma_2, \gamma_3)$，满足 $C^T AC = C^{-1}AC = \operatorname{diag}(1, 1, 10)$。
  * **4. 正交矩阵两大高频证明母题（教材习题 5.3）**：
    * **对称正交阵（习题 5.3 第 9 题）**：$\alpha^T\alpha = 1 \implies H = I - 2\alpha\alpha^T$ 满足 $H^T = H$，且 $H^T H = H^2 = I - 4\alpha\alpha^T + 4\alpha(\alpha^T\alpha)\alpha^T = I$。
    * **奇数阶 $\det A = 1$ 正交阵必有特征值 $1$（习题 5.3 第 11 题）**：

      $$
      \det(I - A) = \det(A^T A - A) = \det(A^T - I)\det A = \det\bigl((A - I)^T\bigr) = \det(A - I) = (-1)^n \det(I - A)
      $$

      因 $n$ 为奇数得 $\det(I - A) = -\det(I - A) \implies \det(I - A) = 0$。
