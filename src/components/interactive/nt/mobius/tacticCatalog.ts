import {
  findNodeById,
  getInnerSingleBigProd,
  getInnerSingleSum,
  intExprKey,
  type Factor,
  type IntExpr,
  type SpnfRoot,
  type SumNode,
} from '@/lib/nt/spnf/ast';
import { detectDujiaoTarget, type TacticId, type TacticSelection } from '@/lib/nt/spnf/tactics';

export interface TacticCardMeta {
  id: TacticId;
  title: string;
  category: string;
  beforeLatex: string;
  afterLatex: string;
  what: string;
  why: string;
}

const DEFAULT_META: Record<TacticId, TacticCardMeta> = {
  'extract-factor': {
    id: 'extract-factor',
    title: '提公因式',
    category: '代数整理',
    beforeLatex: '\\sum_{i} c \\cdot f(i)',
    afterLatex: 'c \\cdot \\sum_{i} f(i)',
    what: '把与当前求和变量无关的因子提到外层求和号外面。',
    why: '减少内层重复计算，让内层求和结构更纯粹，方便后续折叠为闭式或卷积。',
  },
  'scale-gcd': {
    id: 'scale-gcd',
    title: '公约数缩放',
    category: '变量代换',
    beforeLatex: '\\sum_{i=1}^{N}\\sum_{j=1}^{M} [\\gcd(i,j)=k]',
    afterLatex: '\\sum_{i\'=1}^{\\lfloor N/k\\rfloor}\\sum_{j\'=1}^{\\lfloor M/k\\rfloor} [\\gcd(i\',j\')=1]',
    what: '设 $i = k \\cdot i\'$、$j = k \\cdot j\'$，把上界同时除以 $k$ 并向下取整。',
    why: '把一般公约数条件化归为标准的互质条件 $[\\gcd = 1]$，从而可以直接套用莫比乌斯反演。',
  },
  'mobius-expand': {
    id: 'mobius-expand',
    title: '莫比乌斯展开',
    category: '反演展开',
    beforeLatex: '[\\gcd(a,b)=1]',
    afterLatex: '\\sum_{d \\mid \\gcd(a,b)} \\mu(d)',
    what: '利用核心恒等式 $\\varepsilon(n) = \\sum_{d \\mid n} \\mu(d)$，把互质判定展开成对公约数的求和。',
    why: '消去难以直接拆解的 $\\gcd$ 条件，把约束转化为可交换次序的整除条件。',
  },
  'euler-expand': {
    id: 'euler-expand',
    title: '欧拉展开',
    category: '反演展开',
    beforeLatex: '\\gcd(a,b)',
    afterLatex: '\\sum_{d \\mid \\gcd(a,b)} \\varphi(d)',
    what: '利用恒等式 $n = \\sum_{d \\mid n} \\varphi(d)$，把最大公约数本身展开为欧拉函数之和。',
    why: '对 $\\gcd$ 求和类题目可以跳过「枚举 $k$ + 莫反 + 换元」，一步直达可线性筛的 $\\varphi(d)$。',
  },
  'apply-identity': {
    id: 'apply-identity',
    title: '数论恒等式',
    category: '恒等变形',
    beforeLatex: '\\gcd(i,j)\\ /\\ \\mathrm{lcm}(i,j)\\ /\\ d(ij)',
    afterLatex: '\\text{按类型枚举或拆解为 } \\gcd \\text{ 结构}',
    what: '把 $\\mathrm{lcm}$、$d(ij)$ 或质数 / 一般 $\\gcd$ 条件重写成标准可处理的形式。',
    why: '为后续的公约数缩放、莫比乌斯反演或交换求和次序搭桥。',
  },
  'split-div-gcd': {
    id: 'split-div-gcd',
    title: '拆分整除条件',
    category: '换序解耦',
    beforeLatex: '\\sum_{d \\mid \\gcd(a,b)} f(d)',
    afterLatex: '\\sum_{d=1}^{\\min(U_a, U_b)} [d \\mid a]\\,[d \\mid b]\\,f(d)',
    what: '把「$d$ 整除 $\\gcd(a, b)$」等价拆成「$d$ 同时整除 $a$ 且 $d$ 整除 $b$」，并改为按范围枚举 $d$。',
    why: '解除求和变量 $d$ 对 $a$、$b$ 的依赖，使其可以合法地交换到最外层。',
  },
  'swap-sums': {
    id: 'swap-sums',
    title: '交换求和次序',
    category: '换序解耦',
    beforeLatex: '\\sum_{a} \\sum_{b} F(a, b)',
    afterLatex: '\\sum_{b} \\sum_{a} F(a, b)',
    what: '调换相邻两层求和号的顺序，并自动整理各自的约束条件与因子归属。',
    why: '把需要预处理或做整除分块的变量提到外层，把简单变量留在内层以便消去。',
  },
  'multiple-subst': {
    id: 'multiple-subst',
    title: '倍数代换',
    category: '变量代换',
    beforeLatex: '\\sum_{i=1}^{U} [d \\mid i]\\,F(i)',
    afterLatex: '\\sum_{i\'=1}^{\\lfloor U/d \\rfloor} F(d \\cdot i\')',
    what: '只枚举 $d$ 的倍数 $i = d \\cdot i\'$，移除 $[d \\mid i]$ 守卫并将上界缩小为 $\\lfloor U/d \\rfloor$。',
    why: '彻底消除整除筛选条件，得到干净的连续区间求和，进而直接折叠成闭式。',
  },
  'merge-product': {
    id: 'merge-product',
    title: '换元合并',
    category: '变量代换',
    beforeLatex: '\\sum_{a=1}^{U} \\sum_{b=1}^{\\lfloor U/a \\rfloor} F(a, b)',
    afterLatex: '\\sum_{T=1}^{U} \\sum_{a \\mid T} F(a, T/a)',
    what: '令 $T = a \\cdot b$，把外层与内层两重范围求和改写为先枚举乘积 $T$、再枚举 $T$ 的约数 $a$。',
    why: '让下取整上界只依赖单一变量 $T$，外层就能套用数论分块，内层可预处理为狄利克雷卷积。',
  },
  'fold-or-collapse': {
    id: 'fold-or-collapse',
    title: '闭式 / 卷积折叠',
    category: '闭式化简',
    beforeLatex: '\\sum_{x=1}^{U} x^p \\ \\text{或}\\ \\sum_{d \\mid T} f(d)g(T/d)',
    afterLatex: 'S_p(U) \\ \\text{或}\\ h(T)',
    what: '把连续区间求和直接替换成 $O(1)$ 闭式公式，或把仅依赖 $T$ 的约数和打包成可预处理函数。',
    why: '消除内层循环，把时间复杂度压到 $(O(\\text{预处理}),\\, O(\\sqrt{N}))$ 的数论分块目标形态。',
  },
  'dujiao-sieve': {
    id: 'dujiao-sieve',
    title: '杜教筛前缀和降维',
    category: '亚线性筛法',
    beforeLatex: 'S(n) = \\sum_{d=1}^{n} f(d)\\;\\bigl(O(N)\\bigr)',
    afterLatex: 'S(n) = H(n) - \\sum_{l=2}^{n} (G(r)-G(l-1))\\,S(\\!\\lfloor n/l \\rfloor\\!)\\;\\bigl(O(N^{2/3})\\bigr)',
    what: '为 $\\mu$、$\\varphi$、$d\\varphi$、$d^2\\varphi$、$d\\mu$、$d^2\\mu$ 配对易于求前缀和的辅助函数 $g$，用杜教筛替代 $O(N)$ 线性筛预处理。',
    why: '当 $N$ 达到 $10^{10}$ 时线性筛会 TLE / MLE，杜教筛可将预处理复杂度压至 $O(N^{2/3})$。',
  },
  'prod-to-pow': {
    id: 'prod-to-pow',
    title: '连乘转幂指数',
    category: '连乘反演',
    beforeLatex: '\\prod_{i=1}^{N}\\prod_{j=1}^{M} F(\\gcd(i,j))',
    afterLatex: '\\prod_{k=1}^{\\min(N,M)} F(k)^{\\sum_{i,j}[\\gcd(i,j)=k]}',
    what: '按最大公约数 $k$ 分类归并相同因子，把双重连乘转写为指数计数求和。',
    why: '把连乘问题化归为熟悉的加性莫比乌斯反演问题。',
  },
  'prod-split': {
    id: 'prod-split',
    title: '连乘因子拆分',
    category: '连乘反演',
    beforeLatex: '\\prod_{i,j} \\frac{i \\cdot j}{\\gcd(i,j)^2}',
    afterLatex: '\\left(\\prod i\\right)\\left(\\prod j\\right)\\left(\\prod \\gcd\\right)^{-2}',
    what: '将连乘体内的乘积、分式与常量指数幂拆为多个独立连乘之积，并合并同底指数。',
    why: '分离出可直接折成阶乘的简单项与待反演的核心项。',
  },
  'prod-merge-T': {
    id: 'prod-merge-T',
    title: '连乘换元合并',
    category: '连乘反演',
    beforeLatex: '\\prod_{k} F(k)^{\\sum_d w(k,d) G(\\lfloor N/(kd) \\rfloor)}',
    afterLatex: '\\prod_{T} \\left(\\prod_{k \\mid T} F(k)^{w}\\right)^{G(\\lfloor N/T \\rfloor)}',
    what: '令 $T = k \\cdot d$，把外层底数与内层约数权重重组为只依赖 $T$ 的连乘卷积。',
    why: '使外层可通过预处理前缀积与整除分块 + 快速幂降至 $O(\\sqrt{N}\\log N)$。',
  },
  'squarefree-expand': {
    id: 'squarefree-expand',
    title: '无平方因子展开',
    category: '反演展开',
    beforeLatex: '\\mu^2(x)',
    afterLatex: '\\sum_{d=1}^{\\lfloor\\sqrt{x}\\rfloor} [d^2 \\mid x]\\,\\mu(d)',
    what: '利用无平方因子数容斥公式展开 $\\mu^2(x)$，仅需枚举至 $\\lfloor\\sqrt{x}\\rfloor$。',
    why: '将无平方因子判定转化为可换序的平方整除守卫。',
  },
  'mod-expand': {
    id: 'mod-expand',
    title: '取模展开',
    category: '恒等变形',
    beforeLatex: 'a \\bmod b',
    afterLatex: 'a - b \\cdot \\lfloor a/b \\rfloor',
    what: '利用带余除法定义把取模运算拆为常数/线性项减去「除数 × 商」。',
    why: '消除不可直接求和的取模符，让第二项立刻化为 $O(\\sqrt{N})$ 整除分块形态。',
  },
  'complement-guard': {
    id: 'complement-guard',
    title: '补集容斥拆分',
    category: '容斥变形',
    beforeLatex: '[\\gcd(a,b) \\neq k]',
    afterLatex: '1 - [\\gcd(a,b) = k]',
    what: '利用补集恒等式把否定条件拆解为全集减去等值条件。',
    why: '将难以直接反演的「非互质」化归为熟悉的标准 $[\\gcd = 1]$ 莫比乌斯反演问题。',
  },
  'shift-lower-bound': {
    id: 'shift-lower-bound',
    title: '下界归位容斥',
    category: '容斥变形',
    beforeLatex: '\\sum_{i=2}^{N}\\sum_{j=2}^{M} [\\gcd(i,j)=1]',
    afterLatex: '\\sum_{i=1}^{N}\\sum_{j=1}^{M}[\\gcd=1] - S_0(N) - S_0(M) + 1',
    what: '先补齐 $i=1$ 与 $j=1$ 的互质对（各 $S_0(M)$、$S_0(N)$ 对），再加回重复扣除的 $(1,1)$。',
    why: '统一求和下界到 $1$ 后，才能安全执行倍数代换并套用标准莫反流程。',
  },
};

export const ALL_TACTIC_GUIDE: readonly TacticCardMeta[] = [
  DEFAULT_META['extract-factor'],
  DEFAULT_META['scale-gcd'],
  DEFAULT_META['mobius-expand'],
  DEFAULT_META['euler-expand'],
  DEFAULT_META['apply-identity'],
  DEFAULT_META['split-div-gcd'],
  DEFAULT_META['swap-sums'],
  DEFAULT_META['multiple-subst'],
  DEFAULT_META['merge-product'],
  DEFAULT_META['fold-or-collapse'],
  DEFAULT_META['dujiao-sieve'],
  DEFAULT_META['prod-to-pow'],
  DEFAULT_META['prod-split'],
  DEFAULT_META['prod-merge-T'],
  DEFAULT_META['squarefree-expand'],
  DEFAULT_META['mod-expand'],
  DEFAULT_META['complement-guard'],
  DEFAULT_META['shift-lower-bound'],
];

export function getTacticTitle(id: TacticId): string {
  return DEFAULT_META[id]?.title ?? id;
}

function exprTexSimple(expr: IntExpr): string {
  switch (expr.kind) {
    case 'const':
      return `${expr.value}`;
    case 'var':
    case 'param':
      return expr.name;
    case 'gcd':
      return `\\gcd(${exprTexSimple(expr.a)}, ${exprTexSimple(expr.b)})`;
    case 'lcm':
      return `\\mathrm{lcm}(${exprTexSimple(expr.a)}, ${exprTexSimple(expr.b)})`;
    case 'floorDiv':
      return `\\lfloor ${exprTexSimple(expr.num)} / ${exprTexSimple(expr.den)} \\rfloor`;
    case 'mod':
      return `${exprTexSimple(expr.num)} \\bmod ${exprTexSimple(expr.den)}`;
    case 'sqrt_floor':
      return `\\lfloor \\sqrt{${exprTexSimple(expr.arg)}} \\rfloor`;
    default:
      return intExprKey(expr);
  }
}

function treeHasFactor(node: SumNode, pred: (f: Factor) => boolean): boolean {
  for (const f of node.body.factors) {
    if (pred(f)) return true;
    if (f.kind === 'sum' && treeHasFactor(f, pred)) return true;
  }
  return false;
}

/**
 * 根据当前选中的 AST 节点返回最贴合语境的 KaTeX 变形公式与两段式中文讲解。
 */
export function getContextualTacticMeta(
  tacticId: TacticId,
  root: SpnfRoot,
  selection: TacticSelection | null
): TacticCardMeta {
  const base = DEFAULT_META[tacticId];
  if (!selection) return base;

  const node = findNodeById(root, selection.nodeId);
  if (!node) return base;

  if (tacticId === 'mobius-expand') {
    if (node.kind === 'prim' && node.fn === 'eps') {
      return {
        ...base,
        beforeLatex: '\\varepsilon(x)',
        afterLatex: '\\sum_{d \\mid x} \\mu(d)',
        what: '把单位函数 $\\varepsilon(x) = [x=1]$ 展开成对 $x$ 的所有约数求和 $\\sum_{d \\mid x} \\mu(d)$。',
        why: '将等式约束转化成约数求和，便于后续交换求和次序并分离变量。',
      };
    }
    return base;
  }

  if (tacticId === 'euler-expand') {
    if (node.kind === 'prim' && node.fn === 'id') {
      return {
        ...base,
        beforeLatex: '\\mathrm{id}(x)',
        afterLatex: '\\sum_{d \\mid x} \\varphi(d)',
        what: '利用欧拉函数性质 $x = \\sum_{d \\mid x} \\varphi(d)$ 展开恒等函数。',
        why: '把线性权重转为可线性筛预处理的 $\\varphi(d)$ 之和，方便交换求和次序。',
      };
    }
    return base;
  }

  if (tacticId === 'apply-identity') {
    if (node.kind === 'prim' && node.fn === 'lcm') {
      return {
        ...base,
        title: 'LCM 转 GCD',
        beforeLatex: '\\mathrm{lcm}(i, j)',
        afterLatex: '\\frac{i \\cdot j}{\\gcd(i, j)}',
        what: '利用两数乘积等于最大公约数与最小公倍数之积，将 $\\mathrm{lcm}$ 改写为分数形式。',
        why: '最小公倍数不好直接反演，转为 $\\gcd$ 后就能通过枚举 $k = \\gcd(i,j)$ 拆开。',
      };
    }
    if (node.kind === 'prim' && node.fn === 'd') {
      return {
        ...base,
        title: '乘积约数个数公式',
        beforeLatex: 'd(i \\cdot j)',
        afterLatex: '\\sum_{x \\mid i}\\sum_{y \\mid j} [\\gcd(x, y) = 1]',
        what: '套用 SDOI 2015 经典结论：把乘积的约数个数拆成分别整除 $i$、$j$ 且互质的数对个数。',
        why: '把耦合在乘积里的 $i \\cdot j$ 分开，随后把 $x$、$y$ 换到外层即可轻松消去 $i$、$j$。',
      };
    }
    if (node.kind === 'sum') {
      const inner = getInnerSingleSum(node);
      const hasPrimeGcd =
        inner?.body.factors.some(
          (f) => f.kind === 'guard_indicator' && f.guard.kind === 'gcd_prime'
        ) ?? false;
      if (hasPrimeGcd) {
        return {
          ...base,
          title: '枚举质数公约数',
          beforeLatex: '\\sum_{i=1}^{N}\\sum_{j=1}^{M} [\\gcd(i,j) \\in \\mathbb{P}]',
          afterLatex: '\\sum_{p \\in \\mathbb{P}}^{\\min(N,M)} \\sum_{i,j} [\\gcd(i,j)=p]',
          what: '按 $\\gcd(i, j)$ 等于哪个质数 $p$ 来分类计数，把「属于质数集合」变成「等于 $p$」。',
          why: '变成固定的 $\\gcd(i,j)=p$ 后，就能执行公约数缩放，化归为熟悉的互质问题。',
        };
      }
      return {
        ...base,
        title: '枚举公约数 $k$',
        beforeLatex: '\\sum_{i=1}^{N}\\sum_{j=1}^{M} F(\\gcd(i,j))',
        afterLatex: '\\sum_{k=1}^{\\min(N,M)} \\sum_{i,j} [\\gcd(i,j)=k]\\,F(k)',
        what: '按最大公约数的取值 $k$ 分类枚举，把表达式里的 $\\gcd(i, j)$ 全部替换成常数 $k$。',
        why: '把随 $(i,j)$ 变化的 $\\gcd$ 固定下来，便于缩放成互质对计数。',
      };
    }
    return base;
  }

  if (tacticId === 'split-div-gcd' && node.kind === 'sum' && node.domain.kind === 'divisors' && node.domain.of.kind === 'gcd') {
    const { a, b } = node.domain.of;
    if ((a.kind === 'var' && b.kind === 'param') || (b.kind === 'var' && a.kind === 'param')) {
      const varName = a.kind === 'var' ? a.name : (b as { kind: 'var'; name: string }).name;
      const paramName = a.kind === 'param' ? a.name : (b as { kind: 'param'; name: string }).name;
      return {
        ...base,
        title: '拆分单维整除条件',
        beforeLatex: `\\sum_{${node.variable} \\mid \\gcd(${varName}, ${paramName})} f(${node.variable})`,
        afterLatex: `\\sum_{${node.variable} \\mid ${paramName}} [${node.variable} \\mid ${varName}]\\,f(${node.variable})`,
        what: `因为 $${paramName}$ 是常数参数，把 $${node.variable} \\mid \\gcd(${varName}, ${paramName})$ 拆成先枚举 $${paramName}$ 的约数 $${node.variable}$，再保留守卫 $[${node.variable} \\mid ${varName}]$。`,
        why: `解耦后可以把枚举 $${node.variable}$ 换到外层，单次询问仅需枚举 $${paramName}$ 的约数 $O(\\sqrt{${paramName}})$。`,
      };
    }
    return base;
  }

  if (tacticId === 'scale-gcd' && node.kind === 'sum') {
    const hasPairPow = treeHasFactor(
      node,
      (f) => f.kind === 'int_atom' && f.expr.kind === 'sum_pair_pow'
    );
    if (hasPairPow) {
      return {
        ...base,
        title: '公约数缩放（齐次提幂）',
        beforeLatex: '\\sum_{i,j} (i+j)^k [\\gcd(i,j)=d]',
        afterLatex: '\\sum_{i\',j\'} d^k (i\'+j\')^k [\\gcd(i\',j\')=1]',
        what: '设 $i = d \\cdot i\'$、$j = d \\cdot j\'$，齐次项 $(d i\' + d j\')^k$ 会自动提取出公共幂次 $d^k (i\' + j\')^k$。',
        why: '将缩放产生的 $d^k$ 分离到外层，保留干净的方阵齐次和 $(i\'+j\')^k$ 以便折叠为闭式 $G_k$。',
      };
    }
    return base;
  }

  if (tacticId === 'multiple-subst' && node.kind === 'sum') {
    const hasSqGuard =
      node.guards.some((g) => g.kind === 'square_divides') ||
      node.body.factors.some(
        (f) => f.kind === 'guard_indicator' && f.guard.kind === 'square_divides'
      );
    if (hasSqGuard) {
      return {
        ...base,
        title: '平方倍数代换',
        beforeLatex: `\\sum_{${node.variable}=1}^{U} [d^2 \\mid ${node.variable}]\\,F(${node.variable})`,
        afterLatex: `\\sum_{${node.variable}'=1}^{\\lfloor U/d^2 \\rfloor} F(d^2 ${node.variable}')`,
        what: `只枚举 $d^2$ 的倍数 $${node.variable} = d^2 ${node.variable}'$，移除 $[d^2 \\mid ${node.variable}]$ 守卫并将上界缩小为 $\\lfloor U/d^2 \\rfloor$。`,
        why: '消除平方整除筛选后即可直接折叠为 $S_0(\\lfloor U/d^2 \\rfloor)$，形成 $O(\\sqrt{N})$ 容斥式。',
      };
    }
    return base;
  }

  if (tacticId === 'swap-sums' && node.kind === 'sum') {
    const innerSums = node.body.factors.filter((f): f is SumNode => f.kind === 'sum');
    const inner = innerSums[0];
    if (inner && inner.domain.kind === 'divisors' && inner.domain.of.kind === 'var' && inner.domain.of.name === node.variable) {
      return {
        ...base,
        title: '交换范围与约数求和',
        beforeLatex: `\\sum_{${node.variable}=1}^{U}\\sum_{${inner.variable} \\mid ${node.variable}}`,
        afterLatex: `\\sum_{${inner.variable}=1}^{U}\\sum_{${node.variable}=1}^{U} [${inner.variable} \\mid ${node.variable}]`,
        what: `将「先枚举 $${node.variable}$、再枚举它的约数 $${inner.variable}$」换成「先枚举 $${inner.variable}$、再枚举它的倍数 $${node.variable}$」。`,
        why: `把 $${inner.variable}$ 放到外层后，内层 $${node.variable}$ 可以通过倍数代换直接化简消去。`,
      };
    }
    if (inner && inner.domain.kind === 'range' && inner.domain.to.kind === 'sqrt_floor') {
      return {
        ...base,
        title: '交换根号求和次序',
        beforeLatex: `\\sum_{${node.variable}=1}^{U}\\sum_{${inner.variable}=1}^{\\lfloor\\sqrt{${node.variable}}\\rfloor} [${inner.variable}^2 \\mid ${node.variable}]`,
        afterLatex: `\\sum_{${inner.variable}=1}^{\\lfloor\\sqrt{U}\\rfloor}\\sum_{${node.variable}=1}^{U} [${inner.variable}^2 \\mid ${node.variable}]`,
        what: `把内层 $1 \\le ${inner.variable} \\le \\lfloor\\sqrt{${node.variable}}\\rfloor$ 提到外层，上界变为 $\\lfloor\\sqrt{U}\\rfloor$，内层保留 $[${inner.variable}^2 \\mid ${node.variable}]$。`,
        why: `解耦后只需线性筛到 $\\sqrt{U}$，内层配合平方倍数代换可直接坍缩为 $\\lfloor U/${inner.variable}^2 \\rfloor$。`,
      };
    }
    return base;
  }

  if (tacticId === 'fold-or-collapse' && node.kind === 'big_prod') {
    if (node.domain.kind === 'divisors' && node.domain.of.kind === 'var') {
      const tVar = node.domain.of.name;
      const hasFib = node.body.factors.some(
        (f) =>
          (f.kind === 'prim' && f.fn === 'fib') ||
          (f.kind === 'pow' && f.base.kind === 'prim' && f.base.fn === 'fib')
      );
      const hTex = hasFib ? `H_{\\mathrm{Fib}}(${tVar})` : `H(${tVar})`;
      return {
        ...base,
        title: `折叠连乘卷积 $${hTex}$`,
        category: '连乘卷积',
        beforeLatex: hasFib
          ? `\\prod_{k \\mid ${tVar}} \\mathrm{Fib}(k)^{\\mu(${tVar}/k)}`
          : `\\prod_{k \\mid ${tVar}} F(k)^{\\mu(${tVar}/k)}`,
        afterLatex: hTex,
        what: `内层约数连乘仅依赖单一变量 $${tVar}$，将其打包为可离线预处理的连乘卷积 $${hTex}$。`,
        why: `用调和级数 $O(N \\log N)$ 预处理 $${hTex}$ 及其前缀积与逆元后，查询即可整除分块 + 快速幂 $O(\\sqrt{N}\\log N)$ 求解。`,
      };
    }
    if (node.domain.kind === 'range') {
      const factors = node.body.factors;
      if (factors.length === 0) {
        return {
          ...base,
          title: '折叠空连乘为 $1$',
          category: '连乘折叠',
          beforeLatex: `\\prod_{${node.variable}=1}^{U} 1`,
          afterLatex: '1',
          what: '空连乘的单位元恒为 $1$，可直接消除该连乘号。',
          why: '去掉无贡献的外层循环，化简整体结构。',
        };
      }
      if (factors.length === 1) {
        const f = factors[0];
        if (f.kind === 'int_atom' && f.expr.kind === 'var' && f.expr.name === node.variable) {
          return {
            ...base,
            title: '折叠连乘为阶乘 $U!$',
            category: '连乘折叠',
            beforeLatex: `\\prod_{${node.variable}=1}^{U} ${node.variable}`,
            afterLatex: 'U!',
            what: `连续正整数 $1 \\sim U$ 之积直接折叠为阶乘 $U!$。`,
            why: '阶乘可 $O(N)$ 线性预处理，单次查询只需 $O(1)$ 读取。',
          };
        }
        if (f.kind === 'pow' && f.base.kind === 'int_atom' && f.base.expr.kind === 'var' && f.base.expr.name === node.variable) {
          return {
            ...base,
            title: '折叠幂次连乘为 $(U!)^e$',
            category: '连乘折叠',
            beforeLatex: `\\prod_{${node.variable}=1}^{U} ${node.variable}^{e}`,
            afterLatex: '(U!)^{e}',
            what: `将与 $${node.variable}$ 无关的指数 $e$ 提取到阶乘外层，折叠为 $(U!)^e$。`,
            why: '配合阶乘预处理与费马小定理降幂快速幂，单次 $O(\\log P)$ 求解。',
          };
        }
        return {
          ...base,
          title: '折叠常量连乘为 $C^U$',
          category: '连乘折叠',
          beforeLatex: `\\prod_{${node.variable}=1}^{U} C`,
          afterLatex: 'C^{U}',
          what: `被乘项 $C$ 与当前循环变量 $${node.variable}$ 无关，连乘 $U$ 次等价于 $C^U$。`,
          why: '直接消除这层连乘，只需一次快速幂即可求出。',
        };
      }
    }
    return base;
  }

  if (tacticId === 'fold-or-collapse' && node.kind === 'sum') {
    if (node.domain.kind === 'range' && node.body.factors.length === 1 && node.body.factors[0].kind === 'sum') {
      const inner = node.body.factors[0];
      if (
        inner.body.factors.length === 1 &&
        inner.body.factors[0].kind === 'guard_indicator' &&
        inner.body.factors[0].guard.kind === 'gcd_eq'
      ) {
        return {
          ...base,
          title: '方阵互质对称坍缩',
          category: '闭式化简',
          beforeLatex: '\\sum_{i=1}^{U}\\sum_{j=1}^{U} [\\gcd(i,j)=1]',
          afterLatex: '2S_{\\varphi}(U) - 1',
          what: '方阵 $U \\times U$ 中的互质对关于主对角线对称，下半三角恰好是 $\\sum_{i=1}^U \\varphi(i) = S_{\\varphi}(U)$，扣除重复计算的 $(1,1)$ 得到 $2S_{\\varphi}(U)-1$。',
          why: '跳过莫反换序与整除分块，直接用欧拉函数前缀和 $O(1)$ 求出内层贡献。',
        };
      }
      if (
        inner.body.factors.length === 1 &&
        inner.body.factors[0].kind === 'int_atom' &&
        inner.body.factors[0].expr.kind === 'sum_pair_pow'
      ) {
        const k = inner.body.factors[0].expr.exp;
        return {
          ...base,
          title: `方阵齐次双求和折叠 $G_{${k}}(U)$`,
          category: '闭式化简',
          beforeLatex: `\\sum_{i=1}^{U}\\sum_{j=1}^{U} (i+j)^{${k}}`,
          afterLatex: `G_{${k}}(U)`,
          what: `把方阵齐次和 $\\sum_{i,j=1}^U (i+j)^${k}$ 展开整理为闭式记号 $G_{${k}}(U)$（$k=2$ 时为 $2US_2(U)+2S_1(U)^2$）。`,
          why: '彻底消除双重内循环，将查询压至 $O(1)$ 闭式计算。',
        };
      }
    }
    if (node.domain.kind === 'range') {
      const factors = node.body.factors;
      if (factors.length === 0) {
        return {
          ...base,
          title: '折叠为常数闭式 $S_0$',
          category: '闭式化简',
          beforeLatex: `\\sum_{${node.variable}=1}^{U} 1`,
          afterLatex: 'S_0(U) = U',
          what: '对 $1$ 求和的结果就是上界 $U$ 本身，直接替换为闭式记号 $S_0(U)$。',
          why: '彻底消除这一层内循环，把这一项的查询耗时降为 $O(1)$。',
        };
      }
      if (factors.every((f) => !JSON.stringify(f).includes(`"name":"${node.variable}"`))) {
        return {
          ...base,
          title: '折叠无关常量项求和',
          category: '闭式化简',
          beforeLatex: `\\sum_{${node.variable}=1}^{U} C`,
          afterLatex: 'C \\cdot S_0(U)',
          what: `被加项与循环变量 $${node.variable}$ 无关，直接乘以区间长度 $S_0(U) = U$。`,
          why: '彻底消除这一层显式循环，将耗时降至 $O(1)$。',
        };
      }
      if (factors.length === 1 && factors[0].kind === 'int_atom') {
        const e = factors[0].expr;
        if (e.kind === 'var' && e.name === node.variable) {
          return {
            ...base,
            title: '折叠为线性闭式 $S_1$',
            category: '闭式化简',
            beforeLatex: `\\sum_{${node.variable}=1}^{U} ${node.variable}`,
            afterLatex: 'S_1(U) = \\frac{U(U+1)}{2}',
            what: '套用等差数列求和公式，直接替换为闭式记号 $S_1(U)$。',
            why: '彻底消除线性内循环，单次求值降为 $O(1)$。',
          };
        }
        if (e.kind === 'mul' && e.left.kind === 'var' && e.right.kind === 'var') {
          return {
            ...base,
            title: '折叠为平方闭式 $S_2$',
            category: '闭式化简',
            beforeLatex: `\\sum_{${node.variable}=1}^{U} ${node.variable}^2`,
            afterLatex: 'S_2(U) = \\frac{U(U+1)(2U+1)}{6}',
            what: '套用平方和公式，直接替换为闭式记号 $S_2(U)$。',
            why: '彻底消除内循环，单次求值降为 $O(1)$。',
          };
        }
      }
      return {
        ...base,
        title: '折叠为除数和前缀 $D$',
        category: '闭式化简',
        beforeLatex: `\\sum_{${node.variable}=1}^{U} \\lfloor U/${node.variable} \\rfloor`,
        afterLatex: 'D(U)',
        what: '把形如 $\\sum \\lfloor U/x \\rfloor$ 的整除前缀折叠成可预处理的除数和函数 $D(U)$。',
        why: '$D(U)$ 可通过线性筛预处理约数个数后做前缀和，查询时只需 $O(1)$ 读取。',
      };
    }

    if (node.domain.kind === 'divisors' && node.domain.of.kind === 'var') {
      const tVar = node.domain.of.name;
      const hasPrimeGuard = node.guards.some((g) => g.kind === 'is_prime');
      if (hasPrimeGuard) {
        return {
          ...base,
          title: `折叠质数卷积 $g(${tVar})$`,
          category: '卷积折叠',
          beforeLatex: `\\sum_{p \\mid ${tVar},\\, p \\in \\mathbb{P}} \\mu(${tVar}/p)`,
          afterLatex: `g(${tVar})`,
          what: `这个内层和只依赖单一变量 $${tVar}$，把它打包记作预处理函数 $g(${tVar})$。`,
          why: '可以用埃氏筛 / 倍数贡献在 $O(N \\log\\log N)$ 内一次性预处理完前缀和，查询直接整除分块。',
        };
      }
      const hasD = node.body.factors.some((f) => f.kind === 'prim' && f.fn === 'd');
      const hasSigma = node.body.factors.some((f) => f.kind === 'prim' && f.fn === 'sigma');
      const hasMu = node.body.factors.some((f) => f.kind === 'prim' && f.fn === 'mu');
      const hasPow2 = node.body.factors.some((f) => f.kind === 'prim' && f.fn === 'pow2');
      const hasPhi = node.body.factors.some((f) => f.kind === 'prim' && f.fn === 'phi');
      if (hasMu && hasPow2 && node.body.factors.length === 2) {
        return {
          ...base,
          title: `折叠最短周期计数 $f_{\\mathrm{cyc}}(${tVar})$`,
          category: '卷积折叠',
          beforeLatex: `\\sum_{d \\mid ${tVar}} \\mu(d)\\,2^{${tVar}/d}`,
          afterLatex: `f_{\\mathrm{cyc}}(${tVar})`,
          what: `由反演关系 $(f_{\\mathrm{cyc}} * \\mathbf{1})(n) = 2^n$ 可知该约数和正是长度为 $${tVar}$ 且最短周期为 $${tVar}$ 的二进制串个数。`,
          why: '打包后即可在外层对 $f_{\\mathrm{cyc}}$ 直接套用杜教筛（配对 $g = \\mathbf{1}$，前缀和 $2^{n+1}-2$）降至 $O(N^{2/3})$。',
        };
      }
      if (hasMu && hasD && node.body.factors.length === 2) {
        return {
          ...base,
          title: `坍缩卷积 $(d * \\mu)(${tVar}) = 1$`,
          category: '卷积折叠',
          beforeLatex: `\\sum_{k \\mid ${tVar}} d(k)\\,\\mu(${tVar}/k)`,
          afterLatex: '1',
          what: '因为 $d = \\mathbf{1} * \\mathbf{1}$，所以 $d * \\mu = (\\mathbf{1} * \\mathbf{1}) * \\mu = \\mathbf{1} * \\varepsilon = \\mathbf{1}$，整个内层约数和恒等于常数 $1$。',
          why: '预处理成本直接从 $O(N)$ 坍缩为 $O(1)$，外层直接套数论分块即可。',
        };
      }
      if (hasMu && hasSigma && node.body.factors.length === 2) {
        return {
          ...base,
          title: `坍缩卷积 $(\\sigma_1 * \\mu)(${tVar}) = \\mathrm{id}$`,
          category: '卷积折叠',
          beforeLatex: `\\sum_{k \\mid ${tVar}} \\sigma_1(k)\\,\\mu(${tVar}/k)`,
          afterLatex: `\\mathrm{id}(${tVar}) = ${tVar}`,
          what: '因为 $\\sigma_1 = \\mathrm{id} * \\mathbf{1}$，所以 $\\sigma_1 * \\mu = (\\mathrm{id} * \\mathbf{1}) * \\mu = \\mathrm{id}$。',
          why: `直接化简为线性函数 $${tVar}$（原题 SDOI 2014 加上 $\\sigma_1(k) \\le a$ 限制后离线用树状数组维护前缀和）。`,
        };
      }
      if (hasMu && hasPhi && node.body.factors.length === 2) {
        return {
          ...base,
          title: `折叠卷积 $(\\varphi * \\mu)(${tVar})$`,
          category: '卷积折叠',
          beforeLatex: `\\sum_{k \\mid ${tVar}} \\varphi(k)\\,\\mu(${tVar}/k)`,
          afterLatex: `(\\varphi * \\mu)(${tVar})`,
          what: `这是一个仅依赖 $${tVar}$ 的积性狄利克雷卷积，可以线性筛预处理其前缀和。`,
          why: '消除内层循环后，外层即可直接以 $O(\\sqrt{N})$ 数论分块求解。',
        };
      }
      return {
        ...base,
        title: '折叠狄利克雷卷积',
        category: '卷积折叠',
        beforeLatex: `\\sum_{d \\mid ${tVar}} f(d)\\,g(${tVar}/d)`,
        afterLatex: `h(${tVar})`,
        what: `这个内层约数和只依赖单一变量 $${tVar}$，不再涉及 $N$ 或 $M$，可以合并为一个独立函数。`,
        why: '将其单独预处理（如 $\\varphi(T) = (\\mathrm{id} * \\mu)(T)$）后做前缀和，外层即可用数论分块降至 $O(\\sqrt{N})$。',
      };
    }
  }

  if (tacticId === 'dujiao-sieve' && node.kind === 'sum') {
    const info = detectDujiaoTarget(node);
    if (info) {
      return {
        ...base,
        title: `杜教筛降维：$${info.latex}$`,
        beforeLatex: `\\sum_{${node.variable}=1}^{U} ${info.latex.replace('_\\mathrm{DJ}', '').replace(/_{\\mathrm{DJ}}/g, '')}`,
        afterLatex: `g=${info.gLatex},\\; f*g=${info.hLatex},\\; H(n)=${info.hPrefixLatex}`,
        what: info.desc,
        why: '利用杜教筛递推式在 $O(N^{2/3})$ 内求出任意关键点 $\\lfloor N/l \\rfloor$ 处的系数前缀和，完美支撑 $10^{10}$ 规模的整除分块。',
      };
    }
    return base;
  }

  if (tacticId === 'prod-to-pow' && node.kind === 'big_prod') {
    const inner = getInnerSingleBigProd(node);
    const f = inner?.body.factors[0];
    const isFib = f?.kind === 'prim' && f.fn === 'fib';
    const baseTex = isFib ? '\\mathrm{Fib}(\\gcd(i,j))' : '\\gcd(i,j)';
    const baseKTex = isFib ? '\\mathrm{Fib}(k)' : 'k';
    return {
      ...base,
      title: isFib ? '斐波那契连乘转幂指数' : '连乘转幂指数',
      beforeLatex: `\\prod_{i=1}^{N}\\prod_{j=1}^{M} ${baseTex}`,
      afterLatex: `\\prod_{k=1}^{\\min(N,M)} ${baseKTex}^{\\sum_{i,j}[\\gcd(i,j)=k]}`,
      what: `按公约数 $k = \\gcd(i,j)$ 分类统计出现次数，把相同的底数 ${isFib ? '$\\mathrm{Fib}(k)$' : '$k$'} 合并为幂指数。`,
      why: '把难处理的连乘号转化成右上角熟悉的加性莫比乌斯反演求和。',
    };
  }

  if (tacticId === 'prod-split' && node.kind === 'big_prod') {
    return {
      ...base,
      title: '连乘因子拆分',
      beforeLatex: '\\prod_{i,j} \\left(i \\cdot j \\cdot \\gcd(i,j)^{-2}\\right)',
      afterLatex: '\\left(\\prod i\\right) \\cdot \\left(\\prod j\\right) \\cdot \\left(\\prod \\gcd\\right)^{-2}',
      what: '利用连乘对乘积、分式与常数幂的分配律，拆分各个因子并自动合并同底数的指数。',
      why: '把可直接折叠为阶乘 $(N!)^M$、$(M!)^N$ 的部分分离出来，只对核心 $\\prod \\gcd$ 做反演。',
    };
  }

  if (tacticId === 'prod-merge-T' && node.kind === 'big_prod') {
    const pow = node.body.factors[0];
    const hasFib =
      pow?.kind === 'pow' && pow.base.kind === 'prim' && pow.base.fn === 'fib';
    const fTex = hasFib ? '\\mathrm{Fib}(k)' : 'F(k)';
    return {
      ...base,
      title: '连乘换元合并 $T = k \\cdot d$',
      beforeLatex: `\\prod_{k} ${fTex}^{\\sum_d \\mu(d)\\,G(\\lfloor N/(kd) \\rfloor)}`,
      afterLatex: `\\prod_{T} \\left(\\prod_{k \\mid T} ${fTex}^{\\mu(T/k)}\\right)^{G(\\lfloor N/T \\rfloor)}`,
      what: '令 $T = k \\cdot d$ 交换底数与指数的枚举结构，把只依赖 $T$ 的约数连乘聚到一起。',
      why: '使外层指数只依赖 $\\lfloor N/T \\rfloor$，从而可以对底数前缀积做整除分块 + 快速幂（降幂取模 $\\mathrm{MOD}-1$）。',
    };
  }

  if (tacticId === 'squarefree-expand' && node.kind === 'prim' && node.fn === 'mu2') {
    const xTex = node.args[0] ? exprTexSimple(node.args[0]) : 'x';
    return {
      ...base,
      title: '无平方因子展开',
      beforeLatex: `\\mu^2(${xTex})`,
      afterLatex: `\\sum_{d=1}^{\\lfloor\\sqrt{${xTex}}\\rfloor} [d^2 \\mid ${xTex}]\\,\\mu(d)`,
      what: `利用容斥恒等式将 $${xTex}$ 是否无平方因子的判定展开为枚举至 $\\lfloor\\sqrt{${xTex}}\\rfloor$ 的平方整除和。`,
      why: '把难以拆解的 $\\mu^2$ 转化为可交换求和次序的 $[d^2 \\mid x]$ 守卫，只需线性筛到 $\\sqrt{N}$。',
    };
  }

  return base;
}
