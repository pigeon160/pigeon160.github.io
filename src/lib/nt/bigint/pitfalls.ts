import {
  MAX_EXACT_DIVISOR_SQRT,
  MAX_SIEVE_N,
  bigAbs,
  bigSqrt,
  type CongruenceEquation,
  type CrtResult,
  type DiophantineSolution,
  type DivisorBlocksResult,
} from './algorithms';

export const INT32_MAX = (1n << 31n) - 1n;
export const INT64_MAX = (1n << 63n) - 1n;

export type PitfallSeverity = 'info' | 'warning' | 'danger';

export interface PitfallWarning {
  code:
    | 'INT64_OVERFLOW_RISK'
    | 'INT32_OVERFLOW_RISK'
    | 'EXCRT_NO_SOLUTION_WITNESS'
    | 'CRT_NON_COPRIME'
    | 'NEGATIVE_RESIDUE_NORMALIZATION'
    | 'TRIVIAL_MODULUS_ONE'
    | 'EXGCD_ZERO_ZERO'
    | 'EXGCD_NO_SOLUTION'
    | 'DIVISOR_ZERO_GUARD'
    | 'DIVISOR_SAMPLING_FALLBACK'
    | 'SIEVE_MEMORY_CAP'
    | 'SIEVE_SMALL_N'
    | 'SIEVE_PHI_SUM_OVERFLOW';
  severity: PitfallSeverity;
  title: string;
  detail: string;
  recommendation: string;
  witness?: Record<string, string>;
}

export function inspectSievePitfalls(n: number): PitfallWarning[] {
  const warnings: PitfallWarning[] = [];

  if (n > MAX_SIEVE_N) {
    warnings.push({
      code: 'SIEVE_MEMORY_CAP',
      severity: 'danger',
      title: '超出浏览器安全筛法上限',
      detail: `请求上限 N = ${n.toLocaleString()} 超过了浏览器端安全上限 ${MAX_SIEVE_N.toLocaleString()}。`,
      recommendation: '在浏览器内请使用 ≤ 2×10^6 的范围，更大规模请改用分段筛或杜教筛/Min_25 筛。',
    });
    return warnings;
  }

  if (n <= 1) {
    warnings.push({
      code: 'SIEVE_SMALL_N',
      severity: 'info',
      title: '边界特判：N ≤ 1 无质数',
      detail: `当 N = ${n} 时，primes 为空；${n === 1 ? 'phi(1)=1, mu(1)=1' : '0 不参与积性函数求和'}。`,
      recommendation: '赛场代码务必显式初始化 phi[1] = 1, mu[1] = 1，并确保循环从 i = 2 开始。',
    });
  }

  // Approximate sum_{i=1}^n phi(i) ~ (3 / pi^2) * n^2
  if (n >= 85_000) {
    warnings.push({
      code: 'SIEVE_PHI_SUM_OVERFLOW',
      severity: 'warning',
      title: 'Σφ(i) 超出 32 位整型上限',
      detail: `sum(phi) ≈ (3/π²)·N² 在 N = ${n.toLocaleString()} 时会超过 int32 (2^31-1)。`,
      recommendation: 'C++ 实现请使用 long long / __int128 累加 φ(i)。',
    });
  }

  return warnings;
}

export function inspectDivisorBlocksPitfalls(result: DivisorBlocksResult): PitfallWarning[] {
  const warnings: PitfallWarning[] = [];

  if (result.m !== undefined && result.n !== result.m) {
    warnings.push({
      code: 'DIVISOR_ZERO_GUARD',
      severity: 'warning',
      title: '双参数分块须防除零',
      detail: `N = ${result.n.toString()} 与 M = ${result.m.toString()} 不相等，循环上界必须截断为 min(N, M) = ${result.upper.toString()}。`,
      recommendation: '若在 q = floor(N/l) = 0 时继续计算 r = N / q 会触发 SIGFPE 除零崩溃。',
    });
  }

  if (result.sampled) {
    const sq = bigSqrt(result.upper);
    warnings.push({
      code: 'DIVISOR_SAMPLING_FALLBACK',
      severity: 'warning',
      title: '已切换头尾采样模式',
      detail: `sqrt(min(N, M)) = ${sq.toString()} 超过浏览器端精确遍历阈值 ${MAX_EXACT_DIVISOR_SQRT.toString()}。`,
      recommendation: '已精确计算前/后 K 块与理论上界；全量求和请在线下 C++ 或使用更高阶筛法处理。',
    });
  }

  if (result.peakBlockContribution > INT64_MAX || (result.exactSum !== null && result.exactSum > INT64_MAX)) {
    warnings.push({
      code: 'INT64_OVERFLOW_RISK',
      severity: 'danger',
      title: 'int64 溢出风险',
      detail: `单块贡献峰值 ${result.peakBlockContribution.toString()} 超过 int64 上限 (${INT64_MAX.toString()})。`,
      recommendation: 'C++ 实现需在乘法前取模，或改用 __int128 计算中间块贡献 (r - l + 1) * qn * qm。',
      witness: {
        peakContribution: result.peakBlockContribution.toString(),
        int64Max: INT64_MAX.toString(),
      },
    });
  }

  return warnings;
}

export function inspectExGcdPitfalls(solution: DiophantineSolution): PitfallWarning[] {
  const warnings: PitfallWarning[] = [];

  if (solution.a === 0n && solution.b === 0n) {
    warnings.push({
      code: 'EXGCD_ZERO_ZERO',
      severity: 'warning',
      title: '退化方程：a = b = 0',
      detail: solution.solvable ? '0x + 0y = 0 有无穷多整数解。' : '0x + 0y = c (c ≠ 0) 无解。',
      recommendation: '赛场务必先特判 a == 0 && b == 0，避免后续除以 g = 0。',
    });
    return warnings;
  }

  if (!solution.solvable) {
    warnings.push({
      code: 'EXGCD_NO_SOLUTION',
      severity: 'danger',
      title: '无整数解见证（裴蜀定理）',
      detail: `gcd(|a|, |b|) = ${solution.g.toString()} 不能整除 c = ${solution.c.toString()}。`,
      recommendation: '检查题目是否要求先对 g 约分或输出无解标识（如 -1）。',
      witness: {
        g: solution.g.toString(),
        cModG: (bigAbs(solution.c) % solution.g).toString(),
      },
    });
    return warnings;
  }

  if (solution.x0 !== undefined && solution.y0 !== undefined) {
    const prodA = bigAbs(solution.a * solution.x0);
    const prodB = bigAbs(solution.b * solution.y0);
    const peak = prodA > prodB ? prodA : prodB;
    if (peak > INT64_MAX) {
      warnings.push({
        code: 'INT64_OVERFLOW_RISK',
        severity: 'danger',
        title: '回代乘积超出 int64',
        detail: `特解缩放后 |a·x0| 或 |b·y0| 达到 ${peak.toString()}，超过 int64 上限。`,
        recommendation: '先对 stepX = b / g 取模规范化 x，再使用 __int128 执行乘法回代。',
      });
    }
  }

  if (solution.a < 0n || solution.b < 0n) {
    warnings.push({
      code: 'NEGATIVE_RESIDUE_NORMALIZATION',
      severity: 'info',
      title: '存在负系数，注意步长符号',
      detail: `a = ${solution.a.toString()}, b = ${solution.b.toString()}，规范化 x 时必须对 |b/g| 取非负模。`,
      recommendation: '统一使用 ((x % mod) + mod) % mod，防止 C++ 负数取模得到负余数。',
    });
  }

  return warnings;
}

export function inspectCrtPitfalls(
  equations: CongruenceEquation[],
  result: CrtResult
): PitfallWarning[] {
  const warnings: PitfallWarning[] = [];

  if (equations.some((eq) => eq.a < 0n)) {
    warnings.push({
      code: 'NEGATIVE_RESIDUE_NORMALIZATION',
      severity: 'info',
      title: '包含负余数输入',
      detail: '部分同余方程的右端 a_i < 0，已自动规范化到 [0, m_i - 1]。',
      recommendation: 'C++ 中负数 % 运算保留符号，进入合并前务必做 (a % m + m) % m。',
    });
  }

  if (equations.some((eq) => eq.m === 1n)) {
    warnings.push({
      code: 'TRIVIAL_MODULUS_ONE',
      severity: 'info',
      title: '包含平凡模数 m_i = 1',
      detail: 'mod 1 的方程对任意整数均成立，规范余数固定为 0。',
      recommendation: '在多组数据测试中注意边界 m_i = 1，避免逆元取模时误判。',
    });
  }

  if (!result.solvable && result.reason === 'NOT_COPRIME' && result.witness) {
    warnings.push({
      code: 'CRT_NON_COPRIME',
      severity: 'danger',
      title: '模数不两两互质（普通 CRT 失效）',
      detail: `方程组中 m1 = ${result.witness.m1.toString()} 与 m2 = ${result.witness.m2.toString()} 的 gcd = ${result.witness.g.toString()} ≠ 1。`,
      recommendation: '请切换至 exCRT（扩展中国剩余定理）逐对合并。',
      witness: {
        m1: result.witness.m1.toString(),
        m2: result.witness.m2.toString(),
        g: result.witness.g.toString(),
      },
    });
  }

  if (!result.solvable && result.reason === 'CONTRADICTION' && result.witness) {
    warnings.push({
      code: 'EXCRT_NO_SOLUTION_WITNESS',
      severity: 'danger',
      title: '同余方程无解见证',
      detail: `第 ${result.witness.stepIndex + 1} 个方程合并冲突：gcd(${result.witness.m1.toString()}, ${result.witness.m2.toString()}) = ${result.witness.g.toString()}，但 (r2 - r1) mod g = ${result.witness.diffModG.toString()} ≠ 0。`,
      recommendation: '无解条件已由数论见证锁定，比赛代码应直接返回无解标记。',
      witness: {
        stepIndex: String(result.witness.stepIndex),
        m1: result.witness.m1.toString(),
        m2: result.witness.m2.toString(),
        r1: result.witness.r1.toString(),
        r2: result.witness.r2.toString(),
        g: result.witness.g.toString(),
        diffModG: result.witness.diffModG.toString(),
      },
    });
  }

  if (result.peakIntermediate > INT64_MAX) {
    warnings.push({
      code: 'INT64_OVERFLOW_RISK',
      severity: 'danger',
      title: 'int64 中间乘法溢出风险',
      detail: `合并过程中的中间乘积峰值达到 ${result.peakIntermediate.toString()}，超出 int64 上限 (${INT64_MAX.toString()})。`,
      recommendation: 'C++ 实现必须使用 __int128 或龟速乘 (mul_mod) 计算 (k * scale) % (m2/g) 与 m1 * k。',
      witness: {
        peakIntermediate: result.peakIntermediate.toString(),
        int64Max: INT64_MAX.toString(),
      },
    });
  } else if (result.peakIntermediate > INT32_MAX) {
    warnings.push({
      code: 'INT32_OVERFLOW_RISK',
      severity: 'warning',
      title: '中间乘积超出 int32',
      detail: `合并峰值 ${result.peakIntermediate.toString()} 超过 int32 上限 (${INT32_MAX.toString()})。`,
      recommendation: '请至少使用 long long (int64) 存储模数与中间变量。',
    });
  }

  return warnings;
}
