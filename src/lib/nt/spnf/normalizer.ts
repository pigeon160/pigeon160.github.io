import {
  c,
  ensureUniqueIds,
  factorKey,
  guardEquals,
  intAtom,
  intExprEquals,
  mul,
  powNode,
  prod,
  type BigProdNode,
  type ExponentExpr,
  type Factor,
  type Guard,
  type IntExpr,
  type LinearNode,
  type LinearTerm,
  type PowNode,
  type ProdNode,
  type SpnfRoot,
  type SpnfTerm,
  type SumNode,
} from './ast';

function flattenMulFactors(expr: IntExpr, out: IntExpr[] = []): IntExpr[] {
  if (expr.kind === 'mul') {
    flattenMulFactors(expr.left, out);
    flattenMulFactors(expr.right, out);
  } else {
    out.push(expr);
  }
  return out;
}

function rebuildMul(factors: IntExpr[]): IntExpr {
  const nonOne: IntExpr[] = [];
  let constProd = 1;

  for (const f of factors) {
    if (f.kind === 'const') {
      if (f.value === 0) return c(0);
      constProd *= f.value;
    } else {
      nonOne.push(f);
    }
  }

  if (constProd !== 1 || nonOne.length === 0) {
    nonOne.unshift(c(constProd));
  }

  let acc = nonOne[0];
  for (let i = 1; i < nonOne.length; i++) {
    acc = mul(acc, nonOne[i]);
  }
  return acc;
}

function repeatMul(expr: IntExpr, times: number): IntExpr {
  if (times <= 0) return c(1);
  let acc = expr;
  for (let i = 1; i < times; i++) {
    acc = mul(acc, expr);
  }
  return acc;
}

function cancelCommonFactors(num: IntExpr, den: IntExpr): { num: IntExpr; den: IntExpr } {
  const numTerms = flattenMulFactors(num);
  const denTerms = flattenMulFactors(den);

  const remainingDen: IntExpr[] = [];
  for (const d of denTerms) {
    if (d.kind === 'const' && d.value === 1) continue;
    const matchIdx = numTerms.findIndex((n) => intExprEquals(n, d));
    if (matchIdx !== -1) {
      numTerms.splice(matchIdx, 1);
    } else {
      remainingDen.push(d);
    }
  }

  return {
    num: rebuildMul(numTerms),
    den: remainingDen.length ? rebuildMul(remainingDen) : c(1),
  };
}

function extractCommonMulFactors(a: IntExpr, b: IntExpr): {
  common: IntExpr[];
  remA: IntExpr;
  remB: IntExpr;
} {
  const aTerms = flattenMulFactors(a);
  const bTerms = flattenMulFactors(b);
  const common: IntExpr[] = [];
  const remA: IntExpr[] = [];
  for (const t of aTerms) {
    const idx = bTerms.findIndex((bt) => intExprEquals(bt, t));
    if (idx !== -1 && !(t.kind === 'const' && t.value === 1)) {
      common.push(t);
      bTerms.splice(idx, 1);
    } else {
      remA.push(t);
    }
  }
  return {
    common,
    remA: remA.length ? rebuildMul(remA) : c(1),
    remB: bTerms.length ? rebuildMul(bTerms) : c(1),
  };
}

export function normalizeIntExpr(expr: IntExpr): IntExpr {
  switch (expr.kind) {
    case 'const':
    case 'var':
    case 'param':
      return expr;

    case 'add': {
      const left = normalizeIntExpr(expr.left);
      const right = normalizeIntExpr(expr.right);
      if (left.kind === 'const' && right.kind === 'const') return c(left.value + right.value);
      if (left.kind === 'const' && left.value === 0) return right;
      if (right.kind === 'const' && right.value === 0) return left;
      return { kind: 'add', left, right };
    }

    case 'sub': {
      const left = normalizeIntExpr(expr.left);
      const right = normalizeIntExpr(expr.right);
      if (left.kind === 'const' && right.kind === 'const') return c(left.value - right.value);
      if (right.kind === 'const' && right.value === 0) return left;
      return { kind: 'sub', left, right };
    }

    case 'mul': {
      const left = normalizeIntExpr(expr.left);
      const right = normalizeIntExpr(expr.right);
      if (right.kind === 'div') {
        const { num, den } = cancelCommonFactors(mul(left, right.num), right.den);
        return den.kind === 'const' && den.value === 1 ? num : normalizeIntExpr({ kind: 'div', num, den });
      }
      if (left.kind === 'div') {
        const { num, den } = cancelCommonFactors(mul(left.num, right), left.den);
        return den.kind === 'const' && den.value === 1 ? num : normalizeIntExpr({ kind: 'div', num, den });
      }
      const flat = [...flattenMulFactors(left), ...flattenMulFactors(right)];
      return rebuildMul(flat);
    }

    case 'div': {
      const rawNum = normalizeIntExpr(expr.num);
      const rawDen = normalizeIntExpr(expr.den);
      const { num, den } = cancelCommonFactors(rawNum, rawDen);
      if (den.kind === 'const' && den.value === 1) return num;
      if (num.kind === 'const' && den.kind === 'const' && den.value !== 0 && num.value % den.value === 0) {
        return c(num.value / den.value);
      }
      return { kind: 'div', num, den };
    }

    case 'floorDiv': {
      const num = normalizeIntExpr(expr.num);
      const den = normalizeIntExpr(expr.den);
      if (den.kind === 'const' && den.value === 1) return num;
      if (num.kind === 'const' && den.kind === 'const' && den.value > 0) {
        return c(Math.floor(num.value / den.value));
      }
      if (num.kind === 'floorDiv') {
        return normalizeIntExpr({
          kind: 'floorDiv',
          num: num.num,
          den: normalizeIntExpr(mul(num.den, den)),
        });
      }
      return { kind: 'floorDiv', num, den };
    }

    case 'mod': {
      const num = normalizeIntExpr(expr.num);
      const den = normalizeIntExpr(expr.den);
      if (num.kind === 'const' && den.kind === 'const' && den.value > 0) {
        return c(((num.value % den.value) + den.value) % den.value);
      }
      return { kind: 'mod', num, den };
    }

    case 'sqrt_floor': {
      const arg = normalizeIntExpr(expr.arg);
      if (arg.kind === 'const' && arg.value >= 0) {
        return c(Math.floor(Math.sqrt(arg.value)));
      }
      return { kind: 'sqrt_floor', arg };
    }

    case 'sum_pair_pow': {
      const a = normalizeIntExpr(expr.a);
      const b = normalizeIntExpr(expr.b);
      if (expr.exp === 0) return c(1);
      if (a.kind === 'const' && b.kind === 'const') {
        return c((a.value + b.value) ** expr.exp);
      }
      // Homogeneous extraction: (k*a' + k*b')^exp -> k^exp * (a' + b')^exp
      const { common, remA, remB } = extractCommonMulFactors(a, b);
      if (common.length > 0) {
        const factor = rebuildMul(common);
        const factorPow = repeatMul(factor, expr.exp);
        return normalizeIntExpr(
          mul(factorPow, { kind: 'sum_pair_pow', a: remA, b: remB, exp: expr.exp })
        );
      }
      return { kind: 'sum_pair_pow', a, b, exp: expr.exp };
    }

    case 'min': {
      const flatArgs: IntExpr[] = [];
      for (const a of expr.args) {
        const na = normalizeIntExpr(a);
        if (na.kind === 'min') {
          flatArgs.push(...na.args);
        } else if (!flatArgs.some((x) => intExprEquals(x, na))) {
          flatArgs.push(na);
        }
      }
      if (flatArgs.length === 1) return flatArgs[0];
      if (flatArgs.every((a) => a.kind === 'const')) {
        return c(Math.min(...flatArgs.map((a) => (a.kind === 'const' ? a.value : 0))));
      }
      return { kind: 'min', args: flatArgs };
    }

    case 'gcd': {
      const a = normalizeIntExpr(expr.a);
      const b = normalizeIntExpr(expr.b);
      if (a.kind === 'const' && b.kind === 'const') {
        let x = Math.abs(a.value);
        let y = Math.abs(b.value);
        while (y !== 0) {
          const r = x % y;
          x = y;
          y = r;
        }
        return c(x);
      }
      const { common, remA, remB } = extractCommonMulFactors(a, b);
      if (common.length > 0) {
        const factor = rebuildMul(common);
        const inner = normalizeIntExpr({ kind: 'gcd', a: remA, b: remB });
        return normalizeIntExpr(mul(factor, inner));
      }
      return { kind: 'gcd', a, b };
    }

    case 'lcm': {
      const a = normalizeIntExpr(expr.a);
      const b = normalizeIntExpr(expr.b);
      return { kind: 'lcm', a, b };
    }
  }
}

export function normalizeGuard(g: Guard): Guard {
  switch (g.kind) {
    case 'gcd_eq':
      return {
        kind: 'gcd_eq',
        a: normalizeIntExpr(g.a),
        b: normalizeIntExpr(g.b),
        value: normalizeIntExpr(g.value),
      };
    case 'gcd_neq':
      return {
        kind: 'gcd_neq',
        a: normalizeIntExpr(g.a),
        b: normalizeIntExpr(g.b),
        value: normalizeIntExpr(g.value),
      };
    case 'gcd_prime':
      return { kind: 'gcd_prime', a: normalizeIntExpr(g.a), b: normalizeIntExpr(g.b) };
    case 'divides':
      return { kind: 'divides', divisor: normalizeIntExpr(g.divisor), dividend: normalizeIntExpr(g.dividend) };
    case 'square_divides':
      return {
        kind: 'square_divides',
        divisor: normalizeIntExpr(g.divisor),
        dividend: normalizeIntExpr(g.dividend),
      };
    case 'is_prime':
      return { kind: 'is_prime', value: normalizeIntExpr(g.value) };
  }
}

function isTautologicalGuard(g: Guard): boolean {
  if (g.kind === 'divides' && g.divisor.kind === 'const' && g.divisor.value === 1) return true;
  if (g.kind === 'square_divides' && g.divisor.kind === 'const' && g.divisor.value === 1) return true;
  return false;
}

function dedupeGuards(guards: Guard[]): Guard[] {
  const out: Guard[] = [];
  for (const g of guards) {
    const ng = normalizeGuard(g);
    if (!out.some((x) => guardEquals(x, ng))) {
      out.push(ng);
    }
  }
  return out;
}

function normalizeExponent(exp: ExponentExpr): ExponentExpr {
  if (exp.kind === 'sum') return normalizeSum(exp);
  if (exp.kind === 'prod') return normalizeProd(exp);
  return normalizeIntExpr(exp);
}

function normalizePow(node: PowNode): Factor {
  const base = normalizeFactor(node.base);
  const exponent = normalizeExponent(node.exponent);

  if (exponent.kind === 'const') {
    if (exponent.value === 1) return base;
    if (exponent.value === 0) return intAtom(c(1), node.id);
    if (base.kind === 'pow' && base.exponent.kind === 'const') {
      const mergedExp = base.exponent.value * exponent.value;
      if (mergedExp === 1) return base.base;
      if (mergedExp === 0) return intAtom(c(1), node.id);
      return powNode(base.base, c(mergedExp), node.id);
    }
    if (base.kind === 'int_atom' && base.expr.kind === 'const' && base.expr.value === 1) {
      return intAtom(c(1), node.id);
    }
  }

  // Empty prod exponent evaluates to 1
  if (exponent.kind === 'prod' && exponent.factors.length === 0) {
    return base;
  }

  return { kind: 'pow', id: node.id, base, exponent };
}

function normalizeFactor(f: Factor): Factor {
  switch (f.kind) {
    case 'prim':
      return { ...f, args: f.args.map(normalizeIntExpr) };
    case 'folded_conv':
    case 'folded_prod_conv':
      return { ...f, arg: normalizeIntExpr(f.arg) };
    case 'closed_sum':
      return { ...f, upper: normalizeIntExpr(f.upper) };
    case 'int_atom':
      return { ...f, expr: normalizeIntExpr(f.expr) };
    case 'guard_indicator':
      return { ...f, guard: normalizeGuard(f.guard) };
    case 'pow':
      return normalizePow(f);
    case 'sum':
      return normalizeSum(f);
    case 'big_prod':
      return normalizeBigProd(f);
  }
}

function normalizeProdFactors(rawFactors: Factor[]): Factor[] {
  const result: Factor[] = [];
  const intAtoms: IntExpr[] = [];
  let primIdHint: string | undefined;

  for (const raw of rawFactors) {
    const f = normalizeFactor(raw);
    if (f.kind === 'int_atom') {
      if (f.expr.kind === 'const' && f.expr.value === 1) continue;
      if (f.expr.kind === 'const' && f.expr.value === 0) {
        return [{ kind: 'int_atom', id: f.id, expr: c(0) }];
      }
      if (!primIdHint) primIdHint = f.id;
      intAtoms.push(f.expr);
    } else if (f.kind === 'prim' && f.fn === 'one') {
      continue;
    } else {
      result.push(f);
    }
  }

  // Merge sibling PowNode / bare base factors with matching constant exponents
  const mergedNonAtom: Factor[] = [];
  for (const f of result) {
    const fBase = f.kind === 'pow' && f.exponent.kind === 'const' ? f.base : f;
    const fConstExp = f.kind === 'pow' && f.exponent.kind === 'const' ? f.exponent.value : f.kind === 'pow' ? null : 1;

    if (fConstExp !== null && fBase.kind !== 'sum' && fBase.kind !== 'big_prod') {
      const bKey = factorKey(fBase);
      const existingIdx = mergedNonAtom.findIndex((ef) => {
        const eBase = ef.kind === 'pow' && ef.exponent.kind === 'const' ? ef.base : ef;
        const eExp = ef.kind === 'pow' && ef.exponent.kind === 'const' ? ef.exponent.value : ef.kind === 'pow' ? null : 1;
        return eExp !== null && factorKey(eBase) === bKey;
      });
      if (existingIdx !== -1) {
        const existing = mergedNonAtom[existingIdx];
        const eExp =
          existing.kind === 'pow' && existing.exponent.kind === 'const'
            ? existing.exponent.value
            : 1;
        const sumExp = eExp + fConstExp;
        if (sumExp === 0) {
          mergedNonAtom.splice(existingIdx, 1);
        } else if (sumExp === 1) {
          mergedNonAtom[existingIdx] = fBase;
        } else {
          mergedNonAtom[existingIdx] = powNode(fBase, c(sumExp), existing.id);
        }
        continue;
      }
    }
    mergedNonAtom.push(f);
  }

  if (intAtoms.length > 0) {
    let combined = intAtoms[0];
    for (let i = 1; i < intAtoms.length; i++) {
      combined = normalizeIntExpr(mul(combined, intAtoms[i]));
    }
    if (!(combined.kind === 'const' && combined.value === 1)) {
      mergedNonAtom.unshift({
        kind: 'int_atom',
        id: primIdHint ?? 'atom_norm',
        expr: combined,
      });
    }
  }

  return mergedNonAtom;
}

export function normalizeProd(node: ProdNode): ProdNode {
  return {
    kind: 'prod',
    id: node.id,
    factors: normalizeProdFactors(node.factors),
  };
}

function normalizeDomain(d: SumNode['domain']): SumNode['domain'] {
  if (d.kind === 'range') {
    return {
      kind: 'range',
      from: normalizeIntExpr(d.from),
      to: normalizeIntExpr(d.to),
    };
  }
  if (d.kind === 'divisors') {
    return { kind: 'divisors', of: normalizeIntExpr(d.of) };
  }
  return { kind: 'primes', to: normalizeIntExpr(d.to) };
}

function liftGcdFactors(bodyFactors: Factor[], guards: Guard[]): Factor[] {
  const filtered = bodyFactors.filter((f) => {
    if (f.kind === 'guard_indicator') {
      const ng = normalizeGuard(f.guard);
      if (isTautologicalGuard(ng)) return false;
      if (guards.some((g) => guardEquals(g, ng))) return false;
    }
    return true;
  });

  const expanded: Factor[] = [];
  for (const f of filtered) {
    if (f.kind === 'prim' && f.fn === 'gcd' && f.args.length === 2) {
      const ng = normalizeIntExpr({ kind: 'gcd', a: f.args[0], b: f.args[1] });
      if (ng.kind === 'mul' && ng.right.kind === 'gcd') {
        expanded.push({ kind: 'int_atom', id: `${f.id}_k`, expr: ng.left });
        expanded.push({ ...f, args: [ng.right.a, ng.right.b] });
        continue;
      }
      if (ng.kind === 'gcd') {
        expanded.push({ ...f, args: [ng.a, ng.b] });
        continue;
      }
      expanded.push({ kind: 'int_atom', id: f.id, expr: ng });
      continue;
    }
    expanded.push(f);
  }
  return expanded;
}

export function normalizeSum(node: SumNode): SumNode {
  const domain = normalizeDomain(node.domain);
  const guards = dedupeGuards(node.guards).filter((g) => !isTautologicalGuard(g));
  const expandedFactors = liftGcdFactors(node.body.factors, guards);
  const normBody = normalizeProd({ kind: 'prod', id: node.body.id, factors: expandedFactors });

  return {
    kind: 'sum',
    id: node.id,
    variable: node.variable,
    domain,
    guards,
    body: normBody,
  };
}

export function normalizeBigProd(node: BigProdNode): BigProdNode {
  const domain = normalizeDomain(node.domain);
  const guards = dedupeGuards(node.guards).filter((g) => !isTautologicalGuard(g));
  const expandedFactors = liftGcdFactors(node.body.factors, guards);
  const normBody = normalizeProd({ kind: 'prod', id: node.body.id, factors: expandedFactors });

  return {
    kind: 'big_prod',
    id: node.id,
    variable: node.variable,
    domain,
    guards,
    body: normBody,
  };
}

function isZeroTerm(term: SpnfTerm): boolean {
  return (
    term.kind === 'prod' &&
    term.factors.length === 1 &&
    term.factors[0].kind === 'int_atom' &&
    term.factors[0].expr.kind === 'const' &&
    term.factors[0].expr.value === 0
  );
}

export function normalizeLinear(node: LinearNode): SpnfRoot {
  const flatTerms: LinearTerm[] = [];
  for (const term of node.terms) {
    const normExpr: SpnfTerm =
      term.expr.kind === 'sum'
        ? normalizeSum(term.expr)
        : term.expr.kind === 'big_prod'
          ? normalizeBigProd(term.expr)
          : normalizeProd(term.expr);
    if (isZeroTerm(normExpr)) continue;
    flatTerms.push({ sign: term.sign, expr: normExpr });
  }
  if (flatTerms.length === 0) {
    return prod([intAtom(c(0))]);
  }
  if (flatTerms.length === 1 && flatTerms[0].sign === 1) {
    return flatTerms[0].expr;
  }
  return {
    kind: 'linear',
    id: node.id,
    terms: flatTerms,
  };
}

export function normalizeAst(node: SumNode): SumNode;
export function normalizeAst(node: BigProdNode): BigProdNode;
export function normalizeAst(node: ProdNode): ProdNode;
export function normalizeAst(node: LinearNode): SpnfRoot;
export function normalizeAst(node: SpnfRoot): SpnfRoot;
export function normalizeAst(node: SpnfRoot): SpnfRoot {
  if (node.kind === 'linear') return ensureUniqueIds(normalizeLinear(node));
  if (node.kind === 'sum') return ensureUniqueIds(normalizeSum(node));
  if (node.kind === 'big_prod') return ensureUniqueIds(normalizeBigProd(node));
  return ensureUniqueIds(normalizeProd(node));
}