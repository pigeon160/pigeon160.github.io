// @name DSU on Tree（树上启发式合并） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF600E
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 1-based | Reset: 函数内局部构造（填入 add_node / del_node）
// @notes 统计所有子树答案的离线通杀模板：先轻后重保留重儿子贡献。

void dsu_on_tree(int n, const vector<vector<int>>& g, int root, auto add_node, auto del_node, auto record) {
  vector<int> sz(n + 1), son(n + 1), in(n + 1), out(n + 1), seq(n + 1);
  int cur = 0;
  auto dfs1 = [&](auto& self, int u, int p) -> void {
    sz[u] = 1, in[u] = ++cur, seq[cur] = u;
    for (int v : g[u]) if (v != p) {
      self(self, v, u), sz[u] += sz[v];
      if (sz[v] > sz[son[u]]) son[u] = v;
    }
    out[u] = cur;
  };
  auto dfs2 = [&](auto& self, int u, int p, bool keep) -> void {
    for (int v : g[u]) if (v != p && v != son[u]) self(self, v, u, false);
    if (son[u]) self(self, son[u], u, true);
    for (int v : g[u]) if (v != p && v != son[u]) {
      for (int i = in[v]; i <= out[v]; ++i) add_node(seq[i]);
    }
    add_node(u), record(u);
    if (!keep) for (int i = in[u]; i <= out[u]; ++i) del_node(seq[i]);
  };
  dfs1(dfs1, root, 0), dfs2(dfs2, root, 0, true);
}
