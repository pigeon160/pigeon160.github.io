// @name 最大团与最大独立集（Bron-Kerbosch + bitset） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4212
// @complexity Time: O(3^(n/3)) 最坏 | Space: O(n^2 / w)
// @indexing 0-based（adj[i] 位掩码） | Reset: 纯函数无全局状态
// @notes 求最大独立集只需对补图（取反且去掉自身）调用 max_clique。

int max_clique_64(int n, const vector<uint64_t>& adj) {
  int ans = 0;
  auto dfs = [&](auto& self, uint64_t r, uint64_t p, uint64_t x) -> void {
    if (!p && !x) { ans = max(ans, popcount(r)); return; }
    int u = countr_zero(p | x);
    uint64_t cand = p & ~adj[u];
    while (cand) {
      int v = countr_zero(cand);
      uint64_t bit = 1ULL << v;
      self(self, r | bit, p & adj[v], x & adj[v]);
      p ^= bit, x |= bit, cand ^= bit;
    }
  };
  dfs(dfs, 0, n == 64 ? ~0ULL : (1ULL << n) - 1, 0);
  return ans;
}
