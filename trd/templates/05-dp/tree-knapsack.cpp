// @name 树上背包 O(n^2) 上下界优化 (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2014
// @complexity Time: O(n * min(n, k)) | Space: O(n * k)
// @indexing 1-based | Reset: 函数内局部构造
// @notes 必须使用临时数组 tmp 防止同子树内重复转移；严格卡上下界保证均摊 O(nk)。

ll tree_knapsack(int n, int k, const vector<vector<int>>& g, const vector<ll>& val) {
  static constexpr ll NEG = -4e18;
  vector<vector<ll>> dp(n + 1, vector<ll>(k + 1, NEG));
  vector<int> sz(n + 1, 0);
  auto dfs = [&](auto& self, int u, int p) -> void {
    sz[u] = 1, dp[u][0] = 0, dp[u][1] = val[u];
    for (int v : g[u]) if (v != p) {
      self(self, v, u);
      int lu = min(sz[u], k), lv = min(sz[v], k);
      vector<ll> tmp(min(sz[u] + sz[v], k) + 1, NEG);
      for (int i = 0; i <= lu; ++i) {
        if (dp[u][i] == NEG) continue;
        for (int j = 0; j <= lv && i + j <= k; ++j) {
          if (dp[v][j] != NEG) tmp[i + j] = max(tmp[i + j], dp[u][i] + dp[v][j]);
        }
      }
      sz[u] += sz[v];
      for (int i = 0; i < (int)tmp.size(); ++i) dp[u][i] = tmp[i];
    }
  };
  dfs(dfs, 1, 0);
  return *max_element(dp[1].begin(), dp[1].end());
}
