import {
  bigProd,
  c,
  div,
  floorDiv,
  gcdExpr,
  guardInd,
  intAtom,
  modExpr,
  mul,
  p,
  powNode,
  prim,
  resetNodeIdCounter,
  sum,
  sumPairPow,
  v,
  type SpnfRoot,
} from './ast';
import type { ComplexityPair } from './complexity';

export type MobiusLevelTier = 'basic' | 'advanced' | 'dujiao' | 'advanced-prod' | 'blog-notes';

export interface MobiusLevelDefinition {
  id: string;
  index: number;
  tier: MobiusLevelTier;
  sourceTag: string;
  relatedNoteSlug?: string;
  title: string;
  subtitle: string;
  latexPrompt: string;
  buildInitialAst: () => SpnfRoot;
  targetComplexity: ComplexityPair;
  extraParams?: { K?: number };
  hints: string[];
}

export const MOBIUS_LEVELS: readonly MobiusLevelDefinition[] = [
  /* ------------------------------- 基础莫反 (L1–L5) ------------------------------- */
  {
    id: 'coprime-pairs',
    index: 1,
    tier: 'basic',
    sourceTag: '莫反入门模板',
    relatedNoteSlug: 'mobius-formula-tricks',
    title: 'Coprime Pairs',
    subtitle: '互质对计数',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M [\\gcd(i, j) = 1]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '点击 $[\\gcd(i,j)=1]$ 使用「莫比乌斯展开」将条件化为 $\\sum_{d \\mid \\gcd(i,j)} \\mu(d)$。',
      '拆分 $d \\mid \\gcd(i,j)$ 并把求和号 $d$ 交换到最外层。',
      '对 $i, j$ 执行倍数代换并折叠为 $S_0(\\lfloor N/d \\rfloor)\\cdot S_0(\\lfloor M/d \\rfloor)$。',
    ],
  },
  {
    id: 'fixed-gcd',
    index: 2,
    tier: 'basic',
    sourceTag: '洛谷 P3455 / P2522',
    title: 'ZAP-Queries / Problem B',
    subtitle: '固定最大公约数计数',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M [\\gcd(i, j) = K]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: p('K') }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    extraParams: { K: 2 },
    hints: [
      '先选中外层 $\\sum_i$ 执行「公约数缩放」，把 $i, j$ 上界缩放到 $\\lfloor N/K \\rfloor$ 和 $\\lfloor M/K \\rfloor$。',
      '之后转化为与第一关完全一致的互质对计数（HAOI 2011 再套一层二维容斥即可）。',
    ],
  },
  {
    id: 'gcd-sum',
    index: 3,
    tier: 'basic',
    sourceTag: '洛谷 P1390 / P1447',
    title: 'GCD Sum',
    subtitle: '最大公约数求和（双路径）',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M \\gcd(i, j)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [prim('gcd', [v('i'), v('j')])]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '路径 A（欧拉反演直通）：直接对 $\\gcd(i,j)$ 使用「欧拉展开」→ $\\sum_{d \\mid \\gcd} \\varphi(d)$。',
      '路径 B（莫反 + 换元）：先枚举 $k = \\gcd(i,j)$，缩放并莫反后令 $T = k\\cdot d$ 合并卷积，折叠出 $\\varphi(T)$。',
    ],
  },
  {
    id: 'yy-gcd',
    index: 4,
    tier: 'basic',
    sourceTag: '洛谷 P2257 / BZOJ 2820',
    title: "YY's GCD",
    subtitle: '质数 GCD 计数',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M [\\gcd(i, j) \\in \\mathbb{P}]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          guardInd({ kind: 'gcd_prime', a: v('i'), b: v('j') }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N log log N)', query: 'O(sqrt(N))' },
    hints: [
      '先使用「数论恒等式」枚举质数 $p = \\gcd(i,j) \\in \\mathbb{P}$。',
      '完成缩放、莫反、换序和倍数代换后，令 $T = p\\cdot d$ 合并。',
      '将内层 $\\sum_{p \\mid T,\\, p \\in \\mathbb{P}} \\mu(T/p)$ 折叠为可预处理卷积 $g(T)$。',
    ],
  },
  {
    id: 'sdoi2012-longge',
    index: 5,
    tier: 'basic',
    sourceTag: '洛谷 P2303 · SDOI 2012',
    relatedNoteSlug: 'nt-derivation-tricks-1',
    title: "Longge's Problem",
    subtitle: '单维 $\\sum \\gcd(i, N)$',
    latexPrompt: '\\sum_{i=1}^N \\gcd(i, N)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        prim('gcd', [v('i'), p('N')]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '对 $\\gcd(i, N)$ 执行「欧拉展开」→ $\\sum_{d \\mid \\gcd(i,N)} \\varphi(d)$。',
      '拆分 $d \\mid \\gcd(i, N)$ 会直接变成枚举参数 $N$ 的约数 $d \\mid N$，并保留守卫 $[d \\mid i]$。',
      '交换求和序后对 $i$ 执行倍数代换并折叠为 $S_0(\\lfloor N/d \\rfloor)$，单次只需枚举 $N$ 的约数 $O(\\sqrt{N})$！',
    ],
  },

  /* ------------------------------- 省选进阶 (L6–L12) ------------------------------- */
  {
    id: 'crash-digital-table',
    index: 6,
    tier: 'advanced',
    sourceTag: '洛谷 P1829 · 集训队',
    title: "Crash's Digital Table",
    subtitle: '最小公倍数求和',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M \\mathrm{lcm}(i, j)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [prim('lcm', [v('i'), v('j')])]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '使用「数论恒等式」将 $\\mathrm{lcm}(i,j)$ 改为 $\\frac{i \\cdot j}{\\gcd(i,j)}$。',
      '枚举 $k = \\gcd(i,j)$ 并缩放，化出 $k \\cdot S_1(\\lfloor N/(kd) \\rfloor) \\cdot S_1(\\lfloor M/(kd) \\rfloor)$。',
      '令 $T = k \\cdot d$ 合并，折叠内层关于 $T$ 的约数和。',
    ],
  },
  {
    id: 'divisor-count-sum',
    index: 7,
    tier: 'advanced',
    sourceTag: '洛谷 P3327 · SDOI 2015',
    title: 'Divisor Count Sum',
    subtitle: '乘积约数个数和',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M d(i \\cdot j)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [prim('d', [mul(v('i'), v('j'))])]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '套用 SDOI 2015 恒等式：$d(ij) = \\sum_{x \\mid i} \\sum_{y \\mid j} [\\gcd(x,y)=1]$。',
      '换序将 $x, y$ 提到外层，消去 $i, j$ 得到 $S_0(\\lfloor N/x \\rfloor) \\cdot S_0(\\lfloor M/y \\rfloor)$。',
      '对 $[\\gcd(x,y)=1]$ 做莫反并换序，最终折叠出 $D(\\lfloor N/d \\rfloor) \\cdot D(\\lfloor M/d \\rfloor)$。',
    ],
  },
  {
    id: 'coprime-weighted-ij',
    index: 8,
    tier: 'advanced',
    sourceTag: 'BZOJ / SP26017 经典变形',
    title: 'Weighted Coprime Pairs',
    subtitle: '加权互质对 $\\sum ij[\\gcd=1]$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M i \\cdot j \\cdot [\\gcd(i, j) = 1]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          intAtom(mul(v('i'), v('j'))),
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '先对 $[\\gcd(i,j)=1]$ 做莫比乌斯展开，拆分整除条件并把 $\\sum_d$ 换到最外层。',
      '对 $i, j$ 执行倍数代换后，把 $d \\cdot i$ 和 $d \\cdot j$ 里的公因子 $d$ 提取到最外层 $\\sum_d$。',
      '内层折叠为 $S_1(\\lfloor N/d \\rfloor) \\cdot S_1(\\lfloor M/d \\rfloor)$，外层系数变成 $d^2 \\cdot \\mu(d)$。',
    ],
  },
  {
    id: 'gcd-square-sum',
    index: 9,
    tier: 'advanced',
    sourceTag: '洛谷 P4449 / BZOJ 4407 (K=2)',
    title: 'GCD Square Sum',
    subtitle: '于神之怒特例 $\\sum \\gcd^2$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M \\mathrm{id}_2(\\gcd(i, j))',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          prim('id2', [gcdExpr(v('i'), v('j'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '选中外层 $\\sum_i$ 执行「数论恒等式」，枚举 $k = \\gcd(i,j)$。',
      '执行公约数缩放、莫反、换序和倍数代换后，令 $T = k \\cdot d$ 合并。',
      '内层自动识别并折叠为 Jordan 欧拉函数 $J_2(T) = (\\mathrm{id}_2 * \\mu)(T)$。',
    ],
  },
  {
    id: 'sdoi2014-table',
    index: 10,
    tier: 'advanced',
    sourceTag: '洛谷 P3312 · SDOI 2014',
    title: 'Number Table Core',
    subtitle: '数表核心 $\\sum \\sigma_1(\\gcd)$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M \\sigma_1(\\gcd(i, j))',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          prim('sigma', [gcdExpr(v('i'), v('j'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '先枚举 $k = \\gcd(i,j)$ 并缩放，再对互质对做莫反、换序和倍数代换。',
      '令 $T = k \\cdot d$ 合并后折叠内层 $(\\sigma_1 * \\mu)(T) = \\mathrm{id}(T)$（原题加上 $\\sigma_1(k) \\le a$ 限制后离线用树状数组维护前缀和即可）。',
    ],
  },
  {
    id: 'divisor-of-gcd',
    index: 11,
    tier: 'advanced',
    sourceTag: '铃悬讲义 · 极致坍缩',
    title: 'Divisor Count of GCD',
    subtitle: '$\\sum d(\\gcd)$ 坍缩至 $O(1)$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M d(\\gcd(i, j))',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          prim('d', [gcdExpr(v('i'), v('j'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(1)', query: 'O(sqrt(N))' },
    hints: [
      '枚举 $k = \\gcd(i,j)$，缩放并完成莫反、换序、倍数代换与 $T = k \\cdot d$ 合并。',
      '惊艳结论：内层 $(d * \\mu)(T) = (\\mathbf{1} * \\mathbf{1} * \\mu)(T) = \\mathbf{1}(T)$！预处理复杂度直接坍缩至 $O(1)$！',
    ],
  },
  {
    id: 'phi-gcd-sum',
    index: 12,
    tier: 'advanced',
    sourceTag: '铃悬 / Luckyblock · 欧拉卷积',
    title: 'Totient of GCD',
    subtitle: '$\\sum \\varphi(\\gcd)$ 卷积化简',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M \\varphi(\\gcd(i, j))',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          prim('phi', [gcdExpr(v('i'), v('j'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '枚举 $k = \\gcd(i,j)$，缩放、莫反、换序、倍数代换，令 $T = k \\cdot d$ 合并。',
      '将内层折叠为积性函数 $(\\varphi * \\mu)(T)$，可线性筛 $O(N)$ 预处理前缀和并数论分块。',
    ],
  },

  /* ------------------------------ 杜教筛 10¹⁰ (L13–L18) ------------------------------ */
  {
    id: 'dujiao-coprime',
    index: 13,
    tier: 'dujiao',
    sourceTag: '洛谷 P4213 杜教筛 (μ)',
    title: 'Coprime Pairs (10¹⁰)',
    subtitle: '杜教筛互质对（$\\mu$ 配 $\\mathbf{1}$）',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M [\\gcd(i, j) = 1] \\quad (N \\le 10^{10})',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '先推到 $\\sum_d \\mu(d) \\cdot S_0(\\lfloor N/d \\rfloor) \\cdot S_0(\\lfloor M/d \\rfloor)$。',
      '选中外层 $\\sum_d$，使用「杜教筛降维」（配对 $g = \\mathbf{1},\\; \\mu * \\mathbf{1} = \\varepsilon$）压至 $O(N^{2/3})$。',
    ],
  },
  {
    id: 'dujiao-gcd-sum',
    index: 14,
    tier: 'dujiao',
    sourceTag: '洛谷 P4213 杜教筛 (φ · 双路径)',
    title: 'GCD Sum (10¹⁰)',
    subtitle: '杜教筛公约数和（$\\varphi$ 配 $\\mathbf{1}$）',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M \\gcd(i, j) \\quad (N \\le 10^{10})',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [prim('gcd', [v('i'), v('j')])]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '欧拉直通或莫反 + $T=kd$ 两条路径都能先推到 $\\sum_d \\varphi(d) \\cdot S_0(\\lfloor N/d \\rfloor) \\cdot S_0(\\lfloor M/d \\rfloor)$。',
      '最后选中外层 $\\sum_d$，套用「杜教筛降维」（配对 $g = \\mathbf{1},\\; \\varphi * \\mathbf{1} = \\mathrm{id}$）。',
    ],
  },
  {
    id: 'dujiao-weighted-i-coprime',
    index: 15,
    tier: 'dujiao',
    sourceTag: '杜教筛进阶 (dμ)',
    title: 'Linear Weighted Coprime (10¹⁰)',
    subtitle: '杜教筛 $\\sum i[\\gcd=1]$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M i \\cdot [\\gcd(i, j) = 1] \\quad (N \\le 10^{10})',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          intAtom(v('i')),
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '对 $[\\gcd(i,j)=1]$ 做莫反、拆分、换序与倍数代换，再从 $d \\cdot i$ 中把 $d$ 提出到外层 $\\sum_d$。',
      '得到 $\\sum_d d\\mu(d) \\cdot S_1(\\lfloor N/d \\rfloor) \\cdot S_0(\\lfloor M/d \\rfloor)$，套用「杜教筛降维」（配对 $g = \\mathrm{id},\\; (d\\mu) * \\mathrm{id} = \\varepsilon$）。',
    ],
  },
  {
    id: 'dujiao-weighted-i-gcd',
    index: 16,
    tier: 'dujiao',
    sourceTag: '杜教筛进阶 (dφ)',
    title: 'Linear Weighted GCD (10¹⁰)',
    subtitle: '杜教筛 $\\sum i\\gcd$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M i \\cdot \\gcd(i, j) \\quad (N \\le 10^{10})',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          intAtom(v('i')),
          prim('gcd', [v('i'), v('j')]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '先对 $\\gcd(i,j)$ 做「欧拉展开」，拆分并把 $\\sum_d$ 换到最外层。',
      '对 $i, j$ 倍数代换后提取 $d$ 出内层 $\\sum_i$，折叠得到 $\\sum_d d\\varphi(d) \\cdot S_1(\\lfloor N/d \\rfloor) \\cdot S_0(\\lfloor M/d \\rfloor)$。',
      '套用「杜教筛降维」（配对 $g = \\mathrm{id},\\; (d\\varphi) * \\mathrm{id} = \\mathrm{id}_2$）达标！',
    ],
  },
  {
    id: 'dujiao-weighted-ij-coprime',
    index: 17,
    tier: 'dujiao',
    sourceTag: '杜教筛进阶 (d²μ)',
    title: 'Quadratic Weighted Coprime (10¹⁰)',
    subtitle: '杜教筛 $\\sum ij[\\gcd=1]$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M i \\cdot j \\cdot [\\gcd(i, j) = 1] \\quad (N \\le 10^{10})',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          intAtom(mul(v('i'), v('j'))),
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '与 L8 前段完全相同，推出 $\\sum_d d^2\\mu(d) \\cdot S_1(\\lfloor N/d \\rfloor) \\cdot S_1(\\lfloor M/d \\rfloor)$。',
      '面对 $10^{10}$ 数据范围，选中外层 $\\sum_d$ 套用「杜教筛降维」（配对 $g = \\mathrm{id}_2,\\; (d^2\\mu) * \\mathrm{id}_2 = \\varepsilon$）。',
    ],
  },
  {
    id: 'luogu-p3768',
    index: 18,
    tier: 'dujiao',
    sourceTag: '洛谷 P3768 · 简单的数学题',
    title: 'Simple Math Problem (10¹⁰)',
    subtitle: '终极压轴 $\\sum ij\\gcd$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M i \\cdot j \\cdot \\gcd(i, j) \\quad (N \\le 10^{10})',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          intAtom(mul(v('i'), v('j'))),
          prim('gcd', [v('i'), v('j')]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '经典压轴：先对 $\\gcd(i,j)$ 做「欧拉展开」→ $\\sum_d \\varphi(d) \\sum_i \\sum_j [d \\mid i][d \\mid j] \\cdot i \\cdot j$。',
      '拆分整除并换序后，对 $i$ 和 $j$ 分别做倍数代换，再把 $d \\cdot i$、$d \\cdot j$ 中的公因子 $d$ 逐一提到外层 $\\sum_d$。',
      '内层折叠出 $S_1(\\lfloor N/d \\rfloor) \\cdot S_1(\\lfloor M/d \\rfloor)$，外层得到 $\\sum_d d^2\\varphi(d) \\cdot S_1(\\lfloor N/d \\rfloor) \\cdot S_1(\\lfloor M/d \\rfloor)$。',
      '最后对 $\\sum_d$ 套用「杜教筛降维」（配对 $g = \\mathrm{id}_2,\\; (d^2\\varphi) * \\mathrm{id}_2 = \\mathrm{id}_3$），一举拿下 P3768！',
    ],
  },

  /* ------------------------- 连乘与进阶专题 (L19–L24) ------------------------- */
  {
    id: 'prod-gcd',
    index: 19,
    tier: 'advanced-prod',
    sourceTag: '连乘反演模板',
    title: 'Product of GCD',
    subtitle: '连乘模板 $\\prod \\gcd(i,j)$',
    latexPrompt: '\\prod_{i=1}^N \\prod_{j=1}^M \\gcd(i, j)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return bigProd('i', { kind: 'range', from: c(1), to: p('N') }, [
        bigProd('j', { kind: 'range', from: c(1), to: p('M') }, [prim('gcd', [v('i'), v('j')])]),
      ]);
    },
    targetComplexity: { precomp: 'O(N log N)', query: 'O(sqrt(N) log N)' },
    hints: [
      '选中外层 $\\prod_i$，使用「连乘转幂指数」将连乘改为 $\\prod_k k^{\\sum_{i,j}[\\gcd(i,j)=k]}$。',
      '对指数内部的 $\\sum_{i,j}[\\gcd(i,j)=k]$ 执行公约数缩放、莫反、换序与倍数代换并折叠为 $S_0$。',
      '使用「连乘换元合并」令 $T = k \\cdot d$，最后将内层约数连乘折叠为 $H(T)$。',
    ],
  },
  {
    id: 'luogu-p3704',
    index: 20,
    tier: 'advanced-prod',
    sourceTag: '洛谷 P3704 · SDOI 2017 数字表格',
    title: 'Digital Table (Fib)',
    subtitle: '斐波那契连乘 $\\prod F_{\\gcd}$',
    latexPrompt: '\\prod_{i=1}^N \\prod_{j=1}^M \\mathrm{Fib}(\\gcd(i, j))',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return bigProd('i', { kind: 'range', from: c(1), to: p('N') }, [
        bigProd('j', { kind: 'range', from: c(1), to: p('M') }, [
          prim('fib', [gcdExpr(v('i'), v('j'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N log N)', query: 'O(sqrt(N) log N)' },
    hints: [
      '使用「连乘转幂指数」将原式化为 $\\prod_k \\mathrm{Fib}(k)^{\\sum_{i,j}[\\gcd(i,j)=k]}$。',
      '对指数完成莫反推导至 $\\sum_d \\mu(d) S_0(\\lfloor N/(kd) \\rfloor) S_0(\\lfloor M/(kd) \\rfloor)$。',
      '使用「连乘换元合并」令 $T = k \\cdot d$，将内层折叠为 $H_{\\mathrm{Fib}}(T) = \\prod_{k \\mid T} \\mathrm{Fib}(k)^{\\mu(T/k)}$。',
    ],
  },
  {
    id: 'luogu-p5221',
    index: 21,
    tier: 'advanced-prod',
    sourceTag: '洛谷 P5221 · Product',
    title: 'Product (lcm/gcd)',
    subtitle: '连乘 $\\prod \\mathrm{lcm}/\\gcd$',
    latexPrompt: '\\prod_{i=1}^N \\prod_{j=1}^M \\frac{\\mathrm{lcm}(i, j)}{\\gcd(i, j)}',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return bigProd('i', { kind: 'range', from: c(1), to: p('N') }, [
        bigProd('j', { kind: 'range', from: c(1), to: p('M') }, [
          prim('lcm', [v('i'), v('j')]),
          powNode(prim('gcd', [v('i'), v('j')]), c(-1)),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N log N)', query: 'O(sqrt(N) log N)' },
    hints: [
      '先对 $\\mathrm{lcm}(i,j)$ 套用「数论恒等式」化为 $i \\cdot j / \\gcd(i,j)$。',
      '选中外层 $\\prod_i$ 执行「连乘因子拆分」，自动拆为 $\\prod i$、$\\prod j$ 与 $(\\prod \\gcd)^{-2}$。',
      '前两项折叠为 $(N!)^M$ 与 $(M!)^N$，第三项底数按 L19 连乘反演流程化至 $H(T)$ 整除分块快速幂！',
    ],
  },
  {
    id: 'luogu-p4318',
    index: 22,
    tier: 'advanced-prod',
    sourceTag: '洛谷 P4318 · 完全平方数核心式',
    title: 'Squarefree Count',
    subtitle: '无平方因子计数 $\\sum \\mu^2(i)$',
    latexPrompt: '\\sum_{i=1}^N \\mu^2(i)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        prim('mu2', [v('i')]),
      ]);
    },
    targetComplexity: { precomp: 'O(sqrt(N))', query: 'O(sqrt(N))' },
    hints: [
      '选中 $\\mu^2(i)$，使用「无平方因子展开」化为 $\\sum_{d=1}^{\\lfloor\\sqrt{i}\\rfloor}[d^2 \\mid i]\\mu(d)$。',
      '对 $\\sum_i$ 执行「交换求和次序」，把 $\\sum_d$ 提到外层（上界变为 $\\lfloor\\sqrt{N}\\rfloor$）。',
      '将 $\\mu(d)$ 提出内层 $\\sum_i$，对 $i$ 执行倍数代换（$i = d^2 i\'$）并折叠为 $S_0(\\lfloor N/d^2 \\rfloor)$。',
    ],
  },
  {
    id: 'luogu-p6156',
    index: 23,
    tier: 'advanced-prod',
    sourceTag: '洛谷 P6156 · 简单题 (k=2)',
    title: 'Simple Problem (k=2)',
    subtitle: '齐次双求和 $\\sum (i+j)^2 \\gcd \\mu^2(\\gcd)$',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^N (i+j)^2 \\gcd(i, j) \\mu^2(\\gcd(i, j))',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('N') }, [
          intAtom(sumPairPow(v('i'), v('j'), 2)),
          prim('gcd', [v('i'), v('j')]),
          prim('mu2', [gcdExpr(v('i'), v('j'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '先枚举 $k = \\gcd(i,j)$ 并执行公约数缩放，齐次项 $(ki\'+kj\')^2$ 会自动提出 $k^2(i\'+j\')^2$。',
      '对互质对做莫反、换序与倍数代换，齐次项再次提出 $d^2$，内层方阵 $\\sum_{i,j}(i+j)^2$ 折叠为 $G_2(\\lfloor N/(kd) \\rfloor)$。',
      '最后令 $T = k \\cdot d$ 合并并折叠内层约数卷积，得到 $O(N)$ 预处理 + $O(\\sqrt{N})$ 整除分块！',
    ],
  },
  {
    id: 'luogu-p2568',
    index: 24,
    tier: 'advanced-prod',
    sourceTag: '洛谷 P2568 · GCD (欧拉对称路径)',
    title: 'Square Prime GCD',
    subtitle: '方阵素数 GCD（$\\varphi$ 对称）',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^N [\\gcd(i, j) \\in \\mathbb{P}]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('N') }, [
          guardInd({ kind: 'gcd_prime', a: v('i'), b: v('j') }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(N / log N)' },
    hints: [
      '选中外层 $\\sum_i$，使用「数论恒等式」枚举质数 $p = \\gcd(i, j) \\in \\mathbb{P}$。',
      '对内层 $\\sum_i$ 执行「公约数缩放」，化为 $\\sum_{i=1}^{\\lfloor N/p \\rfloor}\\sum_{j=1}^{\\lfloor N/p \\rfloor}[\\gcd(i,j)=1]$。',
      '直接对该方阵互质双求和执行「闭式/卷积折叠」，坍缩为 $2S_{\\varphi}(\\lfloor N/p \\rfloor) - 1$！',
    ],
  },

  /* --------------------------- 博客题单精选 (L25–L28) --------------------------- */
  {
    id: 'blog-mod-sum',
    index: 25,
    tier: 'blog-notes',
    sourceTag: '博客 · 推柿子套路其二 / CQOI 2007',
    relatedNoteSlug: 'nt-derivation-tricks-2',
    title: 'Modulus Sum (P2261)',
    subtitle: '余数求和与取模拆分',
    latexPrompt: '\\sum_{i=1}^N (K \\bmod i)',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        intAtom(modExpr(p('K'), v('i'))),
      ]);
    },
    targetComplexity: { precomp: 'O(1)', query: 'O(sqrt(N))' },
    extraParams: { K: 7 },
    hints: [
      '点击 $K \\bmod i$，使用「取模展开」拆成 $\\sum_{i=1}^N K - \\sum_{i=1}^N i \\cdot \\lfloor K/i \\rfloor$。',
      '选中第一项 $\\sum_{i=1}^N K$，执行「闭式/卷积折叠」化为 $K \\cdot S_0(N)$。',
      '第二项 $\\sum_{i=1}^N i \\cdot \\lfloor K/i \\rfloor$ 已是零预处理整除分块形态，$O(\\sqrt{N})$ 直接求解！',
    ],
  },
  {
    id: 'blog-gcd-permutation',
    index: 26,
    tier: 'blog-notes',
    sourceTag: '博客 · ABC230 G',
    relatedNoteSlug: 'gcd-permutation',
    title: 'GCD Permutation Core',
    subtitle: '非互质数对补集容斥',
    latexPrompt: '\\sum_{i=1}^N \\sum_{j=1}^M [\\gcd(i, j) \\neq 1]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        sum('j', { kind: 'range', from: c(1), to: p('M') }, [
          guardInd({ kind: 'gcd_neq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '点击 $[\\gcd(i,j) \\neq 1]$，使用「补集容斥拆分」化为 $\\sum_i\\sum_j 1 - \\sum_i\\sum_j [\\gcd(i,j)=1]$。',
      '将第一项的两层常数求和依次折叠为 $S_0(N) \\cdot S_0(M)$。',
      '对第二项互质对执行标准莫比乌斯反演（展开 → 拆整除 → 换序 → 倍数代换 → 折叠为 $S_0$）。',
    ],
  },
  {
    id: 'blog-cycle-binary',
    index: 27,
    tier: 'blog-notes',
    sourceTag: '博客 · HDU 6987',
    relatedNoteSlug: 'cycle-binary',
    title: 'Cycle Binary (Shortest Period)',
    subtitle: '最短周期反演与杜教筛',
    latexPrompt: '\\sum_{i=1}^N \\lfloor N/i \\rfloor \\sum_{d \\mid i} \\mu(d)\\,2^{i/d}',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(1), to: p('N') }, [
        intAtom(floorDiv(p('N'), v('i'))),
        sum('d', { kind: 'divisors', of: v('i') }, [
          prim('mu', [v('d')]),
          prim('pow2', [div(v('i'), v('d'))]),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N^(2/3))', query: 'O(sqrt(N))' },
    hints: [
      '先选中内层约数和 $\\sum_{d \\mid i} \\mu(d)\\,2^{i/d}$，使用「闭式/卷积折叠」打包为最短周期计数函数 $f_{\\mathrm{cyc}}(i)$。',
      '再选中外层 $\\sum_{i=1}^N \\lfloor N/i \\rfloor f_{\\mathrm{cyc}}(i)$，执行「杜教筛降维」。',
      '杜教筛配对 $g = \\mathbf{1}$，利用 $f_{\\mathrm{cyc}} * \\mathbf{1} = 2^{\\mathrm{id}}$（前缀和 $2^{n+1}-2$）即可将 $N \\le 10^{10}$ 降至 $O(N^{2/3})$！',
    ],
  },
  {
    id: 'blog-the-hermit',
    index: 28,
    tier: 'blog-notes',
    sourceTag: '博客 · QOJ 9553 / CCPC',
    relatedNoteSlug: 'the-hermit',
    title: 'The Hermit Core',
    subtitle: '无 1 集合互质对下界归位',
    latexPrompt: '\\sum_{i=2}^N \\sum_{j=2}^M [\\gcd(i, j) = 1]',
    buildInitialAst: () => {
      resetNodeIdCounter();
      return sum('i', { kind: 'range', from: c(2), to: p('N') }, [
        sum('j', { kind: 'range', from: c(2), to: p('M') }, [
          guardInd({ kind: 'gcd_eq', a: v('i'), b: v('j'), value: c(1) }),
        ]),
      ]);
    },
    targetComplexity: { precomp: 'O(N)', query: 'O(sqrt(N))' },
    hints: [
      '选中外层 $\\sum_{i=2}^N$，先使用「下界归位容斥」把双层下界补回 $1$：得到 $\\sum_{i,j=1} [\\gcd=1] - S_0(N) - S_0(M) + 1$。',
      '注意下界为 $2$ 时不能直接做倍数代换，归位后即可对第一项执行标准莫比乌斯反演。',
      '完成展开、拆整除、换序、倍数代换并折叠为 $S_0(\\lfloor N/d \\rfloor)\\cdot S_0(\\lfloor M/d \\rfloor)$ 即可通关。',
    ],
  },
];
