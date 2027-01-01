// @name 树哈希（有根 / 无根同构防卡） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5043
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 传入 n 与邻接表 g（无根树对 1-2 个重心分别算）
// @notes 基于 splitmix64/xorshift 扰动累加，抗顺序依赖且极难构造碰撞。

using ull = unsigned long long;

ull shift_mix(ull x) {
  static const ull mask = chrono::steady_clock::now().time_since_epoch().count();
  x ^= mask, x ^= x << 13, x ^= x >> 7, x ^= x << 17;
  return x ^ mask;
}

ull rooted_tree_hash(int root, const vector<vector<int>>& g) {
  auto dfs = [&](auto& self, int u, int p) -> ull {
    ull h = 1;
    for (int v : g[u]) if (v != p) h += shift_mix(self(self, v, u));
    return h;
  };
  return dfs(dfs, root, 0);
}
