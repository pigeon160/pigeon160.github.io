// @name DFS 序子树拍平 (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3384
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 DFSOrder(n)
// @notes 子树 u 对应连续区间 [in[u], out[u]]；单点修改/子树查询转 BIT/线段树。

struct DFSOrder {
  int n, cur = 0;
  vector<vector<int>> g;
  vector<int> in, out, seq;
  DFSOrder(int n_) : n(n_), g(n_ + 1), in(n_ + 1), out(n_ + 1), seq(n_ + 1) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  void build(int root = 1) {
    auto dfs = [&](auto& self, int u, int p) -> void {
      in[u] = ++cur, seq[cur] = u;
      for (int v : g[u]) if (v != p) self(self, v, u);
      out[u] = cur;
    };
    dfs(dfs, root, 0);
  }
};
