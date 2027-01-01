// @name 费用流（Dijkstra + Johnson 势能优化） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3381
// @complexity Time: O(F E log V) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 MCMF(n)
// @notes 若初始图含负权边，首次 run 前先跑一次 SPFA 初始化势能 h。

struct MCMF {
  static constexpr ll INF = 4e18;
  struct E { int to, rev; ll cap, cost; };
  int n;
  vector<vector<E>> g;
  MCMF(int n_) : n(n_), g(n_ + 1) {}
  void add(int u, int v, ll cap, ll cost) {
    g[u].push_back({v, (int)g[v].size(), cap, cost});
    g[v].push_back({u, (int)g[u].size() - 1, 0, -cost});
  }
  pair<ll, ll> run(int s, int t) {
    vector<ll> h(n + 1, 0), d(n + 1);
    vector<int> pv(n + 1), pe(n + 1);
    ll flow = 0, cost = 0;
    while (true) {
      d.assign(n + 1, INF);
      priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
      pq.push({d[s] = 0, s});
      while (!pq.empty()) {
        auto [du, u] = pq.top(); pq.pop();
        if (du != d[u]) continue;
        for (int i = 0; i < (int)g[u].size(); ++i) {
          auto& e = g[u][i];
          ll nd = du + e.cost + h[u] - h[e.to];
          if (e.cap > 0 && nd < d[e.to]) d[e.to] = nd, pv[e.to] = u, pe[e.to] = i, pq.push({nd, e.to});
        }
      }
      if (d[t] >= INF) break;
      for (int i = 1; i <= n; ++i) if (d[i] < INF) h[i] += d[i];
      ll f = INF;
      for (int v = t; v != s; v = pv[v]) f = min(f, g[pv[v]][pe[v]].cap);
      for (int v = t; v != s; v = pv[v]) { auto& e = g[pv[v]][pe[v]]; e.cap -= f, g[v][e.rev].cap += f; }
      flow += f, cost += f * h[t];
    }
    return {flow, cost};
  }
};
