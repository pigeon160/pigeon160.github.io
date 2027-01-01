// @name Kruskal 重构树 (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4768
// @complexity Time: O(m log m) | Space: O(n)
// @indexing 1-based（原图点 1..n，虚点 n+1..tot） | Reset: 纯函数返回 {adj, val, tot}
// @notes 两点路径上最大边权的最小值等于重构树上 LCA 的点权 val[lca(u, v)]。

tuple<vector<vector<int>>, vector<ll>, int> kruskal_rt(int n, vector<tuple<int, int, ll>> edges) {
  sort(edges.begin(), edges.end(), [](const auto& a, const auto& b) { return get<2>(a) < get<2>(b); });
  vector<int> p(2 * n + 1);
  iota(p.begin(), p.end(), 0);
  auto find = [&](auto& self, int x) -> int { return p[x] == x ? x : p[x] = self(self, p[x]); };
  vector<vector<int>> adj(2 * n + 1);
  vector<ll> val(2 * n + 1, 0);
  int tot = n;
  for (auto [u, v, w] : edges) {
    u = find(find, u), v = find(find, v);
    if (u == v) continue;
    ++tot, p[u] = p[v] = tot, val[tot] = w;
    adj[tot].push_back(u), adj[tot].push_back(v);
  }
  return {adj, val, tot};
}
