// @name Johnson 全源最短路 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5905
// @complexity Time: O(VE + V E log V) | Space: O(V^2)
// @indexing 1-based | Reset: 纯函数返回 dist[1..n][1..n]
// @notes 含负环时返回空 vector；稀疏带负权图全源最短路远快于 Floyd。

vector<vector<ll>> johnson(int n, const vector<vector<pair<int, ll>>>& g) {
  static constexpr ll INF = 4e18;
  vector<ll> h(n + 1, 0);
  vector<int> cnt(n + 1, 0), inq(n + 1, 1);
  queue<int> q;
  for (int i = 1; i <= n; ++i) q.push(i);
  while (!q.empty()) {
    int u = q.front(); q.pop(), inq[u] = 0;
    for (auto [v, w] : g[u]) if (h[u] + w < h[v]) {
      h[v] = h[u] + w, cnt[v] = cnt[u] + 1;
      if (cnt[v] >= n) return {};
      if (!inq[v]) q.push(v), inq[v] = 1;
    }
  }
  vector<vector<ll>> dist(n + 1, vector<ll>(n + 1, INF));
  for (int s = 1; s <= n; ++s) {
    auto& d = dist[s];
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
    pq.push({d[s] = 0, s});
    while (!pq.empty()) {
      auto [du, u] = pq.top(); pq.pop();
      if (du != d[u]) continue;
      for (auto [v, w] : g[u]) {
        ll nw = du + w + h[u] - h[v];
        if (nw < d[v]) pq.push({d[v] = nw, v});
      }
    }
    for (int t = 1; t <= n; ++t) if (d[t] < INF) d[t] += h[t] - h[s];
  }
  return dist;
}
