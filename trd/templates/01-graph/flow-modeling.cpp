// @name 网络流经典建图模型速查（最小割 / 最大权闭合 / 拆点 / 二分图覆盖与独立集） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2762
// @complexity Time: 依赖所选 Dinic | Space: O(V + E)
// @indexing 1-based | Reset: 按需重建图
// @notes 最大权闭合子图 = 正权和 - 最小割；二分图最大独立集 = n - 最大匹配。

struct FlowModel {
  // 正权点: S -> u (val); 负权点: u -> T (-val); 依赖 u->v: u -> v (INF)
  // 最大权闭合子图答案 = sum_pos - max_flow(S, T)
  static void add_closure_dep(auto& g, int u, int v, ll inf = 4e18) { g.add(u, v, inf); }
  // 拆点限流：in = u, out = u + n
  static void add_vertex_cap(auto& g, int u, int n, ll cap) { g.add(u, u + n, cap); }
  // 二分图：最小点覆盖 = 最大匹配；最大独立集 = n - 最大匹配；DAG 最小路径覆盖 = n - 最大匹配
  // 项目选择（选 a 且选 b 得收益 w）：S -> x (w), x -> a (INF), x -> b (INF)
};
