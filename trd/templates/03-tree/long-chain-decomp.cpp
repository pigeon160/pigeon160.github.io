// @name 长链剖分（O(1) k 级祖先与深度 DP 优化） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5903
// @complexity Time: O(n log n) 预处理 / O(1) k 级祖先 | Space: O(n log n)
// @indexing 1-based | Reset: 构造新实例 LongChain(n)
// @notes O(1) 求任意节点 k 级祖先：先跳 highest bit 至 x，再在 x 所在长链的 up/down 表 O(1) 查。

struct LongChain {
  int n, lg;
  vector<vector<int>> g, up, dn, anc;
  vector<int> dep, h, son, top;
  LongChain(int n_) : n(n_), lg(max(1, (int)std::bit_width((unsigned)n_))), g(n_ + 1), up(n_ + 1), dn(n_ + 1), anc(lg, vector<int>(n_ + 1)), dep(n_ + 1), h(n_ + 1), son(n_ + 1), top(n_ + 1) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  void build(int root = 1) {
    auto dfs1 = [&](auto& self, int u, int p) -> void {
      anc[0][u] = p, dep[u] = dep[p] + 1, h[u] = 1;
      for (int k = 1; k < lg; ++k) anc[k][u] = anc[k - 1][anc[k - 1][u]];
      for (int v : g[u]) if (v != p) {
        self(self, v, u), h[u] = max(h[u], h[v] + 1);
        if (h[v] > h[son[u]]) son[u] = v;
      }
    };
    auto dfs2 = [&](auto& self, int u, int t) -> void {
      top[u] = t;
      if (u == t) {
        for (int i = 0, x = u; i < h[u] && x; ++i, x = anc[0][x]) up[u].push_back(x);
        for (int i = 0, x = u; i < h[u] && x; ++i, x = son[x]) dn[u].push_back(x);
      }
      if (son[u]) self(self, son[u], t);
      for (int v : g[u]) if (v != anc[0][u] && v != son[u]) self(self, v, v);
    };
    dfs1(dfs1, root, 0), dfs2(dfs2, root, root);
  }
  int kth_anc(int u, int k) const {
    if (!k) return u;
    if (k >= dep[u]) return 0;
    int j = (int)std::bit_width((unsigned)k) - 1;
    u = anc[j][u], k -= (1 << j);
    int d = dep[u] - dep[top[u]];
    return k <= d ? dn[top[u]][d - k] : up[top[u]][k - d];
  }
};
