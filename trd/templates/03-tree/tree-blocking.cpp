// @name 树分块（王室联邦法） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2325
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 纯函数返回 {块号 bel, 省会 caps}
// @notes 王室联邦树分块：保证每块大小在 [B, 3B] 且每块连向省会后内部连通。

pair<vector<int>, vector<int>> royal_tree_block(int n, const vector<vector<int>>& g, int B) {
  vector<int> bel(n + 1, 0), caps = {0}, stk;
  auto dfs = [&](auto& self, int u, int p) -> void {
    size_t bot = stk.size();
    for (int v : g[u]) if (v != p) {
      self(self, v, u);
      if ((int)(stk.size() - bot) >= B) {
        caps.push_back(u);
        int id = (int)caps.size() - 1;
        while (stk.size() > bot) bel[stk.back()] = id, stk.pop_back();
      }
    }
    stk.push_back(u);
  };
  dfs(dfs, 1, 0);
  int last = max(1, (int)caps.size() - 1);
  if (caps.size() == 1) caps.push_back(1);
  while (!stk.empty()) bel[stk.back()] = last, stk.pop_back();
  return {bel, caps};
}
