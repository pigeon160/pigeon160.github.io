import {
  add,
  bigProd,
  c,
  cloneBigProd,
  cloneFactor,
  cloneGuard,
  cloneIntExpr,
  cloneSum,
  closedSum,
  collectBigProdFreeVars,
  collectDomainVars,
  collectExprVars,
  collectFactorFreeVars,
  collectGuardVars,
  collectSumFreeVars,
  div,
  findNodeWithPath,
  floorDiv,
  freshVarName,
  getInnerSingleBigProd,
  getInnerSingleSum,
  guardInd,
  intAtom,
  intExprEquals,
  linear,
  minExpr,
  mul,
  nextNodeId,
  powNode,
  prim,
  prod,
  replaceBigProdById,
  replaceFactorById,
  replaceSumById,
  replaceSumWithRootById,
  sqrtFloor,
  substFactor,
  substGuard,
  substIntExpr,
  sum,
  v,
  type BigProdNode,
  type Factor,
  type FoldedConvFactor,
  type FoldedProdConvFactor,
  type Guard,
  type IntExpr,
  type SpnfRoot,
  type SumNode,
} from './ast';
import {
  containsFloorDivByVar,
  estimateComplexity,
  isPureQuotientExpr,
} from './complexity';
import { normalizeAst } from './normalizer';
import { assertOracleEqual } from './oracle';

export type TacticId =
  | 'extract-factor'
  | 'scale-gcd'
  | 'mobius-expand'
  | 'euler-expand'
  | 'apply-identity'
  | 'split-div-gcd'
  | 'swap-sums'
  | 'multiple-subst'
  | 'merge-product'
  | 'fold-or-collapse'
  | 'dujiao-sieve'
  | 'prod-to-pow'
  | 'prod-split'
  | 'prod-merge-T'
  | 'squarefree-expand'
  | 'mod-expand'
  | 'complement-guard'
  | 'shift-lower-bound';

export type IdentityKind = 'enum-gcd' | 'enum-prime-gcd' | 'lcm-to-gcd' | 'divisor-of-product';

export interface TacticSelection {
  nodeId: string;
  secondaryNodeId?: string;
  guardIndex?: number;
  identity?: IdentityKind;
}

export interface TacticResult {
  ast: SpnfRoot;
  note: string;
}

export interface TacticDefinition {
  id: TacticId;
  name: string;
  shortDesc: string;
  match: (root: SpnfRoot, selection: TacticSelection) => boolean;
  apply: (root: SpnfRoot, selection: TacticSelection) => TacticResult;
}

/* ----------------------------- Helper Utilities -------------------------------- */

function findSumBoundForVar(ancestors: (SumNode | BigProdNode)[], varName: string): IntExpr | null {
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const s = ancestors[i];
    if (s.variable === varName) {
      if (s.domain.kind === 'range') return cloneIntExpr(s.domain.to);
      if (s.domain.kind === 'primes') return cloneIntExpr(s.domain.to);
    }
  }
  return null;
}

function getAllVarsInTree(root: SpnfRoot): Set<string> {
  const vars = new Set<string>();
  const walkFactor = (f: Factor) => {
    if (f.kind === 'sum' || f.kind === 'big_prod') {
      vars.add(f.variable);
      f.body.factors.forEach(walkFactor);
    } else if (f.kind === 'pow') {
      walkFactor(f.base);
      if (f.exponent.kind === 'sum') {
        vars.add(f.exponent.variable);
        f.exponent.body.factors.forEach(walkFactor);
      } else if (f.exponent.kind === 'prod') {
        f.exponent.factors.forEach(walkFactor);
      }
    }
  };
  if (root.kind === 'linear') {
    for (const term of root.terms) {
      for (const name of getAllVarsInTree(term.expr)) vars.add(name);
    }
  } else if (root.kind === 'sum' || root.kind === 'big_prod') {
    vars.add(root.variable);
    root.body.factors.forEach(walkFactor);
  } else {
    root.factors.forEach(walkFactor);
  }
  return vars;
}

function isSimpleVar(expr: IntExpr, name?: string): expr is { kind: 'var'; name: string } {
  return expr.kind === 'var' && (name === undefined || expr.name === name);
}

/**
 * Splits a multiplicative IntExpr into a flat list of factors.
 */
function splitMul(expr: IntExpr, out: IntExpr[] = []): IntExpr[] {
  if (expr.kind === 'mul') {
    splitMul(expr.left, out);
    splitMul(expr.right, out);
  } else {
    out.push(expr);
  }
  return out;
}

function joinMul(parts: IntExpr[]): IntExpr {
  if (parts.length === 0) return c(1);
  let acc = parts[0];
  for (let i = 1; i < parts.length; i++) acc = mul(acc, parts[i]);
  return acc;
}

/**
 * Matches a Guard `d | varName` or `d^2 | varName`.
 */
function matchesDividesVar(g: Guard, varName: string): { divisor: IntExpr; isSquare?: boolean } | null {
  if (g.kind === 'divides' && isSimpleVar(g.dividend, varName)) {
    return { divisor: g.divisor, isSquare: false };
  }
  if (g.kind === 'square_divides' && isSimpleVar(g.dividend, varName)) {
    return { divisor: mul(cloneIntExpr(g.divisor), cloneIntExpr(g.divisor)), isSquare: true };
  }
  return null;
}

/**
 * Matches `gcd(a, b) = k` guard anywhere on a SumNode or its nested body.
 */
function findGcdEqGuardForPair(
  outer: SumNode,
  inner: SumNode
): { source: 'outer' | 'inner' | 'body'; index: number; guard: Extract<Guard, { kind: 'gcd_eq' }> } | null {
  const matchesPair = (g: Guard): g is Extract<Guard, { kind: 'gcd_eq' }> => {
    if (g.kind !== 'gcd_eq') return false;
    return (
      (isSimpleVar(g.a, outer.variable) && isSimpleVar(g.b, inner.variable)) ||
      (isSimpleVar(g.a, inner.variable) && isSimpleVar(g.b, outer.variable))
    );
  };

  for (let i = 0; i < outer.guards.length; i++) {
    const g = outer.guards[i];
    if (matchesPair(g)) return { source: 'outer', index: i, guard: g };
  }
  for (let i = 0; i < inner.guards.length; i++) {
    const g = inner.guards[i];
    if (matchesPair(g)) return { source: 'inner', index: i, guard: g };
  }
  for (let i = 0; i < inner.body.factors.length; i++) {
    const f = inner.body.factors[i];
    if (f.kind === 'guard_indicator' && matchesPair(f.guard)) {
      return { source: 'body', index: i, guard: f.guard };
    }
  }
  return null;
}

function hasDirectGuardOnSum(s: SumNode, pred: (g: Guard) => boolean): boolean {
  if (s.guards.some(pred)) return true;
  return s.body.factors.some((f) => f.kind === 'guard_indicator' && pred(f.guard));
}

/**
 * Checks whether an IntExpr equals floor(N / (a * b)) or min(floor(N / (a * b)), floor(M / (a * b))).
 */
function matchQuotientBound(
  expr: IntExpr,
  varName: string
): { numerators: IntExpr[] } | null {
  if (expr.kind === 'floorDiv' && isSimpleVar(expr.den, varName)) {
    return { numerators: [cloneIntExpr(expr.num)] };
  }
  if (expr.kind === 'min' && expr.args.length >= 2) {
    const nums: IntExpr[] = [];
    for (const arg of expr.args) {
      if (arg.kind === 'floorDiv' && isSimpleVar(arg.den, varName)) {
        nums.push(cloneIntExpr(arg.num));
      } else {
        return null;
      }
    }
    return { numerators: nums };
  }
  return null;
}

/**
 * Checks if upper bound `innerTo` matches outer bound `outerTo` scaled by `1 / outerVar`:
 * e.g. outer = min(N, M), inner = min(floor(N/a), floor(M/a)) OR outer = N, inner = floor(N/a).
 */
function matchMergeProductBounds(outer: SumNode, inner: SumNode): { productUpper: IntExpr; isPrimeOuter: boolean } | null {
  if (inner.domain.kind !== 'range') return null;
  if (!(inner.domain.from.kind === 'const' && inner.domain.from.value === 1)) return null;

  const isPrimeOuter = outer.domain.kind === 'primes';
  if (outer.domain.kind === 'divisors') return null;
  if (outer.domain.kind === 'range' && !(outer.domain.from.kind === 'const' && outer.domain.from.value === 1)) {
    return null;
  }

  const outerUpper = outer.domain.to;
  const innerQ = matchQuotientBound(inner.domain.to, outer.variable);
  if (!innerQ) return null;

  if (outerUpper.kind === 'min' && innerQ.numerators.length === outerUpper.args.length) {
    const allMatch = outerUpper.args.every((oa: IntExpr, idx: number) => intExprEquals(oa, innerQ.numerators[idx]));
    if (allMatch) {
      return { productUpper: cloneIntExpr(outerUpper), isPrimeOuter };
    }
  } else if (innerQ.numerators.length === 1 && intExprEquals(outerUpper, innerQ.numerators[0])) {
    return { productUpper: cloneIntExpr(outerUpper), isPrimeOuter };
  }

  return null;
}

/**
 * Checks whether S0(upper) inside Sum(x, 1..rangeTo) equals D(rangeTo),
 * including normalized nested floors: floor(M / (d * x)) with rangeTo = floor(M / d).
 */
function matchesDivisorPrefixUpper(closedUpper: IntExpr, rangeTo: IntExpr, loopVar: string): boolean {
  if (closedUpper.kind !== 'floorDiv') return false;
  if (isSimpleVar(closedUpper.den, loopVar) && intExprEquals(closedUpper.num, rangeTo)) {
    return true;
  }
  // Normalized nested floor: rangeTo = floor(A / B), closedUpper = floor(A / (B * x))
  if (rangeTo.kind === 'floorDiv' && intExprEquals(closedUpper.num, rangeTo.num)) {
    const denParts = splitMul(closedUpper.den);
    const bParts = splitMul(rangeTo.den);
    const rem = [...denParts];
    let matched = true;
    for (const bp of bParts) {
      const idx = rem.findIndex((p) => intExprEquals(p, bp));
      if (idx === -1) {
        matched = false;
        break;
      }
      rem.splice(idx, 1);
    }
    if (matched && rem.length === 1 && isSimpleVar(rem[0], loopVar)) {
      return true;
    }
  }
  return false;
}

/**
 * Identifies well-known Dirichlet convolutions for nicer labels & precompCost.
 */
function recognizeFoldedConv(sumNode: SumNode, paramVar: string): Omit<FoldedConvFactor, 'kind' | 'id'> {
  const hasPrimeGuard = sumNode.guards.some(
    (g) => g.kind === 'is_prime' && isSimpleVar(g.value, sumNode.variable)
  );
  const factors = sumNode.body.factors;

  // Check classic phi(T) = sum_{d|T} d * mu(T/d) or sum_{d|T} (T/d) * mu(d)
  if (!hasPrimeGuard && sumNode.guards.length === 0 && factors.length === 2) {
    const hasMu = factors.find((f) => f.kind === 'prim' && f.fn === 'mu');
    const hasAtom = factors.find((f) => f.kind === 'int_atom');
    if (hasMu && hasAtom && hasMu.kind === 'prim' && hasAtom.kind === 'int_atom') {
      const muArg = hasMu.args[0];
      const atomExpr = hasAtom.expr;
      // d * mu(T/d) or (T/d) * mu(d)
      const isPhi1 =
        isSimpleVar(atomExpr, sumNode.variable) &&
        muArg.kind === 'div' &&
        isSimpleVar(muArg.num, paramVar) &&
        isSimpleVar(muArg.den, sumNode.variable);
      const isPhi2 =
        isSimpleVar(muArg, sumNode.variable) &&
        atomExpr.kind === 'div' &&
        isSimpleVar(atomExpr.num, paramVar) &&
        isSimpleVar(atomExpr.den, sumNode.variable);
      if (isPhi1 || isPhi2) {
        return {
          label: `φ(${paramVar})`,
          latex: `\\varphi(${paramVar})`,
          arg: v(paramVar),
          precompCost: 'O(N)',
          definition: cloneSum(sumNode),
          paramVar,
        };
      }

      // Check sum_{d|T} (T/d) * mu(d) / d  -> (id * mu) pattern (Crash's Digital Table)
      if (
        atomExpr.kind === 'div' &&
        intExprEquals(atomExpr.num, v(paramVar)) &&
        isSimpleVar(atomExpr.den, sumNode.variable)
      ) {
        return {
          label: `h(${paramVar})`,
          latex: `h(${paramVar})`,
          arg: v(paramVar),
          precompCost: 'O(N)',
          definition: cloneSum(sumNode),
          paramVar,
        };
      }
    }
  }

  // Check Jordan totient J_2(T) = sum_{d|T} d^2 * mu(T/d) or (T/d)^2 * mu(d) or id2(d) * mu(T/d)
  if (!hasPrimeGuard && sumNode.guards.length === 0 && factors.length === 2) {
    const hasMu = factors.find((f) => f.kind === 'prim' && f.fn === 'mu');
    const hasId2 = factors.find((f) => f.kind === 'prim' && f.fn === 'id2');
    const hasAtom = factors.find((f) => f.kind === 'int_atom');
    if (hasMu && hasMu.kind === 'prim') {
      const muArg = hasMu.args[0];
      if (hasId2 && hasId2.kind === 'prim') {
        const arg = hasId2.args[0];
        const ok1 =
          isSimpleVar(arg, sumNode.variable) &&
          muArg.kind === 'div' &&
          isSimpleVar(muArg.num, paramVar) &&
          isSimpleVar(muArg.den, sumNode.variable);
        const ok2 =
          isSimpleVar(muArg, sumNode.variable) &&
          arg.kind === 'div' &&
          isSimpleVar(arg.num, paramVar) &&
          isSimpleVar(arg.den, sumNode.variable);
        if (ok1 || ok2) {
          return {
            label: `J₂(${paramVar})`,
            latex: `J_2(${paramVar})`,
            arg: v(paramVar),
            precompCost: 'O(N)',
            definition: cloneSum(sumNode),
            paramVar,
          };
        }
      }
      if (hasAtom && hasAtom.kind === 'int_atom') {
        const parts = splitMul(hasAtom.expr);
        const isD2 = parts.length === 2 && isSimpleVar(parts[0], sumNode.variable) && isSimpleVar(parts[1], sumNode.variable);
        const isTd2 =
          parts.length === 2 &&
          parts[0].kind === 'div' &&
          parts[1].kind === 'div' &&
          isSimpleVar(parts[0].num, paramVar) &&
          isSimpleVar(parts[0].den, sumNode.variable) &&
          isSimpleVar(parts[1].num, paramVar) &&
          isSimpleVar(parts[1].den, sumNode.variable);
        const muIsTd = muArg.kind === 'div' && isSimpleVar(muArg.num, paramVar) && isSimpleVar(muArg.den, sumNode.variable);
        const muIsD = isSimpleVar(muArg, sumNode.variable);
        if ((isD2 && muIsTd) || (isTd2 && muIsD)) {
          return {
            label: `J₂(${paramVar})`,
            latex: `J_2(${paramVar})`,
            arg: v(paramVar),
            precompCost: 'O(N)',
            definition: cloneSum(sumNode),
            paramVar,
          };
        }
      }
    }
  }

  // Check shortest-period cycle count: sum_{d|T} mu(d) * 2^(T/d) or mu(T/d) * 2^d -> f_cyc(T)
  if (!hasPrimeGuard && sumNode.guards.length === 0 && factors.length === 2) {
    const hasMu = factors.find((f) => f.kind === 'prim' && f.fn === 'mu');
    const hasPow2 = factors.find((f) => f.kind === 'prim' && f.fn === 'pow2');
    if (hasMu && hasMu.kind === 'prim' && hasPow2 && hasPow2.kind === 'prim') {
      const muArg = hasMu.args[0];
      const pArg = hasPow2.args[0];
      const pair1 =
        isSimpleVar(muArg, sumNode.variable) &&
        pArg.kind === 'div' &&
        isSimpleVar(pArg.num, paramVar) &&
        isSimpleVar(pArg.den, sumNode.variable);
      const pair2 =
        isSimpleVar(pArg, sumNode.variable) &&
        muArg.kind === 'div' &&
        isSimpleVar(muArg.num, paramVar) &&
        isSimpleVar(muArg.den, sumNode.variable);
      if (pair1 || pair2) {
        return {
          label: `f_cyc(${paramVar})`,
          latex: `f_{\\mathrm{cyc}}(${paramVar})`,
          arg: v(paramVar),
          precompCost: 'O(N)',
          definition: cloneSum(sumNode),
          paramVar,
        };
      }
    }
  }

  // Check classic identities: d * mu = 1, sigma * mu = id, phi * mu
  if (!hasPrimeGuard && sumNode.guards.length === 0 && factors.length === 2) {
    const hasMu = factors.find((f) => f.kind === 'prim' && f.fn === 'mu');
    const hasOther = factors.find(
      (f) => f.kind === 'prim' && (f.fn === 'd' || f.fn === 'sigma' || f.fn === 'phi')
    );
    if (hasMu && hasMu.kind === 'prim' && hasOther && hasOther.kind === 'prim') {
      const muArg = hasMu.args[0];
      const oArg = hasOther.args[0];
      const pair1 =
        isSimpleVar(oArg, sumNode.variable) &&
        muArg.kind === 'div' &&
        isSimpleVar(muArg.num, paramVar) &&
        isSimpleVar(muArg.den, sumNode.variable);
      const pair2 =
        isSimpleVar(muArg, sumNode.variable) &&
        oArg.kind === 'div' &&
        isSimpleVar(oArg.num, paramVar) &&
        isSimpleVar(oArg.den, sumNode.variable);
      if (pair1 || pair2) {
        if (hasOther.fn === 'd') {
          return {
            label: `1(${paramVar})`,
            latex: `(d*\\mu)(${paramVar})`,
            arg: v(paramVar),
            precompCost: 'O(1)',
            definition: cloneSum(sumNode),
            paramVar,
          };
        }
        if (hasOther.fn === 'sigma') {
          return {
            label: `id(${paramVar})`,
            latex: `(\\sigma_1*\\mu)(${paramVar})`,
            arg: v(paramVar),
            precompCost: 'O(1)',
            definition: cloneSum(sumNode),
            paramVar,
          };
        }
        if (hasOther.fn === 'phi') {
          return {
            label: `(φ*μ)(${paramVar})`,
            latex: `(\\varphi*\\mu)(${paramVar})`,
            arg: v(paramVar),
            precompCost: 'O(N)',
            definition: cloneSum(sumNode),
            paramVar,
          };
        }
      }
    }
  }

  // Check YY's GCD: sum_{p|T, p in P} mu(T/p) -> O(N log log N)
  if (hasPrimeGuard) {
    return {
      label: `g(${paramVar})`,
      latex: `g(${paramVar})`,
      arg: v(paramVar),
      precompCost: 'O(N log log N)',
      definition: cloneSum(sumNode),
      paramVar,
    };
  }

  return {
    label: `f(${paramVar})`,
    latex: `f(${paramVar})`,
    arg: v(paramVar),
    precompCost: 'O(N)',
    definition: cloneSum(sumNode),
    paramVar,
  };
}

/* ------------------------ Dujiao Sieve Target Detection ------------------------ */

export interface DujiaoTargetInfo {
  fnKey: 'mu' | 'phi' | 'd_mu' | 'd_phi' | 'd2_mu' | 'd2_phi' | 'f_cyc';
  label: string;
  latex: string;
  coeffFactors: Factor[];
  otherFactors: Factor[];
  gLatex: string;
  hLatex: string;
  hPrefixLatex: string;
  desc: string;
}

function getVarPowerInExpr(expr: IntExpr, varName: string): number | null {
  const parts = splitMul(expr);
  let pow = 0;
  for (const part of parts) {
    if (part.kind === 'const' && part.value === 1) continue;
    if (isSimpleVar(part, varName)) {
      pow += 1;
    } else {
      return null;
    }
  }
  return pow;
}

export function detectDujiaoTarget(sumNode: SumNode): DujiaoTargetInfo | null {
  if (sumNode.domain.kind !== 'range' || sumNode.guards.length > 0) return null;
  if (sumNode.body.factors.some((f) => f.kind === 'sum')) return null;

  const est = estimateComplexity(sumNode);
  if (!est.isDivisorBlockForm || est.precomp !== 'O(N)') return null;

  const varName = sumNode.variable;
  const coeffFactors: Factor[] = [];
  const otherFactors: Factor[] = [];

  let baseFn: 'mu' | 'phi' | 'f_cyc' | null = null;
  let polyPow = 0;

  for (const f of sumNode.body.factors) {
    if (f.kind === 'closed_sum') {
      otherFactors.push(f);
      continue;
    }
    if (!collectFactorFreeVars(f).has(varName)) {
      otherFactors.push(f);
      continue;
    }
    if (f.kind === 'prim' && f.args.length === 1 && isSimpleVar(f.args[0], varName)) {
      if (f.fn === 'mu' && baseFn === null) {
        baseFn = 'mu';
        coeffFactors.push(f);
        continue;
      }
      if (f.fn === 'phi' && baseFn === null) {
        baseFn = 'phi';
        coeffFactors.push(f);
        continue;
      }
      if (f.fn === 'id') {
        polyPow += 1;
        coeffFactors.push(f);
        continue;
      }
      if (f.fn === 'id2') {
        polyPow += 2;
        coeffFactors.push(f);
        continue;
      }
      return null;
    }
    if (f.kind === 'folded_conv' && isSimpleVar(f.arg, varName) && f.label.startsWith('φ(') && baseFn === null) {
      baseFn = 'phi';
      coeffFactors.push(f);
      continue;
    }
    if (f.kind === 'folded_conv' && isSimpleVar(f.arg, varName) && f.label.startsWith('f_cyc(') && baseFn === null) {
      baseFn = 'f_cyc';
      coeffFactors.push(f);
      continue;
    }
    if (f.kind === 'int_atom') {
      if (isPureQuotientExpr(f.expr, varName) && containsFloorDivByVar(f.expr, varName)) {
        otherFactors.push(f);
        continue;
      }
      const p = getVarPowerInExpr(f.expr, varName);
      if (p !== null) {
        polyPow += p;
        coeffFactors.push(f);
        continue;
      }
      return null;
    }
    return null;
  }

  if (!baseFn || coeffFactors.length === 0) return null;
  if (polyPow > 2) return null;

  const d = varName;
  if (baseFn === 'f_cyc') {
    if (polyPow !== 0) return null;
    return {
      fnKey: 'f_cyc',
      label: `f_cyc_DJ(${d})`,
      latex: `f_{\\mathrm{cyc},\\mathrm{DJ}}(${d})`,
      coeffFactors,
      otherFactors,
      gLatex: '\\mathbf{1}',
      hLatex: '2^{\\mathrm{id}}',
      hPrefixLatex: '2^{n+1}-2',
      desc: '配对 $g = \\mathbf{1}$，利用 $f_{\\mathrm{cyc}} * \\mathbf{1} = 2^{\\mathrm{id}}$（前缀和 $2^{n+1}-2$）将前缀和降为 $O(N^{2/3})$',
    };
  }
  if (baseFn === 'mu' && polyPow === 0) {
    return {
      fnKey: 'mu',
      label: `μ_DJ(${d})`,
      latex: `\\mu_{\\mathrm{DJ}}(${d})`,
      coeffFactors,
      otherFactors,
      gLatex: '\\mathbf{1}',
      hLatex: '\\varepsilon',
      hPrefixLatex: '1',
      desc: '配对 $g = \\mathbf{1}$，利用 $\\mu * \\mathbf{1} = \\varepsilon$ 将前缀和降为 $O(N^{2/3})$',
    };
  }
  if (baseFn === 'phi' && polyPow === 0) {
    return {
      fnKey: 'phi',
      label: `φ_DJ(${d})`,
      latex: `\\varphi_{\\mathrm{DJ}}(${d})`,
      coeffFactors,
      otherFactors,
      gLatex: '\\mathbf{1}',
      hLatex: '\\mathrm{id}',
      hPrefixLatex: '\\frac{n(n+1)}{2}',
      desc: '配对 $g = \\mathbf{1}$，利用 $\\varphi * \\mathbf{1} = \\mathrm{id}$ 将前缀和降为 $O(N^{2/3})$',
    };
  }
  if (baseFn === 'mu' && polyPow === 1) {
    return {
      fnKey: 'd_mu',
      label: `(dμ)_DJ(${d})`,
      latex: `(${d}\\mu)_{\\mathrm{DJ}}(${d})`,
      coeffFactors,
      otherFactors,
      gLatex: '\\mathrm{id}',
      hLatex: '\\varepsilon',
      hPrefixLatex: '1',
      desc: '配对 $g = \\mathrm{id}$，利用 $(\\mathrm{id}\\cdot\\mu) * \\mathrm{id} = \\varepsilon$ 将前缀和降为 $O(N^{2/3})$',
    };
  }
  if (baseFn === 'phi' && polyPow === 1) {
    return {
      fnKey: 'd_phi',
      label: `(dφ)_DJ(${d})`,
      latex: `(${d}\\varphi)_{\\mathrm{DJ}}(${d})`,
      coeffFactors,
      otherFactors,
      gLatex: '\\mathrm{id}',
      hLatex: '\\mathrm{id}_2',
      hPrefixLatex: '\\frac{n(n+1)(2n+1)}{6}',
      desc: '配对 $g = \\mathrm{id}$，利用 $(\\mathrm{id}\\cdot\\varphi) * \\mathrm{id} = \\mathrm{id}_2$ 将前缀和降为 $O(N^{2/3})$',
    };
  }
  if (baseFn === 'mu' && polyPow === 2) {
    return {
      fnKey: 'd2_mu',
      label: `(d²μ)_DJ(${d})`,
      latex: `(${d}^2\\mu)_{\\mathrm{DJ}}(${d})`,
      coeffFactors,
      otherFactors,
      gLatex: '\\mathrm{id}_2',
      hLatex: '\\varepsilon',
      hPrefixLatex: '1',
      desc: '配对 $g = \\mathrm{id}_2$，利用 $(\\mathrm{id}_2\\cdot\\mu) * \\mathrm{id}_2 = \\varepsilon$ 将前缀和降为 $O(N^{2/3})$',
    };
  }
  return {
    fnKey: 'd2_phi',
    label: `(d²φ)_DJ(${d})`,
    latex: `(${d}^2\\varphi)_{\\mathrm{DJ}}(${d})`,
    coeffFactors,
    otherFactors,
    gLatex: '\\mathrm{id}_2',
    hLatex: '\\mathrm{id}_3',
    hPrefixLatex: '\\left(\\frac{n(n+1)}{2}\\right)^2',
    desc: '配对 $g = \\mathrm{id}_2$，利用 $(\\mathrm{id}_2\\cdot\\varphi) * \\mathrm{id}_2 = \\mathrm{id}_3$ 将前缀和降为 $O(N^{2/3})$',
  };
}

function getAllFactorIds(sumNode: SumNode): Factor[] {
  return sumNode.body.factors;
}

/* ----------------------------- 11 Core Tactics --------------------------------- */

export const TACTICS: readonly TacticDefinition[] = [
  /* 1. extract-factor */
  {
    id: 'extract-factor',
    name: '提公因式 (Extract)',
    shortDesc: '将不依赖当前求和变量的因子提取到 ∑ 外部',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path || path.length < 3) return false;
      const target = path[path.length - 1].node;
      const parentProd = path[path.length - 2].node;
      const enclosingSum = path[path.length - 3].node;
      if (parentProd.kind !== 'prod' || enclosingSum.kind !== 'sum') return false;
      if (target.kind === 'prod') return false;

      // Also check that there's an ancestor SumNode to receive the extracted factor
      if (path.length < 5) return false;
      const outerProd = path[path.length - 4].node;
      if (outerProd.kind !== 'prod') return false;

      const free = collectFactorFreeVars(target as Factor);
      if (free.has(enclosingSum.variable)) {
        // Allow extracting loop-invariant multiplicative parts out of an int_atom (e.g. d*i -> extract d from ∑i)
        if (target.kind === 'int_atom') {
          const parts = splitMul(target.expr);
          const hasIndep = parts.some((pt) => !collectExprVars(pt).has(enclosingSum.variable) && !(pt.kind === 'const' && pt.value === 1));
          const hasDep = parts.some((pt) => collectExprVars(pt).has(enclosingSum.variable));
          if (hasIndep && hasDep) return true;
        }
        return false;
      }
      return true;
    },
    apply(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path || path.length < 5) throw new Error('extract-factor: target is not inside a nested sum.');
      const target = path[path.length - 1].node as Factor;
      const enclosingSum = path[path.length - 3].node as SumNode;
      const free = collectFactorFreeVars(target);

      // Partial extraction for int_atom containing both invariant & dependent multiplicative factors
      if (free.has(enclosingSum.variable)) {
        if (target.kind !== 'int_atom') {
          throw new Error(`extract-factor: factor depends on bound variable "${enclosingSum.variable}".`);
        }
        const parts = splitMul(target.expr);
        const indepParts: IntExpr[] = [];
        const depParts: IntExpr[] = [];
        for (const pt of parts) {
          if (!collectExprVars(pt).has(enclosingSum.variable) && !(pt.kind === 'const' && pt.value === 1)) {
            indepParts.push(pt);
          } else {
            depParts.push(pt);
          }
        }
        if (indepParts.length === 0) {
          throw new Error(`extract-factor: no invariant multiplier to extract from sum(${enclosingSum.variable}).`);
        }
        const extractedFactor = intAtom(joinMul(indepParts));
        const next = replaceSumById(root, enclosingSum.id, () => {
          const innerFactors = enclosingSum.body.factors.flatMap((f): Factor[] => {
            if (f.id !== target.id || f.kind !== 'int_atom') return [f];
            return depParts.length > 0 ? [{ ...f, expr: joinMul(depParts) }] : [];
          });
          return {
            ...enclosingSum,
            body: { ...enclosingSum.body, factors: innerFactors },
          };
        });
        const lifted = replaceFactorById(next.root, enclosingSum.id, (sumFactor) => [
          extractedFactor,
          sumFactor,
        ]);
        return {
          ast: normalizeAst(lifted.root),
          note: `将无关乘数因子提出 $\\sum_{${enclosingSum.variable}}$ 之外`,
        };
      }

      const next = replaceSumById(root, enclosingSum.id, () => {
        const innerFactors = enclosingSum.body.factors.filter((f) => f.id !== target.id);
        return {
          ...enclosingSum,
          body: { ...enclosingSum.body, factors: innerFactors },
        };
      });
      // Now lift target into parent prod right before enclosingSum
      const lifted = replaceFactorById(next.root, enclosingSum.id, (sumFactor) => [
        target,
        sumFactor,
      ]);
      return {
        ast: normalizeAst(lifted.root),
        note: `将无关因子提出 $\\sum_{${enclosingSum.variable}}$ 之外`,
      };
    },
  },

  /* 2. scale-gcd */
  {
    id: 'scale-gcd',
    name: '公约数缩放 (Scale GCD)',
    shortDesc: '对含 [gcd(i,j)=k] 的双层求和代换 i=ki′, j=kj′',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const outer = path[path.length - 1].node;
      if (outer.kind !== 'sum' || outer.domain.kind !== 'range') return false;
      if (!(outer.domain.from.kind === 'const' && outer.domain.from.value === 1)) return false;
      const inner = getInnerSingleSum(outer);
      if (!inner || inner.domain.kind !== 'range') return false;
      if (!(inner.domain.from.kind === 'const' && inner.domain.from.value === 1)) return false;
      const found = findGcdEqGuardForPair(outer, inner);
      if (!found) return false;
      // Avoid infinite re-scaling when k === 1
      if (found.guard.value.kind === 'const' && found.guard.value.value === 1) return false;
      return true;
    },
    apply(root, sel) {
      const { root: next, replaced } = replaceSumById(root, sel.nodeId, (outer) => {
        const inner = getInnerSingleSum(outer);
        if (!inner || outer.domain.kind !== 'range' || inner.domain.kind !== 'range') {
          throw new Error('scale-gcd requires nested range sums.');
        }
        const found = findGcdEqGuardForPair(outer, inner);
        if (!found) {
          throw new Error('scale-gcd requires a gcd(i, j) = k guard.');
        }
        const k = cloneIntExpr(found.guard.value);
        const outerVar = outer.variable;
        const innerVar = inner.variable;

        // Substitute i := k * i, j := k * j in body and other guards
        const substBoth = (expr: IntExpr) =>
          substIntExpr(substIntExpr(expr, outerVar, mul(k, v(outerVar))), innerVar, mul(k, v(innerVar)));

        const outerGuards = outer.guards
          .filter((_, idx) => !(found.source === 'outer' && idx === found.index))
          .map((g) => substGuard(substGuard(g, outerVar, mul(k, v(outerVar))), innerVar, mul(k, v(innerVar))));

        const innerGuards = inner.guards
          .filter((_, idx) => !(found.source === 'inner' && idx === found.index))
          .map((g) => substGuard(substGuard(g, outerVar, mul(k, v(outerVar))), innerVar, mul(k, v(innerVar))));

        const bodyFactors = inner.body.factors
          .filter((_, idx) => !(found.source === 'body' && idx === found.index))
          .map((f) => substFactor(substFactor(f, outerVar, mul(k, v(outerVar))), innerVar, mul(k, v(innerVar))));

        // Add reduced guard [gcd(i, j) = 1]
        const reducedGuard: Guard = {
          kind: 'gcd_eq',
          a: v(outerVar),
          b: v(innerVar),
          value: c(1),
        };
        bodyFactors.push(guardInd(reducedGuard));

        // Note: bounds scale from 1..U to 1..floor(U/k)
        const nextOuter: SumNode = {
          ...outer,
          domain: {
            kind: 'range',
            from: c(1),
            to: floorDiv(cloneIntExpr(outer.domain.to), k),
          },
          guards: outerGuards,
          body: prod([
            {
              ...inner,
              domain: {
                kind: 'range',
                from: c(1),
                to: floorDiv(cloneIntExpr(inner.domain.to), k),
              },
              guards: innerGuards,
              body: prod(bodyFactors.map((f) => (f.kind === 'int_atom' ? { ...f, expr: substBoth(f.expr) } : f))),
            },
          ]),
        };
        // Avoid double-substitution on int_atom: fix directly using clean rebuild
        nextOuter.body = prod([
          {
            ...inner,
            domain: {
              kind: 'range',
              from: c(1),
              to: floorDiv(cloneIntExpr(inner.domain.to), k),
            },
            guards: innerGuards,
            body: prod(bodyFactors),
          },
        ]);
        return nextOuter;
      });

      if (!replaced) throw new Error('scale-gcd: node not found.');
      return {
        ast: normalizeAst(next),
        note: "代换 $i = k \\cdot i',\\; j = k \\cdot j'$，缩减上界并化简为 $[\\gcd(i', j') = 1]$",
      };
    },
  },

  /* 3. mobius-expand */
  {
    id: 'mobius-expand',
    name: '莫比乌斯展开 (μ Expand)',
    shortDesc: '利用 $\\varepsilon(x) = \\sum_{d \\mid x} \\mu(d)$ 展开 $[\\gcd(a,b)=1]$ 或 $\\varepsilon(x)$',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind === 'guard_indicator' && target.guard.kind === 'gcd_eq') {
        return target.guard.value.kind === 'const' && target.guard.value.value === 1;
      }
      if (target.kind === 'prim' && target.fn === 'eps' && target.args.length === 1) {
        return true;
      }
      if (target.kind === 'sum' && target.guards.some((g) => g.kind === 'gcd_eq' && g.value.kind === 'const' && g.value.value === 1)) {
        return true;
      }
      return false;
    },
    apply(root, sel) {
      const taken = getAllVarsInTree(root);
      const dVar = freshVarName('d', taken);

      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) throw new Error('mobius-expand: node not found.');
      const target = path[path.length - 1].node;

      if (target.kind === 'guard_indicator' && target.guard.kind === 'gcd_eq') {
        const g = target.guard;
        const expanded = sum(
          dVar,
          { kind: 'divisors', of: { kind: 'gcd', a: cloneIntExpr(g.a), b: cloneIntExpr(g.b) } },
          [prim('mu', [v(dVar)])]
        );
        const { root: next } = replaceFactorById(root, sel.nodeId, () => [expanded]);
        return {
          ast: normalizeAst(next),
          note: `展开 $[\\gcd = 1] \\to \\sum_{${dVar} \\mid \\gcd} \\mu(${dVar})$`,
        };
      }

      if (target.kind === 'prim' && target.fn === 'eps') {
        const expanded = sum(
          dVar,
          { kind: 'divisors', of: cloneIntExpr(target.args[0]) },
          [prim('mu', [v(dVar)])]
        );
        const { root: next } = replaceFactorById(root, sel.nodeId, () => [expanded]);
        return {
          ast: normalizeAst(next),
          note: `展开 $\\varepsilon(x) \\to \\sum_{${dVar} \\mid x} \\mu(${dVar})$`,
        };
      }

      if (target.kind === 'sum') {
        const gIdx =
          sel.guardIndex !== undefined
            ? sel.guardIndex
            : target.guards.findIndex((g) => g.kind === 'gcd_eq' && g.value.kind === 'const' && g.value.value === 1);
        const g = target.guards[gIdx];
        if (!g || g.kind !== 'gcd_eq') {
          throw new Error('mobius-expand: selected sum has no [gcd(a,b)=1] guard.');
        }
        const expanded = sum(
          dVar,
          { kind: 'divisors', of: { kind: 'gcd', a: cloneIntExpr(g.a), b: cloneIntExpr(g.b) } },
          [prim('mu', [v(dVar)])]
        );
        const { root: next } = replaceSumById(root, target.id, (s) => ({
          ...s,
          guards: s.guards.filter((_, i) => i !== gIdx),
          body: prod([...s.body.factors, expanded]),
        }));
        return {
          ast: normalizeAst(next),
          note: `展开守卫 $[\\gcd = 1] \\to \\sum_{${dVar} \\mid \\gcd} \\mu(${dVar})$`,
        };
      }

      throw new Error('mobius-expand: unsupported node.');
    },
  },

  /* 4. euler-expand */
  {
    id: 'euler-expand',
    name: '欧拉展开 (φ Expand)',
    shortDesc: '利用 $\\mathrm{id}(x) = \\sum_{d \\mid x} \\varphi(d)$ 展开 $\\gcd(a,b)$ 或 $\\mathrm{id}(x)$',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind === 'prim' && target.fn === 'gcd' && target.args.length === 2) return true;
      if (target.kind === 'prim' && target.fn === 'id' && target.args.length === 1) return true;
      return false;
    },
    apply(root, sel) {
      const taken = getAllVarsInTree(root);
      const dVar = freshVarName('d', taken);

      const { root: next, replaced } = replaceFactorById(root, sel.nodeId, (target) => {
        if (target.kind === 'prim' && target.fn === 'gcd') {
          return [
            sum(
              dVar,
              { kind: 'divisors', of: { kind: 'gcd', a: cloneIntExpr(target.args[0]), b: cloneIntExpr(target.args[1]) } },
              [prim('phi', [v(dVar)])]
            ),
          ];
        }
        if (target.kind === 'prim' && target.fn === 'id') {
          return [
            sum(dVar, { kind: 'divisors', of: cloneIntExpr(target.args[0]) }, [prim('phi', [v(dVar)])]),
          ];
        }
        throw new Error('euler-expand: target must be gcd(a,b) or id(x).');
      });

      if (!replaced) throw new Error('euler-expand: node not found.');
      return {
        ast: normalizeAst(next),
        note: `欧拉反演展开 $\\to \\sum_{${dVar} \\mid \\gcd} \\varphi(${dVar})$`,
      };
    },
  },

  /* 5. apply-identity */
  {
    id: 'apply-identity',
    name: '数论恒等式 (Identity)',
    shortDesc: '枚举 k=gcd / p=gcd∈P、lcm=ij/gcd、d(ij)=ΣΣ[gcd(x,y)=1]',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;

      if (target.kind === 'prim' && target.fn === 'lcm' && target.args.length === 2) return true;
      if (target.kind === 'prim' && target.fn === 'd' && target.args.length === 1 && target.args[0].kind === 'mul') {
        return true;
      }
      if (target.kind === 'sum' && target.domain.kind === 'range') {
        const inner = getInnerSingleSum(target);
        if (inner && inner.domain.kind === 'range') {
          const hasGcdFactor = inner.body.factors.some(
            (f) =>
              (f.kind === 'prim' &&
                f.fn === 'gcd' &&
                ((isSimpleVar(f.args[0], target.variable) && isSimpleVar(f.args[1], inner.variable)) ||
                  (isSimpleVar(f.args[0], inner.variable) && isSimpleVar(f.args[1], target.variable)))) ||
              (f.kind === 'prim' &&
                f.args.length === 1 &&
                f.args[0].kind === 'gcd' &&
                ((isSimpleVar(f.args[0].a, target.variable) && isSimpleVar(f.args[0].b, inner.variable)) ||
                  (isSimpleVar(f.args[0].a, inner.variable) && isSimpleVar(f.args[0].b, target.variable))))
          );
          const hasGcdInDenom = inner.body.factors.some(
            (f) => f.kind === 'int_atom' && f.expr.kind === 'div' && f.expr.den.kind === 'gcd'
          );
          const hasPrimeGcd = inner.body.factors.some(
            (f) => f.kind === 'guard_indicator' && f.guard.kind === 'gcd_prime'
          );
          if (hasGcdFactor || hasGcdInDenom || hasPrimeGcd) return true;
        }
      }
      return false;
    },
    apply(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) throw new Error('apply-identity: node not found.');
      const target = path[path.length - 1].node;
      const taken = getAllVarsInTree(root);

      // lcm(a, b) -> (a * b) / gcd(a, b)
      if (target.kind === 'prim' && target.fn === 'lcm') {
        const [a, b] = target.args;
        const { root: next } = replaceFactorById(root, sel.nodeId, () => [
          intAtom(div(mul(cloneIntExpr(a), cloneIntExpr(b)), { kind: 'gcd', a: cloneIntExpr(a), b: cloneIntExpr(b) })),
        ]);
        return {
          ast: normalizeAst(next),
          note: '套用 $\\mathrm{lcm}(i, j) = \\frac{i \\cdot j}{\\gcd(i, j)}$',
        };
      }

      // d(a * b) -> Sum_{x|a} Sum_{y|b} [gcd(x, y) = 1]
      if (target.kind === 'prim' && target.fn === 'd' && target.args[0].kind === 'mul') {
        const xVar = freshVarName('x', taken);
        taken.add(xVar);
        const yVar = freshVarName('y', taken);
        const mulExpr = target.args[0];
        const expanded = sum(
          xVar,
          { kind: 'divisors', of: cloneIntExpr(mulExpr.left) },
          [
            sum(yVar, { kind: 'divisors', of: cloneIntExpr(mulExpr.right) }, [
              guardInd({ kind: 'gcd_eq', a: v(xVar), b: v(yVar), value: c(1) }),
            ]),
          ]
        );
        const { root: next } = replaceFactorById(root, sel.nodeId, () => [expanded]);
        return {
          ast: normalizeAst(next),
          note: `套用 $d(ij) = \\sum_{${xVar} \\mid i} \\sum_{${yVar} \\mid j} [\\gcd(${xVar},${yVar})=1]$`,
        };
      }

      // Enumerate k = gcd(i, j) or p = gcd(i, j) in P on double range sum
      if (target.kind === 'sum' && target.domain.kind === 'range') {
        const inner = getInnerSingleSum(target);
        if (!inner || inner.domain.kind !== 'range') {
          throw new Error('apply-identity: expected nested range sum.');
        }

        const hasPrimeGcd = inner.body.factors.some(
          (f) => f.kind === 'guard_indicator' && f.guard.kind === 'gcd_prime'
        );

        if (sel.identity === 'enum-prime-gcd' || (!sel.identity && hasPrimeGcd)) {
          const pVar = freshVarName('p', taken);
          const upper = minExpr(cloneIntExpr(target.domain.to), cloneIntExpr(inner.domain.to));
          const { root: next } = replaceSumById(root, target.id, (outer) => {
            const innerS = getInnerSingleSum(outer)!;
            const nextFactors = innerS.body.factors.map((f): Factor => {
              if (f.kind === 'guard_indicator' && f.guard.kind === 'gcd_prime') {
                return guardInd({
                  kind: 'gcd_eq',
                  a: cloneIntExpr(f.guard.a),
                  b: cloneIntExpr(f.guard.b),
                  value: v(pVar),
                });
              }
              return f;
            });
            return sum(pVar, { kind: 'primes', to: upper }, [
              {
                ...outer,
                body: prod([{ ...innerS, body: prod(nextFactors) }]),
              },
            ]);
          });
          return {
            ast: normalizeAst(next),
            note: `枚举质数公约数 $${pVar} = \\gcd(i, j) \\in \\mathbb{P}$`,
          };
        }

        // Enumerate general k = gcd(i, j)
        const kVar = freshVarName('k', taken);
        const upper = minExpr(cloneIntExpr(target.domain.to), cloneIntExpr(inner.domain.to));
        const { root: next } = replaceSumById(root, target.id, (outer) => {
          const innerS = getInnerSingleSum(outer)!;
          let replacedGcd = false;
          const replaceGcdInExpr = (e: IntExpr): IntExpr => {
            if (e.kind === 'gcd') {
              const pair =
                (isSimpleVar(e.a, outer.variable) && isSimpleVar(e.b, innerS.variable)) ||
                (isSimpleVar(e.a, innerS.variable) && isSimpleVar(e.b, outer.variable));
              if (pair) {
                replacedGcd = true;
                return v(kVar);
              }
            }
            switch (e.kind) {
              case 'const':
              case 'var':
              case 'param':
                return e;
              case 'add':
                return { kind: 'add', left: replaceGcdInExpr(e.left), right: replaceGcdInExpr(e.right) };
              case 'sub':
                return { kind: 'sub', left: replaceGcdInExpr(e.left), right: replaceGcdInExpr(e.right) };
              case 'mul':
                return { kind: 'mul', left: replaceGcdInExpr(e.left), right: replaceGcdInExpr(e.right) };
              case 'div':
                return { kind: 'div', num: replaceGcdInExpr(e.num), den: replaceGcdInExpr(e.den) };
              case 'floorDiv':
                return { kind: 'floorDiv', num: replaceGcdInExpr(e.num), den: replaceGcdInExpr(e.den) };
              case 'mod':
                return { kind: 'mod', num: replaceGcdInExpr(e.num), den: replaceGcdInExpr(e.den) };
              case 'sqrt_floor':
                return { kind: 'sqrt_floor', arg: replaceGcdInExpr(e.arg) };
              case 'sum_pair_pow':
                return { kind: 'sum_pair_pow', a: replaceGcdInExpr(e.a), b: replaceGcdInExpr(e.b), exp: e.exp };
              case 'min':
                return { kind: 'min', args: e.args.map(replaceGcdInExpr) };
              case 'gcd':
                return { kind: 'gcd', a: replaceGcdInExpr(e.a), b: replaceGcdInExpr(e.b) };
              case 'lcm':
                return { kind: 'lcm', a: replaceGcdInExpr(e.a), b: replaceGcdInExpr(e.b) };
            }
          };

          const nextFactors: Factor[] = innerS.body.factors.map((f): Factor => {
            if (f.kind === 'prim' && f.fn === 'gcd') {
              const pair =
                (isSimpleVar(f.args[0], outer.variable) && isSimpleVar(f.args[1], innerS.variable)) ||
                (isSimpleVar(f.args[0], innerS.variable) && isSimpleVar(f.args[1], outer.variable));
              if (pair) {
                replacedGcd = true;
                return intAtom(v(kVar));
              }
            }
            if (f.kind === 'prim' && f.args.length === 1 && f.args[0].kind === 'gcd') {
              const gArg = f.args[0];
              const pair =
                (isSimpleVar(gArg.a, outer.variable) && isSimpleVar(gArg.b, innerS.variable)) ||
                (isSimpleVar(gArg.a, innerS.variable) && isSimpleVar(gArg.b, outer.variable));
              if (pair) {
                replacedGcd = true;
                return { ...f, args: [v(kVar)] };
              }
            }
            if (f.kind === 'int_atom') {
              return { ...f, expr: replaceGcdInExpr(f.expr) };
            }
            return f;
          });

          if (!replacedGcd) {
            throw new Error('apply-identity: no matching gcd(i,j) expression found.');
          }

          nextFactors.push(guardInd({ kind: 'gcd_eq', a: v(outer.variable), b: v(innerS.variable), value: v(kVar) }));

          return sum(kVar, { kind: 'range', from: c(1), to: upper }, [
            {
              ...outer,
              body: prod([{ ...innerS, body: prod(nextFactors) }]),
            },
          ]);
        });
        return {
          ast: normalizeAst(next),
          note: `按公约数分类枚举 $${kVar} = \\gcd(i, j)$`,
        };
      }

      throw new Error('apply-identity: unsupported target node.');
    },
  },

  /* 6. split-div-gcd */
  {
    id: 'split-div-gcd',
    name: '拆分整除 (Split d|gcd)',
    shortDesc: '将 d | gcd(a, b) 拆为独立守卫 [d|a][d|b] 并提升为范围求和',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind !== 'sum' || target.domain.kind !== 'divisors') return false;
      return target.domain.of.kind === 'gcd';
    },
    apply(root, sel) {
      const { root: next, replaced } = replaceSumById(root, sel.nodeId, (target, ancestors) => {
        if (target.domain.kind !== 'divisors' || target.domain.of.kind !== 'gcd') {
          throw new Error('split-div-gcd: target must sum over divisors of gcd(a, b).');
        }
        const a = cloneIntExpr(target.domain.of.a);
        const b = cloneIntExpr(target.domain.of.b);

        const boundA = a.kind === 'var' ? findSumBoundForVar(ancestors, a.name) : null;
        const boundB = b.kind === 'var' ? findSumBoundForVar(ancestors, b.name) : null;

        // Single-variable case: d | gcd(i, N) -> d | N with guard [d | i]
        if (a.kind === 'var' && boundA && b.kind === 'param') {
          return {
            ...target,
            domain: { kind: 'divisors', of: cloneIntExpr(b) },
            body: prod([
              guardInd({ kind: 'divides', divisor: v(target.variable), dividend: a }),
              ...target.body.factors,
            ]),
          };
        }
        if (b.kind === 'var' && boundB && a.kind === 'param') {
          return {
            ...target,
            domain: { kind: 'divisors', of: cloneIntExpr(a) },
            body: prod([
              guardInd({ kind: 'divides', divisor: v(target.variable), dividend: b }),
              ...target.body.factors,
            ]),
          };
        }

        if (!boundA || !boundB) {
          throw new Error('split-div-gcd: cannot determine upper bounds of gcd arguments.');
        }

        const upper = minExpr(boundA, boundB);
        return {
          ...target,
          domain: { kind: 'range', from: c(1), to: upper },
          body: prod([
            guardInd({ kind: 'divides', divisor: v(target.variable), dividend: a }),
            guardInd({ kind: 'divides', divisor: v(target.variable), dividend: b }),
            ...target.body.factors,
          ]),
        };
      });

      if (!replaced) throw new Error('split-div-gcd: node not found.');
      return {
        ast: normalizeAst(next),
        note: '拆分 $d \\mid \\gcd(a, b) \\to [d \\mid a][d \\mid b]$，提升为独立范围求和',
      };
    },
  },

  /* 7. swap-sums */
  {
    id: 'swap-sums',
    name: '交换求和次序 (Swap ∑)',
    shortDesc: '交换相邻两层 ∑ 的顺序（支持 Range ↔ Divisors）',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const outer = path[path.length - 1].node;
      if (outer.kind !== 'sum') return false;
      // Check outer contains exactly one SumNode factor (siblings stay on outer if they depend on outer)
      const innerSums = outer.body.factors.filter((f): f is SumNode => f.kind === 'sum');
      if (innerSums.length !== 1) return false;
      const inner = innerSums[0];

      // Case A: independent domains
      const innerDomVars = collectDomainVars(inner.domain);
      if (!innerDomVars.has(outer.variable)) {
        return true;
      }

      // Case B: Range(i, 1..U) wrapping Divisors(x | i)
      if (
        outer.domain.kind === 'range' &&
        inner.domain.kind === 'divisors' &&
        isSimpleVar(inner.domain.of, outer.variable)
      ) {
        return true;
      }

      // Case C: Range(i, 1..U) wrapping Range(d, 1..sqrt_floor(i)) with square_divides(d, i)
      if (
        outer.domain.kind === 'range' &&
        inner.domain.kind === 'range' &&
        inner.domain.to.kind === 'sqrt_floor' &&
        isSimpleVar(inner.domain.to.arg, outer.variable) &&
        hasDirectGuardOnSum(
          inner,
          (g) =>
            g.kind === 'square_divides' &&
            isSimpleVar(g.divisor, inner.variable) &&
            isSimpleVar(g.dividend, outer.variable)
        )
      ) {
        return true;
      }

      return false;
    },
    apply(root, sel) {
      const { root: next, replaced } = replaceSumById(root, sel.nodeId, (outer) => {
        const innerSums = outer.body.factors.filter((f): f is SumNode => f.kind === 'sum');
        if (innerSums.length !== 1) throw new Error('swap-sums: requires a single directly nested inner sum.');
        const inner = innerSums[0];
        const outerSiblingFactors = outer.body.factors.filter((f) => f.id !== inner.id);

        const innerDomVars = collectDomainVars(inner.domain);
        if (!innerDomVars.has(outer.variable)) {
          const outerBodyFactors: Factor[] = [...outerSiblingFactors];
          const innerBodyFactors: Factor[] = [];
          const outerExtraGuards: Guard[] = [];
          const innerExtraGuards: Guard[] = [];

          for (const g of outer.guards) {
            if (collectGuardVars(g).has(outer.variable)) outerExtraGuards.push(cloneGuard(g));
            else innerExtraGuards.push(cloneGuard(g));
          }
          for (const g of inner.guards) {
            if (collectGuardVars(g).has(outer.variable)) outerExtraGuards.push(cloneGuard(g));
            else innerExtraGuards.push(cloneGuard(g));
          }

          for (const f of inner.body.factors) {
            const fv = collectFactorFreeVars(f);
            if (!fv.has(outer.variable)) {
              innerBodyFactors.push(f);
            } else {
              outerBodyFactors.push(f);
            }
          }

          return {
            ...inner,
            guards: innerExtraGuards,
            body: prod([
              ...innerBodyFactors,
              {
                ...outer,
                guards: outerExtraGuards,
                body: prod(outerBodyFactors),
              },
            ]),
          };
        }

        // Case B: Range(i, 1..U) wrapping Divisors(x | i) -> Range(x, 1..U) wrapping Range(i, 1..U) [x | i]
        if (
          outer.domain.kind === 'range' &&
          inner.domain.kind === 'divisors' &&
          isSimpleVar(inner.domain.of, outer.variable)
        ) {
          const upper = cloneIntExpr(outer.domain.to);
          const outerBodyFactors: Factor[] = [...outerSiblingFactors, ...inner.body.factors];
          return {
            ...inner,
            domain: { kind: 'range', from: c(1), to: upper },
            guards: inner.guards,
            body: prod([
              {
                ...outer,
                guards: [
                  ...outer.guards,
                  { kind: 'divides', divisor: v(inner.variable), dividend: v(outer.variable) },
                ],
                body: prod(outerBodyFactors),
              },
            ]),
          };
        }

        // Case C: Range(i, 1..U) wrapping Range(d, 1..sqrt_floor(i)) with square_divides(d, i)
        if (
          outer.domain.kind === 'range' &&
          inner.domain.kind === 'range' &&
          inner.domain.to.kind === 'sqrt_floor' &&
          isSimpleVar(inner.domain.to.arg, outer.variable)
        ) {
          const upper = sqrtFloor(cloneIntExpr(outer.domain.to));
          const outerBodyFactors: Factor[] = [...outerSiblingFactors];
          const innerBodyFactors: Factor[] = [];
          const outerExtraGuards: Guard[] = [...outer.guards];
          const innerExtraGuards: Guard[] = [];

          for (const g of inner.guards) {
            if (collectGuardVars(g).has(outer.variable)) outerExtraGuards.push(cloneGuard(g));
            else innerExtraGuards.push(cloneGuard(g));
          }
          for (const f of inner.body.factors) {
            if (collectFactorFreeVars(f).has(outer.variable)) outerBodyFactors.push(f);
            else innerBodyFactors.push(f);
          }

          return {
            ...inner,
            domain: { kind: 'range', from: c(1), to: upper },
            guards: innerExtraGuards,
            body: prod([
              ...innerBodyFactors,
              {
                ...outer,
                guards: outerExtraGuards,
                body: prod(outerBodyFactors),
              },
            ]),
          };
        }

        throw new Error('swap-sums: inner domain depends on outer variable in an unsupported way.');
      });

      if (!replaced) throw new Error('swap-sums: node not found.');
      return {
        ast: normalizeAst(next),
        note: '交换相邻两层求和号次序',
      };
    },
  },

  /* 8. multiple-subst */
  {
    id: 'multiple-subst',
    name: '倍数代换 (i = d·i′)',
    shortDesc: '对含 $[d \\mid i]$ 守卫的区间求和做倍数代换，上界缩为 $\\lfloor U/d \\rfloor$',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind !== 'sum' || target.domain.kind !== 'range') return false;
      if (!(target.domain.from.kind === 'const' && target.domain.from.value === 1)) return false;
      return hasDirectGuardOnSum(target, (g) => {
        const hit = matchesDividesVar(g, target.variable);
        return hit !== null && !collectExprVars(hit.divisor).has(target.variable);
      });
    },
    apply(root, sel) {
      const { root: next, replaced } = replaceSumById(root, sel.nodeId, (target) => {
        if (target.domain.kind !== 'range') {
          throw new Error('multiple-subst: target must be a range sum.');
        }

        // Locate the [d | i] guard on target.guards or direct body guard_indicator
        let divisor: IntExpr | null = null;
        let removed = false;

        const nextGuards: Guard[] = [];
        for (const g of target.guards) {
          const hit = matchesDividesVar(g, target.variable);
          if (!removed && hit) {
            divisor = cloneIntExpr(hit.divisor);
            removed = true;
          } else {
            nextGuards.push(g);
          }
        }

        const nextBodyFactors: Factor[] = [];
        for (const f of target.body.factors) {
          if (!removed && f.kind === 'guard_indicator') {
            const hit = matchesDividesVar(f.guard, target.variable);
            if (hit) {
              divisor = cloneIntExpr(hit.divisor);
              removed = true;
              continue;
            }
          }
          nextBodyFactors.push(f);
        }

        if (!divisor) {
          throw new Error(`multiple-subst: no direct [${target.variable}] divisibility guard found.`);
        }

        const replacement = mul(divisor, v(target.variable));
        const substedGuards = nextGuards.map((g) => substGuard(g, target.variable, replacement));
        const substedFactors = nextBodyFactors.map((f) => substFactor(f, target.variable, replacement));

        return {
          ...target,
          domain: {
            kind: 'range',
            from: c(1),
            to: floorDiv(cloneIntExpr(target.domain.to), divisor),
          },
          guards: substedGuards,
          body: prod(substedFactors),
        };
      });

      if (!replaced) throw new Error('multiple-subst: node not found.');
      return {
        ast: normalizeAst(next),
        note: '执行倍数代换，消除整除守卫并将上界缩放为 $\\lfloor U / d \\rfloor$',
      };
    },
  },

  /* 9. merge-product */
  {
    id: 'merge-product',
    name: '换元合并 (T = a·b)',
    shortDesc: '将双重循环 $\\sum_a \\sum_b$ 合并为 $\\sum_T \\sum_{a \\mid T}$，便于预处理卷积',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const outer = path[path.length - 1].node;
      if (outer.kind !== 'sum') return false;
      const innerSums = outer.body.factors.filter((f): f is SumNode => f.kind === 'sum');
      if (innerSums.length !== 1) return false;
      return matchMergeProductBounds(outer, innerSums[0]) !== null;
    },
    apply(root, sel) {
      const taken = getAllVarsInTree(root);
      const tVar = freshVarName('T', taken);

      const { root: next, replaced } = replaceSumById(root, sel.nodeId, (outer) => {
        const innerSums = outer.body.factors.filter((f): f is SumNode => f.kind === 'sum');
        if (innerSums.length !== 1) throw new Error('merge-product: requires a single directly nested inner sum.');
        const inner = innerSums[0];
        const outerSiblings = outer.body.factors.filter((f) => f.id !== inner.id);
        const matched = matchMergeProductBounds(outer, inner);
        if (!matched) {
          throw new Error('merge-product: bounds do not match T = a * b pattern.');
        }

        const aVar = outer.variable;
        const bVar = inner.variable;
        const bRepl = div(v(tVar), v(aVar));

        const innerGuards: Guard[] = matched.isPrimeOuter
          ? [{ kind: 'is_prime', value: v(aVar) }]
          : [];

        // Carry sibling factors from outer (e.g. `k`) into inner and substitute b := T / a
        const rawFactors = [...outerSiblings, ...inner.body.factors].map((f) =>
          substFactor(f, bVar, bRepl)
        );

        return sum(tVar, { kind: 'range', from: c(1), to: matched.productUpper }, [
          sum(aVar, { kind: 'divisors', of: v(tVar) }, rawFactors, innerGuards),
        ]);
      });

      if (!replaced) throw new Error('merge-product: node not found.');
      return {
        ast: normalizeAst(next),
        note: `令 $${tVar} = a \\cdot b$ 合并双重求和，将下取整上界与 $${tVar}$ 解耦`,
      };
    },
  },

  /* 10. fold-or-collapse */
  {
    id: 'fold-or-collapse',
    name: '闭式/卷积折叠 (Fold)',
    shortDesc: '折叠为闭式 S0/S1/S2/D/U!/G_k/2S_φ-1，或折为可预处理卷积 h(T)/H(T)',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;

      // Case P1: BigProd(k | T, ...) with only {T} free -> FoldedProdConvFactor
      if (target.kind === 'big_prod') {
        if (target.domain.kind === 'divisors' && target.domain.of.kind === 'var') {
          const free = collectBigProdFreeVars(target);
          if (free.size === 1 && free.has(target.domain.of.name)) {
            return true;
          }
        }
        // Case P2: Range(x, 1..U) big_prod -> 1, C^U, Factorial(U), Factorial(U)^exp
        if (
          target.domain.kind === 'range' &&
          target.domain.from.kind === 'const' &&
          target.domain.from.value === 1 &&
          target.guards.length === 0
        ) {
          const factors = target.body.factors;
          if (factors.length === 0) return true;
          if (factors.length === 1) {
            const f = factors[0];
            if (!collectFactorFreeVars(f).has(target.variable)) return true;
            if (f.kind === 'int_atom' && isSimpleVar(f.expr, target.variable)) return true;
            if (
              f.kind === 'pow' &&
              f.base.kind === 'int_atom' &&
              isSimpleVar(f.base.expr, target.variable) &&
              !collectExprOrExpVarsHas(f.exponent, target.variable)
            ) {
              return true;
            }
          }
        }
        return false;
      }

      if (target.kind !== 'sum') return false;

      // Case C: Square double sum -> PhiPrefixSym (2*S_phi(U)-1) or SumPairPowClosed (G_k(U))
      if (matchSquareCoprimeSum(target) !== null) return true;
      if (matchSquarePairPowSum(target) !== null) return true;

      // Case A: Range(x, 1..U) with no guards collapsing to S0, S1, S2, D, or C * S0(U)
      // Allowed when nested inside a ProdNode OR at root / direct term of a root LinearNode.
      const isTopOrLinearTerm =
        path.length === 1 || (path.length === 2 && path[0].node.kind === 'linear');

      if (
        (path.length >= 3 || isTopOrLinearTerm) &&
        target.domain.kind === 'range' &&
        target.domain.from.kind === 'const' &&
        target.domain.from.value === 1 &&
        target.guards.length === 0
      ) {
        const factors = target.body.factors;
        if (factors.length === 0) return true; // S0(U)
        if (factors.every((f) => !collectFactorFreeVars(f).has(target.variable))) {
          return true; // C * S0(U)
        }
        if (factors.length === 1 && factors[0].kind === 'int_atom') {
          const e = factors[0].expr;
          if (isSimpleVar(e, target.variable)) return true; // S1(U)
          if (e.kind === 'mul' && isSimpleVar(e.left, target.variable) && isSimpleVar(e.right, target.variable)) {
            return true; // S2(U)
          }
          // floor(U / x) -> D(U)
          if (
            e.kind === 'floorDiv' &&
            isSimpleVar(e.den, target.variable) &&
            intExprEquals(e.num, target.domain.to)
          ) {
            return true;
          }
        }
        // S0(floor(U / x)) -> D(U) (including normalized nested floors)
        if (
          factors.length === 1 &&
          factors[0].kind === 'closed_sum' &&
          factors[0].fn === 'S0' &&
          matchesDivisorPrefixUpper(factors[0].upper, target.domain.to, target.variable)
        ) {
          return true;
        }
        return false;
      }

      // Remaining folding (Case B) requires enclosing ProdNode
      if (path.length < 3) return false;

      // Case B: Divisors(a | T) whose free variables contain ONLY one variable T
      if (target.domain.kind === 'divisors' && target.domain.of.kind === 'var') {
        const free = collectSumFreeVars(target);
        if (free.size === 1 && free.has(target.domain.of.name)) {
          return true;
        }
      }

      return false;
    },
    apply(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) throw new Error('fold-or-collapse: node not found.');
      const targetNode = path[path.length - 1].node;

      // Case P1 & P2: BigProdNode folding
      if (targetNode.kind === 'big_prod') {
        let note = '折叠连乘表达式';
        const { root: next, replaced } = replaceBigProdById(root, targetNode.id, (bp) => {
          if (bp.domain.kind === 'divisors' && bp.domain.of.kind === 'var') {
            const paramVar = bp.domain.of.name;
            const free = collectBigProdFreeVars(bp);
            if (free.size === 1 && free.has(paramVar)) {
              const hasFib = bp.body.factors.some(
                (f) =>
                  (f.kind === 'prim' && f.fn === 'fib') ||
                  (f.kind === 'pow' && f.base.kind === 'prim' && f.base.fn === 'fib')
              );
              const label = hasFib ? `H_Fib(${paramVar})` : `H(${paramVar})`;
              const latex = hasFib ? `H_{\\mathrm{Fib}}(${paramVar})` : `H(${paramVar})`;
              const folded: FoldedProdConvFactor = {
                kind: 'folded_prod_conv',
                id: nextNodeId('pconv'),
                label,
                latex,
                arg: v(paramVar),
                precompCost: 'O(N log N)',
                definition: cloneBigProd(bp),
                paramVar,
              };
              note = `折叠连乘狄利克雷卷积 $\\to ${latex}$（预处理 $O(N \\log N)$）`;
              return [folded];
            }
          }

          if (
            bp.domain.kind === 'range' &&
            bp.domain.from.kind === 'const' &&
            bp.domain.from.value === 1 &&
            bp.guards.length === 0
          ) {
            const U = cloneIntExpr(bp.domain.to);
            const factors = bp.body.factors;
            if (factors.length === 0) {
              note = '空连乘折叠为 $1$';
              return [intAtom(c(1))];
            }
            if (factors.length === 1) {
              const f = factors[0];
              if (!collectFactorFreeVars(f).has(bp.variable)) {
                note = '常量连乘折叠为幂次 $C^U$';
                return [powNode(cloneFactor(f), U)];
              }
              if (f.kind === 'int_atom' && isSimpleVar(f.expr, bp.variable)) {
                note = '连乘折叠为阶乘 $U!$';
                return [closedSum('Factorial', U)];
              }
              if (
                f.kind === 'pow' &&
                f.base.kind === 'int_atom' &&
                isSimpleVar(f.base.expr, bp.variable) &&
                !collectExprOrExpVarsHas(f.exponent, bp.variable)
              ) {
                note = '幂次连乘折叠为 $(U!)^e$';
                return [powNode(closedSum('Factorial', U), cloneExpSafe(f.exponent))];
              }
            }
          }

          throw new Error('fold-or-collapse: selected big_prod cannot be folded yet.');
        });

        if (!replaced) throw new Error('fold-or-collapse: big_prod node not found.');
        return { ast: normalizeAst(next), note };
      }

      // Case C: Square double sum -> PhiPrefixSym or SumPairPowClosed
      if (targetNode.kind === 'sum') {
        const sqCoprime = matchSquareCoprimeSum(targetNode);
        if (sqCoprime) {
          const factor = closedSum('PhiPrefixSym', sqCoprime.upper);
          if (root.kind === 'sum' && root.id === targetNode.id) {
            return {
              ast: normalizeAst(prod([factor])),
              note: '方阵互质对称坍缩 $\\to 2S_{\\varphi}(U) - 1$',
            };
          }
          const { root: next } = replaceFactorById(root, targetNode.id, () => [factor]);
          return {
            ast: normalizeAst(next),
            note: '方阵互质对称坍缩 $\\to 2S_{\\varphi}(U) - 1$',
          };
        }

        const sqPair = matchSquarePairPowSum(targetNode);
        if (sqPair) {
          const factor = closedSum('SumPairPowClosed', sqPair.upper, undefined, sqPair.exp);
          if (root.kind === 'sum' && root.id === targetNode.id) {
            return {
              ast: normalizeAst(prod([factor])),
              note: `方阵齐次双求和折叠 $\\to G_${sqPair.exp}(U)$`,
            };
          }
          const { root: next } = replaceFactorById(root, targetNode.id, () => [factor]);
          return {
            ast: normalizeAst(next),
            note: `方阵齐次双求和折叠 $\\to G_${sqPair.exp}(U)$`,
          };
        }
      }

      const isTopOrLinearTerm =
        path.length === 1 || (path.length === 2 && path[0].node.kind === 'linear');

      const buildFoldedRange = (target: SumNode): { factors: Factor[]; note: string } | null => {
        if (
          target.domain.kind !== 'range' ||
          !(target.domain.from.kind === 'const' && target.domain.from.value === 1) ||
          target.guards.length !== 0
        ) {
          return null;
        }
        const U = cloneIntExpr(target.domain.to);
        const factors = target.body.factors;
        if (factors.length === 0) {
          return { factors: [closedSum('S0', U)], note: '折叠常量求和 $\\to S_0(U) = U$' };
        }
        if (factors.every((f) => !collectFactorFreeVars(f).has(target.variable))) {
          return {
            factors: [...factors.map(cloneFactor), closedSum('S0', U)],
            note: '折叠无关常量项求和 $\\to C \\cdot S_0(U)$',
          };
        }
        if (factors.length === 1 && factors[0].kind === 'int_atom') {
          const e = factors[0].expr;
          if (isSimpleVar(e, target.variable)) {
            return { factors: [closedSum('S1', U)], note: '折叠线性求和 $\\to S_1(U) = \\frac{U(U+1)}{2}$' };
          }
          if (e.kind === 'mul' && isSimpleVar(e.left, target.variable) && isSimpleVar(e.right, target.variable)) {
            return { factors: [closedSum('S2', U)], note: '折叠平方求和 $\\to S_2(U) = \\frac{U(U+1)(2U+1)}{6}$' };
          }
          if (e.kind === 'floorDiv' && isSimpleVar(e.den, target.variable) && intExprEquals(e.num, U)) {
            return { factors: [closedSum('D', U)], note: '折叠除数和前缀 $\\to D(U) = \\sum \\lfloor U/x \\rfloor$' };
          }
        }
        if (
          factors.length === 1 &&
          factors[0].kind === 'closed_sum' &&
          factors[0].fn === 'S0' &&
          matchesDivisorPrefixUpper(factors[0].upper, U, target.variable)
        ) {
          return { factors: [closedSum('D', U)], note: '折叠除数和前缀 $\\to D(U) = \\sum \\lfloor U/x \\rfloor$' };
        }
        return null;
      };

      if (targetNode.kind === 'sum' && isTopOrLinearTerm) {
        const folded = buildFoldedRange(targetNode);
        if (!folded) {
          throw new Error('fold-or-collapse: top-level sum cannot be folded yet.');
        }
        const { root: next, replaced } = replaceSumWithRootById(root, targetNode.id, () =>
          prod(folded.factors)
        );
        if (!replaced) throw new Error('fold-or-collapse: node not found.');
        return { ast: normalizeAst(next), note: folded.note };
      }

      let note = '折叠子表达式';
      const { root: next, replaced } = replaceFactorById(root, sel.nodeId, (target) => {
        if (target.kind !== 'sum') {
          throw new Error('fold-or-collapse: target must be a SumNode.');
        }

        // Case A: Range(x, 1..U) closed sum
        const folded = buildFoldedRange(target);
        if (folded) {
          note = folded.note;
          return folded.factors;
        }

        // Case B: Fold divisors sum into FoldedConv(h, T)
        if (target.domain.kind === 'divisors' && target.domain.of.kind === 'var') {
          const paramVar = target.domain.of.name;
          const free = collectSumFreeVars(target);
          if (free.size === 1 && free.has(paramVar)) {
            const meta = recognizeFoldedConv(target, paramVar);
            note = `折叠狄利克雷卷积 $\\to ${meta.latex}$（预处理 $${meta.precompCost === 'O(N log log N)' ? 'O(N \\log\\log N)' : meta.precompCost === 'O(N^(2/3))' ? 'O(N^{2/3})' : meta.precompCost === 'O(sqrt(N))' ? 'O(\\sqrt{N})' : meta.precompCost}$）`;
            const folded: FoldedConvFactor = {
              kind: 'folded_conv',
              id: nextNodeId('conv'),
              ...meta,
            };
            return [folded];
          }
        }

        throw new Error('fold-or-collapse: selected sum cannot be folded yet.');
      });

      if (!replaced) throw new Error('fold-or-collapse: node not found.');
      return {
        ast: normalizeAst(next),
        note,
      };
    },
  },

  /* 11. dujiao-sieve */
  {
    id: 'dujiao-sieve',
    name: '杜教筛降维 (Dujiao)',
    shortDesc: '对 μ、φ、dφ、d²φ、dμ、d²μ 前缀和配对降维至 O(N^(2/3))',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind !== 'sum') return false;
      return detectDujiaoTarget(target) !== null;
    },
    apply(root, sel) {
      let note = '应用杜教筛降维至 $O(N^{2/3})$';
      const { root: next, replaced } = replaceSumById(root, sel.nodeId, (target) => {
        const info = detectDujiaoTarget(target);
        if (!info) {
          throw new Error('dujiao-sieve: selected sum does not match a supported Dujiao sieve prefix.');
        }
        note = `杜教筛降维 $\\to ${info.latex}$（${info.desc}）`;
        const folded: FoldedConvFactor = {
          kind: 'folded_conv',
          id: nextNodeId('dj'),
          label: info.label,
          latex: info.latex,
          arg: v(target.variable),
          precompCost: 'O(N^(2/3))',
          definition: sum(
            '_u',
            { kind: 'range', from: c(1), to: c(1) },
            info.coeffFactors.map((f) => cloneFactor(f))
          ),
          paramVar: target.variable,
        };
        return {
          ...target,
          body: prod([folded, ...info.otherFactors.map((f) => cloneFactor(f))]),
        };
      });

      if (!replaced) throw new Error('dujiao-sieve: node not found.');
      return {
        ast: normalizeAst(next),
        note,
      };
    },
  },

  /* 12. prod-to-pow */
  {
    id: 'prod-to-pow',
    name: '连乘转幂指数 (∏→^∑)',
    shortDesc: '将 ∏_{i,j} F(gcd(i,j)) 转为 ∏_k F(k)^{∑_{i,j} [gcd(i,j)=k]}',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const outer = path[path.length - 1].node;
      if (outer.kind !== 'big_prod' || outer.domain.kind !== 'range' || outer.guards.length > 0) return false;
      const inner = getInnerSingleBigProd(outer);
      if (!inner || inner.domain.kind !== 'range' || inner.guards.length > 0) return false;
      if (inner.body.factors.length !== 1) return false;
      const f = inner.body.factors[0];
      return matchProdGcdFactor(f, outer.variable, inner.variable) !== null;
    },
    apply(root, sel) {
      const taken = getAllVarsInTree(root);
      const kVar = freshVarName('k', taken);
      let note = '';

      const { root: next, replaced } = replaceBigProdById(root, sel.nodeId, (outer) => {
        const inner = getInnerSingleBigProd(outer);
        if (!inner || outer.domain.kind !== 'range' || inner.domain.kind !== 'range') {
          throw new Error('prod-to-pow: expected nested range big_prod.');
        }
        const matched = matchProdGcdFactor(inner.body.factors[0], outer.variable, inner.variable);
        if (!matched) {
          throw new Error('prod-to-pow: inner body must be a single F(gcd(i, j)) factor.');
        }
        const upper = minExpr(cloneIntExpr(outer.domain.to), cloneIntExpr(inner.domain.to));
        const baseAtK = matched.buildAtK(kVar);
        const expSum = sum(outer.variable, { kind: 'range', from: cloneIntExpr(outer.domain.from), to: cloneIntExpr(outer.domain.to) }, [
          sum(inner.variable, { kind: 'range', from: cloneIntExpr(inner.domain.from), to: cloneIntExpr(inner.domain.to) }, [
            guardInd({ kind: 'gcd_eq', a: v(outer.variable), b: v(inner.variable), value: v(kVar) }),
          ]),
        ]);
        note = `按公约数 $${kVar} = \\gcd(${outer.variable},${inner.variable})$ 归类，将连乘转为指数计数求和`;
        return bigProd(kVar, { kind: 'range', from: c(1), to: upper }, [powNode(baseAtK, expSum)]);
      });

      if (!replaced) throw new Error('prod-to-pow: node not found.');
      return { ast: normalizeAst(next), note };
    },
  },

  /* 13. prod-split */
  {
    id: 'prod-split',
    name: '连乘因子拆分 (Split ∏)',
    shortDesc: '拆分连乘体内的乘积/分式与幂次因子，并合并同底指数',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const node = path[path.length - 1].node;
      if (node.kind !== 'big_prod') return false;
      return canSplitBigProd(node);
    },
    apply(root, sel) {
      let note = '拆分连乘因子为独立连乘之积';
      const { root: next, replaced } = replaceBigProdById(root, sel.nodeId, (outer) => {
        const layers: BigProdNode[] = [];
        let cur: BigProdNode | null = outer;
        while (cur) {
          layers.push(cur);
          const nextInner = getInnerSingleBigProd(cur);
          if (nextInner && cur.guards.length === 0) {
            cur = nextInner;
          } else {
            break;
          }
        }
        const innermost = layers[layers.length - 1];
        const splitTerms = expandProdSplitTerms(innermost.body.factors);
        if (splitTerms.length === 0) {
          throw new Error('prod-split: no splittable factors found.');
        }

        // Merge matching base factors by summing constant integer exponents
        const merged: Array<{ base: Factor; exp: number }> = [];
        for (const term of splitTerms) {
          const key = JSON.stringify(term.base, (k, val) => (k === 'id' ? undefined : val));
          const hit = merged.find(
            (m) => JSON.stringify(m.base, (k, val) => (k === 'id' ? undefined : val)) === key
          );
          if (hit) hit.exp += term.exp;
          else merged.push({ base: cloneFactor(term.base), exp: term.exp });
        }
        const nonZero = merged.filter((m) => m.exp !== 0);
        if (nonZero.length === 0) return [intAtom(c(1))];

        const wrapLayers = (core: Factor): BigProdNode => {
          let acc: Factor = core;
          for (let i = layers.length - 1; i >= 0; i--) {
            const L = layers[i];
            acc = bigProd(L.variable, cloneDomainSafe(L.domain), [acc], L.guards.map(cloneGuard));
          }
          return acc as BigProdNode;
        };

        const resultFactors: Factor[] = nonZero.map(({ base, exp }) => {
          const wrapped = wrapLayers(base);
          return exp === 1 ? wrapped : powNode(wrapped, c(exp));
        });

        note = `拆分连乘为 ${resultFactors.length} 个独立连乘因子（已合并同底幂次）`;
        return resultFactors;
      });

      if (!replaced) throw new Error('prod-split: node not found.');
      return { ast: normalizeAst(next), note };
    },
  },

  /* 14. prod-merge-T */
  {
    id: 'prod-merge-T',
    name: '连乘换元合并 (T = k·d)',
    shortDesc: '将 ∏_k F(k)^{∑_d w(k,d)·G(⌊N/(kd)⌋)} 换元重组为 ∏_T (∏_{k|T} F(k)^{w})^{G(⌊N/T⌋)}',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const node = path[path.length - 1].node;
      if (node.kind !== 'big_prod') return false;
      return matchProdMergeT(node) !== null;
    },
    apply(root, sel) {
      const taken = getAllVarsInTree(root);
      const tVar = freshVarName('T', taken);
      let note = '';

      const { root: next, replaced } = replaceBigProdById(root, sel.nodeId, (outer) => {
        const info = matchProdMergeT(outer);
        if (!info) {
          throw new Error('prod-merge-T: pattern does not match ∏_k F(k)^{∑_d ...}.');
        }
        const { base, kVar, dVar, outerUpper, innerExpFactors, outerExpFactors } = info;
        const dRepl = div(v(tVar), v(kVar));

        const subInnerFactors = innerExpFactors.map((f) => substFactor(cloneFactor(f), dVar, dRepl));
        const subOuterFactors = outerExpFactors.map((f) => substFactor(cloneFactor(f), dVar, dRepl));

        const innerExp: ExponentExpr =
          subInnerFactors.length === 1 && subInnerFactors[0].kind === 'int_atom'
            ? subInnerFactors[0].expr
            : prod(subInnerFactors);

        const outerExp: ExponentExpr =
          subOuterFactors.length === 1 && subOuterFactors[0].kind === 'int_atom'
            ? subOuterFactors[0].expr
            : prod(subOuterFactors);

        const innerBigProd = bigProd(
          kVar,
          { kind: 'divisors', of: v(tVar) },
          [powNode(cloneFactor(base), innerExp)]
        );

        note = `连乘换元 $${tVar} = ${kVar} \\cdot ${dVar}$，重组为 $\\prod_{${tVar}} (\\prod_{${kVar} \\mid ${tVar}} F(${kVar})^{w})^{G(\\lfloor N/${tVar} \\rfloor)}$`;
        return bigProd(tVar, { kind: 'range', from: c(1), to: outerUpper }, [
          powNode(innerBigProd, outerExp),
        ]);
      });

      if (!replaced) throw new Error('prod-merge-T: node not found.');
      return { ast: normalizeAst(next), note };
    },
  },

  /* 15. squarefree-expand */
  {
    id: 'squarefree-expand',
    name: '无平方因子展开 (μ² Expand)',
    shortDesc: '将 μ²(x) 展开为 ∑_{d=1}^{⌊√x⌋} [d² | x] · μ(d)',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      return target.kind === 'prim' && target.fn === 'mu2' && target.args.length === 1;
    },
    apply(root, sel) {
      const taken = getAllVarsInTree(root);
      const dVar = freshVarName('d', taken);

      const { root: next, replaced } = replaceFactorById(root, sel.nodeId, (target) => {
        if (target.kind !== 'prim' || target.fn !== 'mu2') {
          throw new Error('squarefree-expand: target must be mu2(x).');
        }
        const x = cloneIntExpr(target.args[0]);
        return [
          sum(
            dVar,
            { kind: 'range', from: c(1), to: sqrtFloor(cloneIntExpr(x)) },
            [
              guardInd({ kind: 'square_divides', divisor: v(dVar), dividend: x }),
              prim('mu', [v(dVar)]),
            ]
          ),
        ];
      });

      if (!replaced) throw new Error('squarefree-expand: node not found.');
      return {
        ast: normalizeAst(next),
        note: `展开 $\\mu^2(x) \\to \\sum_{${dVar}=1}^{\\lfloor\\sqrt{x}\\rfloor} [${dVar}^2 \\mid x]\\,\\mu(${dVar})$`,
      };
    },
  },

  /* 16. mod-expand */
  {
    id: 'mod-expand',
    name: '取模展开 (a mod b)',
    shortDesc: '利用 $a \\bmod b = a - b \\cdot \\lfloor a/b \\rfloor$ 拆分为线性差项',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind !== 'int_atom' || target.expr.kind !== 'mod') return false;
      if (target.expr.den.kind === 'const' && target.expr.den.value === 0) return false;
      const startIdx = path[0].node.kind === 'linear' ? 1 : 0;
      if (startIdx >= path.length || path[startIdx].node.kind !== 'sum') return false;
      for (let i = startIdx; i < path.length - 1; i++) {
        const k = path[i].node.kind;
        if (k !== 'sum' && k !== 'prod') return false;
      }
      return true;
    },
    apply(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) throw new Error('mod-expand: node not found.');
      const target = path[path.length - 1].node;
      if (target.kind !== 'int_atom' || target.expr.kind !== 'mod') {
        throw new Error('mod-expand: target must be an int_atom containing mod(a, b).');
      }
      const startIdx = path[0].node.kind === 'linear' ? 1 : 0;
      const outerSum = path[startIdx].node;
      if (outerSum.kind !== 'sum') {
        throw new Error('mod-expand: target must be inside a linear-safe SumNode.');
      }

      const numExpr = cloneIntExpr(target.expr.num);
      const denExpr = cloneIntExpr(target.expr.den);

      const { root: posSum, replaced: r1 } = replaceFactorById(outerSum, target.id, () => [
        intAtom(cloneIntExpr(numExpr)),
      ]);
      const { root: negSum, replaced: r2 } = replaceFactorById(outerSum, target.id, () => [
        intAtom(mul(cloneIntExpr(denExpr), floorDiv(cloneIntExpr(numExpr), cloneIntExpr(denExpr)))),
      ]);
      if (!r1 || !r2) {
        throw new Error('mod-expand: failed to replace target modulo atom.');
      }

      const { root: next, replaced } = replaceSumWithRootById(root, outerSum.id, () =>
        linear([
          { sign: 1, expr: posSum },
          { sign: -1, expr: negSum },
        ])
      );
      if (!replaced) throw new Error('mod-expand: failed to replace enclosing sum.');
      return {
        ast: normalizeAst(next),
        note: '拆解取模 $a \\bmod b = a - b \\cdot \\lfloor a / b \\rfloor$，为整除分块铺路',
      };
    },
  },

  /* 17. complement-guard */
  {
    id: 'complement-guard',
    name: '补集容斥拆分 (≠ → 1 - =)',
    shortDesc: '将 $[\\gcd(a,b) \\neq k]$ 拆为 $1 - [\\gcd(a,b) = k]$',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const target = path[path.length - 1].node;
      if (target.kind !== 'guard_indicator' || target.guard.kind !== 'gcd_neq') return false;
      const startIdx = path[0].node.kind === 'linear' ? 1 : 0;
      if (startIdx >= path.length || path[startIdx].node.kind !== 'sum') return false;
      for (let i = startIdx; i < path.length - 1; i++) {
        const k = path[i].node.kind;
        if (k !== 'sum' && k !== 'prod') return false;
      }
      return true;
    },
    apply(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) throw new Error('complement-guard: node not found.');
      const target = path[path.length - 1].node;
      if (target.kind !== 'guard_indicator' || target.guard.kind !== 'gcd_neq') {
        throw new Error('complement-guard: target must be a [gcd(a, b) != v] indicator.');
      }
      const startIdx = path[0].node.kind === 'linear' ? 1 : 0;
      const outerSum = path[startIdx].node;
      if (outerSum.kind !== 'sum') {
        throw new Error('complement-guard: target must be inside a linear-safe SumNode.');
      }

      const eqGuard: Guard = {
        kind: 'gcd_eq',
        a: cloneIntExpr(target.guard.a),
        b: cloneIntExpr(target.guard.b),
        value: cloneIntExpr(target.guard.value),
      };

      const { root: posSum, replaced: r1 } = replaceFactorById(outerSum, target.id, () => []);
      const { root: negSum, replaced: r2 } = replaceFactorById(outerSum, target.id, () => [
        guardInd(eqGuard),
      ]);
      if (!r1 || !r2) {
        throw new Error('complement-guard: failed to replace guard indicator.');
      }

      const { root: next, replaced } = replaceSumWithRootById(root, outerSum.id, () =>
        linear([
          { sign: 1, expr: posSum },
          { sign: -1, expr: negSum },
        ])
      );
      if (!replaced) throw new Error('complement-guard: failed to replace enclosing sum.');
      return {
        ast: normalizeAst(next),
        note: '补集容斥拆分 $[\\gcd(a,b) \\neq k] = 1 - [\\gcd(a,b) = k]$',
      };
    },
  },

  /* 18. shift-lower-bound */
  {
    id: 'shift-lower-bound',
    name: '下界归位容斥 (i,j≥2 → ≥1)',
    shortDesc: '容斥去掉 $i=1$ 或 $j=1$ 的互质对，将下界统一归位到 $1$',
    match(root, sel) {
      const path = findNodeWithPath(root, sel.nodeId);
      if (!path) return false;
      const isTopOrLinearTerm =
        path.length === 1 || (path.length === 2 && path[0].node.kind === 'linear');
      if (!isTopOrLinearTerm) return false;
      const outer = path[path.length - 1].node;
      if (outer.kind !== 'sum' || outer.domain.kind !== 'range' || outer.guards.length > 0) return false;
      if (!(outer.domain.from.kind === 'const' && outer.domain.from.value === 2)) return false;
      const inner = getInnerSingleSum(outer);
      if (!inner || inner.domain.kind !== 'range' || inner.guards.length > 0) return false;
      if (!(inner.domain.from.kind === 'const' && inner.domain.from.value === 2)) return false;
      if (inner.body.factors.length !== 1) return false;
      const f = inner.body.factors[0];
      if (f.kind !== 'guard_indicator' || f.guard.kind !== 'gcd_eq') return false;
      if (!(f.guard.value.kind === 'const' && f.guard.value.value === 1)) return false;
      return (
        (isSimpleVar(f.guard.a, outer.variable) && isSimpleVar(f.guard.b, inner.variable)) ||
        (isSimpleVar(f.guard.a, inner.variable) && isSimpleVar(f.guard.b, outer.variable))
      );
    },
    apply(root, sel) {
      const { root: next, replaced } = replaceSumWithRootById(root, sel.nodeId, (outer) => {
        const inner = getInnerSingleSum(outer);
        if (!inner || outer.domain.kind !== 'range' || inner.domain.kind !== 'range') {
          throw new Error('shift-lower-bound: expected nested range sum starting from 2.');
        }
        const U = cloneIntExpr(outer.domain.to);
        const V = cloneIntExpr(inner.domain.to);
        const fullSum: SumNode = {
          ...outer,
          domain: { kind: 'range', from: c(1), to: cloneIntExpr(U) },
          body: prod([
            {
              ...inner,
              domain: { kind: 'range', from: c(1), to: cloneIntExpr(V) },
              body: prod(inner.body.factors.map(cloneFactor)),
            },
          ]),
        };
        return linear([
          { sign: 1, expr: fullSum },
          { sign: -1, expr: prod([closedSum('S0', cloneIntExpr(U))]) },
          { sign: -1, expr: prod([closedSum('S0', cloneIntExpr(V))]) },
          { sign: 1, expr: prod([intAtom(c(1))]) },
        ]);
      });
      if (!replaced) throw new Error('shift-lower-bound: node not found.');
      return {
        ast: normalizeAst(next),
        note: '容斥补全 $i=1$ 与 $j=1$（再加回重复扣除的 $(1,1)$），将下界归位到 $1$',
      };
    },
  },
];

/* --------------------------- SPNF v2 Tactic Helpers ---------------------------- */

import type { Domain, ExponentExpr } from './ast';
import { cloneDomain as cloneDomainSafe, cloneExponent as cloneExpSafe } from './ast';

function collectExprOrExpVarsHas(e: ExponentExpr, varName: string): boolean {
  if (e.kind === 'sum') return collectSumFreeVars(e).has(varName);
  if (e.kind === 'prod') return e.factors.some((f) => collectFactorFreeVars(f).has(varName));
  return collectExprVars(e).has(varName);
}

function matchProdGcdFactor(
  f: Factor,
  iVar: string,
  jVar: string
): { buildAtK: (kVar: string) => Factor } | null {
  const isPairGcd = (e: IntExpr): boolean =>
    e.kind === 'gcd' &&
    ((isSimpleVar(e.a, iVar) && isSimpleVar(e.b, jVar)) ||
      (isSimpleVar(e.a, jVar) && isSimpleVar(e.b, iVar)));

  if (f.kind === 'prim' && f.fn === 'gcd' && f.args.length === 2) {
    const ok =
      (isSimpleVar(f.args[0], iVar) && isSimpleVar(f.args[1], jVar)) ||
      (isSimpleVar(f.args[0], jVar) && isSimpleVar(f.args[1], iVar));
    if (ok) {
      return { buildAtK: (kVar) => intAtom(v(kVar)) };
    }
  }
  if (f.kind === 'prim' && f.args.length === 1 && isPairGcd(f.args[0])) {
    const fn = f.fn;
    return { buildAtK: (kVar) => prim(fn, [v(kVar)]) };
  }
  return null;
}

function expandIntExprForSplit(expr: IntExpr, sign: 1 | -1, out: Array<{ base: Factor; exp: number }>): void {
  if (expr.kind === 'const' && expr.value === 1) return;
  if (expr.kind === 'mul') {
    expandIntExprForSplit(expr.left, sign, out);
    expandIntExprForSplit(expr.right, sign, out);
    return;
  }
  if (expr.kind === 'div') {
    expandIntExprForSplit(expr.num, sign, out);
    expandIntExprForSplit(expr.den, (sign === 1 ? -1 : 1) as 1 | -1, out);
    return;
  }
  if (expr.kind === 'gcd') {
    out.push({ base: prim('gcd', [cloneIntExpr(expr.a), cloneIntExpr(expr.b)]), exp: sign });
    return;
  }
  out.push({ base: intAtom(cloneIntExpr(expr)), exp: sign });
}

function expandProdSplitTerms(factors: Factor[]): Array<{ base: Factor; exp: number }> {
  const out: Array<{ base: Factor; exp: number }> = [];
  for (const f of factors) {
    if (f.kind === 'int_atom') {
      expandIntExprForSplit(f.expr, 1, out);
    } else if (f.kind === 'pow' && f.exponent.kind === 'const') {
      const k = f.exponent.value;
      if (f.base.kind === 'int_atom') {
        const sub: Array<{ base: Factor; exp: number }> = [];
        expandIntExprForSplit(f.base.expr, 1, sub);
        for (const s of sub) out.push({ base: s.base, exp: s.exp * k });
      } else {
        out.push({ base: f.base, exp: k });
      }
    } else {
      out.push({ base: f, exp: 1 });
    }
  }
  return out;
}

function canSplitBigProd(outer: BigProdNode): boolean {
  let cur: BigProdNode | null = outer;
  while (cur) {
    const inner = getInnerSingleBigProd(cur);
    if (inner && cur.guards.length === 0) cur = inner;
    else break;
  }
  const terms = expandProdSplitTerms(cur.body.factors);
  if (terms.length >= 2) return true;
  if (terms.length === 1 && terms[0].exp !== 1) return true;
  return false;
}

function matchProdMergeT(outer: BigProdNode): {
  base: Factor;
  kVar: string;
  dVar: string;
  outerUpper: IntExpr;
  innerExpFactors: Factor[];
  outerExpFactors: Factor[];
} | null {
  if (outer.domain.kind !== 'range' || outer.guards.length > 0) return null;
  if (!(outer.domain.from.kind === 'const' && outer.domain.from.value === 1)) return null;
  if (outer.body.factors.length !== 1) return null;
  const pow = outer.body.factors[0];
  if (pow.kind !== 'pow') return null;
  if (pow.exponent.kind !== 'sum') return null;
  const dSum = pow.exponent;
  if (dSum.domain.kind !== 'range' || dSum.guards.length > 0) return null;
  if (!(dSum.domain.from.kind === 'const' && dSum.domain.from.value === 1)) return null;

  const bounds = matchMergeProductBounds(outer as unknown as SumNode, dSum);
  if (!bounds) return null;

  const kVar = outer.variable;
  const dVar = dSum.variable;
  if (collectFactorFreeVars(pow.base).has(dVar)) return null;

  // Classify each factor in dSum.body as either pure floor-quotient depending on (k*d) -> outerExp,
  // or weight factor (e.g. mu(d)) -> innerExp.
  const outerExpFactors: Factor[] = [];
  const innerExpFactors: Factor[] = [];

  for (const f of dSum.body.factors) {
    const isOuterClosed =
      f.kind === 'closed_sum' &&
      f.upper.kind === 'floorDiv' &&
      collectExprVars(f.upper.den).has(kVar) &&
      collectExprVars(f.upper.den).has(dVar);
    if (isOuterClosed) {
      outerExpFactors.push(f);
    } else {
      innerExpFactors.push(f);
    }
  }

  if (outerExpFactors.length === 0 || innerExpFactors.length === 0) return null;
  // Also ensure inner factors do not depend on parameters N/M/K directly
  for (const f of innerExpFactors) {
    const fv = collectFactorFreeVars(f);
    if (!fv.has(dVar) && !fv.has(kVar)) return null;
  }

  return {
    base: pow.base,
    kVar,
    dVar,
    outerUpper: bounds.productUpper,
    innerExpFactors,
    outerExpFactors,
  };
}

function matchSquareCoprimeSum(node: SumNode): { upper: IntExpr } | null {
  if (node.domain.kind !== 'range' || node.guards.length > 0) return null;
  if (!(node.domain.from.kind === 'const' && node.domain.from.value === 1)) return null;
  const inner = getInnerSingleSum(node);
  if (!inner || inner.domain.kind !== 'range' || inner.guards.length > 0) return null;
  if (!(inner.domain.from.kind === 'const' && inner.domain.from.value === 1)) return null;
  if (!intExprEquals(node.domain.to, inner.domain.to)) return null;
  if (inner.body.factors.length !== 1) return null;
  const f = inner.body.factors[0];
  if (f.kind !== 'guard_indicator' || f.guard.kind !== 'gcd_eq') return null;
  if (!(f.guard.value.kind === 'const' && f.guard.value.value === 1)) return null;
  const pairOk =
    (isSimpleVar(f.guard.a, node.variable) && isSimpleVar(f.guard.b, inner.variable)) ||
    (isSimpleVar(f.guard.a, inner.variable) && isSimpleVar(f.guard.b, node.variable));
  if (!pairOk) return null;
  return { upper: cloneIntExpr(node.domain.to) };
}

function matchSquarePairPowSum(node: SumNode): { upper: IntExpr; exp: number } | null {
  if (node.domain.kind !== 'range' || node.guards.length > 0) return null;
  if (!(node.domain.from.kind === 'const' && node.domain.from.value === 1)) return null;
  const inner = getInnerSingleSum(node);
  if (!inner || inner.domain.kind !== 'range' || inner.guards.length > 0) return null;
  if (!(inner.domain.from.kind === 'const' && inner.domain.from.value === 1)) return null;
  if (!intExprEquals(node.domain.to, inner.domain.to)) return null;
  if (inner.body.factors.length !== 1) return null;
  const f = inner.body.factors[0];
  if (f.kind !== 'int_atom' || f.expr.kind !== 'sum_pair_pow') return null;
  const pairOk =
    (isSimpleVar(f.expr.a, node.variable) && isSimpleVar(f.expr.b, inner.variable)) ||
    (isSimpleVar(f.expr.a, inner.variable) && isSimpleVar(f.expr.b, node.variable));
  if (!pairOk) return null;
  return { upper: cloneIntExpr(node.domain.to), exp: f.expr.exp };
}

export function getTacticById(id: TacticId): TacticDefinition {
  const found = TACTICS.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown tactic: ${id}`);
  return found;
}

export function getApplicableTactics(root: SpnfRoot, selection: TacticSelection): TacticDefinition[] {
  return TACTICS.filter((t) => t.match(root, selection));
}

/**
 * Applies a tactic, auto-normalizes the resulting AST, and strictly enforces numerical Oracle conservation.
 */
export function applyTacticVerified(
  root: SpnfRoot,
  tacticId: TacticId,
  selection: TacticSelection,
  extraParams?: { K?: number }
): TacticResult {
  const tactic = getTacticById(tacticId);
  if (!tactic.match(root, selection)) {
    throw new Error(`Tactic "${tacticId}" does not match selected node "${selection.nodeId}".`);
  }
  const result = tactic.apply(root, selection);
  const normalized = normalizeAst(result.ast);
  assertOracleEqual(root, normalized, extraParams, tacticId);
  return { ast: normalized, note: result.note };
}

/**
 * Helper used by callers needing to extract a single factor from an IntExpr product (exported for UI/testing).
 */
export { add, getAllFactorIds, joinMul, splitMul };
export type { Domain };
