// @name 二分图匹配（匈牙利算法） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3386
// @complexity Time: O(VE) | Space: O(V + E)
// @indexing 1-based（左 1..nl，右 1..nr） | Reset: 构造新实例 Hungarian(nl, nr)
// @notes 使用时间戳 vis 替代每轮清零数组，常数极大优于 memset。

struct Hungarian {
  int nl, nr, timer = 0;
  vector<vector<int>> g;
  vector<int> match, vis;
  Hungarian(int nl_, int nr_) : nl(nl_), nr(nr_), g(nl_ + 1), match(nr_ + 1, 0), vis(nr_ + 1, 0) {}
  void add(int u, int v) { g[u].push_back(v); }
  bool dfs(int u) {
    for (int v : g[u]) {
      if (vis[v] == timer) continue;
      vis[v] = timer;
      if (!match[v] || dfs(match[v])) { match[v] = u; return true; }
    }
    return false;
  }
  int solve() {
    int ans = 0;
    for (int i = 1; i <= nl; ++i) ++timer, ans += dfs(i);
    return ans;
  }
};
