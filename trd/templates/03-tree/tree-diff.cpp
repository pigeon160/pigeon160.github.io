// @name 树上点差分与边差分 (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3128
// @complexity Time: O(n + q)（给定 LCA）/ O(n) 还原 | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 TreeDiff(n)
// @notes 边权下放到较深端点 v；点差分需多扣 fa[lca(u,v)]，边差分不扣。

struct TreeDiff {
  int n;
  vector<ll> dv, de;  // 点差分 / 边差分
  TreeDiff(int n_) : n(n_), dv(n_ + 1, 0), de(n_ + 1, 0) {}
  void add_node_path(int u, int v, int lca, int fa_lca, ll w) {
    dv[u] += w, dv[v] += w, dv[lca] -= w;
    if (fa_lca) dv[fa_lca] -= w;
  }
  void add_edge_path(int u, int v, int lca, ll w) {
    de[u] += w, de[v] += w, de[lca] -= 2 * w;
  }
  void accumulate(const vector<vector<int>>& g, int root = 1) {
    auto dfs = [&](auto& self, int u, int p) -> void {
      for (int v : g[u]) if (v != p) self(self, v, u), dv[u] += dv[v], de[u] += de[v];
    };
    dfs(dfs, root, 0);
  }
};
