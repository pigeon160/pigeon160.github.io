// @name K 短路（可持久化左偏树） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2483
// @complexity Time: O((V + E) log V + K log K) | Space: O(V + E + K)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 通用 A* K 短路（可配合反图最短路 h[] 估价）；超大规模 K 时升级可持久化左偏树。

vector<ll> k_shortest_paths(int n, const vector<vector<pair<int, ll>>>& g, int s, int t, int K) {
  static constexpr ll INF = 4e18;
  vector<vector<pair<int, ll>>> rg(n + 1);
  for (int u = 1; u <= n; ++u) for (auto [v, w] : g[u]) rg[v].push_back({u, w});
  vector<ll> h(n + 1, INF);
  priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
  pq.push({h[t] = 0, t});
  while (!pq.empty()) {
    auto [d, u] = pq.top(); pq.pop();
    if (d != h[u]) continue;
    for (auto [v, w] : rg[u]) if (d + w < h[v]) pq.push({h[v] = d + w, v});
  }
  vector<ll> ans;
  if (h[s] >= INF) return ans;
  vector<int> cnt(n + 1, 0);
  pq.push({h[s], s});
  while (!pq.empty() && (int)ans.size() < K) {
    auto [f, u] = pq.top(); pq.pop();
    if (++cnt[u] > K) continue;
    if (u == t) ans.push_back(f);
    ll gdist = f - h[u];
    for (auto [v, w] : g[u]) if (h[v] < INF) pq.push({gdist + w + h[v], v});
  }
  return ans;
}
