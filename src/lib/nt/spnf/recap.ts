import type {
  ClosedSumFn,
  Domain,
  ExponentExpr,
  Factor,
  FoldedConvFactor,
  FoldedProdConvFactor,
  Guard,
  IntExpr,
  PrimFnName,
  SpnfNode,
  SpnfRoot,
} from './ast';
import { estimateComplexity, type ComplexityPair } from './complexity';
import type { TacticId } from './tactics';

export interface ProofHistoryStep {
  ast: SpnfRoot;
  note: string;
  tacticId?: TacticId;
}

export interface RecapLevelMeta {
  id?: string;
  index?: number;
  title?: string;
  sourceTag?: string;
  targetComplexity?: ComplexityPair;
}

export type CppArchetype =
  | 'prod-block'
  | 'dujiao-block'
  | 'sqrt-mobius'
  | 'prime-phi-sym'
  | 'sieve-block';

export interface CppBlueprint {
  archetype: CppArchetype;
  archetypeLabel: string;
  complexity: ComplexityPair;
  code: string;
  pitfalls: string[];
}

/* ----------------------------- LaTeX Serializer -------------------------------- */

const PRIM_LATEX: Record<PrimFnName, string> = {
  mu: '\\mu',
  mu2: '\\mu^2',
  phi: '\\varphi',
  id: '\\mathrm{id}',
  id2: '\\mathrm{id}_2',
  eps: '\\varepsilon',
  one: '\\mathbf{1}',
  d: 'd',
  sigma: '\\sigma_1',
  gcd: '\\gcd',
  lcm: '\\mathrm{lcm}',
  fib: '\\mathrm{Fib}',
  pow2: '2',
};

function intExprToLatex(expr: IntExpr, parentPrec = 0): string {
  switch (expr.kind) {
    case 'const':
      return `${expr.value}`;
    case 'var':
    case 'param':
      return expr.name;
    case 'add': {
      const s = `${intExprToLatex(expr.left, 1)} + ${intExprToLatex(expr.right, 1)}`;
      return parentPrec > 1 ? `(${s})` : s;
    }
    case 'sub': {
      const s = `${intExprToLatex(expr.left, 1)} - ${intExprToLatex(expr.right, 2)}`;
      return parentPrec > 1 ? `(${s})` : s;
    }
    case 'mul': {
      const s = `${intExprToLatex(expr.left, 2)} \\cdot ${intExprToLatex(expr.right, 2)}`;
      return parentPrec > 2 ? `(${s})` : s;
    }
    case 'div':
      return `\\frac{${intExprToLatex(expr.num, 0)}}{${intExprToLatex(expr.den, 0)}}`;
    case 'floorDiv':
      return `\\lfloor \\frac{${intExprToLatex(expr.num, 0)}}{${intExprToLatex(expr.den, 0)}} \\rfloor`;
    case 'mod': {
      const s = `${intExprToLatex(expr.num, 2)} \\bmod ${intExprToLatex(expr.den, 2)}`;
      return parentPrec > 2 ? `(${s})` : s;
    }
    case 'sqrt_floor':
      return `\\lfloor \\sqrt{${intExprToLatex(expr.arg, 0)}} \\rfloor`;
    case 'sum_pair_pow':
      return `(${intExprToLatex(expr.a, 0)} + ${intExprToLatex(expr.b, 0)})^{${expr.exp}}`;
    case 'min':
      return `\\min(${expr.args.map((a) => intExprToLatex(a, 0)).join(', ')})`;
    case 'gcd':
      return `\\gcd(${intExprToLatex(expr.a, 0)}, ${intExprToLatex(expr.b, 0)})`;
    case 'lcm':
      return `\\mathrm{lcm}(${intExprToLatex(expr.a, 0)}, ${intExprToLatex(expr.b, 0)})`;
  }
}

function guardToLatex(g: Guard): string {
  switch (g.kind) {
    case 'gcd_eq':
      return `\\gcd(${intExprToLatex(g.a)}, ${intExprToLatex(g.b)}) = ${intExprToLatex(g.value)}`;
    case 'gcd_neq':
      return `\\gcd(${intExprToLatex(g.a)}, ${intExprToLatex(g.b)}) \\neq ${intExprToLatex(g.value)}`;
    case 'gcd_prime':
      return `\\gcd(${intExprToLatex(g.a)}, ${intExprToLatex(g.b)}) \\in \\mathbb{P}`;
    case 'divides':
      return `${intExprToLatex(g.divisor)} \\mid ${intExprToLatex(g.dividend)}`;
    case 'square_divides':
      return `${intExprToLatex(g.divisor)}^2 \\mid ${intExprToLatex(g.dividend)}`;
    case 'is_prime':
      return `${intExprToLatex(g.value)} \\in \\mathbb{P}`;
  }
}

function domainBoundsLatex(variable: string, domain: Domain): string {
  if (domain.kind === 'range') {
    return `{${variable}=${intExprToLatex(domain.from)}}^{${intExprToLatex(domain.to)}}`;
  }
  if (domain.kind === 'divisors') {
    return `{${variable} \\mid ${intExprToLatex(domain.of)}}`;
  }
  return `{${variable} \\in \\mathbb{P}}^{${intExprToLatex(domain.to)}}`;
}

function closedSumToLatex(fn: ClosedSumFn, upper: IntExpr, power?: number): string {
  const u = intExprToLatex(upper);
  switch (fn) {
    case 'S0':
      return `S_0(${u})`;
    case 'S1':
      return `S_1(${u})`;
    case 'S2':
      return `S_2(${u})`;
    case 'D':
      return `D(${u})`;
    case 'Factorial':
      return `(${u})!`;
    case 'PhiPrefixSym':
      return `(2 S_{\\varphi}(${u}) - 1)`;
    case 'SumPairPowClosed':
      return `G_{${power ?? 2}}(${u})`;
  }
}

function exponentToLatex(exp: ExponentExpr): string {
  if (exp.kind === 'sum' || exp.kind === 'prod') return astToLatex(exp);
  return intExprToLatex(exp);
}

export function astToLatex(node: SpnfNode): string {
  switch (node.kind) {
    case 'linear': {
      if (node.terms.length === 0) return '0';
      return node.terms
        .map((t, idx) => {
          const body = astToLatex(t.expr);
          if (idx === 0) return t.sign === 1 ? body : `- ${body}`;
          return t.sign === 1 ? `+ ${body}` : `- ${body}`;
        })
        .join(' ');
    }
    case 'sum': {
      const guards = node.guards.length
        ? `${node.guards.map((g) => `[${guardToLatex(g)}]`).join(' ')} `
        : '';
      return `\\sum_${domainBoundsLatex(node.variable, node.domain)} ${guards}${astToLatex(node.body)}`;
    }
    case 'big_prod': {
      const guards = node.guards.length
        ? `${node.guards.map((g) => `[${guardToLatex(g)}]`).join(' ')} `
        : '';
      return `\\prod_${domainBoundsLatex(node.variable, node.domain)} ${guards}${astToLatex(node.body)}`;
    }
    case 'prod':
      if (node.factors.length === 0) return '1';
      return node.factors.map(astToLatex).join(' \\cdot ');
    case 'prim':
      if (node.fn === 'pow2') {
        return `2^{${intExprToLatex(node.args[0])}}`;
      }
      return `${PRIM_LATEX[node.fn]}(${node.args.map((a) => intExprToLatex(a)).join(', ')})`;
    case 'folded_conv':
    case 'folded_prod_conv':
      return node.latex;
    case 'closed_sum':
      return closedSumToLatex(node.fn, node.upper, node.power);
    case 'int_atom':
      return intExprToLatex(node.expr);
    case 'guard_indicator':
      return `[${guardToLatex(node.guard)}]`;
    case 'pow': {
      const baseTex = astToLatex(node.base);
      const wrapBase =
        node.base.kind === 'big_prod' ||
        node.base.kind === 'sum' ||
        node.base.kind === 'closed_sum' ||
        node.base.kind === 'pow';
      return `${wrapBase ? `\\left(${baseTex}\\right)` : baseTex}^{${exponentToLatex(node.exponent)}}`;
    }
  }
}

/* ----------------------------- Markdown Exporter ------------------------------- */

function complexityToLatex(c: ComplexityPair['precomp']): string {
  return c
    .replace('sqrt(N)', '\\sqrt{N}')
    .replace('N^(2/3)', 'N^{2/3}')
    .replace('log log', '\\log\\log')
    .replace('log N', '\\log N');
}

export function exportProofMarkdown(
  history: readonly ProofHistoryStep[],
  levelMeta?: RecapLevelMeta
): string {
  const lines: string[] = [];
  const headerTitle = levelMeta?.title
    ? `推柿子推导复盘：${levelMeta.index !== undefined ? `L${levelMeta.index} ` : ''}${levelMeta.title}`
    : '推柿子推导复盘';

  lines.push(`# ${headerTitle}`);
  lines.push('');

  if (levelMeta?.sourceTag) {
    lines.push(`- 题源：${levelMeta.sourceTag}`);
  }
  if (history.length > 0) {
    const startC = estimateComplexity(history[0].ast);
    const endC = estimateComplexity(history[history.length - 1].ast);
    lines.push(
      `- 复杂度演进：$(${complexityToLatex(startC.precomp)}, ${complexityToLatex(startC.query)}) \\longrightarrow (${complexityToLatex(endC.precomp)}, ${complexityToLatex(endC.query)})$`
    );
    lines.push(`- 总步数：${Math.max(0, history.length - 1)} 步`);
  }
  lines.push('');

  history.forEach((step, idx) => {
    const comp = estimateComplexity(step.ast);
    const title =
      idx === 0
        ? `## 初始表达式`
        : `## Step ${idx}${step.tacticId ? ` · \`${step.tacticId}\`` : ''}`;
    lines.push(title);
    if (step.note) {
      lines.push('');
      lines.push(step.note);
    }
    lines.push('');
    lines.push(`$$`);
    lines.push(astToLatex(step.ast));
    lines.push(`$$`);
    lines.push('');
    lines.push(
      `> 当前复杂度：预处理 $${complexityToLatex(comp.precomp)}$，单次查询 $${complexityToLatex(comp.query)}$`
    );
    lines.push('');
  });

  return lines.join('\n').trim() + '\n';
}

/* ------------------------ AST-Driven C++20 Blueprint --------------------------- */

interface AstFeatures {
  hasBigProd: boolean;
  hasFoldedProdConv: boolean;
  hasFib: boolean;
  hasFactorial: boolean;
  hasNegativePow: boolean;
  hasDujiao: boolean;
  dujiaoLabels: string[];
  hasSqrtBound: boolean;
  hasPrimePhiSym: boolean;
  hasDivisorParamRoot: boolean;
  closedSums: Set<ClosedSumFn>;
  foldedConvLabels: string[];
  primFns: Set<PrimFnName>;
  hasTwoParams: boolean;
  hasLinear: boolean;
  hasPow2: boolean;
  hasModOrFloorMul: boolean;
}

function scanAstFeatures(root: SpnfRoot): AstFeatures {
  const features: AstFeatures = {
    hasBigProd: false,
    hasFoldedProdConv: false,
    hasFib: false,
    hasFactorial: false,
    hasNegativePow: false,
    hasDujiao: false,
    dujiaoLabels: [],
    hasSqrtBound: false,
    hasPrimePhiSym: false,
    hasDivisorParamRoot:
      root.kind === 'sum' && root.domain.kind === 'divisors' && root.domain.of.kind === 'param',
    closedSums: new Set(),
    foldedConvLabels: [],
    primFns: new Set(),
    hasTwoParams: false,
    hasLinear: root.kind === 'linear',
    hasPow2: false,
    hasModOrFloorMul: false,
  };

  const scanExpr = (expr: IntExpr) => {
    switch (expr.kind) {
      case 'param':
        if (expr.name === 'M') features.hasTwoParams = true;
        return;
      case 'sqrt_floor':
        features.hasSqrtBound = true;
        scanExpr(expr.arg);
        return;
      case 'mul':
        if (
          expr.left.kind === 'floorDiv' ||
          expr.right.kind === 'floorDiv'
        ) {
          features.hasModOrFloorMul = true;
        }
        scanExpr(expr.left);
        scanExpr(expr.right);
        return;
      case 'add':
      case 'sub':
        scanExpr(expr.left);
        scanExpr(expr.right);
        return;
      case 'mod':
        features.hasModOrFloorMul = true;
        scanExpr(expr.num);
        scanExpr(expr.den);
        return;
      case 'div':
      case 'floorDiv':
        scanExpr(expr.num);
        scanExpr(expr.den);
        return;
      case 'sum_pair_pow':
      case 'gcd':
      case 'lcm':
        scanExpr(expr.a);
        scanExpr(expr.b);
        return;
      case 'min':
        expr.args.forEach(scanExpr);
        return;
      case 'const':
      case 'var':
        return;
    }
  };

  const scanDomain = (d: Domain) => {
    if (d.kind === 'range') {
      scanExpr(d.from);
      scanExpr(d.to);
    } else if (d.kind === 'divisors') {
      scanExpr(d.of);
    } else {
      scanExpr(d.to);
    }
  };

  const scanFactor = (f: Factor) => {
    switch (f.kind) {
      case 'prim':
        features.primFns.add(f.fn);
        if (f.fn === 'fib') features.hasFib = true;
        if (f.fn === 'pow2') features.hasPow2 = true;
        f.args.forEach(scanExpr);
        return;
      case 'folded_conv': {
        const fc = f as FoldedConvFactor;
        if (fc.precompCost === 'O(N^(2/3))') {
          features.hasDujiao = true;
          features.dujiaoLabels.push(fc.label);
        } else {
          features.foldedConvLabels.push(fc.label);
        }
        scanExpr(fc.arg);
        scanFactor(fc.definition);
        return;
      }
      case 'folded_prod_conv': {
        const fpc = f as FoldedProdConvFactor;
        features.hasFoldedProdConv = true;
        features.foldedConvLabels.push(fpc.label);
        scanExpr(fpc.arg);
        scanFactor(fpc.definition);
        return;
      }
      case 'closed_sum':
        features.closedSums.add(f.fn);
        if (f.fn === 'Factorial') features.hasFactorial = true;
        if (f.fn === 'PhiPrefixSym') features.hasPrimePhiSym = true;
        scanExpr(f.upper);
        return;
      case 'int_atom':
        scanExpr(f.expr);
        return;
      case 'guard_indicator':
        return;
      case 'pow':
        if (f.exponent.kind === 'const' && f.exponent.value < 0) {
          features.hasNegativePow = true;
        }
        scanFactor(f.base);
        if (f.exponent.kind === 'sum' || f.exponent.kind === 'prod') {
          scanNode(f.exponent);
        } else {
          scanExpr(f.exponent);
        }
        return;
      case 'sum':
        scanDomain(f.domain);
        f.body.factors.forEach(scanFactor);
        return;
      case 'big_prod':
        features.hasBigProd = true;
        scanDomain(f.domain);
        f.body.factors.forEach(scanFactor);
        return;
    }
  };

  const scanNode = (node: SpnfRoot) => {
    if (node.kind === 'linear') {
      features.hasLinear = true;
      node.terms.forEach((t) => scanNode(t.expr));
      return;
    }
    if (node.kind === 'prod') {
      node.factors.forEach(scanFactor);
      return;
    }
    if (node.kind === 'big_prod') {
      features.hasBigProd = true;
    }
    scanDomain(node.domain);
    node.body.factors.forEach(scanFactor);
  };

  scanNode(root);
  return features;
}

function classifyArchetype(root: SpnfRoot, features: AstFeatures): CppArchetype {
  if (features.hasBigProd || features.hasFoldedProdConv) return 'prod-block';
  if (features.hasDujiao) return 'dujiao-block';
  if (features.hasPrimePhiSym && root.kind === 'sum' && root.domain.kind === 'primes') {
    return 'prime-phi-sym';
  }
  if (features.hasSqrtBound && root.kind === 'sum' && root.domain.kind === 'range') {
    return 'sqrt-mobius';
  }
  return 'sieve-block';
}

function renderClosedHelperSnippets(closedSums: Set<ClosedSumFn>, modConst: boolean): string[] {
  const helpers: string[] = [];
  if (closedSums.has('S1')) {
    helpers.push(
      modConst
        ? 'auto S1 = [&](long long x) -> long long { x %= MOD; return x * (x + 1) % MOD * INV2 % MOD; };'
        : 'auto S1 = [&](long long x) -> __int128 { return (__int128)x * (x + 1) / 2; };'
    );
  }
  if (closedSums.has('S2')) {
    helpers.push(
      modConst
        ? 'auto S2 = [&](long long x) -> long long { x %= MOD; return x * (x + 1) % MOD * (2 * x + 1) % MOD * INV6 % MOD; };'
        : 'auto S2 = [&](long long x) -> __int128 { return (__int128)x * (x + 1) * (2 * x + 1) / 6; };'
    );
  }
  if (closedSums.has('SumPairPowClosed')) {
    helpers.push(
      'auto G2 = [&](long long u) -> long long { long long s1 = S1(u), s2 = S2(u); return (2 * (u % MOD) % MOD * s2 + 2 * s1 % MOD * s1) % MOD; };'
    );
  }
  return helpers;
}

/**
 * Dynamically synthesizes a C++20 reference skeleton solely from the simplified final AST.
 * Never hardcodes per-level complete templates.
 */
export function synthesizeCppBlueprint(
  finalAst: SpnfRoot,
  levelMeta?: RecapLevelMeta
): CppBlueprint {
  const complexity = estimateComplexity(finalAst);
  const features = scanAstFeatures(finalAst);
  const archetype = classifyArchetype(finalAst, features);
  const titleComment = levelMeta?.title ? ` // ${levelMeta.title}` : '';

  if (archetype === 'prod-block') {
    const precompLines = [
      'constexpr long long MOD = 1' + "'" + '000' + "'" + '000' + "'" + '007;',
      'constexpr long long EXP_MOD = MOD - 1; // 费马小定理指数降幂',
      'long long qpow(long long a, long long b) {',
      '    long long r = 1; a %= MOD;',
      '    for (; b > 0; b >>= 1, a = a * a % MOD) if (b & 1) r = r * a % MOD;',
      '    return r;',
      '}',
    ];
    if (features.hasFactorial) {
      precompLines.push(
        'vector<long long> fact(MAXN + 1, 1);',
        'for (int i = 1; i <= MAXN; ++i) fact[i] = fact[i - 1] * i % MOD;'
      );
    }
    if (features.hasFib) {
      precompLines.push(
        'vector<long long> F(MAXN + 1, 0), invF(MAXN + 1, 1);',
        'F[1] = 1; for (int i = 2; i <= MAXN; ++i) F[i] = (F[i - 1] + F[i - 2]) % MOD;',
        'for (int i = 1; i <= MAXN; ++i) invF[i] = qpow(F[i], MOD - 2);'
      );
    } else {
      precompLines.push(
        'vector<long long> F(MAXN + 1, 1), invF(MAXN + 1, 1);',
        'for (int i = 1; i <= MAXN; ++i) { F[i] = i; invF[i] = qpow(F[i], MOD - 2); }'
      );
    }
    precompLines.push(
      '// 预处理 H(T) = prod_{k|T} F(k)^{mu(T/k)} 及其前缀积 preH[T]',
      'vector<long long> H(MAXN + 1, 1), preH(MAXN + 1, 1), invH(MAXN + 1, 1);',
      'for (int k = 1; k <= MAXN; ++k) {',
      '    for (int d = 1; k * d <= MAXN; ++d) {',
      '        int T = k * d;',
      '        if (mu[d] == 1) H[T] = H[T] * F[k] % MOD;',
      '        else if (mu[d] == -1) H[T] = H[T] * invF[k] % MOD;',
      '    }',
      '}',
      'for (int T = 1; T <= MAXN; ++T) {',
      '    preH[T] = preH[T - 1] * H[T] % MOD;',
      '    invH[T] = qpow(preH[T], MOD - 2);',
      '}'
    );

    const queryLines = [
      'long long solve_prod(long long N, long long M) {',
      '    long long lim = min(N, M), core = 1;',
      '    for (long long l = 1, r; l <= lim; l = r + 1) {',
      '        r = min(N / (N / l), M / (M / l));',
      '        long long seg = preH[r] * invH[l - 1] % MOD;',
      '        long long exp = ((N / l) % EXP_MOD) * ((M / l) % EXP_MOD) % EXP_MOD;',
      '        core = core * qpow(seg, exp) % MOD;',
      '    }',
    ];
    if (features.hasFactorial && features.hasNegativePow) {
      queryLines.push(
        '    long long num = qpow(fact[N], M % EXP_MOD) * qpow(fact[M], N % EXP_MOD) % MOD;',
        '    return num * qpow(qpow(core, 2), MOD - 2) % MOD;'
      );
    } else if (features.hasNegativePow) {
      queryLines.push('    return qpow(core, MOD - 2);');
    } else {
      queryLines.push('    return core;');
    }
    queryLines.push('}');

    const pitfalls = [
      '指数必须对 `MOD - 1` 取模（费马小定理降幂），严禁对 `MOD` 取模后再做快速幂。',
      '若含负指数（如 `mu[d] == -1` 或 `/ gcd^2`），预处理逆元 `invF`、`invH` 可避免分块内重复求逆。',
      '当 `N, M <= 10^6` 时 `O(N log N)` 预处理总耗时与内存可控；若含 `EXP_MOD` 乘法注意防 `int64` 溢出。',
    ];

    return {
      archetype,
      archetypeLabel: '连乘卷积 + 整除分块快速幂',
      complexity,
      code: [`// C++20 连乘反演骨架${titleComment}`, ...precompLines, '', ...queryLines].join('\n'),
      pitfalls,
    };
  }

  if (archetype === 'dujiao-block') {
    const labelHint = features.dujiaoLabels.join(', ') || 'f';
    const isCycleBinary = features.dujiaoLabels.some((l) => l.includes('f_cyc'));
    const helpers = renderClosedHelperSnippets(features.closedSums, true);
    const code = isCycleBinary
      ? [
          `// C++20 杜教筛 + 整除分块骨架${titleComment}`,
          `// 识别到的杜教筛目标：${labelHint}（配对 g = 1, f_cyc * 1 = 2^id）`,
          'constexpr long long MOD = 1' + "'" + '000' + "'" + '000' + "'" + '007;',
          'long long qpow(long long a, long long b) {',
          '    long long r = 1; a %= MOD;',
          '    for (; b > 0; b >>= 1, a = a * a % MOD) if (b & 1) r = r * a % MOD;',
          '    return r;',
          '}',
          'long long prefixH(long long n) {',
          '    // H(n) = sum_{i=1}^n 2^i = 2^(n+1) - 2',
          '    return (qpow(2, n + 1) - 2 + MOD) % MOD;',
          '}',
          'unordered_map<long long, long long> memoS;',
          'long long getS(long long n) {',
          '    if (n <= LIMIT) return preF[n]; // LIMIT ≈ N^(2/3) 预处理最短周期前缀和',
          '    if (auto it = memoS.find(n); it != memoS.end()) return it->second;',
          '    long long res = prefixH(n);',
          '    for (long long l = 2, r; l <= n; l = r + 1) {',
          '        r = n / (n / l);',
          '        long long segG = (r - l + 1) % MOD; // g = 1 的区间和',
          '        res = (res - segG * getS(n / l) % MOD + MOD) % MOD;',
          '    }',
          '    return memoS[n] = res;',
          '}',
          '',
          'long long solve(long long N) {',
          '    long long ans = 0;',
          '    for (long long l = 1, r; l <= N; l = r + 1) {',
          '        r = N / (N / l);',
          '        long long seg = (getS(r) - getS(l - 1) + MOD) % MOD;',
          '        ans = (ans + seg * ((N / l) % MOD)) % MOD;',
          '    }',
          '    return ans;',
          '}',
        ].join('\n')
      : [
          `// C++20 杜教筛 + 整除分块骨架${titleComment}`,
          `// 识别到的杜教筛目标：${labelHint}`,
          'constexpr long long MOD = 1' + "'" + '000' + "'" + '000' + "'" + '007;',
          'unordered_map<long long, long long> memoS;',
          'long long getS(long long n) {',
          '    if (n <= LIMIT) return preF[n]; // LIMIT ≈ N^(2/3) 线性筛预处理',
          '    if (auto it = memoS.find(n); it != memoS.end()) return it->second;',
          '    long long res = prefixH(n); // 对应 H(n) = sum_{i=1}^n (f * g)(i)',
          '    for (long long l = 2, r; l <= n; l = r + 1) {',
          '        r = n / (n / l);',
          '        long long segG = (prefixG(r) - prefixG(l - 1) + MOD) % MOD;',
          '        res = (res - segG * getS(n / l) % MOD + MOD) % MOD;',
          '    }',
          '    return memoS[n] = res * invG1 % MOD;',
          '}',
          '',
          'long long solve(long long N, long long M) {',
          ...helpers.map((h) => `    ${h}`),
          '    long long lim = min(N, M), ans = 0;',
          '    for (long long l = 1, r; l <= lim; l = r + 1) {',
          '        r = min(N / (N / l), M / (M / l));',
          '        long long seg = (getS(r) - getS(l - 1) + MOD) % MOD;',
          features.closedSums.has('S1')
            ? '        ans = (ans + seg * S1(N / l) % MOD * S1(M / l)) % MOD;'
            : '        ans = (ans + seg * ((N / l) % MOD) % MOD * ((M / l) % MOD)) % MOD;',
          '    }',
          '    return ans;',
          '}',
        ].join('\n');

    return {
      archetype,
      archetypeLabel: isCycleBinary ? '杜教筛（等比前缀和）+ 整除分块' : '杜教筛 + 整除分块',
      complexity,
      code,
      pitfalls: isCycleBinary
        ? [
            '指数 `n + 1` 在 `n <= 10^10` 时注意用 `long long` 传参或按费马小定理对 `MOD - 1` 取模。',
            '内层分块起点必须是 `l = 2`（否则会无限递归 `getS(n)`）。',
            '预处理 `f_cyc[1..LIMIT]` 时可用倍数法：`for i: f[i] += 2^i; for j=2i: f[j] -= f[i]`，避免逐个筛 `mu`。',
          ]
        : [
            '杜教筛线性筛阈值 `LIMIT` 建议取 `N^(2/3)` 左右（如 `N = 10^10` 时取 `5e6`），避免记忆化退化。',
            '内层分块起点是 `l = 2`（不能从 `1` 开始，否则会无限递归 `getS(n)`）。',
            '乘法与减法取模务必使用 `+ MOD) % MOD` 并警惕 `N <= 10^10` 时 `n * (n + 1)` 溢出 `int64`。',
          ],
    };
  }

  if (archetype === 'sqrt-mobius') {
    const code = [
      `// C++20 根号莫比乌斯容斥骨架${titleComment}`,
      'long long count_squarefree(long long N) {',
      '    long long lim = sqrtl((long double)N);',
      '    while ((lim + 1) * (lim + 1) <= N) ++lim;',
      '    while (lim * lim > N) --lim;',
      '    // 线性筛 mu[1..lim] 即可，无需筛到 N',
      '    long long ans = 0;',
      '    for (long long d = 1; d <= lim; ++d) {',
      '        ans += (long long)mu[d] * (N / (d * d));',
      '    }',
      '    return ans;',
      '}',
    ].join('\n');

    return {
      archetype,
      archetypeLabel: '根号莫比乌斯容斥',
      complexity,
      code,
      pitfalls: [
        '计算 `d * d` 时必须强转为 `long long`（`1LL * d * d`），避免 `int` 溢出。',
        '`sqrtl` 在超大 `long long` 附近可能有浮点精度误差，务必补上下 `while` 校准。',
        '若外层套二分答案求第 `K` 个无平方因子数，预筛一次 `mu` 到 `sqrt(MAX_ANS)` 即可复用。',
      ],
    };
  }

  if (archetype === 'prime-phi-sym') {
    const code = [
      `// C++20 欧拉函数前缀和 + 素数枚举骨架${titleComment}`,
      'long long solve_prime_gcd(int N) {',
      '    // 线性筛 primes[] 与 phi[1..N]，构建前缀和 prePhi[i]',
      '    vector<long long> prePhi(N + 1, 0);',
      '    for (int i = 1; i <= N; ++i) prePhi[i] = prePhi[i - 1] + phi[i];',
      '    long long ans = 0;',
      '    for (int p : primes) {',
      '        if (p > N) break;',
      '        ans += 2LL * prePhi[N / p] - 1;',
      '    }',
      '    return ans;',
      '}',
    ].join('\n');

    return {
      archetype,
      archetypeLabel: '欧拉对称前缀和 + 素数枚举',
      complexity,
      code,
      pitfalls: [
        '欧拉前缀和 `prePhi[N]` 量级为 `O(N^2)`，必须使用 `long long` 存储。',
        '公式 `2 * S_phi(U) - 1` 仅适用于方阵 `N == M`；若 `N != M` 应改回莫反 + 整除分块。',
        '注意对角线 `(1, 1)` 只算一次，因此是减 `1` 而非不减。',
      ],
    };
  }

  // Default: sieve-block (linear sieve + divisor blocking, O(1) divisor blocking, or divisor enumeration)
  if (complexity.precomp === 'O(1)' && features.hasLinear) {
    const code = [
      `// C++20 零预处理整除分块骨架${titleComment}`,
      'long long solve_mod_sum(long long N, long long K) {',
      '    auto S1 = [](long long x) -> __int128 { return (__int128)x * (x + 1) / 2; };',
      '    __int128 ans = (__int128)N * K;',
      '    long long lim = min(N, K); // K / l == 0 后无贡献，必须截断防除零',
      '    for (long long l = 1, r; l <= lim; l = r + 1) {',
      '        long long q = K / l;',
      '        r = min(N, K / q);',
      '        ans -= (S1(r) - S1(l - 1)) * q;',
      '    }',
      '    return (long long)ans;',
      '}',
    ].join('\n');
    return {
      archetype,
      archetypeLabel: '零预处理整除分块（O(1) 空间）',
      complexity,
      code,
      pitfalls: [
        '分块右端点必须用 `min(N, K / (K / l))`，且循环上界截断为 `min(N, K)`，否则 `K / l == 0` 会除零 RE。',
        '当 `N, K <= 10^9` 时 `N * K` 与 `(r - l + 1)(l + r)/2 * q` 均可能接近 `int64` 上限，建议使用 `__int128`。',
      ],
    };
  }

  const helpers = renderClosedHelperSnippets(features.closedSums, false);
  const code = features.hasDivisorParamRoot
    ? [
        `// C++20 参数约数枚举骨架${titleComment}`,
        'long long solve_divisors(long long N) {',
        '    long long ans = 0;',
        '    for (long long d = 1; d * d <= N; ++d) {',
        '        if (N % d != 0) continue;',
        '        ans += phi(d) * (N / d);',
        '        if (d * d != N) {',
        '            long long d2 = N / d;',
        '            ans += phi(d2) * (N / d2);',
        '        }',
        '    }',
        '    return ans;',
        '}',
      ].join('\n')
    : [
        `// C++20 线性筛 + 整除分块骨架${titleComment}`,
        `// 识别到的预处理项：${features.foldedConvLabels.join(', ') || Array.from(features.primFns).join(', ') || 'f'}`,
        features.hasLinear ? '// 提示：外层为容斥线性组合，请在下方分块结果上合并常数/差项。' : '',
        'long long solve(long long N, long long M) {',
        ...helpers.map((h) => `    ${h}`),
        `    long long lim = ${features.hasTwoParams ? 'min(N, M)' : 'N'}, core = 0;`,
        '    for (long long l = 1, r; l <= lim; l = r + 1) {',
        features.hasTwoParams
          ? '        r = min(N / (N / l), M / (M / l));'
          : '        r = N / (N / l);',
        '        long long seg = preF[r] - preF[l - 1];',
        features.closedSums.has('SumPairPowClosed')
          ? '        core += seg * (long long)G2(N / l);'
          : features.closedSums.has('S1')
            ? `        core += seg * (long long)S1(N / l)${features.hasTwoParams ? ' * (long long)S1(M / l)' : ''};`
            : features.closedSums.has('D')
              ? `        core += seg * preD[N / l]${features.hasTwoParams ? ' * preD[M / l]' : ''};`
              : `        core += seg * (N / l)${features.hasTwoParams ? ' * (M / l)' : ''};`,
        '    }',
        features.hasLinear
          ? '    // 按推导式合并容斥项，例如 (N * M - core) 或 (core - N - M + 1)'
          : '    return core;',
        features.hasLinear ? '    return core; // 请按上式符号替换为最终容斥组合' : '',
        '}',
      ]
        .filter((line) => line !== '')
        .join('\n');

  return {
    archetype,
    archetypeLabel: features.hasDivisorParamRoot
      ? '参数约数枚举'
      : features.hasLinear
        ? '容斥组合 + 线性筛整除分块'
        : '线性筛预处理 + 整除分块',
    complexity,
    code,
    pitfalls: features.hasDivisorParamRoot
      ? [
          '当 `d * d == N` 时切勿重复统计两次约数贡献。',
          '单次 `phi(d)` 可用质因数分解在 `O(sqrt(d))` 完成，不必预先筛到 `N`。',
        ]
      : [
          '整除分块前务必先用 `preF[r] - preF[l - 1]` 预处理前缀和（如需取模记得 `+ MOD) % MOD`）。',
          ...(features.hasLinear
            ? ['容斥合并时（如 `N*M - core` 或 `core - N - M + 1`）注意 `int64` 溢出与边界 `N = 1` 的结果是否为 `0`。']
            : []),
          features.closedSums.has('S1') || features.closedSums.has('SumPairPowClosed')
            ? '多组 `S1(N/l) * S1(M/l)` 或 `G2` 相乘时中间结果极易超出 `int64`，建议及时取模或使用 `__int128`。'
            : '双参数分块边界取 `r = min(N / (N / l), M / (M / l))`，防止任一项除零或越界。',
        ],
  };
}
