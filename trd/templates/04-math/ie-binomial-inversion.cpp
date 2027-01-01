// @name 容斥原理与二项式反演 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4859
// @complexity Time: O(n^2) 通用 / O(n) 单点 | Space: O(n)
// @indexing 0..n | Reset: 纯函数传入数组 f[0..n]
// @notes 已知“至少 k 个”的组合计数 F[k] = sum_{i>=k} C(i,k) G[i]，反演求“恰好 k 个” G[k]。

// 已知 f[0..n]（至多版）：g[k] = sum_{i=0..k} (-1)^(k-i) C(k,i) f[i]
vector<ll> binom_inv_at_most(int n, const vector<ll>& f, const auto& C, ll mod) {
  vector<ll> g(n + 1, 0);
  for (int k = 0; k <= n; ++k) {
    ll s = 0;
    for (int i = 0; i <= k; ++i) {
      ll term = C(k, i) * f[i] % mod;
      s = ((k - i) & 1) ? (s - term + mod) % mod : (s + term) % mod;
    }
    g[k] = s;
  }
  return g;
}

// 已知 f[0..n]（至少版）：g[k] = sum_{i=k..n} (-1)^(i-k) C(i,k) f[i]
vector<ll> binom_inv_at_least(int n, const vector<ll>& f, const auto& C, ll mod) {
  vector<ll> g(n + 1, 0);
  for (int k = 0; k <= n; ++k) {
    ll s = 0;
    for (int i = k; i <= n; ++i) {
      ll term = C(i, k) * f[i] % mod;
      s = ((i - k) & 1) ? (s - term + mod) % mod : (s + term) % mod;
    }
    g[k] = s;
  }
  return g;
}
