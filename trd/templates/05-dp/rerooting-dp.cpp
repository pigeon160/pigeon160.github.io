// @name 换根 DP (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3478
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 函数内局部构造
// @notes 两遍 DFS 标准模板：先求子树和，再自顶向下换根求以每个点为根的答案。

vector<ll> reroot_dist_sum(int n, const vector<vector<int>>& g) {
  vector<int> sz(n + 1, 0);
  vector<ll> dp(n + 1, 0), ans(n + 1, 0);
  auto dfs1 = [&](auto& self, int u, int p) -> void {
    sz[u] = 1;
    for (int v : g[u]) if (v != p) {
      self(self, v, u), sz[u] += sz[v], dp[u] += dp[v] + sz[v];
    }
  };
  auto dfs2 = [&](auto& self, int u, int p) -> void {
    for (int v : g[u]) if (v != p) {
      ans[v] = ans[u] - sz[v] + (n - sz[v]);  // 换根转移公式
      self(self, v, u);
    }
  };
  dfs1(dfs1, 1, 0), ans[1] = dp[1], dfs2(dfs2, 1, 0);
  return ans;
}
