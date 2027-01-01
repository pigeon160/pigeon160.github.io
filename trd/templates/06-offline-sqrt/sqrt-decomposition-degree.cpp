// @name 根号分治（定向图三元环 / 四元环计数） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1989
// @complexity Time: O(m sqrt(m)) | Space: O(n + m)
// @indexing 1-based | Reset: 纯函数传入 n 与无向边列表 edges
// @notes 按 (deg, id) 偏序定向成 DAG，每点出度均不超过 O(sqrt(m))，三/四元环无重计数。

ll count_triangles(int n, const vector<pair<int, int>>& edges) {
  vector<int> deg(n + 1, 0), vis(n + 1, 0);
  for (auto [u, v] : edges) ++deg[u], ++deg[v];
  vector<vector<int>> g(n + 1);
  auto before = [&](int u, int v) { return deg[u] != deg[v] ? deg[u] < deg[v] : u < v; };
  for (auto [u, v] : edges) before(u, v) ? g[u].push_back(v) : g[v].push_back(u);
  ll ans = 0;
  for (int u = 1; u <= n; ++u) {
    for (int v : g[u]) vis[v] = u;
    for (int v : g[u]) for (int w : g[v]) if (vis[w] == u) ++ans;
  }
  return ans;
}

ll count_4cycles(int n, const vector<pair<int, int>>& edges) {
  vector<int> deg(n + 1, 0), cnt(n + 1, 0);
  for (auto [u, v] : edges) ++deg[u], ++deg[v];
  vector<vector<int>> g(n + 1), dg(n + 1);
  auto before = [&](int u, int v) { return deg[u] != deg[v] ? deg[u] < deg[v] : u < v; };
  for (auto [u, v] : edges) {
    g[u].push_back(v), g[v].push_back(u);
    before(u, v) ? dg[u].push_back(v) : dg[v].push_back(u);
  }
  ll ans = 0;
  for (int u = 1; u <= n; ++u) {
    for (int v : g[u]) for (int w : dg[v]) if (before(u, w)) ans += cnt[w]++;
    for (int v : g[u]) for (int w : dg[v]) cnt[w] = 0;
  }
  return ans;
}
