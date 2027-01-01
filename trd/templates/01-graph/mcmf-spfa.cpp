// @name 费用流（SPFA 版） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3381
// @complexity Time: O(F VE) 最坏 | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 MCMFSpfa(n)
// @notes 原生支持初始负权边（无负费用环）；图稠密或带负权时简洁稳妥。

struct MCMFSpfa {
  static constexpr ll INF = 4e18;
  struct E { int to, rev; ll cap, cost; };
  int n;
  vector<vector<E>> g;
  MCMFSpfa(int n_) : n(n_), g(n_ + 1) {}
  void add(int u, int v, ll cap, ll cost) {
    g[u].push_back({v, (int)g[v].size(), cap, cost});
    g[v].push_back({u, (int)g[u].size() - 1, 0, -cost});
  }
  pair<ll, ll> run(int s, int t) {
    ll flow = 0, cost = 0;
    vector<ll> d(n + 1);
    vector<int> inq(n + 1), pv(n + 1), pe(n + 1);
    while (true) {
      d.assign(n + 1, INF), inq.assign(n + 1, 0);
      queue<int> q;
      q.push(s), d[s] = 0, inq[s] = 1;
      while (!q.empty()) {
        int u = q.front(); q.pop(), inq[u] = 0;
        for (int i = 0; i < (int)g[u].size(); ++i) {
          auto& e = g[u][i];
          if (e.cap > 0 && d[u] + e.cost < d[e.to]) {
            d[e.to] = d[u] + e.cost, pv[e.to] = u, pe[e.to] = i;
            if (!inq[e.to]) q.push(e.to), inq[e.to] = 1;
          }
        }
      }
      if (d[t] >= INF) break;
      ll f = INF;
      for (int v = t; v != s; v = pv[v]) f = min(f, g[pv[v]][pe[v]].cap);
      for (int v = t; v != s; v = pv[v]) { auto& e = g[pv[v]][pe[v]]; e.cap -= f, g[v][e.rev].cap += f; }
      flow += f, cost += f * d[t];
    }
    return {flow, cost};
  }
};
