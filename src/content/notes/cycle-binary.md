---
title: "Cycle Binary"
description: "HDU 6987 题解：将最大化循环次数转化为最短周期长度计数，结合字符串周期与数论推演求解。"
pubDate: 2026-11-10
tags: ["OI", "字符串", "数论"]
category: "algorithm"
math: true
draft: false
---

[**Cycle Binary**](https://acm.hdu.edu.cn/showproblem.php?pid=6987)

$\quad$ $S=kp+p'$ ，$p'$ 是 $p$ 的一个前缀，显然令 $k$ 最大与令 $p$ 的长度最短是等价的，因此令 $f(i)$ 表示“最短周期长度为 $i$ 的 $S$ 的数量” ,则最终答案为：

$$
\begin{aligned}
\sum_{i=1}^n f(i) \left\lfloor \frac{n}{i} \right\rfloor
\end{aligned}
$$

$\quad$ 注意到字符串有一个周期引理，即如果长度为 $x$ 和 $y$ 的前缀都是字符串 $S$ 的周期且 $x+y-\gcd(x,y)\le n$ ，则长度为 $\gcd(x,y)$ 的前缀也一定是字符串的周期，根据这个结论可以简单推出 $x\le \left\lfloor \frac{n}{2} \right\rfloor$ 时长度为 $x$ 的前缀是字符串的最短周期的充要条件： 长度为 $x$ 的字符串为周期且长度为 $x$ 的因数的前缀都不是字符串的周期。而对于 $x > \left\lfloor \frac{n}{2} \right\rfloor$ 的情况，容易发现不管这些周期的长度是多少 $k$ 都为1，推得新式：

$$
\begin{aligned}
\operatorname{ans} &= \sum_{i=1}^n f(i) \left\lfloor \frac{n}{i} \right\rfloor \\
&= \sum_{i=1}^{\left\lfloor \frac{n}{2} \right\rfloor} f(i) \left\lfloor \frac{n}{i} \right\rfloor + 2^n - \sum_{i=1}^{\left\lfloor \frac{n}{2} \right\rfloor} f(i) \\
&= 2^n + \sum_{i=1}^n f(i) \left(\left\lfloor \frac{n}{i} \right\rfloor - 1\right)
\end{aligned}
$$

$\quad$ 看到这个式子很容易想到整除分块，因此尝试快速求出 $f(i)$ 的前缀和。

$\quad$ 考虑根据上文推得的性质得到 $f(i)$ 的递推式：

$$
\begin{aligned}
f(i) = 2^i - \sum_{d \mid i,\, d \neq i} f(d)
\end{aligned}
$$

$\quad$ 感觉柿子很难看？移一下项：

$$
\begin{aligned}
\sum_{d \mid i} f(d) = 2^i
\end{aligned}
$$

$\quad$ 晦涩难懂，再处理一下呢？

$$
\begin{aligned}
\sum_{d \mid i} f(d) = \sum_{d \mid i} f(d) I\left(\frac{i}{d}\right) = (f * I)(i) = 2^i
\end{aligned}
$$

$\quad$ 这下看懂了，杜教筛公式预处理即可。
