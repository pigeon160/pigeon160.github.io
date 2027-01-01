// @name 上下界网络流（可行流 / 最大流 / 最小流） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5192
// @complexity Time: O(V^2 E) | Space: O(V + E)
// @indexing 1-based | Reset: 依赖上方 Dinic，构造新实例 BoundedFlow(n)
// @notes 复用 Dinic；add(u,v,lo,hi) 设流量区间；max_flow/min_flow 返回 -1 表示无可行流。

struct Dinic {  // 若同文件已贴 Dinic 则省略此行与实现
  static constexpr ll INF = 4e18;
  struct E { int to, rev; ll cap; };
  int n; vector<vector<E>> g; vector<int> lv, it;
  Dinic(int n_) : n(n_), g(n_ + 1), lv(n_ + 1), it(n_ + 1) {}
  void add(int u, int v, ll cap) { g[u].push_back({v, (int)g[v].size(), cap}); g[v].push_back({u, (int)g[u].size() - 1, 0}); }
  bool bfs(int s, int t) {
    lv.assign(n + 1, -1); queue<int> q; lv[s] = 0; q.push(s);
    while (!q.empty()) { int u = q.front(); q.pop(); for (auto& e : g[u]) if (e.cap > 0 && lv[e.to] < 0) lv[e.to] = lv[u] + 1, q.push(e.to); }
    return lv[t] >= 0;
  }
  ll dfs(int u, int t, ll f) {
    if (u == t || !f) return f; ll res = 0;
    for (int& i = it[u]; i < (int)g[u].size(); ++i) {
      auto& e = g[u][i];
      if (e.cap > 0 && lv[e.to] == lv[u] + 1) { ll d = dfs(e.to, t, min(f - res, e.cap)); if (d) { e.cap -= d, g[e.to][e.rev].cap += d, res += d; if (res == f) return res; } }
    }
    return res ? res : (lv[u] = -1, 0);
  }
  ll max_flow(int s, int t) { ll f = 0; while (bfs(s, t)) it.assign(n + 1, 0), f += dfs(s, t, INF); return f; }
};

struct BoundedFlow {
  int n, SS, TT; Dinic D; vector<ll> diff;
  BoundedFlow(int n_) : n(n_), SS(n_ + 1), TT(n_ + 2), D(n_ + 2), diff(n_ + 1, 0) {}
  void add(int u, int v, ll lo, ll hi) { D.add(u, v, hi - lo); diff[u] -= lo, diff[v] += lo; }
  ll feasible(int s, int t) {  // -1 无解; 返回 t->s 附加边流量
    D.add(t, s, Dinic::INF);
    int bi = (int)D.g[t].size() - 1;
    ll need = 0;
    for (int i = 1; i <= n; ++i) {
      if (diff[i] > 0) D.add(SS, i, diff[i]), need += diff[i];
      else if (diff[i] < 0) D.add(i, TT, -diff[i]);
    }
    if (D.max_flow(SS, TT) != need) return -1;
    ll base = D.g[s][D.g[t][bi].rev].cap;
    D.g[t][bi].cap = D.g[s][D.g[t][bi].rev].cap = 0;
    return base;
  }
  ll max_flow(int s, int t) { ll b = feasible(s, t); return b < 0 ? -1 : b + D.max_flow(s, t); }
  ll min_flow(int s, int t) { ll b = feasible(s, t); return b < 0 ? -1 : b - D.max_flow(t, s); }
};
