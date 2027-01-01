// @name 0-1 分数规划 (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4377
// @complexity Time: O(log((hi-lo)/eps) * T_check) | Space: O(n)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 最大化 sum(a_i) / sum(b_i) <=> 二分答案 mid，判定 max sum(a_i - mid * b_i) >= 0。

double frac_prog_max(double lo, double hi, auto check, int iters = 70) {
  for (int i = 0; i < iters; ++i) {
    double mid = (lo + hi) * 0.5;
    if (check(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
