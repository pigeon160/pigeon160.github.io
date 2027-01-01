// @name 树的直径与重心（含合并维护区间直径） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/U81904
// @complexity Time: O(n) 直径与重心 / O(1) 合并 | Space: O(n)
// @indexing 1-based | Reset: 纯函数传入 n 与邻接表 g
// @notes 直径端点合并：两树直径 {a,b} 与 {c,d} 并集的直径端点必在 4 点中两两取 max dist。

tuple<int, int, ll> tree_diameter(int n, const vector<vector<pair<int, ll>>>& g) {
  auto farthest = [&](int s) {
    vector<ll> d(n + 1, -1);
    int best = s;
    auto dfs = [&](auto& self, int u, int p) -> void {
      if (d[u] > d[best]) best = u;
      for (auto [v, w] : g[u]) if (v != p) d[v] = d[u] + w, self(self, v, u);
    };
    d[s] = 0, dfs(dfs, s, 0);
    return pair<int, ll>{best, d[best]};
  };
  int u = farthest(1).first;
  auto [v, len] = farthest(u);
  return {u, v, len};
}

vector<int> tree_centroids(int n, const vector<vector<int>>& g) {
  vector<int> sz(n + 1), cens;
  auto dfs = [&](auto& self, int u, int p) -> void {
    sz[u] = 1;
    int mx = 0;
    for (int v : g[u]) if (v != p) self(self, v, u), sz[u] += sz[v], mx = max(mx, sz[v]);
    if (max(mx, n - sz[u]) <= n / 2) cens.push_back(u);
  };
  dfs(dfs, 1, 0);
  return cens;
}
