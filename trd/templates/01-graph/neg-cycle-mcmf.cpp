// @name 上下界负圈费用流 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P7173
// @complexity Time: O(F VE) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 NegCycleMCMF(n)
// @notes 负费用边预先流满并翻转反向边（cost 取负），转为无负环上下界费用流。

struct NegCycleMCMF {
  static constexpr ll INF = 4e18;
  struct E { int to, rev; ll cap, cost; };
  int n, SS, TT;
  ll base_cost = 0;
  vector<vector<E>> g;
  vector<ll> diff;
  NegCycleMCMF(int n_) : n(n_), SS(n_ + 1), TT(n_ + 2), g(n_ + 3), diff(n_ + 3, 0) {}
  void add_raw(int u, int v, ll cap, ll cost) {
    g[u].push_back({v, (int)g[v].size(), cap, cost});
    g[v].push_back({u, (int)g[u].size() - 1, 0, -cost});
  }
  void add(int u, int v, ll cap, ll cost) {
    if (cost >= 0) add_raw(u, v, cap, cost);
    else base_cost += cap * cost, diff[u] -= cap, diff[v] += cap, add_raw(v, u, cap, -cost);
  }
  pair<ll, ll> mcmf(int s, int t) {
    int N = (int)g.size();
    vector<ll> d(N); vector<int> inq(N), pv(N), pe(N);
    ll flow = 0, cost = 0;
    while (true) {
      d.assign(N, INF), inq.assign(N, 0); queue<int> q;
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
  pair<ll, ll> solve(int s, int t) {
    for (int i = 1; i <= n; ++i) {
      if (diff[i] > 0) add_raw(SS, i, diff[i], 0);
      else if (diff[i] < 0) add_raw(i, TT, -diff[i], 0);
    }
    add_raw(t, s, INF, 0);
    auto c1 = mcmf(SS, TT).second;
    auto [f2, c2] = mcmf(s, t);
    return {f2, base_cost + c1 + c2};
  }
};
