// @name Tarjan SCC 缩点 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3387
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 SCC(n)
// @notes bel[u] 为 1..cnt，且编号天然呈逆拓扑序（u->v 必有 bel[u] >= bel[v]）。

struct SCC {
  int n, cur = 0, cnt = 0;
  vector<vector<int>> g;
  vector<int> dfn, low, bel, stk;
  SCC(int n_) : n(n_), g(n_ + 1), dfn(n_ + 1, 0), low(n_ + 1), bel(n_ + 1, 0) {}
  void add(int u, int v) { g[u].push_back(v); }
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
  vector<int> run() {
    for (int i = 1; i <= n; ++i) if (!dfn[i]) dfs(i);
    return bel;
  }
};
