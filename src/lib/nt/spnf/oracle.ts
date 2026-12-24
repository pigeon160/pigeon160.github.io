import {
  bigGcd,
  bigLcm,
  divisorBlocks,
  fibTable,
  isqrt,
  modInv,
  modPow,
  posMod,
  sieve,
} from '../bigint/algorithms';
import type {
  BigProdNode,
  ClosedSumFn,
  ExponentExpr,
  Factor,
  Guard,
  IntExpr,
  LinearNode,
  ProdNode,
  SpnfNode,
  SpnfRoot,
  SpnfTerm,
  SumNode,
} from './ast';

export const ORACLE_MOD_1 = 1_000_000_007n;
export const ORACLE_MOD_2 = 998_244_353n;

export interface OracleSample {
  N: number;
  M: number;
  K?: number;
}

export const ORACLE_SAMPLES: readonly OracleSample[] = [
  { N: 6, M: 8 },
  { N: 12, M: 12 },
  { N: 15, M: 10 },
  { N: 1, M: 7 },
  { N: 18, M: 21 },
  { N: 10, M: 14 },
];

/* Exact BigInt rational arithmetic to avoid intermediate division truncation bugs */
interface Rat {
  num: bigint;
  den: bigint;
}

function makeRat(num: bigint, den = 1n): Rat {
  if (den === 0n) {
    throw new Error('Oracle division by zero.');
  }
  if (num === 0n) return { num: 0n, den: 1n };
  const sign = den < 0n ? -1n : 1n;
  const g = bigGcd(num, den);
  return { num: (num * sign) / g, den: (den * sign) / g };
}

function addRat(a: Rat, b: Rat): Rat {
  return makeRat(a.num * b.den + b.num * a.den, a.den * b.den);
}

function subRat(a: Rat, b: Rat): Rat {
  return makeRat(a.num * b.den - b.num * a.den, a.den * b.den);
}

function mulRat(a: Rat, b: Rat): Rat {
  return makeRat(a.num * b.num, a.den * b.den);
}

function divRat(a: Rat, b: Rat): Rat {
  return makeRat(a.num * b.den, a.den * b.num);
}

function floorRat(r: Rat): bigint {
  let q = r.num / r.den;
  const rem = r.num % r.den;
  if (rem !== 0n && r.num < 0n) q -= 1n;
  return q;
}

function ratToExactBigInt(r: Rat): bigint {
  if (r.den !== 1n) {
    throw new Error(`Oracle expression did not simplify to an integer: ${r.num}/${r.den}`);
  }
  return r.num;
}

/* Cached sieve & Fibonacci tables up to 4000 for instant deterministic evaluations */
const ORACLE_SIEVE_LIMIT = 4000;
const ORACLE_SIEVE = sieve(ORACLE_SIEVE_LIMIT);
const ORACLE_FIB = fibTable(ORACLE_SIEVE_LIMIT);
const ORACLE_PHI_PREFIX: bigint[] = (() => {
  const pref: bigint[] = new Array(ORACLE_SIEVE_LIMIT + 1);
  pref[0] = 0n;
  for (let i = 1; i <= ORACLE_SIEVE_LIMIT; i++) {
    pref[i] = pref[i - 1] + BigInt(ORACLE_SIEVE.phi[i]);
  }
  return pref;
})();

function isPrimeInt(n: bigint): boolean {
  if (n < 2n) return false;
  if (n <= BigInt(ORACLE_SIEVE_LIMIT)) {
    const k = Number(n);
    return ORACLE_SIEVE.lpf[k] === k;
  }
  for (let d = 2n; d * d <= n; d++) {
    if (n % d === 0n) return false;
  }
  return true;
}

function evalMu(n: bigint): bigint {
  if (n <= 0n) return 0n;
  if (n <= BigInt(ORACLE_SIEVE_LIMIT)) return BigInt(ORACLE_SIEVE.mu[Number(n)]);
  let x = n;
  let count = 0;
  for (let p = 2n; p * p <= x; p++) {
    if (x % p === 0n) {
      let e = 0;
      while (x % p === 0n) {
        x /= p;
        e++;
      }
      if (e > 1) return 0n;
      count++;
    }
  }
  if (x > 1n) count++;
  return count % 2 === 0 ? 1n : -1n;
}

function evalPhi(n: bigint): bigint {
  if (n <= 0n) return 0n;
  if (n <= BigInt(ORACLE_SIEVE_LIMIT)) return BigInt(ORACLE_SIEVE.phi[Number(n)]);
  let res = n;
  let x = n;
  for (let p = 2n; p * p <= x; p++) {
    if (x % p === 0n) {
      while (x % p === 0n) x /= p;
      res = (res / p) * (p - 1n);
    }
  }
  if (x > 1n) res = (res / x) * (x - 1n);
  return res;
}

function evalPhiPrefix(u: bigint): bigint {
  if (u <= 0n) return 0n;
  if (u <= BigInt(ORACLE_SIEVE_LIMIT)) return ORACLE_PHI_PREFIX[Number(u)];
  let acc = ORACLE_PHI_PREFIX[ORACLE_SIEVE_LIMIT];
  for (let i = BigInt(ORACLE_SIEVE_LIMIT) + 1n; i <= u; i++) {
    acc += evalPhi(i);
  }
  return acc;
}

function evalFib(n: bigint): bigint {
  if (n <= 0n) return 0n;
  if (n <= BigInt(ORACLE_SIEVE_LIMIT)) return ORACLE_FIB[Number(n)];
  let a = ORACLE_FIB[ORACLE_SIEVE_LIMIT - 1];
  let b = ORACLE_FIB[ORACLE_SIEVE_LIMIT];
  for (let i = BigInt(ORACLE_SIEVE_LIMIT) + 1n; i <= n; i++) {
    const next = a + b;
    a = b;
    b = next;
  }
  return b;
}

function evalFibMod(n: bigint, mod: bigint): bigint {
  if (n <= 0n) return 0n;
  if (n <= BigInt(ORACLE_SIEVE_LIMIT)) return ORACLE_FIB[Number(n)] % mod;
  let a = ORACLE_FIB[ORACLE_SIEVE_LIMIT - 1] % mod;
  let b = ORACLE_FIB[ORACLE_SIEVE_LIMIT] % mod;
  for (let i = BigInt(ORACLE_SIEVE_LIMIT) + 1n; i <= n; i++) {
    const next = (a + b) % mod;
    a = b;
    b = next;
  }
  return b;
}

function evalDivisorCount(n: bigint): bigint {
  if (n <= 0n) return 0n;
  let x = n;
  let ans = 1n;
  for (let p = 2n; p * p <= x; p++) {
    if (x % p === 0n) {
      let e = 0n;
      while (x % p === 0n) {
        x /= p;
        e += 1n;
      }
      ans *= e + 1n;
    }
  }
  if (x > 1n) ans *= 2n;
  return ans;
}

function evalDivisorSum(n: bigint): bigint {
  if (n <= 0n) return 0n;
  let x = n;
  let ans = 1n;
  for (let p = 2n; p * p <= x; p++) {
    if (x % p === 0n) {
      let pPow = 1n;
      let sumPow = 1n;
      while (x % p === 0n) {
        x /= p;
        pPow *= p;
        sumPow += pPow;
      }
      ans *= sumPow;
    }
  }
  if (x > 1n) ans *= 1n + x;
  return ans;
}

function evalFactorial(u: bigint): bigint {
  if (u < 0n) throw new Error('Oracle factorial requires non-negative input.');
  let acc = 1n;
  for (let i = 2n; i <= u; i++) acc *= i;
  return acc;
}

function evalFactorialMod(u: bigint, mod: bigint): bigint {
  if (u < 0n) throw new Error('Oracle factorial requires non-negative input.');
  let acc = 1n;
  for (let i = 2n; i <= u; i++) acc = (acc * (i % mod)) % mod;
  return acc;
}

function evalSumPairPowClosed(u: bigint, power: number): bigint {
  if (u <= 0n) return 0n;
  if (power === 2) {
    // ∑_{i=1}^u ∑_{j=1}^u (i+j)^2 = 2*u*S2(u) + 2*S1(u)^2
    const s1 = (u * (u + 1n)) / 2n;
    const s2 = (u * (u + 1n) * (2n * u + 1n)) / 6n;
    return 2n * u * s2 + 2n * s1 * s1;
  }
  let acc = 0n;
  const e = BigInt(power);
  for (let i = 1n; i <= u; i++) {
    for (let j = 1n; j <= u; j++) {
      acc += (i + j) ** e;
    }
  }
  return acc;
}

function getDivisors(n: bigint): bigint[] {
  if (n <= 0n) return [];
  const small: bigint[] = [];
  const large: bigint[] = [];
  for (let d = 1n; d * d <= n; d++) {
    if (n % d === 0n) {
      small.push(d);
      if (d * d !== n) large.push(n / d);
    }
  }
  return [...small, ...large.reverse()];
}

type Env = Record<string, bigint>;

function buildSampleEnv(sample: OracleSample, extraParams?: { K?: number }): Env {
  const env: Env = {
    N: BigInt(sample.N),
    M: BigInt(sample.M),
  };
  const k = sample.K ?? extraParams?.K;
  if (k !== undefined) env.K = BigInt(k);
  return env;
}

function collectDomainValues(domain: SumNode['domain'], env: Env): bigint[] {
  if (domain.kind === 'range') {
    const from = evalIntExprBig(domain.from, env);
    const to = evalIntExprBig(domain.to, env);
    const vals: bigint[] = [];
    for (let x = from; x <= to; x++) vals.push(x);
    return vals;
  }
  if (domain.kind === 'divisors') {
    return getDivisors(evalIntExprBig(domain.of, env));
  }
  const to = evalIntExprBig(domain.to, env);
  const vals: bigint[] = [];
  for (let i = 0; i < ORACLE_SIEVE.primes.length; i++) {
    const p = BigInt(ORACLE_SIEVE.primes[i]);
    if (p > to) break;
    vals.push(p);
  }
  if (to > BigInt(ORACLE_SIEVE_LIMIT)) {
    for (let x = BigInt(ORACLE_SIEVE_LIMIT) + 1n; x <= to; x++) {
      if (isPrimeInt(x)) vals.push(x);
    }
  }
  return vals;
}

function evalIntExprRat(expr: IntExpr, env: Env): Rat {
  switch (expr.kind) {
    case 'const':
      return makeRat(BigInt(expr.value));
    case 'var': {
      const val = env[expr.name];
      if (val === undefined) throw new Error(`Oracle unbound variable: ${expr.name}`);
      return makeRat(val);
    }
    case 'param': {
      const val = env[expr.name];
      if (val === undefined) throw new Error(`Oracle unbound parameter: ${expr.name}`);
      return makeRat(val);
    }
    case 'add':
      return addRat(evalIntExprRat(expr.left, env), evalIntExprRat(expr.right, env));
    case 'sub':
      return subRat(evalIntExprRat(expr.left, env), evalIntExprRat(expr.right, env));
    case 'mul':
      return mulRat(evalIntExprRat(expr.left, env), evalIntExprRat(expr.right, env));
    case 'div':
      return divRat(evalIntExprRat(expr.num, env), evalIntExprRat(expr.den, env));
    case 'floorDiv': {
      const q = divRat(evalIntExprRat(expr.num, env), evalIntExprRat(expr.den, env));
      return makeRat(floorRat(q));
    }
    case 'mod': {
      const a = ratToExactBigInt(evalIntExprRat(expr.num, env));
      const b = ratToExactBigInt(evalIntExprRat(expr.den, env));
      if (b <= 0n) throw new Error('Oracle modulo requires positive denominator.');
      return makeRat(((a % b) + b) % b);
    }
    case 'sqrt_floor': {
      const x = ratToExactBigInt(evalIntExprRat(expr.arg, env));
      return makeRat(isqrt(x));
    }
    case 'sum_pair_pow': {
      const a = ratToExactBigInt(evalIntExprRat(expr.a, env));
      const b = ratToExactBigInt(evalIntExprRat(expr.b, env));
      if (expr.exp < 0) {
        return makeRat(1n, (a + b) ** BigInt(-expr.exp));
      }
      return makeRat((a + b) ** BigInt(expr.exp));
    }
    case 'min': {
      const vals = expr.args.map((a) => ratToExactBigInt(evalIntExprRat(a, env)));
      return makeRat(vals.reduce((acc, v) => (v < acc ? v : acc)));
    }
    case 'gcd': {
      const a = ratToExactBigInt(evalIntExprRat(expr.a, env));
      const b = ratToExactBigInt(evalIntExprRat(expr.b, env));
      return makeRat(bigGcd(a, b));
    }
    case 'lcm': {
      const a = ratToExactBigInt(evalIntExprRat(expr.a, env));
      const b = ratToExactBigInt(evalIntExprRat(expr.b, env));
      return makeRat(bigLcm(a, b));
    }
  }
}

function evalIntExprBig(expr: IntExpr, env: Env): bigint {
  return ratToExactBigInt(evalIntExprRat(expr, env));
}

function evalGuard(g: Guard, env: Env): boolean {
  switch (g.kind) {
    case 'gcd_eq': {
      const a = evalIntExprBig(g.a, env);
      const b = evalIntExprBig(g.b, env);
      const target = evalIntExprBig(g.value, env);
      return bigGcd(a, b) === target;
    }
    case 'gcd_neq': {
      const a = evalIntExprBig(g.a, env);
      const b = evalIntExprBig(g.b, env);
      const target = evalIntExprBig(g.value, env);
      return bigGcd(a, b) !== target;
    }
    case 'gcd_prime': {
      const a = evalIntExprBig(g.a, env);
      const b = evalIntExprBig(g.b, env);
      return isPrimeInt(bigGcd(a, b));
    }
    case 'divides': {
      const d = evalIntExprBig(g.divisor, env);
      const x = evalIntExprBig(g.dividend, env);
      return d !== 0n && x % d === 0n;
    }
    case 'square_divides': {
      const d = evalIntExprBig(g.divisor, env);
      const x = evalIntExprBig(g.dividend, env);
      return d > 0n && x % (d * d) === 0n;
    }
    case 'is_prime': {
      const x = evalIntExprBig(g.value, env);
      return isPrimeInt(x);
    }
  }
}

function evalClosedSum(fn: ClosedSumFn, u: bigint, power?: number): bigint {
  if (fn === 'Factorial') return evalFactorial(u);
  if (u <= 0n) return 0n;
  switch (fn) {
    case 'S0':
      return u;
    case 'S1':
      return (u * (u + 1n)) / 2n;
    case 'S2':
      return (u * (u + 1n) * (2n * u + 1n)) / 6n;
    case 'D':
      return divisorBlocks(u).exactSum ?? 0n;
    case 'PhiPrefixSym':
      return 2n * evalPhiPrefix(u) - 1n;
    case 'SumPairPowClosed':
      return evalSumPairPowClosed(u, power ?? 2);
  }
}

function evalExponentExact(exp: ExponentExpr, env: Env): bigint {
  if (exp.kind === 'sum') return ratToExactBigInt(evalSumRat(exp, env));
  if (exp.kind === 'prod') return ratToExactBigInt(evalProdRat(exp, env));
  return evalIntExprBig(exp, env);
}

/* --------------------------- Exact Rational Evaluator -------------------------- */

function evalFactorRat(f: Factor, env: Env): Rat {
  switch (f.kind) {
    case 'int_atom':
      return evalIntExprRat(f.expr, env);

    case 'guard_indicator':
      return makeRat(evalGuard(f.guard, env) ? 1n : 0n);

    case 'closed_sum': {
      const u = evalIntExprBig(f.upper, env);
      return makeRat(evalClosedSum(f.fn, u, f.power));
    }

    case 'prim': {
      const args = f.args.map((a) => evalIntExprBig(a, env));
      switch (f.fn) {
        case 'mu':
          return makeRat(evalMu(args[0]));
        case 'mu2':
          return makeRat(evalMu(args[0]) !== 0n ? 1n : 0n);
        case 'phi':
          return makeRat(evalPhi(args[0]));
        case 'id':
          return makeRat(args[0]);
        case 'id2':
          return makeRat(args[0] * args[0]);
        case 'eps':
          return makeRat(args[0] === 1n ? 1n : 0n);
        case 'one':
          return makeRat(1n);
        case 'd':
          return makeRat(evalDivisorCount(args[0]));
        case 'sigma':
          return makeRat(evalDivisorSum(args[0]));
        case 'gcd':
          return makeRat(bigGcd(args[0], args[1]));
        case 'lcm':
          return makeRat(bigLcm(args[0], args[1]));
        case 'fib':
          return makeRat(evalFib(args[0]));
        case 'pow2':
          if (args[0] < 0n) throw new Error('Oracle pow2 requires non-negative exponent.');
          return makeRat(1n << args[0]);
      }
    }

    case 'folded_conv': {
      const argVal = evalIntExprBig(f.arg, env);
      return evalSumRat(f.definition, { ...env, [f.paramVar]: argVal });
    }

    case 'folded_prod_conv': {
      const argVal = evalIntExprBig(f.arg, env);
      return evalBigProdRat(f.definition, { ...env, [f.paramVar]: argVal });
    }

    case 'pow': {
      const base = evalFactorRat(f.base, env);
      const exp = evalExponentExact(f.exponent, env);
      if (exp === 0n) return makeRat(1n);
      if (exp > 0n) return makeRat(base.num ** exp, base.den ** exp);
      const posExp = -exp;
      if (base.num === 0n) throw new Error('Oracle division by zero in negative power.');
      return makeRat(base.den ** posExp, base.num ** posExp);
    }

    case 'sum':
      return evalSumRat(f, env);

    case 'big_prod':
      return evalBigProdRat(f, env);
  }
}

function evalProdRat(node: ProdNode, env: Env): Rat {
  let acc = makeRat(1n);
  for (const f of node.factors) {
    const val = evalFactorRat(f, env);
    if (val.num === 0n) return makeRat(0n);
    acc = mulRat(acc, val);
  }
  return acc;
}

function evalSumRat(node: SumNode, env: Env): Rat {
  const values = collectDomainValues(node.domain, env);
  let acc = makeRat(0n);
  for (const val of values) {
    const innerEnv = { ...env, [node.variable]: val };
    let ok = true;
    for (const g of node.guards) {
      if (!evalGuard(g, innerEnv)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    acc = addRat(acc, evalProdRat(node.body, innerEnv));
  }
  return acc;
}

function evalBigProdRat(node: BigProdNode, env: Env): Rat {
  const values = collectDomainValues(node.domain, env);
  let acc = makeRat(1n);
  for (const val of values) {
    const innerEnv = { ...env, [node.variable]: val };
    let ok = true;
    for (const g of node.guards) {
      if (!evalGuard(g, innerEnv)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const item = evalProdRat(node.body, innerEnv);
    if (item.num === 0n) return makeRat(0n);
    acc = mulRat(acc, item);
  }
  return acc;
}

function evalTermRat(term: SpnfTerm, env: Env): Rat {
  if (term.kind === 'sum') return evalSumRat(term, env);
  if (term.kind === 'big_prod') return evalBigProdRat(term, env);
  return evalProdRat(term, env);
}

function evalLinearRat(node: LinearNode, env: Env): Rat {
  let acc = makeRat(0n);
  for (const term of node.terms) {
    const val = evalTermRat(term.expr, env);
    acc = term.sign === 1 ? addRat(acc, val) : subRat(acc, val);
  }
  return acc;
}

/* ------------------------- Dual-Prime Modular Evaluator ------------------------ */

function evalRatMod(r: Rat, mod: bigint): bigint {
  const num = posMod(r.num, mod);
  if (r.den === 1n) return num;
  return (num * modInv(r.den, mod)) % mod;
}

function evalFactorMod(f: Factor, env: Env, mod: bigint): bigint {
  switch (f.kind) {
    case 'int_atom':
      return evalRatMod(evalIntExprRat(f.expr, env), mod);

    case 'guard_indicator':
      return evalGuard(f.guard, env) ? 1n : 0n;

    case 'closed_sum': {
      const u = evalIntExprBig(f.upper, env);
      if (f.fn === 'Factorial') return evalFactorialMod(u, mod);
      return posMod(evalClosedSum(f.fn, u, f.power), mod);
    }

    case 'prim': {
      const args = f.args.map((a) => evalIntExprBig(a, env));
      switch (f.fn) {
        case 'mu':
          return posMod(evalMu(args[0]), mod);
        case 'mu2':
          return evalMu(args[0]) !== 0n ? 1n : 0n;
        case 'phi':
          return posMod(evalPhi(args[0]), mod);
        case 'id':
          return posMod(args[0], mod);
        case 'id2': {
          const x = posMod(args[0], mod);
          return (x * x) % mod;
        }
        case 'eps':
          return args[0] === 1n ? 1n : 0n;
        case 'one':
          return 1n;
        case 'd':
          return posMod(evalDivisorCount(args[0]), mod);
        case 'sigma':
          return posMod(evalDivisorSum(args[0]), mod);
        case 'gcd':
          return posMod(bigGcd(args[0], args[1]), mod);
        case 'lcm':
          return posMod(bigLcm(args[0], args[1]), mod);
        case 'fib':
          return evalFibMod(args[0], mod);
        case 'pow2':
          if (args[0] < 0n) throw new Error('Oracle pow2 requires non-negative exponent.');
          return modPow(2n, args[0], mod);
      }
    }

    case 'folded_conv': {
      const argVal = evalIntExprBig(f.arg, env);
      return evalSumMod(f.definition, { ...env, [f.paramVar]: argVal }, mod);
    }

    case 'folded_prod_conv': {
      const argVal = evalIntExprBig(f.arg, env);
      return evalBigProdMod(f.definition, { ...env, [f.paramVar]: argVal }, mod);
    }

    case 'pow': {
      // CRITICAL: base is evaluated modulo `mod`, while exponent MUST be evaluated
      // in exact integer mode (NEVER reduced mod `mod`) before binary exponentiation.
      const baseVal = evalFactorMod(f.base, env, mod);
      const expVal = evalExponentExact(f.exponent, env);
      if (expVal === 0n) return 1n;
      if (expVal > 0n) return modPow(baseVal, expVal, mod);
      const inv = modInv(baseVal, mod);
      return modPow(inv, -expVal, mod);
    }

    case 'sum':
      return evalSumMod(f, env, mod);

    case 'big_prod':
      return evalBigProdMod(f, env, mod);
  }
}

function evalProdMod(node: ProdNode, env: Env, mod: bigint): bigint {
  let acc = 1n;
  for (const f of node.factors) {
    const val = evalFactorMod(f, env, mod);
    if (val === 0n) return 0n;
    acc = (acc * val) % mod;
  }
  return acc;
}

function evalSumMod(node: SumNode, env: Env, mod: bigint): bigint {
  const values = collectDomainValues(node.domain, env);
  let acc = 0n;
  for (const val of values) {
    const innerEnv = { ...env, [node.variable]: val };
    let ok = true;
    for (const g of node.guards) {
      if (!evalGuard(g, innerEnv)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    acc = (acc + evalProdMod(node.body, innerEnv, mod)) % mod;
  }
  return acc;
}

function evalBigProdMod(node: BigProdNode, env: Env, mod: bigint): bigint {
  const values = collectDomainValues(node.domain, env);
  let acc = 1n;
  for (const val of values) {
    const innerEnv = { ...env, [node.variable]: val };
    let ok = true;
    for (const g of node.guards) {
      if (!evalGuard(g, innerEnv)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const item = evalProdMod(node.body, innerEnv, mod);
    if (item === 0n) return 0n;
    acc = (acc * item) % mod;
  }
  return acc;
}

function evalTermMod(term: SpnfTerm, env: Env, mod: bigint): bigint {
  if (term.kind === 'sum') return evalSumMod(term, env, mod);
  if (term.kind === 'big_prod') return evalBigProdMod(term, env, mod);
  return evalProdMod(term, env, mod);
}

function evalLinearMod(node: LinearNode, env: Env, mod: bigint): bigint {
  let acc = 0n;
  for (const term of node.terms) {
    const val = evalTermMod(term.expr, env, mod);
    acc = term.sign === 1 ? (acc + val) % mod : posMod(acc - val, mod);
  }
  return acc;
}

function evalRootMod(root: SpnfRoot, env: Env, mod: bigint): bigint {
  if (root.kind === 'linear') return evalLinearMod(root, env, mod);
  return evalTermMod(root, env, mod);
}

/* ----------------------------- Mode Detection & API ---------------------------- */

export function usesModularOracle(node: SpnfNode): boolean {
  if (node.kind === 'linear') {
    return node.terms.some((t) => usesModularOracle(t.expr));
  }
  if (
    node.kind === 'big_prod' ||
    node.kind === 'pow' ||
    node.kind === 'folded_prod_conv'
  ) {
    return true;
  }
  if (node.kind === 'closed_sum' && node.fn === 'Factorial') {
    return true;
  }
  if (node.kind === 'sum') {
    return node.body.factors.some(usesModularOracle);
  }
  if (node.kind === 'prod') {
    return node.factors.some(usesModularOracle);
  }
  return false;
}

export function evaluateAstModular(
  ast: SpnfRoot,
  sample: OracleSample,
  extraParams?: { K?: number }
): [bigint, bigint] {
  const env = buildSampleEnv(sample, extraParams);
  return [evalRootMod(ast, env, ORACLE_MOD_1), evalRootMod(ast, env, ORACLE_MOD_2)];
}

export function evaluateAst(
  ast: SpnfRoot,
  sample: OracleSample,
  extraParams?: { K?: number }
): bigint {
  const env = buildSampleEnv(sample, extraParams);
  if (usesModularOracle(ast)) {
    const r1 = evalRootMod(ast, env, ORACLE_MOD_1);
    const r2 = evalRootMod(ast, env, ORACLE_MOD_2);
    return r1 * ORACLE_MOD_2 + r2;
  }
  if (ast.kind === 'linear') return ratToExactBigInt(evalLinearRat(ast, env));
  if (ast.kind === 'sum') return ratToExactBigInt(evalSumRat(ast, env));
  if (ast.kind === 'prod') return ratToExactBigInt(evalProdRat(ast, env));
  return ratToExactBigInt(evalBigProdRat(ast, env));
}

export function evaluateAstOnSamples(
  ast: SpnfRoot,
  extraParams?: { K?: number },
  samples: readonly OracleSample[] = ORACLE_SAMPLES
): bigint[] {
  return samples.map((s) => evaluateAst(ast, s, extraParams));
}

export interface OracleComparisonResult {
  equal: boolean;
  mode: 'exact' | 'dual-prime';
  beforeValues: bigint[];
  afterValues: bigint[];
  mismatchIndex?: number;
  mismatchSample?: OracleSample;
}

export function compareOracle(
  before: SpnfRoot,
  after: SpnfRoot,
  extraParams?: { K?: number },
  samples: readonly OracleSample[] = ORACLE_SAMPLES
): OracleComparisonResult {
  const useMod = usesModularOracle(before) || usesModularOracle(after);
  if (useMod) {
    const beforePairs = samples.map((s) => evaluateAstModular(before, s, extraParams));
    const afterPairs = samples.map((s) => evaluateAstModular(after, s, extraParams));
    const beforeValues = beforePairs.map(([r1, r2]) => r1 * ORACLE_MOD_2 + r2);
    const afterValues = afterPairs.map(([r1, r2]) => r1 * ORACLE_MOD_2 + r2);

    for (let i = 0; i < samples.length; i++) {
      if (beforePairs[i][0] !== afterPairs[i][0] || beforePairs[i][1] !== afterPairs[i][1]) {
        return {
          equal: false,
          mode: 'dual-prime',
          beforeValues,
          afterValues,
          mismatchIndex: i,
          mismatchSample: samples[i],
        };
      }
    }
    return { equal: true, mode: 'dual-prime', beforeValues, afterValues };
  }

  const beforeValues = evaluateAstOnSamples(before, extraParams, samples);
  const afterValues = evaluateAstOnSamples(after, extraParams, samples);

  for (let i = 0; i < beforeValues.length; i++) {
    if (beforeValues[i] !== afterValues[i]) {
      return {
        equal: false,
        mode: 'exact',
        beforeValues,
        afterValues,
        mismatchIndex: i,
        mismatchSample: samples[i],
      };
    }
  }
  return { equal: true, mode: 'exact', beforeValues, afterValues };
}

export function assertOracleEqual(
  before: SpnfRoot,
  after: SpnfRoot,
  extraParams?: { K?: number },
  context?: string
): void {
  const cmp = compareOracle(before, after, extraParams);
  if (!cmp.equal) {
    const s = cmp.mismatchSample!;
    const idx = cmp.mismatchIndex!;
    throw new Error(
      `Oracle conservation failed [${cmp.mode}]${context ? ` (${context})` : ''} on sample (N=${s.N}, M=${s.M}): ` +
        `before=${cmp.beforeValues[idx].toString()}, after=${cmp.afterValues[idx].toString()}.`
    );
  }
}