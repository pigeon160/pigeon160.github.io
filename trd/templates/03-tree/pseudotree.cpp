// @name 基环树（Pseudotree）标准找环与拆环 (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2607
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 Pseudotree(n)
// @notes 按边编号判反边，原生正确处理自环与二元环；拓扑剥枝后环上点有序取出。

struct Pseudotree {
  int n, m = 0;
  vector<vector<pair<int, int>>> g;
  vector<int> deg, on_cyc;
  Pseudotree(int n_) : n(n_), g(n_ + 1), deg(n_ + 1, 0), on_cyc(n_ + 1, 1) {}
  void add(int u, int v) {
    ++m, g[u].push_back({v, m}), g[v].push_back({u, m});
    ++deg[u], ++deg[v];
  }
  vector<int> find_cycle() {  // 返回单个连通基环树的有序环点序列
    queue<int> q;
    for (int i = 1; i <= n; ++i) if (deg[i] == 1) q.push(i), on_cyc[i] = 0;
    while (!q.empty()) {
      int u = q.front(); q.pop();
      for (auto [v, id] : g[u]) if (on_cyc[v] && --deg[v] == 1) q.push(v), on_cyc[v] = 0;
    }
    int s = 0;
    for (int i = 1; i <= n; ++i) if (on_cyc[i]) { s = i; break; }
    vector<int> cyc;
    if (!s) return cyc;
    int u = s, pe = 0;
    do {
      cyc.push_back(u);
      for (auto [v, id] : g[u]) {
        if (id != pe && on_cyc[v]) { pe = id, u = v; break; }
      }
    } while (u != s);
    return cyc;
  }
};
