// @name 启发式搜索（A* / IDA*） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1379
// @complexity Time: 依赖估价函数 h() | Space: O(depth) IDA*
// @indexing — | Reset: 纯函数无全局状态
// @notes IDA* 迭代加深 + 可采纳估价（g + h <= limit），空间极小且首个找到的解必最优。

template <class State>
int ida_star(const State& start, auto is_goal, auto h_est, auto expand, int max_lim = 30) {
  auto dfs = [&](auto& self, const State& s, int g, int lim, int prev_op) -> bool {
    if (is_goal(s)) return true;
    if (g + h_est(s) > lim) return false;
    for (auto [nxt, op] : expand(s, prev_op)) {
      if (self(self, nxt, g + 1, lim, op)) return true;
    }
    return false;
  };
  for (int lim = h_est(start); lim <= max_lim; ++lim) {
    if (dfs(dfs, start, 0, lim, -1)) return lim;
  }
  return -1;
}
