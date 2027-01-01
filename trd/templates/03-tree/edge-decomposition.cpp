// @name 边分治（三度化） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4565
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 1-based（虚点 n+1..tot） | Reset: 纯函数返回三度化新树
// @notes 边分治前必须先三度化（添加权 0 虚边与虚点），确保每次找中心边把树均分为 1/3~2/3。

pair<vector<vector<pair<int, ll>>>, int> binarify_tree(
    int n, const vector<vector<pair<int, ll>>>& g) {
  vector<vector<pair<int, ll>>> ng(2 * n + 2);
  int tot = n;
  auto add = [&](int u, int v, ll w) { ng[u].push_back({v, w}), ng[v].push_back({u, w}); };
  auto dfs = [&](auto& self, int u, int p) -> void {
    int last = u;
    for (auto [v, w] : g[u]) if (v != p) {
      int cur = ++tot;
      add(last, cur, 0), add(cur, v, w), last = cur;
      self(self, v, u);
    }
  };
  dfs(dfs, 1, 0);
  return {ng, tot};
}
