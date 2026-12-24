export type ComplexityClass =
  | 'O(1)'
  | 'O(sqrt(N))'
  | 'O(sqrt(N) log N)'
  | 'O(N^(2/3))'
  | 'O(N / log N)'
  | 'O(N)'
  | 'O(N log log N)'
  | 'O(N log N)'
  | 'O(NM)'
  | 'O(NM log N)';

export type PrimFnName =
  | 'mu'
  | 'phi'
  | 'id'
  | 'id2'
  | 'eps'
  | 'one'
  | 'd'
  | 'sigma'
  | 'gcd'
  | 'lcm'
  | 'fib'
  | 'mu2'
  | 'pow2';

export type ClosedSumFn =
  | 'S0'
  | 'S1'
  | 'S2'
  | 'D'
  | 'Factorial'
  | 'PhiPrefixSym'
  | 'SumPairPowClosed';

/* ----------------------------- Integer Expressions ----------------------------- */

export type IntExpr =
  | { kind: 'const'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'param'; name: 'N' | 'M' | 'K' }
  | { kind: 'add'; left: IntExpr; right: IntExpr }
  | { kind: 'sub'; left: IntExpr; right: IntExpr }
  | { kind: 'mul'; left: IntExpr; right: IntExpr }
  | { kind: 'div'; num: IntExpr; den: IntExpr }
  | { kind: 'floorDiv'; num: IntExpr; den: IntExpr }
  | { kind: 'mod'; num: IntExpr; den: IntExpr }
  | { kind: 'sqrt_floor'; arg: IntExpr }
  | { kind: 'sum_pair_pow'; a: IntExpr; b: IntExpr; exp: number }
  | { kind: 'min'; args: IntExpr[] }
  | { kind: 'gcd'; a: IntExpr; b: IntExpr }
  | { kind: 'lcm'; a: IntExpr; b: IntExpr };

/* ----------------------------------- Guards ------------------------------------ */

export type Guard =
  | { kind: 'gcd_eq'; a: IntExpr; b: IntExpr; value: IntExpr }
  | { kind: 'gcd_neq'; a: IntExpr; b: IntExpr; value: IntExpr }
  | { kind: 'gcd_prime'; a: IntExpr; b: IntExpr }
  | { kind: 'divides'; divisor: IntExpr; dividend: IntExpr }
  | { kind: 'square_divides'; divisor: IntExpr; dividend: IntExpr }
  | { kind: 'is_prime'; value: IntExpr };

/* ----------------------------------- Domains ----------------------------------- */

export type Domain =
  | { kind: 'range'; from: IntExpr; to: IntExpr }
  | { kind: 'divisors'; of: IntExpr }
  | { kind: 'primes'; to: IntExpr };

/* ---------------------------------- AST Nodes ---------------------------------- */

export interface PrimCallFactor {
  kind: 'prim';
  id: string;
  fn: PrimFnName;
  args: IntExpr[];
}

export interface FoldedConvFactor {
  kind: 'folded_conv';
  id: string;
  label: string;
  latex: string;
  arg: IntExpr;
  precompCost: ComplexityClass;
  /** Exact semantic definition used by the Oracle to evaluate without lookup tables. */
  definition: SumNode;
  paramVar: string;
}

export interface FoldedProdConvFactor {
  kind: 'folded_prod_conv';
  id: string;
  label: string;
  latex: string;
  arg: IntExpr;
  precompCost: ComplexityClass;
  /** Exact semantic definition used by the Dual-Prime Modular Oracle. */
  definition: BigProdNode;
  paramVar: string;
}

export interface ClosedSumFactor {
  kind: 'closed_sum';
  id: string;
  fn: ClosedSumFn;
  upper: IntExpr;
  /** Exponent k for SumPairPowClosed G_k(U). Defaults to 2. */
  power?: number;
}

export interface IntAtomFactor {
  kind: 'int_atom';
  id: string;
  expr: IntExpr;
}

export interface GuardIndicatorFactor {
  kind: 'guard_indicator';
  id: string;
  guard: Guard;
}

export interface ProdNode {
  kind: 'prod';
  id: string;
  factors: Factor[];
}

export interface SumNode {
  kind: 'sum';
  id: string;
  variable: string;
  domain: Domain;
  guards: Guard[];
  body: ProdNode;
}

export interface BigProdNode {
  kind: 'big_prod';
  id: string;
  variable: string;
  domain: Domain;
  guards: Guard[];
  body: ProdNode;
}

export type ExponentExpr = SumNode | ProdNode | IntExpr;

export interface PowNode {
  kind: 'pow';
  id: string;
  base: Factor;
  exponent: ExponentExpr;
}

export type Factor =
  | PrimCallFactor
  | FoldedConvFactor
  | FoldedProdConvFactor
  | ClosedSumFactor
  | IntAtomFactor
  | GuardIndicatorFactor
  | SumNode
  | BigProdNode
  | PowNode;

export type SpnfTerm = SumNode | BigProdNode | ProdNode;

export interface LinearTerm {
  sign: 1 | -1;
  expr: SpnfTerm;
}

export interface LinearNode {
  kind: 'linear';
  id: string;
  terms: LinearTerm[];
}

export type SpnfRoot = SpnfTerm | LinearNode;
export type SpnfNode = SpnfRoot | Factor;

export function isExponentIntExpr(e: ExponentExpr): e is IntExpr {
  return e.kind !== 'sum' && e.kind !== 'prod';
}

/* ---------------------------------- Builders ----------------------------------- */

let idCounter = 0;

export function nextNodeId(prefix = 'n'): string {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

export function resetNodeIdCounter(): void {
  idCounter = 0;
}

export const c = (value: number): IntExpr => ({ kind: 'const', value });
export const v = (name: string): IntExpr => ({ kind: 'var', name });
export const p = (name: 'N' | 'M' | 'K'): IntExpr => ({ kind: 'param', name });
export const add = (left: IntExpr, right: IntExpr): IntExpr => ({ kind: 'add', left, right });
export const sub = (left: IntExpr, right: IntExpr): IntExpr => ({ kind: 'sub', left, right });
export const mul = (left: IntExpr, right: IntExpr): IntExpr => ({ kind: 'mul', left, right });
export const div = (num: IntExpr, den: IntExpr): IntExpr => ({ kind: 'div', num, den });
export const floorDiv = (num: IntExpr, den: IntExpr): IntExpr => ({ kind: 'floorDiv', num, den });
export const modExpr = (num: IntExpr, den: IntExpr): IntExpr => ({ kind: 'mod', num, den });
export const sqrtFloor = (arg: IntExpr): IntExpr => ({ kind: 'sqrt_floor', arg });
export const sumPairPow = (a: IntExpr, b: IntExpr, exp: number): IntExpr => ({
  kind: 'sum_pair_pow',
  a,
  b,
  exp,
});
export const minExpr = (...args: IntExpr[]): IntExpr => ({ kind: 'min', args });
export const gcdExpr = (a: IntExpr, b: IntExpr): IntExpr => ({ kind: 'gcd', a, b });
export const lcmExpr = (a: IntExpr, b: IntExpr): IntExpr => ({ kind: 'lcm', a, b });

export const prim = (fn: PrimFnName, args: IntExpr[], id?: string): PrimCallFactor => ({
  kind: 'prim',
  id: id ?? nextNodeId('prim'),
  fn,
  args,
});

export const intAtom = (expr: IntExpr, id?: string): IntAtomFactor => ({
  kind: 'int_atom',
  id: id ?? nextNodeId('atom'),
  expr,
});

export const closedSum = (
  fn: ClosedSumFn,
  upper: IntExpr,
  id?: string,
  power?: number
): ClosedSumFactor => ({
  kind: 'closed_sum',
  id: id ?? nextNodeId('cs'),
  fn,
  upper,
  ...(power !== undefined ? { power } : {}),
});

export const guardInd = (guard: Guard, id?: string): GuardIndicatorFactor => ({
  kind: 'guard_indicator',
  id: id ?? nextNodeId('gi'),
  guard,
});

export const prod = (factors: Factor[], id?: string): ProdNode => ({
  kind: 'prod',
  id: id ?? nextNodeId('prod'),
  factors,
});

export const sum = (
  variable: string,
  domain: Domain,
  body: ProdNode | Factor[],
  guards: Guard[] = [],
  id?: string
): SumNode => ({
  kind: 'sum',
  id: id ?? nextNodeId('sum'),
  variable,
  domain,
  guards,
  body: Array.isArray(body) ? prod(body) : body,
});

export const bigProd = (
  variable: string,
  domain: Domain,
  body: ProdNode | Factor[],
  guards: Guard[] = [],
  id?: string
): BigProdNode => ({
  kind: 'big_prod',
  id: id ?? nextNodeId('bprod'),
  variable,
  domain,
  guards,
  body: Array.isArray(body) ? prod(body) : body,
});

export const powNode = (base: Factor, exponent: ExponentExpr, id?: string): PowNode => ({
  kind: 'pow',
  id: id ?? nextNodeId('pow'),
  base,
  exponent,
});

export const linear = (terms: LinearTerm[], id?: string): LinearNode => ({
  kind: 'linear',
  id: id ?? nextNodeId('lin'),
  terms,
});

/* ------------------------------ Clone & Equality ------------------------------- */

export function cloneIntExpr(expr: IntExpr): IntExpr {
  switch (expr.kind) {
    case 'const':
      return { kind: 'const', value: expr.value };
    case 'var':
      return { kind: 'var', name: expr.name };
    case 'param':
      return { kind: 'param', name: expr.name };
    case 'add':
      return { kind: 'add', left: cloneIntExpr(expr.left), right: cloneIntExpr(expr.right) };
    case 'sub':
      return { kind: 'sub', left: cloneIntExpr(expr.left), right: cloneIntExpr(expr.right) };
    case 'mul':
      return { kind: 'mul', left: cloneIntExpr(expr.left), right: cloneIntExpr(expr.right) };
    case 'div':
      return { kind: 'div', num: cloneIntExpr(expr.num), den: cloneIntExpr(expr.den) };
    case 'floorDiv':
      return { kind: 'floorDiv', num: cloneIntExpr(expr.num), den: cloneIntExpr(expr.den) };
    case 'mod':
      return { kind: 'mod', num: cloneIntExpr(expr.num), den: cloneIntExpr(expr.den) };
    case 'sqrt_floor':
      return { kind: 'sqrt_floor', arg: cloneIntExpr(expr.arg) };
    case 'sum_pair_pow':
      return {
        kind: 'sum_pair_pow',
        a: cloneIntExpr(expr.a),
        b: cloneIntExpr(expr.b),
        exp: expr.exp,
      };
    case 'min':
      return { kind: 'min', args: expr.args.map(cloneIntExpr) };
    case 'gcd':
      return { kind: 'gcd', a: cloneIntExpr(expr.a), b: cloneIntExpr(expr.b) };
    case 'lcm':
      return { kind: 'lcm', a: cloneIntExpr(expr.a), b: cloneIntExpr(expr.b) };
  }
}

export function cloneGuard(g: Guard): Guard {
  switch (g.kind) {
    case 'gcd_eq':
      return { kind: 'gcd_eq', a: cloneIntExpr(g.a), b: cloneIntExpr(g.b), value: cloneIntExpr(g.value) };
    case 'gcd_neq':
      return { kind: 'gcd_neq', a: cloneIntExpr(g.a), b: cloneIntExpr(g.b), value: cloneIntExpr(g.value) };
    case 'gcd_prime':
      return { kind: 'gcd_prime', a: cloneIntExpr(g.a), b: cloneIntExpr(g.b) };
    case 'divides':
      return { kind: 'divides', divisor: cloneIntExpr(g.divisor), dividend: cloneIntExpr(g.dividend) };
    case 'square_divides':
      return { kind: 'square_divides', divisor: cloneIntExpr(g.divisor), dividend: cloneIntExpr(g.dividend) };
    case 'is_prime':
      return { kind: 'is_prime', value: cloneIntExpr(g.value) };
  }
}

export function cloneDomain(d: Domain): Domain {
  switch (d.kind) {
    case 'range':
      return { kind: 'range', from: cloneIntExpr(d.from), to: cloneIntExpr(d.to) };
    case 'divisors':
      return { kind: 'divisors', of: cloneIntExpr(d.of) };
    case 'primes':
      return { kind: 'primes', to: cloneIntExpr(d.to) };
  }
}

export function cloneExponent(e: ExponentExpr): ExponentExpr {
  if (e.kind === 'sum') return cloneSum(e);
  if (e.kind === 'prod') return cloneProd(e);
  return cloneIntExpr(e);
}

export function cloneFactor(f: Factor): Factor {
  switch (f.kind) {
    case 'prim':
      return { kind: 'prim', id: f.id, fn: f.fn, args: f.args.map(cloneIntExpr) };
    case 'folded_conv':
      return {
        kind: 'folded_conv',
        id: f.id,
        label: f.label,
        latex: f.latex,
        arg: cloneIntExpr(f.arg),
        precompCost: f.precompCost,
        definition: cloneSum(f.definition),
        paramVar: f.paramVar,
      };
    case 'folded_prod_conv':
      return {
        kind: 'folded_prod_conv',
        id: f.id,
        label: f.label,
        latex: f.latex,
        arg: cloneIntExpr(f.arg),
        precompCost: f.precompCost,
        definition: cloneBigProd(f.definition),
        paramVar: f.paramVar,
      };
    case 'closed_sum':
      return {
        kind: 'closed_sum',
        id: f.id,
        fn: f.fn,
        upper: cloneIntExpr(f.upper),
        ...(f.power !== undefined ? { power: f.power } : {}),
      };
    case 'int_atom':
      return { kind: 'int_atom', id: f.id, expr: cloneIntExpr(f.expr) };
    case 'guard_indicator':
      return { kind: 'guard_indicator', id: f.id, guard: cloneGuard(f.guard) };
    case 'sum':
      return cloneSum(f);
    case 'big_prod':
      return cloneBigProd(f);
    case 'pow':
      return {
        kind: 'pow',
        id: f.id,
        base: cloneFactor(f.base),
        exponent: cloneExponent(f.exponent),
      };
  }
}

export function cloneProd(node: ProdNode): ProdNode {
  return { kind: 'prod', id: node.id, factors: node.factors.map(cloneFactor) };
}

export function cloneSum(node: SumNode): SumNode {
  return {
    kind: 'sum',
    id: node.id,
    variable: node.variable,
    domain: cloneDomain(node.domain),
    guards: node.guards.map(cloneGuard),
    body: cloneProd(node.body),
  };
}

export function cloneBigProd(node: BigProdNode): BigProdNode {
  return {
    kind: 'big_prod',
    id: node.id,
    variable: node.variable,
    domain: cloneDomain(node.domain),
    guards: node.guards.map(cloneGuard),
    body: cloneProd(node.body),
  };
}

export function cloneTerm<T extends SpnfTerm>(node: T): T {
  if (node.kind === 'sum') return cloneSum(node) as T;
  if (node.kind === 'big_prod') return cloneBigProd(node) as T;
  return cloneProd(node) as T;
}

export function cloneLinear(node: LinearNode): LinearNode {
  return {
    kind: 'linear',
    id: node.id,
    terms: node.terms.map((t) => ({ sign: t.sign, expr: cloneTerm(t.expr) })),
  };
}

export function cloneRoot<T extends SpnfRoot>(node: T): T {
  if (node.kind === 'linear') return cloneLinear(node) as T;
  return cloneTerm(node) as T;
}

export function intExprKey(expr: IntExpr): string {
  switch (expr.kind) {
    case 'const':
      return `${expr.value}`;
    case 'var':
      return expr.name;
    case 'param':
      return expr.name;
    case 'add':
      return `(${intExprKey(expr.left)}+${intExprKey(expr.right)})`;
    case 'sub':
      return `(${intExprKey(expr.left)}-${intExprKey(expr.right)})`;
    case 'mul':
      return `(${intExprKey(expr.left)}*${intExprKey(expr.right)})`;
    case 'div':
      return `(${intExprKey(expr.num)}/${intExprKey(expr.den)})`;
    case 'floorDiv':
      return `floor(${intExprKey(expr.num)}/${intExprKey(expr.den)})`;
    case 'mod':
      return `(${intExprKey(expr.num)}%${intExprKey(expr.den)})`;
    case 'sqrt_floor':
      return `isqrt(${intExprKey(expr.arg)})`;
    case 'sum_pair_pow':
      return `(${intExprKey(expr.a)}+${intExprKey(expr.b)})^${expr.exp}`;
    case 'min':
      return `min(${expr.args.map(intExprKey).join(',')})`;
    case 'gcd':
      return `gcd(${intExprKey(expr.a)},${intExprKey(expr.b)})`;
    case 'lcm':
      return `lcm(${intExprKey(expr.a)},${intExprKey(expr.b)})`;
  }
}

export function intExprEquals(a: IntExpr, b: IntExpr): boolean {
  return intExprKey(a) === intExprKey(b);
}

export function guardKey(g: Guard): string {
  switch (g.kind) {
    case 'gcd_eq':
      return `gcd(${intExprKey(g.a)},${intExprKey(g.b)})=${intExprKey(g.value)}`;
    case 'gcd_neq':
      return `gcd(${intExprKey(g.a)},${intExprKey(g.b)})!=${intExprKey(g.value)}`;
    case 'gcd_prime':
      return `gcd(${intExprKey(g.a)},${intExprKey(g.b)}) in P`;
    case 'divides':
      return `${intExprKey(g.divisor)}|${intExprKey(g.dividend)}`;
    case 'square_divides':
      return `${intExprKey(g.divisor)}^2|${intExprKey(g.dividend)}`;
    case 'is_prime':
      return `${intExprKey(g.value)} in P`;
  }
}

export function guardEquals(a: Guard, b: Guard): boolean {
  return guardKey(a) === guardKey(b);
}

export function factorKey(f: Factor): string {
  switch (f.kind) {
    case 'prim':
      return `${f.fn}(${f.args.map(intExprKey).join(',')})`;
    case 'folded_conv':
      return `conv[${f.label}](${intExprKey(f.arg)})`;
    case 'folded_prod_conv':
      return `pconv[${f.label}](${intExprKey(f.arg)})`;
    case 'closed_sum':
      return `${f.fn}${f.power !== undefined ? `_${f.power}` : ''}(${intExprKey(f.upper)})`;
    case 'int_atom':
      return intExprKey(f.expr);
    case 'guard_indicator':
      return `[${guardKey(f.guard)}]`;
    case 'pow':
      return `(${factorKey(f.base)})^(${isExponentIntExpr(f.exponent) ? intExprKey(f.exponent) : f.exponent.kind})`;
    case 'sum':
      return `sum_${f.variable}(${f.body.factors.map(factorKey).join('*')})`;
    case 'big_prod':
      return `prod_${f.variable}(${f.body.factors.map(factorKey).join('*')})`;
  }
}

/* ----------------------------- Free Variables ---------------------------------- */

export function collectExprVars(expr: IntExpr, out: Set<string> = new Set()): Set<string> {
  switch (expr.kind) {
    case 'const':
    case 'param':
      return out;
    case 'var':
      out.add(expr.name);
      return out;
    case 'add':
    case 'sub':
    case 'mul':
      collectExprVars(expr.left, out);
      collectExprVars(expr.right, out);
      return out;
    case 'div':
    case 'floorDiv':
    case 'mod':
      collectExprVars(expr.num, out);
      collectExprVars(expr.den, out);
      return out;
    case 'sqrt_floor':
      collectExprVars(expr.arg, out);
      return out;
    case 'sum_pair_pow':
      collectExprVars(expr.a, out);
      collectExprVars(expr.b, out);
      return out;
    case 'min':
      expr.args.forEach((a) => collectExprVars(a, out));
      return out;
    case 'gcd':
    case 'lcm':
      collectExprVars(expr.a, out);
      collectExprVars(expr.b, out);
      return out;
  }
}

export function collectGuardVars(g: Guard, out: Set<string> = new Set()): Set<string> {
  switch (g.kind) {
    case 'gcd_eq':
    case 'gcd_neq':
      collectExprVars(g.a, out);
      collectExprVars(g.b, out);
      collectExprVars(g.value, out);
      return out;
    case 'gcd_prime':
      collectExprVars(g.a, out);
      collectExprVars(g.b, out);
      return out;
    case 'divides':
    case 'square_divides':
      collectExprVars(g.divisor, out);
      collectExprVars(g.dividend, out);
      return out;
    case 'is_prime':
      collectExprVars(g.value, out);
      return out;
  }
}

export function collectDomainVars(d: Domain, out: Set<string> = new Set()): Set<string> {
  switch (d.kind) {
    case 'range':
      collectExprVars(d.from, out);
      collectExprVars(d.to, out);
      return out;
    case 'divisors':
      collectExprVars(d.of, out);
      return out;
    case 'primes':
      collectExprVars(d.to, out);
      return out;
  }
}

export function collectExponentFreeVars(e: ExponentExpr, out: Set<string> = new Set()): Set<string> {
  if (e.kind === 'sum') return collectSumFreeVars(e, out);
  if (e.kind === 'prod') {
    e.factors.forEach((f) => collectFactorFreeVars(f, out));
    return out;
  }
  return collectExprVars(e, out);
}

export function collectFactorFreeVars(f: Factor, out: Set<string> = new Set()): Set<string> {
  switch (f.kind) {
    case 'prim':
      f.args.forEach((a) => collectExprVars(a, out));
      return out;
    case 'folded_conv':
    case 'folded_prod_conv':
      collectExprVars(f.arg, out);
      return out;
    case 'closed_sum':
      collectExprVars(f.upper, out);
      return out;
    case 'int_atom':
      collectExprVars(f.expr, out);
      return out;
    case 'guard_indicator':
      collectGuardVars(f.guard, out);
      return out;
    case 'pow':
      collectFactorFreeVars(f.base, out);
      collectExponentFreeVars(f.exponent, out);
      return out;
    case 'sum':
      return collectSumFreeVars(f, out);
    case 'big_prod':
      return collectBigProdFreeVars(f, out);
  }
}

export function collectSumFreeVars(node: SumNode, out: Set<string> = new Set()): Set<string> {
  const inner = new Set<string>();
  collectDomainVars(node.domain, inner);
  node.guards.forEach((g) => collectGuardVars(g, inner));
  node.body.factors.forEach((f) => collectFactorFreeVars(f, inner));
  inner.delete(node.variable);
  inner.forEach((name) => out.add(name));
  return out;
}

export function collectBigProdFreeVars(node: BigProdNode, out: Set<string> = new Set()): Set<string> {
  const inner = new Set<string>();
  collectDomainVars(node.domain, inner);
  node.guards.forEach((g) => collectGuardVars(g, inner));
  node.body.factors.forEach((f) => collectFactorFreeVars(f, inner));
  inner.delete(node.variable);
  inner.forEach((name) => out.add(name));
  return out;
}

export function collectAllBoundVars(node: SpnfRoot, out: Set<string> = new Set()): Set<string> {
  const visitFactor = (f: Factor) => {
    if (f.kind === 'sum' || f.kind === 'big_prod') {
      collectAllBoundVars(f, out);
    } else if (f.kind === 'pow') {
      visitFactor(f.base);
      if (f.exponent.kind === 'sum' || f.exponent.kind === 'prod') {
        collectAllBoundVars(f.exponent, out);
      }
    }
  };

  if (node.kind === 'linear') {
    node.terms.forEach((t) => collectAllBoundVars(t.expr, out));
  } else if (node.kind === 'sum' || node.kind === 'big_prod') {
    out.add(node.variable);
    node.body.factors.forEach(visitFactor);
  } else {
    node.factors.forEach(visitFactor);
  }
  return out;
}

export function freshVarName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let idx = 1;
  while (taken.has(`${base}${idx}`)) idx++;
  return `${base}${idx}`;
}

/* ----------------------------- Variable Substitution --------------------------- */

export function substIntExpr(expr: IntExpr, varName: string, replacement: IntExpr): IntExpr {
  switch (expr.kind) {
    case 'const':
    case 'param':
      return expr;
    case 'var':
      return expr.name === varName ? cloneIntExpr(replacement) : expr;
    case 'add':
      return { kind: 'add', left: substIntExpr(expr.left, varName, replacement), right: substIntExpr(expr.right, varName, replacement) };
    case 'sub':
      return { kind: 'sub', left: substIntExpr(expr.left, varName, replacement), right: substIntExpr(expr.right, varName, replacement) };
    case 'mul':
      return { kind: 'mul', left: substIntExpr(expr.left, varName, replacement), right: substIntExpr(expr.right, varName, replacement) };
    case 'div':
      return { kind: 'div', num: substIntExpr(expr.num, varName, replacement), den: substIntExpr(expr.den, varName, replacement) };
    case 'floorDiv':
      return { kind: 'floorDiv', num: substIntExpr(expr.num, varName, replacement), den: substIntExpr(expr.den, varName, replacement) };
    case 'mod':
      return { kind: 'mod', num: substIntExpr(expr.num, varName, replacement), den: substIntExpr(expr.den, varName, replacement) };
    case 'sqrt_floor':
      return { kind: 'sqrt_floor', arg: substIntExpr(expr.arg, varName, replacement) };
    case 'sum_pair_pow':
      return {
        kind: 'sum_pair_pow',
        a: substIntExpr(expr.a, varName, replacement),
        b: substIntExpr(expr.b, varName, replacement),
        exp: expr.exp,
      };
    case 'min':
      return { kind: 'min', args: expr.args.map((a) => substIntExpr(a, varName, replacement)) };
    case 'gcd':
      return { kind: 'gcd', a: substIntExpr(expr.a, varName, replacement), b: substIntExpr(expr.b, varName, replacement) };
    case 'lcm':
      return { kind: 'lcm', a: substIntExpr(expr.a, varName, replacement), b: substIntExpr(expr.b, varName, replacement) };
  }
}

export function substGuard(g: Guard, varName: string, replacement: IntExpr): Guard {
  switch (g.kind) {
    case 'gcd_eq':
      return {
        kind: 'gcd_eq',
        a: substIntExpr(g.a, varName, replacement),
        b: substIntExpr(g.b, varName, replacement),
        value: substIntExpr(g.value, varName, replacement),
      };
    case 'gcd_neq':
      return {
        kind: 'gcd_neq',
        a: substIntExpr(g.a, varName, replacement),
        b: substIntExpr(g.b, varName, replacement),
        value: substIntExpr(g.value, varName, replacement),
      };
    case 'gcd_prime':
      return {
        kind: 'gcd_prime',
        a: substIntExpr(g.a, varName, replacement),
        b: substIntExpr(g.b, varName, replacement),
      };
    case 'divides':
      return {
        kind: 'divides',
        divisor: substIntExpr(g.divisor, varName, replacement),
        dividend: substIntExpr(g.dividend, varName, replacement),
      };
    case 'square_divides':
      return {
        kind: 'square_divides',
        divisor: substIntExpr(g.divisor, varName, replacement),
        dividend: substIntExpr(g.dividend, varName, replacement),
      };
    case 'is_prime':
      return { kind: 'is_prime', value: substIntExpr(g.value, varName, replacement) };
  }
}

export function substDomain(d: Domain, varName: string, replacement: IntExpr): Domain {
  switch (d.kind) {
    case 'range':
      return {
        kind: 'range',
        from: substIntExpr(d.from, varName, replacement),
        to: substIntExpr(d.to, varName, replacement),
      };
    case 'divisors':
      return { kind: 'divisors', of: substIntExpr(d.of, varName, replacement) };
    case 'primes':
      return { kind: 'primes', to: substIntExpr(d.to, varName, replacement) };
  }
}

export function substExponent(e: ExponentExpr, varName: string, replacement: IntExpr): ExponentExpr {
  if (e.kind === 'sum') {
    const f = substFactor(e, varName, replacement);
    return f as SumNode;
  }
  if (e.kind === 'prod') {
    return {
      ...e,
      factors: e.factors.map((child) => substFactor(child, varName, replacement)),
    };
  }
  return substIntExpr(e, varName, replacement);
}

export function substFactor(f: Factor, varName: string, replacement: IntExpr): Factor {
  switch (f.kind) {
    case 'prim':
      return { ...f, args: f.args.map((a) => substIntExpr(a, varName, replacement)) };
    case 'folded_conv':
    case 'folded_prod_conv':
      return { ...f, arg: substIntExpr(f.arg, varName, replacement) };
    case 'closed_sum':
      return { ...f, upper: substIntExpr(f.upper, varName, replacement) };
    case 'int_atom':
      return { ...f, expr: substIntExpr(f.expr, varName, replacement) };
    case 'guard_indicator':
      return { ...f, guard: substGuard(f.guard, varName, replacement) };
    case 'pow':
      return {
        ...f,
        base: substFactor(f.base, varName, replacement),
        exponent: substExponent(f.exponent, varName, replacement),
      };
    case 'sum':
      if (f.variable === varName) {
        return { ...f, domain: substDomain(f.domain, varName, replacement) };
      }
      return {
        ...f,
        domain: substDomain(f.domain, varName, replacement),
        guards: f.guards.map((g) => substGuard(g, varName, replacement)),
        body: {
          ...f.body,
          factors: f.body.factors.map((child) => substFactor(child, varName, replacement)),
        },
      };
    case 'big_prod':
      if (f.variable === varName) {
        return { ...f, domain: substDomain(f.domain, varName, replacement) };
      }
      return {
        ...f,
        domain: substDomain(f.domain, varName, replacement),
        guards: f.guards.map((g) => substGuard(g, varName, replacement)),
        body: {
          ...f.body,
          factors: f.body.factors.map((child) => substFactor(child, varName, replacement)),
        },
      };
  }
}

/* ----------------------------- Traversal & Lookup ------------------------------ */

export interface NodePathEntry {
  node: SpnfNode;
  id: string;
}

export function findNodeWithPath(root: SpnfRoot, targetId: string): NodePathEntry[] | null {
  const path: NodePathEntry[] = [];

  function visit(node: SpnfNode): boolean {
    path.push({ node, id: node.id });
    if (node.id === targetId) return true;

    if (node.kind === 'linear') {
      for (const term of node.terms) {
        if (visit(term.expr)) return true;
      }
    } else if (node.kind === 'sum' || node.kind === 'big_prod') {
      if (visit(node.body)) return true;
    } else if (node.kind === 'prod') {
      for (const f of node.factors) {
        if (visit(f)) return true;
      }
    } else if (node.kind === 'pow') {
      if (visit(node.base)) return true;
      if (node.exponent.kind === 'sum' || node.exponent.kind === 'prod') {
        if (visit(node.exponent)) return true;
      }
    }

    path.pop();
    return false;
  }

  return visit(root) ? path : null;
}

export function findNodeById(root: SpnfRoot, targetId: string): SpnfNode | null {
  const path = findNodeWithPath(root, targetId);
  return path ? path[path.length - 1].node : null;
}

/**
 * Helper to recursively replace a SumNode by id in a cloned tree (penetrates BigProd & Pow.exponent).
 */
export function replaceSumById<T extends SpnfRoot>(
  root: T,
  targetId: string,
  replacer: (target: SumNode, ancestors: (SumNode | BigProdNode)[]) => SumNode
): { root: T; replaced: boolean } {
  let replaced = false;

  function walkFactor(f: Factor, ancestors: (SumNode | BigProdNode)[]): Factor {
    if (f.kind === 'sum') return walkSum(f, ancestors);
    if (f.kind === 'big_prod') return walkBigProd(f, ancestors);
    if (f.kind === 'pow') {
      const nextBase = walkFactor(f.base, ancestors);
      let nextExp = f.exponent;
      if (!replaced) {
        if (f.exponent.kind === 'sum') {
          nextExp = walkSum(f.exponent, ancestors);
        } else if (f.exponent.kind === 'prod') {
          nextExp = walkProd(f.exponent, ancestors);
        }
      }
      return { ...f, base: nextBase, exponent: nextExp };
    }
    return f;
  }

  function walkProd(pNode: ProdNode, ancestors: (SumNode | BigProdNode)[]): ProdNode {
    return {
      ...pNode,
      factors: pNode.factors.map((f) => (replaced ? f : walkFactor(f, ancestors))),
    };
  }

  function walkSum(node: SumNode, ancestors: (SumNode | BigProdNode)[]): SumNode {
    if (node.id === targetId) {
      replaced = true;
      return replacer(node, ancestors);
    }
    const nextAncestors = [...ancestors, node];
    return {
      ...node,
      body: walkProd(node.body, nextAncestors),
    };
  }

  function walkBigProd(node: BigProdNode, ancestors: (SumNode | BigProdNode)[]): BigProdNode {
    const nextAncestors = [...ancestors, node];
    return {
      ...node,
      body: walkProd(node.body, nextAncestors),
    };
  }

  const cloned = cloneRoot(root);
  let nextRoot: SpnfRoot;
  if (cloned.kind === 'linear') {
    nextRoot = {
      ...cloned,
      terms: cloned.terms.map((t) => {
        if (replaced) return t;
        const nextExpr: SpnfTerm =
          t.expr.kind === 'sum'
            ? walkSum(t.expr, [])
            : t.expr.kind === 'big_prod'
              ? walkBigProd(t.expr, [])
              : walkProd(t.expr, []);
        return { ...t, expr: nextExpr };
      }),
    };
  } else if (cloned.kind === 'sum') nextRoot = walkSum(cloned, []);
  else if (cloned.kind === 'big_prod') nextRoot = walkBigProd(cloned, []);
  else nextRoot = walkProd(cloned, []);

  return { root: nextRoot as T, replaced };
}

/**
 * Replaces a SumNode by id with an arbitrary SpnfRoot (including a LinearNode).
 * When the target SumNode is a top-level root or a direct term inside a root LinearNode,
 * a returned LinearNode is flattened cleanly with the term's sign.
 */
export function replaceSumWithRootById(
  root: SpnfRoot,
  targetId: string,
  replacer: (target: SumNode) => SpnfRoot
): { root: SpnfRoot; replaced: boolean } {
  const cloned = cloneRoot(root);

  if (cloned.kind === 'sum' && cloned.id === targetId) {
    return { root: replacer(cloned), replaced: true };
  }

  if (cloned.kind === 'linear') {
    let replaced = false;
    const nextTerms: LinearTerm[] = [];
    for (const term of cloned.terms) {
      if (!replaced && term.expr.kind === 'sum' && term.expr.id === targetId) {
        replaced = true;
        const out = replacer(term.expr);
        if (out.kind === 'linear') {
          for (const sub of out.terms) {
            nextTerms.push({
              sign: (term.sign * sub.sign) as 1 | -1,
              expr: sub.expr,
            });
          }
        } else {
          nextTerms.push({ sign: term.sign, expr: out });
        }
      } else {
        nextTerms.push(term);
      }
    }
    if (replaced) {
      return { root: { ...cloned, terms: nextTerms }, replaced: true };
    }
  }

  let replaced = false;
  const { root: next } = replaceFactorById(cloned, targetId, (target) => {
    if (target.kind !== 'sum') {
      throw new Error('replaceSumWithRootById: target must be a SumNode.');
    }
    const out = replacer(target);
    if (out.kind === 'linear') {
      throw new Error('replaceSumWithRootById: cannot insert LinearNode inside a non-linear nested factor.');
    }
    replaced = true;
    return out.kind === 'prod' ? out.factors : [out];
  });

  return { root: next, replaced };
}

/**
 * Helper to recursively replace a BigProdNode by id in a cloned tree.
 * Supports replacing the root BigProdNode with another SpnfRoot or Factor[].
 */
export function replaceBigProdById(
  root: SpnfRoot,
  targetId: string,
  replacer: (target: BigProdNode, ancestors: (SumNode | BigProdNode)[]) => SpnfRoot | Factor[]
): { root: SpnfRoot; replaced: boolean } {
  let replaced = false;

  function toRoot(out: SpnfRoot | Factor[]): SpnfRoot {
    if (Array.isArray(out)) {
      if (out.length === 1 && (out[0].kind === 'sum' || out[0].kind === 'big_prod')) {
        return out[0];
      }
      return prod(out);
    }
    return out;
  }

  function toFactors(out: SpnfRoot | Factor[]): Factor[] {
    if (Array.isArray(out)) return out;
    if (out.kind === 'prod') return out.factors;
    if (out.kind === 'linear') {
      throw new Error('replaceBigProdById: cannot insert LinearNode as a nested Factor.');
    }
    return [out];
  }

  function walkProd(pNode: ProdNode, ancestors: (SumNode | BigProdNode)[]): ProdNode {
    const nextFactors: Factor[] = [];
    for (const f of pNode.factors) {
      if (replaced) {
        nextFactors.push(f);
      } else if (f.kind === 'big_prod' && f.id === targetId) {
        replaced = true;
        nextFactors.push(...toFactors(replacer(f, ancestors)));
      } else if (f.kind === 'big_prod') {
        const res = walkBigProd(f, ancestors);
        nextFactors.push(...res);
      } else if (f.kind === 'sum') {
        nextFactors.push(walkSum(f, ancestors));
      } else if (f.kind === 'pow') {
        nextFactors.push(walkPow(f, ancestors));
      } else {
        nextFactors.push(f);
      }
    }
    return { ...pNode, factors: nextFactors };
  }

  function walkPow(f: PowNode, ancestors: (SumNode | BigProdNode)[]): PowNode {
    let nextBase = f.base;
    if (f.base.kind === 'big_prod' && f.base.id === targetId) {
      replaced = true;
      const items = toFactors(replacer(f.base, ancestors));
      if (items.length !== 1) {
        throw new Error('replaceBigProdById: replacing PowNode base must yield a single factor.');
      }
      nextBase = items[0];
    } else if (f.base.kind === 'big_prod') {
      const items = walkBigProd(f.base, ancestors);
      if (items.length === 1) nextBase = items[0];
    } else if (f.base.kind === 'sum') {
      nextBase = walkSum(f.base, ancestors);
    } else if (f.base.kind === 'pow') {
      nextBase = walkPow(f.base, ancestors);
    }

    let nextExp = f.exponent;
    if (!replaced) {
      if (f.exponent.kind === 'sum') nextExp = walkSum(f.exponent, ancestors);
      else if (f.exponent.kind === 'prod') nextExp = walkProd(f.exponent, ancestors);
    }
    return { ...f, base: nextBase, exponent: nextExp };
  }

  function walkSum(node: SumNode, ancestors: (SumNode | BigProdNode)[]): SumNode {
    return { ...node, body: walkProd(node.body, [...ancestors, node]) };
  }

  function walkBigProd(node: BigProdNode, ancestors: (SumNode | BigProdNode)[]): Factor[] {
    if (node.id === targetId) {
      replaced = true;
      return toFactors(replacer(node, ancestors));
    }
    return [{ ...node, body: walkProd(node.body, [...ancestors, node]) }];
  }

  const cloned = cloneRoot(root);
  if (cloned.kind === 'linear') {
    const nextTerms: LinearTerm[] = [];
    for (const t of cloned.terms) {
      if (replaced) {
        nextTerms.push(t);
      } else if (t.expr.kind === 'big_prod' && t.expr.id === targetId) {
        replaced = true;
        const out = toRoot(replacer(t.expr, []));
        if (out.kind === 'linear') {
          for (const sub of out.terms) {
            nextTerms.push({ sign: (t.sign * sub.sign) as 1 | -1, expr: sub.expr });
          }
        } else {
          nextTerms.push({ sign: t.sign, expr: out });
        }
      } else if (t.expr.kind === 'sum') {
        nextTerms.push({ sign: t.sign, expr: walkSum(t.expr, []) });
      } else if (t.expr.kind === 'big_prod') {
        nextTerms.push({ sign: t.sign, expr: { ...t.expr, body: walkProd(t.expr.body, [t.expr]) } });
      } else {
        nextTerms.push({ sign: t.sign, expr: walkProd(t.expr, []) });
      }
    }
    return { root: { ...cloned, terms: nextTerms }, replaced };
  }
  if (cloned.kind === 'big_prod' && cloned.id === targetId) {
    replaced = true;
    return { root: toRoot(replacer(cloned, [])), replaced };
  }

  let nextRoot: SpnfRoot;
  if (cloned.kind === 'sum') nextRoot = walkSum(cloned, []);
  else if (cloned.kind === 'big_prod') nextRoot = { ...cloned, body: walkProd(cloned.body, [cloned]) };
  else nextRoot = walkProd(cloned, []);

  return { root: nextRoot, replaced };
}

/**
 * Helper to recursively replace a Factor by id in a cloned tree (can return 0, 1, or many factors).
 * Penetrates top-level ProdNode, SumNode, BigProdNode, PowNode.base, and PowNode.exponent.
 */
export function replaceFactorById<T extends SpnfRoot>(
  root: T,
  targetId: string,
  replacer: (
    target: Factor,
    enclosing: SumNode | BigProdNode | null,
    ancestors: (SumNode | BigProdNode)[]
  ) => Factor[]
): { root: T; replaced: boolean } {
  let replaced = false;

  function walkPow(
    f: PowNode,
    enclosing: SumNode | BigProdNode | null,
    ancestors: (SumNode | BigProdNode)[]
  ): PowNode {
    let nextBase = f.base;
    if (f.base.id === targetId) {
      replaced = true;
      const items = replacer(f.base, enclosing, ancestors);
      if (items.length !== 1) {
        throw new Error('replaceFactorById: replacing PowNode base must yield a single factor.');
      }
      nextBase = items[0];
    } else if (f.base.kind === 'sum') {
      nextBase = walkSum(f.base, ancestors);
    } else if (f.base.kind === 'big_prod') {
      nextBase = walkBigProd(f.base, ancestors);
    } else if (f.base.kind === 'pow') {
      nextBase = walkPow(f.base, enclosing, ancestors);
    }

    let nextExp = f.exponent;
    if (!replaced) {
      if (f.exponent.kind === 'sum') nextExp = walkSum(f.exponent, ancestors);
      else if (f.exponent.kind === 'prod') nextExp = walkProd(f.exponent, enclosing, ancestors);
    }
    return { ...f, base: nextBase, exponent: nextExp };
  }

  function walkProd(
    pNode: ProdNode,
    enclosing: SumNode | BigProdNode | null,
    ancestors: (SumNode | BigProdNode)[]
  ): ProdNode {
    const nextFactors: Factor[] = [];
    for (const f of pNode.factors) {
      if (replaced) {
        nextFactors.push(f);
      } else if (f.id === targetId) {
        replaced = true;
        nextFactors.push(...replacer(f, enclosing, ancestors));
      } else if (f.kind === 'sum') {
        nextFactors.push(walkSum(f, ancestors));
      } else if (f.kind === 'big_prod') {
        nextFactors.push(walkBigProd(f, ancestors));
      } else if (f.kind === 'pow') {
        nextFactors.push(walkPow(f, enclosing, ancestors));
      } else {
        nextFactors.push(f);
      }
    }
    return { ...pNode, factors: nextFactors };
  }

  function walkSum(node: SumNode, ancestors: (SumNode | BigProdNode)[]): SumNode {
    return {
      ...node,
      body: walkProd(node.body, node, [...ancestors, node]),
    };
  }

  function walkBigProd(node: BigProdNode, ancestors: (SumNode | BigProdNode)[]): BigProdNode {
    return {
      ...node,
      body: walkProd(node.body, node, [...ancestors, node]),
    };
  }

  const cloned = cloneRoot(root);
  let nextRoot: SpnfRoot;
  if (cloned.kind === 'linear') {
    nextRoot = {
      ...cloned,
      terms: cloned.terms.map((t) => {
        if (replaced) return t;
        const nextExpr: SpnfTerm =
          t.expr.kind === 'sum'
            ? walkSum(t.expr, [])
            : t.expr.kind === 'big_prod'
              ? walkBigProd(t.expr, [])
              : walkProd(t.expr, null, []);
        return { ...t, expr: nextExpr };
      }),
    };
  } else if (cloned.kind === 'sum') nextRoot = walkSum(cloned, []);
  else if (cloned.kind === 'big_prod') nextRoot = walkBigProd(cloned, []);
  else nextRoot = walkProd(cloned, null, []);

  return { root: nextRoot as T, replaced };
}

/**
 * Flattens a single linear chain of nested sums if each sum has exactly one SumNode factor in its body.
 */
export function getInnerSingleSum(node: SumNode): SumNode | null {
  if (node.body.factors.length === 1 && node.body.factors[0].kind === 'sum') {
    return node.body.factors[0];
  }
  return null;
}

/**
 * Returns the inner BigProdNode when a BigProdNode contains exactly one BigProdNode factor.
 */
export function getInnerSingleBigProd(node: BigProdNode): BigProdNode | null {
  if (node.body.factors.length === 1 && node.body.factors[0].kind === 'big_prod') {
    return node.body.factors[0];
  }
  return null;
}

/**
 * Ensures every node ID in the AST is unique after cloning/duplicating subtrees.
 */
export function ensureUniqueIds<T extends SpnfRoot>(root: T): T {
  const seen = new Set<string>();
  const pick = (id: string, prefix: string): string => {
    if (!seen.has(id)) {
      seen.add(id);
      return id;
    }
    let next = nextNodeId(prefix);
    while (seen.has(next)) next = nextNodeId(prefix);
    seen.add(next);
    return next;
  };

  function walkFactor(f: Factor): Factor {
    if (f.kind === 'sum') return walkSum(f);
    if (f.kind === 'big_prod') return walkBigProd(f);
    if (f.kind === 'pow') {
      const nextBase = walkFactor(f.base);
      let nextExp = f.exponent;
      if (f.exponent.kind === 'sum') nextExp = walkSum(f.exponent);
      else if (f.exponent.kind === 'prod') nextExp = walkProd(f.exponent);
      return {
        ...f,
        id: pick(f.id, 'pow'),
        base: nextBase,
        exponent: nextExp,
      };
    }
    return { ...f, id: pick(f.id, f.kind) };
  }

  function walkProd(node: ProdNode): ProdNode {
    return {
      ...node,
      id: pick(node.id, 'prod'),
      factors: node.factors.map(walkFactor),
    };
  }

  function walkSum(node: SumNode): SumNode {
    return {
      ...node,
      id: pick(node.id, 'sum'),
      body: walkProd(node.body),
    };
  }

  function walkBigProd(node: BigProdNode): BigProdNode {
    return {
      ...node,
      id: pick(node.id, 'bprod'),
      body: walkProd(node.body),
    };
  }

  const cloned = cloneRoot(root);
  if (cloned.kind === 'linear') {
    return {
      ...cloned,
      id: pick(cloned.id, 'lin'),
      terms: cloned.terms.map((t) => ({
        sign: t.sign,
        expr:
          t.expr.kind === 'sum'
            ? walkSum(t.expr)
            : t.expr.kind === 'big_prod'
              ? walkBigProd(t.expr)
              : walkProd(t.expr),
      })),
    } as T;
  }
  if (cloned.kind === 'sum') return walkSum(cloned) as T;
  if (cloned.kind === 'big_prod') return walkBigProd(cloned) as T;
  return walkProd(cloned) as T;
}