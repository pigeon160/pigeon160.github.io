---
title: "GCD Permutation"
description: "AtCoder ABC230 G 题解：枚举 gcd(i,j) 维度拆解二维互质计数，通过倍数容斥与子序列转换求解。"
pubDate: 2026-11-13
tags: ["OI", "数论"]
category: "algorithm"
math: true
draft: false
---

[**GCD Permutation**](https://atcoder.jp/contests/abc230/tasks/abc230_g)

$\quad$ 这道题我的做法和官方题解有很大的不同，做完题后我去看官方题解，感觉官方题解的做法更加繁琐且复杂度不优，而且也没有给我什么启发，因此这里我就不总结官方题解的做法，只总结自己的做法了。

$\quad$ 这道题实际上是一个要求 $\operatorname{gcd}(i,j) \neq 1$ 和 $\operatorname{gcd}(p_i,p_j) \neq 1$ 的二维计数，因此我们应该考虑枚举其中一维来进行降维。

$\quad$ 选择 $\operatorname{gcd}(i,j)$ 这一维进行拆解，容易想到一个容斥：令 $f_d$ 是满足 $\operatorname{gcd}(i,j)=d$ 且 $\operatorname{gcd}(p_i,p_j) \neq 1$ 的数对个数、 $g_d$ 是满足 $d | \operatorname{gcd}(i,j)$ 且 $\operatorname{gcd}(p_i,p_j) \neq 1$ 的数对个数，则 $f_d$ 可以通过 $g_d$ 以调和级数 $n \ln n$ 的复杂度容斥得到，接下来我们考虑快速的求得 $g_d$ 。

$\quad$ 对于每个 $d$ , 我们可以手动抽出 $d|i$ 的数组成一个新的数列 $a$ ，接下来我们要针对这个数列求：

$$
\begin{aligned}
g_d&=\sum_{1\le i < j \le n} [\operatorname{gcd}(a_i,a_j) \neq 1] \\
&=\frac{n(n-1)}2 - \sum_{1\le i < j \le n} [\operatorname{gcd}(a_i,a_j) = 1] \\
&=\frac{n(n-1)}2 - \sum_{1\le i < j \le n}\sum_{d|\operatorname{gcd}(a_i,a_j)}\mu(d) \\
\end{aligned}
$$

$\quad$ 推到这一步，很容易想到把 $d$ 分离到前面，那么令 $cnt_d$ 是数列 ${a_n}$ 中可以被 $d$ 整除的数的个数，那么：

$$
\begin{aligned}
g_d&=\frac{n(n-1)}2 - \sum_{1\le i < j \le n}\sum_{d|\operatorname{gcd}(a_i,a_j)}\mu(d) \\
&=\frac{n(n-1)}2 - \sum_{d=1}^n \frac{cnt_d(cnt_d-1)}{2}\mu(d)
\end{aligned}
$$

$\quad$ 虽然看起来 $d$ 会枚举到 $n$ ，但实际上 $d$ 只需要枚举数列中每一个数的因数就可以了，考虑到从1到 $n$ 的因数个数加起来是近似于调和级数 $n \ln n$ 的，因此我们断定以这样的方法算每个 $g_i$ 需要枚举的总因数个数也不会太多（实际上可以证明最坏情况下是 $n \ln^3 n$ 级别的），因此我们就可以直接暴力统计 $cnt_d$ 并计算上面推出来的式子然后容斥得到 $f_i$ 就行了，最后的答案是：

$$
ans=\sum_{i=2}^n f_i
$$

$\quad$ 这道题没有涉及比较难的数论算法（甚至连莫反都没有），但是每一层的推导都环环相扣，如果一步一步推过来就会很爽，总之是非常值得一做的好题👍
