// @name DFN 序 ST 表 O(1) LCA (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3379
// @complexity Time: O(n log n) 预处理 / O(1) 查询 | Space: O(n log n)
// @indexing 1-based | Reset: 构造新实例 DFNLCA(n)
// @notes 空间比欧拉序 LCA 减半；ST 存区间 dfn 最小节点的父节点。

struct DFNLCA {
  int n, cur = 0, lg;
  vector<vector<int>> g, st;
  vector<int> dfn, fa;
  DFNLCA(int n_) : n(n_), lg(max(1, (int)std::bit_width((unsigned)n_))), g(n_ + 1), st(lg, vector<int>(n_ + 1)), dfn(n_ + 1), fa(n_ + 1) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  int pick(int u, int v) const { return dfn[u] < dfn[v] ? u : v; }
  void build(int root = 1) {
    auto dfs = [&](auto& self, int u, int p) -> void {
      fa[u] = p, st[0][dfn[u] = ++cur] = u;
      for (int v : g[u]) if (v != p) self(self, v, u);
    };
    dfs(dfs, root, 0);
    for (int k = 1; k < lg; ++k) {
      int len = 1 << (k - 1);
      for (int i = 1; i + (1 << k) - 1 <= n; ++i) st[k][i] = pick(st[k - 1][i], st[k - 1][i + len]);
    }
  }
  int lca(int u, int v) const {
    if (u == v) return u;
    int l = dfn[u], r = dfn[v];
    if (l > r) swap(l, r);
    int k = (int)std::bit_width((unsigned)(r - l)) - 1;
    return fa[pick(st[k][l + 1], st[k][r - (1 << k) + 1])];
  }
};
