// @name 重链剖分（HLD） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3384
// @complexity Time: O(n) 预处理 / O(log n) 跳链 | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 HLD(n)
// @notes 路径 u-v 拆为 O(log n) 段连续 dfn 区间；子树 u 为 [dfn[u], dfn[u]+sz[u]-1]。

struct HLD {
  int n, cur = 0;
  vector<vector<int>> g;
  vector<int> sz, fa, dep, son, top, dfn;
  HLD(int n_) : n(n_), g(n_ + 1), sz(n_ + 1), fa(n_ + 1), dep(n_ + 1), son(n_ + 1), top(n_ + 1), dfn(n_ + 1) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  void build(int root = 1) {
    auto dfs1 = [&](auto& self, int u, int p) -> void {
      sz[u] = 1, fa[u] = p, dep[u] = dep[p] + 1;
      for (int v : g[u]) if (v != p) {
        self(self, v, u), sz[u] += sz[v];
        if (sz[v] > sz[son[u]]) son[u] = v;
      }
    };
    auto dfs2 = [&](auto& self, int u, int t) -> void {
      top[u] = t, dfn[u] = ++cur;
      if (son[u]) self(self, son[u], t);
      for (int v : g[u]) if (v != fa[u] && v != son[u]) self(self, v, v);
    };
    dfs1(dfs1, root, 0), dfs2(dfs2, root, root);
  }
  vector<pair<int, int>> path_segs(int u, int v) const {
    vector<pair<int, int>> segs;
    while (top[u] != top[v]) {
      if (dep[top[u]] < dep[top[v]]) swap(u, v);
      segs.push_back({dfn[top[u]], dfn[u]}), u = fa[top[u]];
    }
    if (dep[u] > dep[v]) swap(u, v);
    segs.push_back({dfn[u], dfn[v]});  // 边权查询改为 dfn[u] + 1
    return segs;
  }
  int lca(int u, int v) const {
    while (top[u] != top[v]) dep[top[u]] < dep[top[v]] ? v = fa[top[v]] : u = fa[top[u]];
    return dep[u] < dep[v] ? u : v;
  }
};
