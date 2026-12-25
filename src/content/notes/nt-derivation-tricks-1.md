---
title: "数论推柿子套路其一"
description: "数论推柿子常用套路之一：枚举 gcd 与欧拉函数化简求和，按质因数独立贡献写出乘积闭式。"
pubDate: 2026-11-10
tags: ["OI", "数论"]
category: "algorithm"
math: true
draft: false
---

### 求 $\sum_{i=1}^n \gcd(i,n)$

$$
\begin{aligned}
& \phantom{=} \sum_{i=1}^{n} \gcd(i, n) \\
&= \sum_{i=1}^{n} \sum_{d \mid n} d[\gcd(i, n) = d] = \sum_{d \mid n} d \sum_{i=1}^{n} [\gcd(i, n) = d] \\
&= \sum_{d \mid n} d \sum_{i=1}^{\left\lfloor \frac{n}{d} \right\rfloor} [\gcd(id, n) = d] = \sum_{d \mid n} d \sum_{i=1}^{\left\lfloor \frac{n}{d} \right\rfloor} \left[\gcd\left(i, \frac{n}{d}\right) = 1\right] \\
&= \sum_{d \mid n} d \varphi\left(\frac{n}{d}\right)
\end{aligned}
$$

更进一步地：

$$
\begin{aligned}
& \phantom{=} \sum_{d \mid n} d \varphi\left(\frac{n}{d}\right) = \sum_{d \mid n} \frac{n}{d} \varphi(d) \\
&= \sum_{d \mid n} \frac{n}{d} \left(d \prod_{p \mid d} \frac{p-1}{p}\right) = n \sum_{d \mid n} \prod_{p \mid d} \frac{p-1}{p}
\end{aligned}
$$

显然不同的质数之间是相互独立的，考虑计算每个质数的贡献，假设 $n = p_1^{b_1} p_2^{b_2} p_3^{b_3} \cdots p_k^{b_k}$ ，则某一个质数的贡献显然是 $\frac{b_i(p_i-1)}{p_i}+1=\frac{b_ip_i-b_i+p_i}{p_i}$ ，最终答案可化简为：

$$
n\prod\limits_{i=1}^k \frac{b_ip_i-b_i+p_i}{p_i}
$$

然后分解质因数做就可以了。
