// @name 卡特兰数与格路计数 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1044
// @complexity Time: O(1)（预处理阶乘后） | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 不越过 y = x 的格路 (0,0)->(n,n) 为 C(2n,n)/(n+1)；不越过 y = x + k 用反射法。

// (0,0) -> (n, m) 且不接触直线 y = x + k (k >= 1) 的格路数
ll reflect_paths(int n, int m, int k, auto C, ll mod) {
  if (m >= n + k) return 0;
  return (C(n + m, n) - C(n + m, m - k) + mod) % mod;
}
