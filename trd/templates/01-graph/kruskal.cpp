// @name Kruskal 最小生成树 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3366
// @complexity Time: O(E log E) | Space: O(V + E)
// @indexing 1-based | Reset: 传入 n 与 edges（内部排序）
// @notes 图不连通时返回 {false, sum}；内嵌路径压缩并查集。

struct EdgeMST { int u, v; ll w; };

pair<bool, ll> kruskal(int n, vector<EdgeMST>& edges) {
  sort(edges.begin(), edges.end(), [](const auto& a, const auto& b) { return a.w < b.w; });
  vector<int> p(n + 1);
  iota(p.begin(), p.end(), 0);
  auto find = [&](auto& self, int x) -> int { return p[x] == x ? x : p[x] = self(self, p[x]); };
  ll sum = 0;
  int used = 0;
  for (auto [u, v, w] : edges) {
    u = find(find, u), v = find(find, v);
    if (u != v) p[u] = v, sum += w, ++used;
  }
  return {used == n - 1, sum};
}
