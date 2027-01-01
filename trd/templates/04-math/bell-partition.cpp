// @name Bell 数与整数分拆（五边形数定理） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6189
// @complexity Time: O(n sqrt(n)) 整数分拆 | Space: O(n)
// @indexing 0..n | Reset: 纯函数无全局状态
// @notes 欧拉五边形数定理：p(n) = sum_{k>=1} (-1)^(k-1) [p(n - k(3k-1)/2) + p(n - k(3k+1)/2)]。

vector<ll> partition_numbers(int n, ll mod) {
  vector<ll> p(n + 1, 0);
  p[0] = 1;
  for (int i = 1; i <= n; ++i) {
    for (int k = 1; ; ++k) {
      int g1 = k * (3 * k - 1) / 2, g2 = k * (3 * k + 1) / 2;
      if (g1 > i) break;
      ll sgn = (k & 1) ? 1 : -1;
      p[i] = (p[i] + sgn * p[i - g1] + mod) % mod;
      if (g2 <= i) p[i] = (p[i] + sgn * p[i - g2] + mod) % mod;
    }
  }
  return p;
}
