// @name Tarjan 点双 v-DCC (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P8435
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 VDCC(n)
// @notes 孤立点单独成一点双；一个割点会出现在多个点双中。

struct VDCC {
  int n, cur = 0;
  vector<vector<int>> g, dcc;
  vector<int> dfn, low, stk;
  VDCC(int n_) : n(n_), g(n_ + 1), dfn(n_ + 1, 0), low(n_ + 1) {}
  void add(int u, int v) { if (u != v) g[u].push_back(v), g[v].push_back(u); }
  void dfs(int u, int root) {
    dfn[u] = low[u] = ++cur, stk.push_back(u);
    if (u == root && g[u].empty()) { dcc.push_back({u}); return; }
    for (int v : g[u]) {
      if (!dfn[v]) {
        dfs(v, root), low[u] = min(low[u], low[v]);
        if (low[v] >= dfn[u]) {
          dcc.push_back({u});
          int x;
          do { x = stk.back(), stk.pop_back(), dcc.back().push_back(x); } while (x != v);
        }
      } else {
        low[u] = min(low[u], dfn[v]);
      }
    }
  }
  vector<vector<int>> run() {
    for (int i = 1; i <= n; ++i) if (!dfn[i]) stk.clear(), dfs(i, i);
    return dcc;
  }
};
