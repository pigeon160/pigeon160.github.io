---
title: "数论推柿子套路其二"
description: "数论推柿子常用套路之二：将余数求和拆分为整除商项，直接应用整除分块求解。"
pubDate: 2026-11-10
tags: ["数论", "OI"]
category: "algorithm"
math: true
draft: false
---

### 求 $\sum_{i=1}^n k \bmod i$

$$
\begin{aligned}
& \phantom{=} \sum_{i=1}^{n} k \bmod i \\
&= \sum_{i=1}^n k - \sum_{i=1}^n i \times \left\lfloor \frac{k}{i} \right\rfloor = nk - \sum_{i=1}^n i \times \left\lfloor \frac{k}{i} \right\rfloor
\end{aligned}
$$

整除分块即可。
