// @name 二分图带权最大匹配（O(n^3) 迭代版 KM） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6577
// @complexity Time: O(n^3) | Space: O(n^2)
// @indexing 1-based（左 1..n，右 1..n） | Reset: 传入 n × n 权矩阵 w
// @notes 默认求最大权完备匹配（无边填 -INF）；支持负边权且迭代版绝不爆栈退化。

pair<ll, vector<int>> km_max(int n, const vector<vector<ll>>& w) {
  static constexpr ll INF = 4e18;
  vector<ll> u(n + 1, 0), v(n + 1, 0);
  vector<int> p(n + 1, 0), way(n + 1, 0);
  for (int i = 1; i <= n; ++i) {
    p[0] = i;
    int j0 = 0;
    vector<ll> minv(n + 1, INF);
    vector<char> used(n + 1, 0);
    do {
      used[j0] = 1;
      int i0 = p[j0], j1 = 0;
      ll delta = INF;
      for (int j = 1; j <= n; ++j) if (!used[j]) {
        ll cur = -w[i0][j] - u[i0] - v[j];
        if (cur < minv[j]) minv[j] = cur, way[j] = j0;
        if (minv[j] < delta) delta = minv[j], j1 = j;
      }
      for (int j = 0; j <= n; ++j) {
        if (used[j]) u[p[j]] += delta, v[j] -= delta;
        else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] != 0);
    do { int j1 = way[j0]; p[j0] = p[j1], j0 = j1; } while (j0);
  }
  vector<int> match(n + 1, 0);
  ll ans = 0;
  for (int j = 1; j <= n; ++j) match[p[j]] = j, ans += w[p[j]][j];
  return {ans, match};
}
