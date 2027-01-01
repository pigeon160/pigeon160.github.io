// @name 最小割树（Gomory-Hu Tree） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4897
// @complexity Time: O(V * T_maxflow) | Space: O(V + E)
// @indexing 1-based | Reset: 纯函数返回最小割树边表
// @notes 任意两点间无向图最小割 = 最小割树路径上的最小边权；每次传入 Dinic 重建器。

vector<tuple<int, int, ll>> gomory_hu(int n, auto min_cut) {
  // min_cut(s, t) -> {cut_val, in_s_side[1..n]}
  vector<int> par(n + 1, 1);
  vector<tuple<int, int, ll>> edges;
  for (int i = 2; i <= n; ++i) {
    int p = par[i];
    auto [val, side] = min_cut(i, p);
    edges.push_back({i, p, val});
    for (int j = i + 1; j <= n; ++j) if (par[j] == p && side[j]) par[j] = i;
  }
  return edges;
}
