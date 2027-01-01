// @name bitset 优化 Kosaraju (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4306
// @complexity Time: O(n^2 / w) | Space: O(n^2 / w)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes bitset 优化稠密有向图 Kosaraju SCC 与传递闭包（O(n^3 / w)）。

template <size_t N>
pair<int, vector<int>> kosaraju_bitset(int n, const vector<bitset<N>>& g, const vector<bitset<N>>& rg) {
  bitset<N> unvis;
  for (int i = 0; i < n; ++i) unvis.set(i);
  vector<int> ord;
  auto dfs1 = [&](auto& self, int u) -> void {
    unvis.reset(u);
    while (true) {
      size_t v = (unvis & g[u])._Find_first();
      if (v >= (size_t)n) break;
      self(self, (int)v);
    }
    ord.push_back(u);
  };
  for (int i = 0; i < n; ++i) if (unvis.test(i)) dfs1(dfs1, i);
  for (int i = 0; i < n; ++i) unvis.set(i);
  vector<int> bel(n, -1);
  int cnt = 0;
  auto dfs2 = [&](auto& self, int u) -> void {
    unvis.reset(u), bel[u] = cnt;
    while (true) {
      size_t v = (unvis & rg[u])._Find_first();
      if (v >= (size_t)n) break;
      self(self, (int)v);
    }
  };
  for (int i = n - 1; i >= 0; --i) if (unvis.test(ord[i])) dfs2(dfs2, ord[i]), ++cnt;
  return {cnt, bel};
}
