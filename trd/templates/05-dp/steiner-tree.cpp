// @name 最小斯坦纳树（Steiner Tree） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6192
// @complexity Time: O(n 3^k + m log m 2^k) | Space: O(n 2^k)
// @indexing 1-based 顶点，0-based 关键点位 | Reset: 纯函数无全局状态
// @notes 求连通全部 k 个关键点的最小权生成树子图；同层用 Dijkstra 松弛边转移。

ll steiner_tree(int n, const vector<vector<pair<int, ll>>>& g, const vector<int>& key) {
  static constexpr ll INF = 4e18;
  int k = (int)key.size(), full = 1 << k;
  vector<vector<ll>> dp(full, vector<ll>(n + 1, INF));
  for (int i = 0; i < k; ++i) dp[1 << i][key[i]] = 0;
  for (int mask = 1; mask < full; ++mask) {
    for (int sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if (sub < (mask ^ sub)) continue;
      for (int u = 1; u <= n; ++u) dp[mask][u] = min(dp[mask][u], dp[sub][u] + dp[mask ^ sub][u]);
    }
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
    for (int u = 1; u <= n; ++u) if (dp[mask][u] < INF) pq.push({dp[mask][u], u});
    while (!pq.empty()) {
      auto [d, u] = pq.top(); pq.pop();
      if (d != dp[mask][u]) continue;
      for (auto [v, w] : g[u]) if (d + w < dp[mask][v]) pq.push({dp[mask][v] = d + w, v});
    }
  }
  return *min_element(dp[full - 1].begin() + 1, dp[full - 1].end());
}
