// @name 圆方树 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4630
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based（圆点 1..n，方点 n+1..tot） | Reset: 构造新实例 BlockCutTree(n)
// @notes 将每个点双建一个方点并连向点双内所有圆点，原图任意两点必经点即新树路径上的圆点。

struct BlockCutTree {
  int n, tot, cur = 0;
  vector<vector<int>> g, bct;
  vector<int> dfn, low, stk;
  BlockCutTree(int n_) : n(n_), tot(n_), g(n_ + 1), bct(2 * n_ + 1), dfn(n_ + 1, 0), low(n_ + 1) {}
  void add(int u, int v) { if (u != v) g[u].push_back(v), g[v].push_back(u); }
  void dfs(int u) {
    dfn[u] = low[u] = ++cur, stk.push_back(u);
    for (int v : g[u]) {
      if (!dfn[v]) {
        dfs(v), low[u] = min(low[u], low[v]);
        if (low[v] >= dfn[u]) {
          int sq = ++tot, x;
          bct[sq].push_back(u), bct[u].push_back(sq);
          do { x = stk.back(), stk.pop_back(), bct[sq].push_back(x), bct[x].push_back(sq); } while (x != v);
        }
      } else {
        low[u] = min(low[u], dfn[v]);
      }
    }
  }
  void build() { for (int i = 1; i <= n; ++i) if (!dfn[i]) stk.clear(), dfs(i); }
};
