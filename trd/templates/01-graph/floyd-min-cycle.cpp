// @name Floyd 最小环 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6175
// @complexity Time: O(n^3) | Space: O(n^2)
// @indexing 1-based | Reset: 传入 (n, 邻接矩阵 a)
// @notes 无向图非负权最小环；INF 取 1e18 防三边相加溢出 ll。

ll floyd_min_cycle(int n, const vector<vector<ll>>& a) {
  static constexpr ll INF = 1e18;
  auto d = a;
  ll ans = INF;
  for (int k = 1; k <= n; ++k) {
    for (int i = 1; i < k; ++i) {
      if (a[k][i] >= INF) continue;
      for (int j = i + 1; j < k; ++j) {
        if (d[i][j] < INF && a[j][k] < INF) ans = min(ans, d[i][j] + a[i][k] + a[k][j]);
      }
    }
    for (int i = 1; i <= n; ++i) {
      if (d[i][k] >= INF) continue;
      for (int j = 1; j <= n; ++j) {
        if (d[k][j] < INF) d[i][j] = min(d[i][j], d[i][k] + d[k][j]);
      }
    }
  }
  return ans >= INF ? -1 : ans;
}
