// @name 2-SAT (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4782
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 TwoSAT(n)
// @notes 变量 u in 1..n；add_clause(u, f, v, g) 表示 (x_u == f) OR (x_v == g)。

struct TwoSAT {
  int n, cur = 0, cnt = 0;
  vector<vector<int>> g;
  vector<int> dfn, low, bel, stk, ans;
  TwoSAT(int n_) : n(n_), g(2 * n_ + 2), dfn(2 * n_ + 2, 0), low(2 * n_ + 2), bel(2 * n_ + 2, 0), ans(n_ + 1) {}
  void add_clause(int u, bool f, int v, bool g_) {
    g[2 * u + !f].push_back(2 * v + g_);
    g[2 * v + !g_].push_back(2 * u + f);
  }
  void dfs(int u) {
    dfn[u] = low[u] = ++cur, stk.push_back(u);
    for (int v : g[u]) {
      if (!dfn[v]) dfs(v), low[u] = min(low[u], low[v]);
      else if (!bel[v]) low[u] = min(low[u], dfn[v]);
    }
    if (dfn[u] == low[u]) {
      ++cnt;
      int x;
      do { x = stk.back(), stk.pop_back(), bel[x] = cnt; } while (x != u);
    }
  }
  bool solve() {
    for (int i = 2; i <= 2 * n + 1; ++i) if (!dfn[i]) dfs(i);
    for (int i = 1; i <= n; ++i) {
      if (bel[2 * i] == bel[2 * i + 1]) return false;
      ans[i] = bel[2 * i] > bel[2 * i + 1];  // 逆拓扑序取靠后者
    }
    return true;
  }
};
