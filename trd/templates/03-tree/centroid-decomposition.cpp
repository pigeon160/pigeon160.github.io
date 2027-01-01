// @name 点分治与点分树（动态点分治） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3806
// @complexity Time: O(n log n) 静态点分治 | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 CentroidDecomp(n)
// @notes 点分树深度 <= log2(n)，父指针数组 cfa 可直接用于动态点分治。

struct CentroidDecomp {
  int n;
  vector<vector<int>> g;
  vector<int> sz, rem, cfa;
  CentroidDecomp(int n_) : n(n_), g(n_ + 1), sz(n_ + 1), rem(n_ + 1, 0), cfa(n_ + 1, 0) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  int get_cen(int s, int total) {
    int best = s, best_mx = total;
    auto dfs = [&](auto& self, int u, int p) -> void {
      sz[u] = 1;
      int mx = 0;
      for (int v : g[u]) if (v != p && !rem[v]) self(self, v, u), sz[u] += sz[v], mx = max(mx, sz[v]);
      mx = max(mx, total - sz[u]);
      if (mx < best_mx) best_mx = mx, best = u;
    };
    dfs(dfs, s, 0);
    return best;
  }
  void build(auto solve, int s = 1, int p_cen = 0, int total = -1) {
    if (total == -1) total = n;
    int rt = get_cen(s, total);
    rem[rt] = 1, cfa[rt] = p_cen, solve(rt);
    for (int v : g[rt]) if (!rem[v]) {
      int sub = sz[v] < sz[rt] ? sz[v] : total - sz[rt];
      build(solve, v, rt, sub);
    }
  }
};
