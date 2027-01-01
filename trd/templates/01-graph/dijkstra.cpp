// @name Dijkstra 最短路 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4779
// @complexity Time: O((V + E) log V) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 Dijkstra(n)
// @notes 仅适用于非负边权；需路径还原时在松弛处记录 pre[v] = u。

struct Dijkstra {
  static constexpr ll INF = 4e18;
  int n;
  vector<vector<pair<int, ll>>> g;
  Dijkstra(int n_) : n(n_), g(n_ + 1) {}
  void add(int u, int v, ll w) { g[u].push_back({v, w}); }
  vector<ll> run(int s) const {
    vector<ll> dist(n + 1, INF);
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
    pq.push({dist[s] = 0, s});
    while (!pq.empty()) {
      auto [d, u] = pq.top(); pq.pop();
      if (d != dist[u]) continue;
      for (auto [v, w] : g[u]) {
        if (d + w < dist[v]) pq.push({dist[v] = d + w, v});
      }
    }
    return dist;
  }
};
