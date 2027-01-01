// @name Dinic 最大流 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3376
// @complexity Time: O(V^2 E) / 二分图 O(E sqrt(V)) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 Dinic(n)
// @notes 含当前弧优化与残量剪枝；统一 1-based + ll 流量，无 #define int long long。

struct Dinic {
  static constexpr ll INF = 4e18;
  struct E { int to, rev; ll cap; };
  int n;
  vector<vector<E>> g;
  vector<int> lv, it;
  Dinic(int n_) : n(n_), g(n_ + 1), lv(n_ + 1), it(n_ + 1) {}
  void add(int u, int v, ll cap) {
    g[u].push_back({v, (int)g[v].size(), cap});
    g[v].push_back({u, (int)g[u].size() - 1, 0});
  }
  bool bfs(int s, int t) {
    lv.assign(n + 1, -1); queue<int> q; lv[s] = 0; q.push(s);
    while (!q.empty()) {
      int u = q.front(); q.pop();
      for (auto& e : g[u]) if (e.cap > 0 && lv[e.to] < 0) {
        lv[e.to] = lv[u] + 1;
        if (e.to == t) return true;
        q.push(e.to);
      }
    }
    return lv[t] >= 0;
  }
  ll dfs(int u, int t, ll f) {
    if (u == t || !f) return f;
    ll res = 0;
    for (int& i = it[u]; i < (int)g[u].size(); ++i) {
      auto& e = g[u][i];
      if (e.cap > 0 && lv[e.to] == lv[u] + 1) {
        ll d = dfs(e.to, t, min(f - res, e.cap));
        if (d) { e.cap -= d, g[e.to][e.rev].cap += d, res += d; if (res == f) return res; }
      }
    }
    if (!res) lv[u] = -1;
    return res;
  }
  ll max_flow(int s, int t) {
    ll flow = 0;
    while (bfs(s, t)) it.assign(n + 1, 0), flow += dfs(s, t, INF);
    return flow;
  }
};
