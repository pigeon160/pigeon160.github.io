// @name Boruvka 最小生成树 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3366
// @complexity Time: O(E log V) | Space: O(V + E)
// @indexing 1-based | Reset: 传入 n 与 edges
// @notes 适合隐式完全图/异或边权 MST（可改写每轮找最小出边逻辑）。

pair<bool, ll> boruvka(int n, const vector<tuple<int, int, ll>>& edges) {
  vector<int> p(n + 1);
  iota(p.begin(), p.end(), 0);
  auto find = [&](auto& self, int x) -> int { return p[x] == x ? x : p[x] = self(self, p[x]); };
  ll sum = 0;
  int comp = n;
  while (comp > 1) {
    vector<int> best(n + 1, -1);
    for (int i = 0; i < (int)edges.size(); ++i) {
      auto [u, v, w] = edges[i];
      int fu = find(find, u), fv = find(find, v);
      if (fu == fv) continue;
      if (best[fu] == -1 || w < get<2>(edges[best[fu]])) best[fu] = i;
      if (best[fv] == -1 || w < get<2>(edges[best[fv]])) best[fv] = i;
    }
    bool merged = false;
    for (int i = 1; i <= n; ++i) {
      if (best[i] == -1) continue;
      auto [u, v, w] = edges[best[i]];
      int fu = find(find, u), fv = find(find, v);
      if (fu != fv) p[fu] = fv, sum += w, --comp, merged = true;
    }
    if (!merged) break;
  }
  return {comp == 1, sum};
}
