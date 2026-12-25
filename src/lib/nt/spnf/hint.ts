import {
  factorKey,
  findNodeById,
  guardKey,
  intExprKey,
  type BigProdNode,
  type Domain,
  type Factor,
  type Guard,
  type IntExpr,
  type ProdNode,
  type SpnfRoot,
  type SumNode,
} from './ast';
import {
  COMPLEXITY_RANK,
  estimateComplexity,
  meetsTargetComplexity,
  type ComplexityPair,
} from './complexity';
import { normalizeAst } from './normalizer';
import { getApplicableTactics, type TacticId } from './tactics';

export interface NextStepHint {
  nodeId: string;
  tacticId: TacticId;
  targetLabel: string;
  remainingSteps: number;
  reason: string;
}

/* ------------------------ Structural Key (ignores node IDs) ------------------------ */

function domainKey(d: Domain): string {
  if (d.kind === 'range') return `R(${intExprKey(d.from)}..${intExprKey(d.to)})`;
  if (d.kind === 'divisors') return `D(${intExprKey(d.of)})`;
  return `P(${intExprKey(d.to)})`;
}

function factorStructKey(f: Factor): string {
  switch (f.kind) {
    case 'sum':
      return sumStructKey(f);
    case 'big_prod':
      return bigProdStructKey(f);
    case 'pow': {
      const expKey =
        f.exponent.kind === 'sum'
          ? sumStructKey(f.exponent)
          : f.exponent.kind === 'prod'
            ? prodStructKey(f.exponent)
            : intExprKey(f.exponent);
      return `pow(${factorStructKey(f.base)},${expKey})`;
    }
    case 'folded_conv':
      return `fconv(${f.label},${intExprKey(f.arg)})`;
    case 'folded_prod_conv':
      return `fpconv(${f.label},${intExprKey(f.arg)})`;
    default:
      return factorKey(f);
  }
}

function prodStructKey(node: ProdNode): string {
  const parts = node.factors.map(factorStructKey).sort();
  return `prod(${parts.join('*')})`;
}

function sumStructKey(node: SumNode): string {
  const gs = node.guards.map(guardKey).sort().join('&');
  return `sum(${node.variable},${domainKey(node.domain)},[${gs}],${prodStructKey(node.body)})`;
}

function bigProdStructKey(node: BigProdNode): string {
  const gs = node.guards.map(guardKey).sort().join('&');
  return `bprod(${node.variable},${domainKey(node.domain)},[${gs}],${prodStructKey(node.body)})`;
}

export function spnfStructuralKey(root: SpnfRoot): string {
  if (root.kind === 'linear') {
    const terms = root.terms
      .map((t) => `${t.sign > 0 ? '+' : '-'}${spnfStructuralKey(t.expr)}`)
      .sort();
    return `lin(${terms.join('|')})`;
  }
  if (root.kind === 'sum') return sumStructKey(root);
  if (root.kind === 'big_prod') return bigProdStructKey(root);
  return prodStructKey(root);
}

/* ------------------------ Selectable Node Collection ------------------------ */

export function collectSelectableNodeIds(root: SpnfRoot): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  };

  const walkFactor = (f: Factor) => {
    push(f.id);
    if (f.kind === 'sum' || f.kind === 'big_prod') {
      for (const child of f.body.factors) walkFactor(child);
    } else if (f.kind === 'pow') {
      walkFactor(f.base);
      if (f.exponent.kind === 'sum') {
        push(f.exponent.id);
        for (const child of f.exponent.body.factors) walkFactor(child);
      } else if (f.exponent.kind === 'prod') {
        for (const child of f.exponent.factors) walkFactor(child);
      }
    }
  };

  const walkRoot = (node: SpnfRoot) => {
    if (node.kind === 'linear') {
      for (const term of node.terms) walkRoot(term.expr);
    } else if (node.kind === 'sum' || node.kind === 'big_prod') {
      push(node.id);
      for (const f of node.body.factors) walkFactor(f);
    } else {
      for (const f of node.factors) walkFactor(f);
    }
  };

  walkRoot(root);
  return out;
}

/* ------------------------ Readable Labels & Reasons ------------------------ */

function exprToShortTex(expr: IntExpr): string {
  switch (expr.kind) {
    case 'const':
      return `${expr.value}`;
    case 'var':
    case 'param':
      return expr.name;
    case 'add':
      return `${exprToShortTex(expr.left)}+${exprToShortTex(expr.right)}`;
    case 'sub':
      return `${exprToShortTex(expr.left)}-${exprToShortTex(expr.right)}`;
    case 'mul':
      return `${exprToShortTex(expr.left)}\\cdot ${exprToShortTex(expr.right)}`;
    case 'div':
      return `\\frac{${exprToShortTex(expr.num)}}{${exprToShortTex(expr.den)}}`;
    case 'floorDiv':
      return `\\lfloor ${exprToShortTex(expr.num)}/${exprToShortTex(expr.den)} \\rfloor`;
    case 'mod':
      return `${exprToShortTex(expr.num)} \\bmod ${exprToShortTex(expr.den)}`;
    case 'sqrt_floor':
      return `\\lfloor\\sqrt{${exprToShortTex(expr.arg)}}\\rfloor`;
    case 'sum_pair_pow':
      return `(${exprToShortTex(expr.a)}+${exprToShortTex(expr.b)})^{${expr.exp}}`;
    case 'min':
      return `\\min(${expr.args.map(exprToShortTex).join(',')})`;
    case 'gcd':
      return `\\gcd(${exprToShortTex(expr.a)},${exprToShortTex(expr.b)})`;
    case 'lcm':
      return `\\mathrm{lcm}(${exprToShortTex(expr.a)},${exprToShortTex(expr.b)})`;
  }
}

function guardToShortTex(g: Guard): string {
  switch (g.kind) {
    case 'gcd_eq':
      return `[\\gcd(${exprToShortTex(g.a)},${exprToShortTex(g.b)})=${exprToShortTex(g.value)}]`;
    case 'gcd_neq':
      return `[\\gcd(${exprToShortTex(g.a)},${exprToShortTex(g.b)})\\neq ${exprToShortTex(g.value)}]`;
    case 'gcd_prime':
      return `[\\gcd(${exprToShortTex(g.a)},${exprToShortTex(g.b)})\\in\\mathbb{P}]`;
    case 'divides':
      return `[${exprToShortTex(g.divisor)}\\mid ${exprToShortTex(g.dividend)}]`;
    case 'square_divides':
      return `[${exprToShortTex(g.divisor)}^2\\mid ${exprToShortTex(g.dividend)}]`;
    case 'is_prime':
      return `[${exprToShortTex(g.value)}\\in\\mathbb{P}]`;
  }
}

const PRIM_LABEL_TEX: Record<string, string> = {
  mu: '\\mu',
  mu2: '\\mu^2',
  phi: '\\varphi',
  id: '\\mathrm{id}',
  id2: '\\mathrm{id}_2',
  eps: '\\varepsilon',
  one: '\\mathbf{1}',
  d: 'd',
  sigma: '\\sigma',
  gcd: '\\gcd',
  lcm: '\\mathrm{lcm}',
  fib: '\\mathrm{Fib}',
  pow2: '2',
};

export function describeNodeForHint(root: SpnfRoot, nodeId: string): string {
  const node = findNodeById(root, nodeId);
  if (!node) return '目标公式项';
  switch (node.kind) {
    case 'sum':
      return `求和号 $\\sum_{${node.variable}}$`;
    case 'big_prod':
      return `连乘号 $\\prod_{${node.variable}}$`;
    case 'pow':
      return '幂次结构';
    case 'guard_indicator':
      return `指示括号 $${guardToShortTex(node.guard)}$`;
    case 'prim': {
      if (node.fn === 'pow2' && node.args.length === 1) {
        return `指数因子 $2^{${exprToShortTex(node.args[0])}}$`;
      }
      const fnTex = PRIM_LABEL_TEX[node.fn] ?? node.fn;
      const argsTex = node.args.map(exprToShortTex).join(',');
      return `函数因子 $${fnTex}(${argsTex})$`;
    }
    case 'int_atom':
      return `表达式 $${exprToShortTex(node.expr)}$`;
    case 'folded_conv':
      return `已折叠卷积 $${node.latex}$`;
    case 'folded_prod_conv':
      return `已折叠连乘卷积 $${node.latex}$`;
    case 'closed_sum':
      return `闭式求和 $${node.fn}$`;
    default:
      return '目标公式项';
  }
}

const TACTIC_DIRECTION_REASON: Record<TacticId, string> = {
  'shift-lower-bound': '下界不是从 $1$ 开始，先做容斥补齐到标准区间，后续才能做倍数代换与莫反。',
  'complement-guard': '不等条件难以直接反演，先用补集容斥拆成总和减去等式互质条件。',
  'mod-expand': '把取模拆成常数项与整除商项，即可进入闭式与整除分块。',
  'squarefree-expand': '把无平方因子指示展开为平方整除的莫比乌斯和，以便换序消元。',
  'prod-to-pow': '连乘形式适合先把公共底数与重复指数分离成幂次结构。',
  'prod-split': '将连乘里的多个独立因子拆开，分别折叠阶乘与公约数连乘项。',
  'prod-merge-T': '合并指数中的双重循环变量 $T = k\\cdot d$，为折叠连乘卷积做准备。',
  'apply-identity': '先把当前结构重写为标准的 $\\gcd$ 或约数求和形式，便于后续缩放与反演。',
  'scale-gcd': '按公约数 $k$ 进行变量缩放，把条件化归为标准的互质形态。',
  'mobius-expand': '对互质条件展开莫比乌斯反演，把约束转成可换序的整除条件。',
  'euler-expand': '利用欧拉反演把 $\\gcd$ 直接展开为 $\\varphi(d)$ 约数求和，更简短直达目标。',
  'split-div-gcd': '把整除 $\\gcd$ 拆成独立的整除约束，解除内层变量对外的依赖。',
  'extract-factor': '把与当前求和变量无关的因子往外提，让内层求和变得纯净。',
  'swap-sums': '交换相邻两层求和顺序，把目标变量放到外层以便消去内层。',
  'multiple-subst': '执行倍数代换消去整除守卫，使内层化为标准连续区间求和。',
  'merge-product': '令 $T = a\\cdot b$ 合并双重循环，使下取整上界与卷积变量解耦。',
  'fold-or-collapse': '当前子式已符合闭式或可预处理卷积结构，可以直接折叠降维。',
  'dujiao-sieve': '外层形态已就绪，应用杜教筛将亚线性前缀和复杂度降至 $O(N^{2/3})$。',
};

/* ------------------------ Heuristic Scoring & Search ------------------------ */

const TACTIC_BIAS: Record<TacticId, number> = {
  'dujiao-sieve': -3.5,
  'fold-or-collapse': -2.4,
  'prod-merge-T': -2.2,
  'merge-product': -2.0,
  'multiple-subst': -1.8,
  'scale-gcd': -1.6,
  'split-div-gcd': -1.5,
  'euler-expand': -1.4,
  'mobius-expand': -1.2,
  'shift-lower-bound': -2.2,
  'complement-guard': -2.0,
  'mod-expand': -2.0,
  'squarefree-expand': -1.8,
  'prod-split': -1.8,
  'prod-to-pow': -1.6,
  'apply-identity': -1.2,
  'extract-factor': -0.7,
  'swap-sums': -0.2,
};

function computeHeuristic(ast: SpnfRoot, target: ComplexityPair): number {
  const est = estimateComplexity(ast);
  const preGap = Math.max(0, COMPLEXITY_RANK[est.precomp] - COMPLEXITY_RANK[target.precomp]);
  const qGap = Math.max(0, COMPLEXITY_RANK[est.query] - COMPLEXITY_RANK[target.query]);
  let score = preGap * 2.8 + qGap * 3.4;

  const walkFactor = (f: Factor, depth: number, varDepths: Set<string>) => {
    switch (f.kind) {
      case 'sum':
        score += 1.15 + depth * 0.12 + f.guards.length * 0.9;
        if (f.domain.kind === 'range' && f.domain.from.kind === 'const' && f.domain.from.value > 1) {
          score += 2.2;
        }
        if (f.domain.kind === 'divisors' && f.domain.of.kind === 'gcd') {
          score += 2.0;
        }
        {
          const nextVars = new Set(varDepths);
          nextVars.add(f.variable);
          for (const ch of f.body.factors) walkFactor(ch, depth + 1, nextVars);
        }
        break;
      case 'big_prod':
        score += 1.6 + depth * 0.15 + f.guards.length * 0.9;
        {
          const nextVars = new Set(varDepths);
          nextVars.add(f.variable);
          for (const ch of f.body.factors) walkFactor(ch, depth + 1, nextVars);
        }
        break;
      case 'pow':
        walkFactor(f.base, depth, varDepths);
        if (f.exponent.kind === 'sum') {
          walkFactor(f.exponent, depth + 1, varDepths);
        } else if (f.exponent.kind === 'prod') {
          for (const ch of f.exponent.factors) walkFactor(ch, depth + 1, varDepths);
        }
        break;
      case 'guard_indicator':
        if (f.guard.kind === 'gcd_eq') score += 2.6;
        else if (f.guard.kind === 'gcd_neq') score += 3.2;
        else if (f.guard.kind === 'gcd_prime') score += 2.9;
        else if (f.guard.kind === 'divides') score += 1.4;
        else if (f.guard.kind === 'square_divides') score += 1.5;
        break;
      case 'prim':
        if (f.fn === 'lcm') score += 2.5;
        else if (f.fn === 'mu2') {
          // Only strongly penalize un-simplified mu2(i) / mu2(gcd(i,j)) when no outer k exists
          score += f.args[0]?.kind === 'var' && varDepths.size > 1 ? 0.3 : 2.0;
        } else if (f.fn === 'd' && f.args[0]?.kind === 'mul') score += 2.6;
        else if (f.fn === 'gcd') score += 1.8;
        else if (f.args[0]?.kind === 'gcd') score += 2.0;
        break;
      case 'int_atom':
        if (f.expr.kind === 'mod') score += 2.5;
        break;
      case 'closed_sum':
        score -= 0.7;
        break;
      case 'folded_conv':
      case 'folded_prod_conv':
        score -= 1.0;
        break;
    }
  };

  const walkRoot = (node: SpnfRoot, depth: number) => {
    if (node.kind === 'linear') {
      for (const term of node.terms) walkRoot(term.expr, depth);
    } else if (node.kind === 'sum' || node.kind === 'big_prod') {
      walkFactor(node, depth, new Set());
    } else {
      for (const f of node.factors) walkFactor(f, depth, new Set());
    }
  };

  walkRoot(ast, 0);
  return score;
}

interface SearchNode {
  ast: SpnfRoot;
  g: number;
  h: number;
  f: number;
  firstNodeId: string;
  firstTacticId: TacticId;
}

/**
 * Compute a real-time, state-aware next-step hint via heuristic best-first search
 * over SPNF tactics. Returns `null` when the target complexity is already met.
 */
export function computeNextStepHint(
  root: SpnfRoot,
  target: ComplexityPair,
  maxExpansions = 2500
): NextStepHint | null {
  const startEst = estimateComplexity(root);
  if (meetsTargetComplexity(startEst, target)) {
    return null;
  }

  const startKey = spnfStructuralKey(root);
  const visited = new Set<string>([startKey]);
  const open: SearchNode[] = [
    {
      ast: root,
      g: 0,
      h: computeHeuristic(root, target),
      f: computeHeuristic(root, target),
      firstNodeId: '',
      firstTacticId: 'fold-or-collapse',
    },
  ];

  let bestPartial: SearchNode | null = null;
  let expansions = 0;

  while (open.length > 0 && expansions < maxExpansions) {
    // Pop node with lowest f (tie-break by lower h, then lower g)
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      const a = open[i];
      const b = open[bestIdx];
      if (a.f < b.f || (a.f === b.f && (a.h < b.h || (a.h === b.h && a.g < b.g)))) {
        bestIdx = i;
      }
    }
    const cur = open.splice(bestIdx, 1)[0];
    expansions++;

    if (cur.g >= 30) continue;

    const nodeIds = collectSelectableNodeIds(cur.ast);
    let expandedAny = false;

    for (const nodeId of nodeIds) {
      const tactics = getApplicableTactics(cur.ast, { nodeId });
      for (const tactic of tactics) {
        let nextAst: SpnfRoot;
        try {
          const applied = tactic.apply(cur.ast, { nodeId });
          nextAst = normalizeAst(applied.ast);
        } catch {
          continue;
        }
        expandedAny = true;

        const key = spnfStructuralKey(nextAst);
        if (visited.has(key)) continue;
        visited.add(key);

        const nextG = cur.g + 1;
        const firstNodeId = cur.g === 0 ? nodeId : cur.firstNodeId;
        const firstTacticId = cur.g === 0 ? tactic.id : cur.firstTacticId;

        const nextEst = estimateComplexity(nextAst);
        if (meetsTargetComplexity(nextEst, target)) {
          return {
            nodeId: firstNodeId,
            tacticId: firstTacticId,
            targetLabel: describeNodeForHint(root, firstNodeId),
            remainingSteps: nextG,
            reason: TACTIC_DIRECTION_REASON[firstTacticId],
          };
        }

        const h = computeHeuristic(nextAst, target);
        // Weighted A*: drives deep 16–20 step derivations (like L23) straight to target
        const f = nextG * 0.55 + h + TACTIC_BIAS[tactic.id];
        open.push({
          ast: nextAst,
          g: nextG,
          h,
          f,
          firstNodeId,
          firstTacticId,
        });
      }
    }

    // Only track non-dead-end states as fallback hints
    if (
      expandedAny &&
      cur.g > 0 &&
      (!bestPartial || cur.h < bestPartial.h || (cur.h === bestPartial.h && cur.g < bestPartial.g))
    ) {
      bestPartial = cur;
    }
  }

  if (bestPartial && bestPartial.firstNodeId) {
    return {
      nodeId: bestPartial.firstNodeId,
      tacticId: bestPartial.firstTacticId,
      targetLabel: describeNodeForHint(root, bestPartial.firstNodeId),
      remainingSteps: bestPartial.g + 1,
      reason: TACTIC_DIRECTION_REASON[bestPartial.firstTacticId],
    };
  }

  return null;
}
