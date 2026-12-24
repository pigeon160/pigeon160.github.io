import {
  collectExprVars,
  collectFactorFreeVars,
  type BigProdNode,
  type ComplexityClass,
  type ExponentExpr,
  type Factor,
  type IntExpr,
  type ProdNode,
  type SpnfRoot,
  type SumNode,
} from './ast';

export const COMPLEXITY_RANK: Record<ComplexityClass, number> = {
  'O(1)': 0,
  'O(sqrt(N))': 1,
  'O(sqrt(N) log N)': 2,
  'O(N^(2/3))': 3,
  'O(N / log N)': 4,
  'O(N)': 5,
  'O(N log log N)': 6,
  'O(N log N)': 7,
  'O(NM)': 8,
  'O(NM log N)': 9,
};

export interface ComplexityPair {
  precomp: ComplexityClass;
  query: ComplexityClass;
}

export interface ComplexityEstimate extends ComplexityPair {
  isDivisorBlockForm: boolean;
  explanation: string;
}

function maxComplexity(a: ComplexityClass, b: ComplexityClass): ComplexityClass {
  return COMPLEXITY_RANK[a] >= COMPLEXITY_RANK[b] ? a : b;
}

export function containsFloorDivByVar(expr: IntExpr, varName: string): boolean {
  if (expr.kind === 'floorDiv') {
    const numVars = collectExprVars(expr.num);
    const denVars = collectExprVars(expr.den);
    if (!numVars.has(varName) && denVars.has(varName)) return true;
  }
  switch (expr.kind) {
    case 'const':
    case 'var':
    case 'param':
      return false;
    case 'add':
    case 'sub':
    case 'mul':
      return containsFloorDivByVar(expr.left, varName) || containsFloorDivByVar(expr.right, varName);
    case 'div':
    case 'floorDiv':
    case 'mod':
      return containsFloorDivByVar(expr.num, varName) || containsFloorDivByVar(expr.den, varName);
    case 'sqrt_floor':
      return containsFloorDivByVar(expr.arg, varName);
    case 'sum_pair_pow':
      return containsFloorDivByVar(expr.a, varName) || containsFloorDivByVar(expr.b, varName);
    case 'min':
      return expr.args.some((a) => containsFloorDivByVar(a, varName));
    case 'gcd':
    case 'lcm':
      return containsFloorDivByVar(expr.a, varName) || containsFloorDivByVar(expr.b, varName);
  }
}

export function isPureQuotientExpr(expr: IntExpr, varName: string): boolean {
  if (!collectExprVars(expr).has(varName)) return true;
  if (expr.kind === 'floorDiv') {
    return (
      !collectExprVars(expr.num).has(varName) &&
      collectExprVars(expr.den).has(varName)
    );
  }
  if (expr.kind === 'sqrt_floor') {
    return isPureQuotientExpr(expr.arg, varName);
  }
  if (expr.kind === 'min') {
    return expr.args.every((a) => isPureQuotientExpr(a, varName));
  }
  return false;
}

function isPurePolyOfVar(expr: IntExpr, varName: string): boolean {
  if (expr.kind === 'const') return true;
  if (expr.kind === 'var') return expr.name === varName;
  if (expr.kind === 'mul') {
    return isPurePolyOfVar(expr.left, varName) && isPurePolyOfVar(expr.right, varName);
  }
  return false;
}

function isDivisorBlockFactor(f: Factor, outerVar: string): {
  kind: 'precomp' | 'quotient' | 'constant' | 'other';
  precompCost: ComplexityClass;
} {
  const free = collectFactorFreeVars(f);
  if (!free.has(outerVar)) {
    if (f.kind === 'closed_sum' && (f.fn === 'Factorial' || f.fn === 'PhiPrefixSym')) {
      return { kind: 'constant', precompCost: 'O(N)' };
    }
    return { kind: 'constant', precompCost: 'O(1)' };
  }

  switch (f.kind) {
    case 'prim': {
      if (
        f.args.length === 1 &&
        f.args[0].kind === 'var' &&
        f.args[0].name === outerVar &&
        ['mu', 'phi', 'id', 'id2', 'eps', 'one', 'd', 'sigma', 'fib', 'mu2'].includes(f.fn)
      ) {
        return {
          kind: 'precomp',
          precompCost: f.fn === 'id' || f.fn === 'id2' || f.fn === 'one' || f.fn === 'eps' ? 'O(1)' : 'O(N)',
        };
      }
      return { kind: 'other', precompCost: 'O(1)' };
    }

    case 'folded_conv':
    case 'folded_prod_conv': {
      if (f.arg.kind === 'var' && f.arg.name === outerVar) {
        return { kind: 'precomp', precompCost: f.precompCost };
      }
      return { kind: 'other', precompCost: 'O(1)' };
    }

    case 'closed_sum': {
      if (isPureQuotientExpr(f.upper, outerVar) && containsFloorDivByVar(f.upper, outerVar)) {
        const precompCost: ComplexityClass =
          f.fn === 'PhiPrefixSym' || f.fn === 'Factorial' ? 'O(N)' : 'O(1)';
        return { kind: 'quotient', precompCost };
      }
      if (f.fn === 'Factorial' && f.upper.kind === 'var' && f.upper.name === outerVar) {
        return { kind: 'precomp', precompCost: 'O(N)' };
      }
      return { kind: 'other', precompCost: 'O(1)' };
    }

    case 'int_atom': {
      if (f.expr.kind === 'var' && f.expr.name === outerVar) {
        return { kind: 'precomp', precompCost: 'O(1)' };
      }
      if (isPurePolyOfVar(f.expr, outerVar)) {
        return { kind: 'precomp', precompCost: 'O(1)' };
      }
      if (isPureQuotientExpr(f.expr, outerVar) && containsFloorDivByVar(f.expr, outerVar)) {
        return { kind: 'quotient', precompCost: 'O(1)' };
      }
      // Handle multiplicative products such as i * floor(K / i)
      if (f.expr.kind === 'mul') {
        const parts: IntExpr[] = [];
        const flatten = (e: IntExpr) => {
          if (e.kind === 'mul') {
            flatten(e.left);
            flatten(e.right);
          } else {
            parts.push(e);
          }
        };
        flatten(f.expr);
        let hasQ = false;
        let allOk = true;
        for (const part of parts) {
          if (!collectExprVars(part).has(outerVar) || isPurePolyOfVar(part, outerVar)) {
            continue;
          }
          if (isPureQuotientExpr(part, outerVar) && containsFloorDivByVar(part, outerVar)) {
            hasQ = true;
            continue;
          }
          allOk = false;
          break;
        }
        if (allOk && hasQ) {
          return { kind: 'quotient', precompCost: 'O(1)' };
        }
      }
      return { kind: 'other', precompCost: 'O(1)' };
    }

    case 'pow': {
      // Base precomputable with constant exponent (e.g. H(T)^2)
      if (f.exponent.kind === 'const') {
        return isDivisorBlockFactor(f.base, outerVar);
      }
      return { kind: 'other', precompCost: 'O(1)' };
    }

    case 'guard_indicator':
    case 'sum':
    case 'big_prod':
      return { kind: 'other', precompCost: 'O(1)' };
  }
}

function analyzeExponentForBlock(exp: ExponentExpr, outerVar: string): {
  isBlockExp: boolean;
  precomp: ComplexityClass;
} {
  if (exp.kind === 'sum') {
    return { isBlockExp: false, precomp: 'O(1)' };
  }
  if (exp.kind === 'prod') {
    let hasQuotient = false;
    let precomp: ComplexityClass = 'O(1)';
    for (const f of exp.factors) {
      if (f.kind === 'sum' || f.kind === 'big_prod') {
        return { isBlockExp: false, precomp: 'O(1)' };
      }
      const info = isDivisorBlockFactor(f, outerVar);
      precomp = maxComplexity(precomp, info.precompCost);
      if (info.kind === 'quotient') hasQuotient = true;
      else if (info.kind === 'other') return { isBlockExp: false, precomp: 'O(1)' };
    }
    return { isBlockExp: hasQuotient, precomp };
  }
  // IntExpr exponent
  if (isPureQuotientExpr(exp, outerVar) && containsFloorDivByVar(exp, outerVar)) {
    return { isBlockExp: true, precomp: 'O(1)' };
  }
  return { isBlockExp: false, precomp: 'O(1)' };
}

function getSumDepthInfo(node: SumNode | BigProdNode): {
  depth: number;
  hasDivisorsOrGuard: boolean;
  precomp: ComplexityClass;
} {
  let maxInnerDepth = 0;
  let hasDivisors = node.domain.kind === 'divisors' || node.guards.length > 0;
  let precomp: ComplexityClass = node.domain.kind === 'primes' ? 'O(N log log N)' : 'O(1)';

  const visitFactor = (f: Factor) => {
    if (f.kind === 'guard_indicator') hasDivisors = true;
    if (f.kind === 'folded_conv' || f.kind === 'folded_prod_conv') {
      precomp = maxComplexity(precomp, f.precompCost);
    } else if (f.kind === 'prim' && ['mu', 'phi', 'd', 'sigma', 'fib', 'mu2'].includes(f.fn)) {
      precomp = maxComplexity(precomp, 'O(N)');
    } else if (f.kind === 'closed_sum' && (f.fn === 'Factorial' || f.fn === 'PhiPrefixSym')) {
      precomp = maxComplexity(precomp, 'O(N)');
    } else if (f.kind === 'sum' || f.kind === 'big_prod') {
      const inner = getSumDepthInfo(f);
      if (inner.depth > maxInnerDepth) maxInnerDepth = inner.depth;
      if (inner.hasDivisorsOrGuard) hasDivisors = true;
      precomp = maxComplexity(precomp, inner.precomp);
    } else if (f.kind === 'pow') {
      visitFactor(f.base);
      if (f.exponent.kind === 'sum') {
        const inner = getSumDepthInfo(f.exponent);
        if (inner.depth > maxInnerDepth) maxInnerDepth = inner.depth;
        if (inner.hasDivisorsOrGuard) hasDivisors = true;
        precomp = maxComplexity(precomp, inner.precomp);
      } else if (f.exponent.kind === 'prod') {
        f.exponent.factors.forEach(visitFactor);
      }
    }
  };

  node.body.factors.forEach(visitFactor);

  return {
    depth: 1 + maxInnerDepth,
    hasDivisorsOrGuard: hasDivisors,
    precomp,
  };
}

function estimateFactorComplexity(f: Factor): ComplexityEstimate {
  if (f.kind === 'sum' || f.kind === 'big_prod') {
    return estimateComplexity(f);
  }
  if (f.kind === 'pow') {
    const baseEst = estimateFactorComplexity(f.base);
    let expEst: ComplexityEstimate = {
      precomp: 'O(1)',
      query: 'O(1)',
      isDivisorBlockForm: false,
      explanation: '',
    };
    if (f.exponent.kind === 'sum' || f.exponent.kind === 'prod') {
      expEst = estimateComplexity(f.exponent);
    }
    return {
      precomp: maxComplexity(baseEst.precomp, expEst.precomp),
      query: maxComplexity(baseEst.query, expEst.query),
      isDivisorBlockForm: baseEst.isDivisorBlockForm || expEst.isDivisorBlockForm,
      explanation: baseEst.explanation || expEst.explanation,
    };
  }
  if (f.kind === 'closed_sum' && (f.fn === 'Factorial' || f.fn === 'PhiPrefixSym')) {
    return {
      precomp: 'O(N)',
      query: 'O(1)',
      isDivisorBlockForm: false,
      explanation: '可预处理阶乘或欧拉前缀和，$O(1)$ 查询。',
    };
  }
  if (f.kind === 'folded_conv' || f.kind === 'folded_prod_conv') {
    return {
      precomp: f.precompCost,
      query: 'O(1)',
      isDivisorBlockForm: false,
      explanation: `已折叠预处理项 $${f.latex}$。`,
    };
  }
  return {
    precomp: 'O(1)',
    query: 'O(1)',
    isDivisorBlockForm: false,
    explanation: '常量或 $O(1)$ 闭式因子。',
  };
}

function estimateBigProdComplexity(root: BigProdNode): ComplexityEstimate {
  const innerLoops = root.body.factors.filter((f) => f.kind === 'sum' || f.kind === 'big_prod');

  if (
    root.domain.kind === 'range' &&
    root.guards.length === 0 &&
    innerLoops.length === 0 &&
    root.body.factors.length === 1 &&
    root.body.factors[0].kind === 'pow'
  ) {
    const pow = root.body.factors[0];
    const baseInfo = isDivisorBlockFactor(pow.base, root.variable);
    const expInfo = analyzeExponentForBlock(pow.exponent, root.variable);
    if (baseInfo.kind === 'precomp' && expInfo.isBlockExp) {
      const precomp = maxComplexity(baseInfo.precompCost, expInfo.precomp);
      return {
        precomp,
        query: 'O(sqrt(N) log N)',
        isDivisorBlockForm: true,
        explanation: `外层连乘 $${root.variable}$ 已化为 $H(${root.variable})^{G(\\lfloor N/${root.variable}\\rfloor)}$ 形态，预处理 $${precomp}$ 后可整除分块 + 快速幂降至 $O(\\sqrt{N} \\log N)$。`,
      };
    }
  }

  const depthInfo = getSumDepthInfo(root);
  if (depthInfo.depth >= 3) {
    return {
      precomp: depthInfo.precomp,
      query: 'O(NM log N)',
      isDivisorBlockForm: false,
      explanation: `当前连乘包含 ${depthInfo.depth} 层嵌套，查询复杂度过高。`,
    };
  }
  if (depthInfo.depth === 2) {
    return {
      precomp: depthInfo.precomp,
      query: 'O(NM)',
      isDivisorBlockForm: false,
      explanation: '当前为双重连乘遍历，需要转化为指数求和并反演。',
    };
  }
  return {
    precomp: depthInfo.precomp,
    query: 'O(N)',
    isDivisorBlockForm: false,
    explanation: '单层线性连乘。',
  };
}

function estimateProdNodeComplexity(root: ProdNode): ComplexityEstimate {
  if (root.factors.length === 0) {
    return {
      precomp: 'O(1)',
      query: 'O(1)',
      isDivisorBlockForm: false,
      explanation: '空乘积恒为 $1$。',
    };
  }
  let precomp: ComplexityClass = 'O(1)';
  let query: ComplexityClass = 'O(1)';
  let anyBlock = false;
  for (const f of root.factors) {
    const est = estimateFactorComplexity(f);
    precomp = maxComplexity(precomp, est.precomp);
    query = maxComplexity(query, est.query);
    if (est.isDivisorBlockForm) anyBlock = true;
  }
  return {
    precomp,
    query,
    isDivisorBlockForm: anyBlock,
    explanation: anyBlock
      ? `乘积已拆分为独立预处理项与整除分块快速幂，整体查询 $${query}$。`
      : `各乘积因子综合复杂度为 ($${precomp}$, $${query}$)。`,
  };
}

/**
 * Pure structural complexity estimator returning { precomp, query }.
 * Win detection relies strictly on this estimator — zero hardcoded step scripts.
 */
export function estimateComplexity(root: SpnfRoot): ComplexityEstimate {
  if (root.kind === 'linear') {
    if (root.terms.length === 0) {
      return {
        precomp: 'O(1)',
        query: 'O(1)',
        isDivisorBlockForm: false,
        explanation: '空表达式恒为 $0$。',
      };
    }
    let precomp: ComplexityClass = 'O(1)';
    let query: ComplexityClass = 'O(1)';
    let anyBlock = false;
    let allBlockOrConst = true;
    for (const term of root.terms) {
      const est = estimateComplexity(term.expr);
      precomp = maxComplexity(precomp, est.precomp);
      query = maxComplexity(query, est.query);
      if (est.isDivisorBlockForm) anyBlock = true;
      else if (est.query !== 'O(1)') allBlockOrConst = false;
    }
    const isDivisorBlockForm = anyBlock && allBlockOrConst;
    return {
      precomp,
      query,
      isDivisorBlockForm,
      explanation: isDivisorBlockForm
        ? `线性组合中各项已化为 $O(1)$ 闭式或数论分块形态，整体预处理 $${precomp}$、查询 $${query}$。`
        : `线性组合综合复杂度为 ($${precomp}$, $${query}$)，请继续化简各项。`,
    };
  }
  if (root.kind === 'prod') {
    return estimateProdNodeComplexity(root);
  }
  if (root.kind === 'big_prod') {
    return estimateBigProdComplexity(root);
  }

  const innerSums = root.body.factors.filter((f): f is SumNode => f.kind === 'sum');
  const innerBigProds = root.body.factors.filter((f): f is BigProdNode => f.kind === 'big_prod');

  // Case 1: Clean single-loop divisor sum over a parameter: Sum(d | N, ...)
  if (
    root.domain.kind === 'divisors' &&
    root.guards.length === 0 &&
    innerSums.length === 0 &&
    innerBigProds.length === 0 &&
    root.domain.of.kind === 'param'
  ) {
    let precomp: ComplexityClass = 'O(1)';
    let allClean = true;
    for (const f of root.body.factors) {
      const info = isDivisorBlockFactor(f, root.variable);
      precomp = maxComplexity(precomp, info.precompCost);
      if (info.kind === 'other') allClean = false;
    }
    if (allClean) {
      return {
        precomp,
        query: 'O(sqrt(N))',
        isDivisorBlockForm: true,
        explanation: `外层仅枚举参数 $${root.domain.of.name}$ 的约数 $${root.variable}$，单次查询只需 $O(\\sqrt{${root.domain.of.name}})$。`,
      };
    }
  }

  // Case 2: Primes outer sum over O(1) closed prefix sums (e.g. L24 Luogu P2568)
  if (
    root.domain.kind === 'primes' &&
    root.guards.length === 0 &&
    innerSums.length === 0 &&
    innerBigProds.length === 0
  ) {
    let precomp: ComplexityClass = 'O(N)';
    let allClosedOrConst = true;
    for (const f of root.body.factors) {
      const info = isDivisorBlockFactor(f, root.variable);
      if (info.kind === 'other') {
        allClosedOrConst = false;
        break;
      }
      if (f.kind === 'closed_sum' && f.fn === 'PhiPrefixSym') {
        precomp = maxComplexity(precomp, 'O(N)');
      } else {
        precomp = maxComplexity(precomp, info.precompCost);
      }
    }
    if (allClosedOrConst && root.body.factors.length > 0) {
      return {
        precomp,
        query: 'O(N / log N)',
        isDivisorBlockForm: true,
        explanation: `外层仅枚举质数 $${root.variable} \\le N$，内层为 $O(1)$ 前缀和闭式，查询复杂度为 $O(N / \\log N)$。`,
      };
    }
  }

  // Case 3: SqrtFloor upper-bound single-loop sum (e.g. L22 Luogu P4318)
  if (
    root.domain.kind === 'range' &&
    root.domain.to.kind === 'sqrt_floor' &&
    root.guards.length === 0 &&
    innerSums.length === 0 &&
    innerBigProds.length === 0
  ) {
    let allClean = true;
    let needsSqrtSieve = false;
    for (const f of root.body.factors) {
      const info = isDivisorBlockFactor(f, root.variable);
      if (info.kind === 'other') {
        allClean = false;
        break;
      }
      if (info.kind === 'precomp' && COMPLEXITY_RANK[info.precompCost] >= COMPLEXITY_RANK['O(N)']) {
        needsSqrtSieve = true;
      }
    }
    if (allClean) {
      const precomp: ComplexityClass = needsSqrtSieve ? 'O(sqrt(N))' : 'O(1)';
      return {
        precomp,
        query: 'O(sqrt(N))',
        isDivisorBlockForm: true,
        explanation: `外层仅枚举至 $\\lfloor \\sqrt{N} \\rfloor$，仅需线性筛至 $\\sqrt{N}$ 即可 $O(\\sqrt{N})$ 直接求解。`,
      };
    }
  }

  // Case 4: Clean single-loop divisor-block form
  if (
    root.domain.kind === 'range' &&
    root.guards.length === 0 &&
    innerSums.length === 0 &&
    innerBigProds.length === 0
  ) {
    let hasQuotient = false;
    let hasOther = false;
    let precomp: ComplexityClass = 'O(1)';

    for (const f of root.body.factors) {
      const info = isDivisorBlockFactor(f, root.variable);
      precomp = maxComplexity(precomp, info.precompCost);
      if (info.kind === 'quotient') hasQuotient = true;
      else if (info.kind === 'other') hasOther = true;
    }

    if (hasQuotient && !hasOther) {
      return {
        precomp,
        query: 'O(sqrt(N))',
        isDivisorBlockForm: true,
        explanation: `外层 $${root.variable}$ 已分离为可预处理项与下取整闭式，可直接使用数论分块降至 $O(\\sqrt{N})$。`,
      };
    }

    if (root.body.factors.every((f) => !collectFactorFreeVars(f).has(root.variable))) {
      return {
        precomp: 'O(1)',
        query: 'O(N)',
        isDivisorBlockForm: false,
        explanation: '求和主体与循环变量无关，请使用「闭式折叠」将其化为 $O(1)$ 闭式。',
      };
    }

    return {
      precomp,
      query: 'O(N)',
      isDivisorBlockForm: false,
      explanation: `单层循环 $${root.variable}$，尚未形成可跳跃的数论分块结构。`,
    };
  }

  // Fallback for nested sums
  const depthInfo = getSumDepthInfo(root);

  if (root.body.factors.some((f) => f.kind === 'sum')) {
    const allSubEstimates = innerSums.map((s) => estimateComplexity(s));
    if (
      root.domain.kind === 'range' &&
      root.guards.length === 0 &&
      root.body.factors.every((f) => {
        if (f.kind === 'sum') return true;
        return !collectFactorFreeVars(f).has(root.variable) || isDivisorBlockFactor(f, root.variable).kind === 'precomp';
      }) &&
      allSubEstimates.every((e) => e.query === 'O(sqrt(N))')
    ) {
      let maxPrecomp: ComplexityClass = depthInfo.precomp;
      for (const e of allSubEstimates) maxPrecomp = maxComplexity(maxPrecomp, e.precomp);
      return {
        precomp: maxPrecomp,
        query: 'O(N)',
        isDivisorBlockForm: false,
        explanation: '内层已完成数论分块，但外层仍需线性遍历（可继续合并变量 $T = k \\cdot d$）。',
      };
    }
  }

  if (depthInfo.depth >= 3) {
    return {
      precomp: depthInfo.precomp,
      query: 'O(NM log N)',
      isDivisorBlockForm: false,
      explanation: `当前包含 ${depthInfo.depth} 层嵌套求和，查询复杂度过高。`,
    };
  }

  if (depthInfo.depth === 2) {
    return {
      precomp: depthInfo.precomp,
      query: 'O(NM)',
      isDivisorBlockForm: false,
      explanation: '当前为双重循环遍历，需要反演或换序消除内层耦合。',
    };
  }

  return {
    precomp: depthInfo.precomp,
    query: 'O(N)',
    isDivisorBlockForm: false,
    explanation: '单层线性求和。',
  };
}

export function meetsTargetComplexity(
  actual: ComplexityPair,
  target: ComplexityPair
): boolean {
  return (
    COMPLEXITY_RANK[actual.precomp] <= COMPLEXITY_RANK[target.precomp] &&
    COMPLEXITY_RANK[actual.query] <= COMPLEXITY_RANK[target.query]
  );
}