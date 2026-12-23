---
title: "数论推柿子套路之公式莫反"
description: "数论推柿子基础模板：使用莫比乌斯反演推导互质点对计数，最终化简为二维整除分块。"
pubDate: 2026-11-10
tags: ["数论", "OI", "莫比乌斯反演"]
category: "algorithm"
math: true
draft: false
---

### 求 $\sum\limits_{i=1}^n \sum\limits_{i=1}^m [gcd(i,j)=1]$

$$
\begin{aligned}
& \sum_{i=1}^{n} \sum_{j=1}^{m} [\gcd(i, j) = 1] \\
= \ & \sum_{i=1}^{n} \sum_{j=1}^{m} \sum_{d \mid \gcd(i, j)} \mu(d) \\
=& \sum_{i=1}^{\left\lfloor \frac{n}{d} \right\rfloor} \sum_{j=1}^{\left\lfloor \frac{m}{d} \right\rfloor} \mu(d)
= \sum_{d=1}^{n} \mu(d) \sum_{i=1}^{\left\lfloor \frac{n}{d} \right\rfloor} \sum_{j=1}^{\left\lfloor \frac{m}{d} \right\rfloor} 1 \\
= \ & \sum_{d=1}^{n} \mu(d) \left\lfloor \frac{n}{d} \right\rfloor \left\lfloor \frac{m}{d} \right\rfloor
\end{aligned}
$$

二维整除分块即可。
