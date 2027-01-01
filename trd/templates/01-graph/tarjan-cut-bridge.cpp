// @name Tarjan 割点与桥 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3388
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 CutBridge(n)
// @notes 按边编号判反边正确处理重边；is_bridge[id]=1 表示第 id 条边（1-based）为桥。

struct CutBridge {
  int n, m = 0, cur = 0;
  vector<vector<pair<int, int>>> g;
  vector<int> dfn, low, is_cut, is_bridge = {0};
  CutBridge(int n_) : n(n_), g(n_ + 1), dfn(n_ + 1, 0), low(n_ + 1), is_cut(n_ + 1, 0) {}
  void add(int u, int v) {
    ++m, g[u].push_back({v, m}), g[v].push_back({u, m});
    is_bridge.push_back(0);
  }
  void dfs(int u, int pe) {
    dfn[u] = low[u] = ++cur;
    int child = 0;
    for (auto [v, id] : g[u]) {
      if (id == pe) continue;
      if (!dfn[v]) {
        dfs(v, id), ++child, low[u] = min(low[u], low[v]);
        if (low[v] > dfn[u]) is_bridge[id] = 1;
        if (pe && low[v] >= dfn[u]) is_cut[u] = 1;
      } else {
        low[u] = min(low[u], dfn[v]);
      }
    }
    if (!pe && child >= 2) is_cut[u] = 1;
  }
  void run() { for (int i = 1; i <= n; ++i) if (!dfn[i]) dfs(i, 0); }
};
