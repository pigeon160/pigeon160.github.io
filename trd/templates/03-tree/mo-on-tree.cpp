// @name 树上莫队（欧拉括号序 + LCA 特判） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/SP10707
// @complexity Time: O(n sqrt(q)) | Space: O(n)
// @indexing 1-based | Reset: 构造欧拉括号序 euler[1..2n]
// @notes 若 lca(u,v)==u 询问区间 [in[u], in[v]]；否则 [out[u], in[v]] 且额外翻转一次 lca。

struct EulerBracket {
  int n, cur = 0;
  vector<vector<int>> g;
  vector<int> in, out, seq;
  EulerBracket(int n_) : n(n_), g(n_ + 1), in(n_ + 1), out(n_ + 1), seq(2 * n_ + 2) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  void build(int root = 1) {
    auto dfs = [&](auto& self, int u, int p) -> void {
      seq[in[u] = ++cur] = u;
      for (int v : g[u]) if (v != p) self(self, v, u);
      seq[out[u] = ++cur] = u;
    };
    dfs(dfs, root, 0);
  }
  // 查询路径 (u, v)（确保 in[u] <= in[v]）：返回 {l, r, extra_lca}
  tuple<int, int, int> range(int u, int v, int lca_uv) const {
    if (in[u] > in[v]) swap(u, v);
    if (lca_uv == u) return {in[u], in[v], 0};
    return {out[u], in[v], lca_uv};
  }
};
