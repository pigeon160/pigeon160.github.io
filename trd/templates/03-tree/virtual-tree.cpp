// @name 虚树（排序 + 相邻 LCA 版） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2495
// @complexity Time: O(k log k) 单次建树 | Space: O(k)
// @indexing 1-based | Reset: 纯函数返回虚树边表与根
// @notes 排序 + 相邻 LCA 法（比单调栈法更短、极难写错！）；自动包含根节点 1。

pair<vector<pair<int, int>>, vector<int>> build_virtual_tree(
    vector<int> pts, const vector<int>& dfn, auto lca) {
  auto cmp = [&](int a, int b) { return dfn[a] < dfn[b]; };
  sort(pts.begin(), pts.end(), cmp);
  pts.erase(unique(pts.begin(), pts.end()), pts.end());
  int k = (int)pts.size();
  for (int i = 1; i < k; ++i) pts.push_back(lca(pts[i - 1], pts[i]));
  sort(pts.begin(), pts.end(), cmp);
  pts.erase(unique(pts.begin(), pts.end()), pts.end());
  vector<pair<int, int>> edges;
  for (int i = 1; i < (int)pts.size(); ++i) edges.push_back({lca(pts[i - 1], pts[i]), pts[i]});
  return {edges, pts};  // pts[0] 为虚树根，edges 为 (父, 子) 边
}
