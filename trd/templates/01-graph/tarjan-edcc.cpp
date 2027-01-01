// @name Tarjan 边双 e-DCC (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P8436
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 EDCC(n)
// @notes 用边编号 pe 判反边，天然正确处理重边与自环；bel[u] 为 1..cnt。

struct EDCC {
  int n, m = 0, cur = 0, cnt = 0;
  vector<vector<pair<int, int>>> g;
  vector<int> dfn, low, bel, stk;
  EDCC(int n_) : n(n_), g(n_ + 1), dfn(n_ + 1, 0), low(n_ + 1), bel(n_ + 1, 0) {}
  void add(int u, int v) { g[u].push_back({v, ++m}), g[v].push_back({u, m}); }
  void dfs(int u, int pe) {
    dfn[u] = low[u] = ++cur, stk.push_back(u);
    for (auto [v, id] : g[u]) {
      if (id == pe) continue;
      if (!dfn[v]) dfs(v, id), low[u] = min(low[u], low[v]);
      else low[u] = min(low[u], dfn[v]);
    }
    if (dfn[u] == low[u]) {
      ++cnt;
      int x;
      do { x = stk.back(), stk.pop_back(), bel[x] = cnt; } while (x != u);
    }
  }
  vector<int> run() {
    for (int i = 1; i <= n; ++i) if (!dfn[i]) dfs(i, 0);
    return bel;
  }
};
