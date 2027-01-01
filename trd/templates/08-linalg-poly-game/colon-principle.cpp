// @name 树上删边博弈（Colon Principle） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4069
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 克朗原理（Green Hackenbush）：树的根结点 SG 值 = 所有子树 (SG[v] + 1) 的异或和。

int tree_edge_cut_sg(int n, const vector<vector<int>>& g, int root = 1) {
  auto dfs = [&](auto& self, int u, int p) -> int {
    int sg = 0;
    for (int v : g[u]) if (v != p) sg ^= (self(self, v, u) + 1);
    return sg;
  };
  return (void)n, dfs(dfs, root, 0);  // 返回 > 0 先手必胜
}
