// @name 状压 DP (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1433
// @complexity Time: O(n^2 2^n) TSP / O(3^n) 子集枚举 | Space: O(n 2^n)
// @indexing 0-based 位下标 | Reset: 函数内局部构造
// @notes 子集枚举总复杂度 sum_s 2^popcount(s) = 3^n；TSP 经典转移。

ll tsp_min_path(int n, const vector<vector<ll>>& w) {
  static constexpr ll INF = 4e18;
  int full = 1 << n;
  vector<vector<ll>> dp(full, vector<ll>(n, INF));
  dp[1][0] = 0;
  for (int mask = 1; mask < full; ++mask) {
    for (int u = 0; u < n; ++u) {
      if (!(mask >> u & 1) || dp[mask][u] >= INF) continue;
      for (int v = 0; v < n; ++v) {
        if (!(mask >> v & 1)) {
          dp[mask | (1 << v)][v] = min(dp[mask | (1 << v)][v], dp[mask][u] + w[u][v]);
        }
      }
    }
  }
  ll ans = INF;
  for (int u = 0; u < n; ++u) ans = min(ans, dp[full - 1][u]);
  return ans;
}

// 枚举 mask 的所有非空子集：O(3^n)
void for_subsets(int mask, auto fn) {
  for (int sub = mask; sub > 0; sub = (sub - 1) & mask) fn(sub);
}
