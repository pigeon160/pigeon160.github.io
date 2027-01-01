// @name 欧拉回路（Hierholzer 当前弧优化） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P7771
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 EulerTour(n, directed)
// @notes 若需字典序最小路径，调用 run 前对每点出边按终点升序排序。

struct EulerTour {
  int n, m = 0;
  bool directed;
  vector<vector<pair<int, int>>> g;
  EulerTour(int n_, bool dir = true) : n(n_), directed(dir), g(n_ + 1) {}
  void add(int u, int v) {
    ++m, g[u].push_back({v, m});
    if (!directed) g[v].push_back({u, m});
  }
  vector<int> run(int start) {
    vector<int> used(m + 1, 0), it(n + 1, 0), path, stk = {start};
    while (!stk.empty()) {
      int u = stk.back();
      while (it[u] < (int)g[u].size() && used[g[u][it[u]].second]) ++it[u];
      if (it[u] == (int)g[u].size()) path.push_back(u), stk.pop_back();
      else {
        auto [v, id] = g[u][it[u]++];
        used[id] = 1, stk.push_back(v);
      }
    }
    reverse(path.begin(), path.end());
    return (int)path.size() == m + 1 ? path : vector<int>{};
  }
};
