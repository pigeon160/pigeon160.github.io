// @name 支配树（Lengauer-Tarjan） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5180
// @complexity Time: O((V + E) log V) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 DominatorTree(n)
// @notes 返回有向图每个可达点的直接支配点 idom[1..n]（源点 idom[s] = 0）。

struct DominatorTree {
  int n, cur = 0;
  vector<vector<int>> g, rg, bucket;
  vector<int> dfn, id, fa, sdom, idom, dsu, mn;
  DominatorTree(int n_)
      : n(n_), g(n_ + 1), rg(n_ + 1), bucket(n_ + 1), dfn(n_ + 1), id(n_ + 1),
        fa(n_ + 1), sdom(n_ + 1), idom(n_ + 1), dsu(n_ + 1), mn(n_ + 1) {}
  void add(int u, int v) { g[u].push_back(v), rg[v].push_back(u); }
  int find(int x) {
    if (dsu[x] == x) return x;
    int r = find(dsu[x]);
    if (sdom[mn[dsu[x]]] < sdom[mn[x]]) mn[x] = mn[dsu[x]];
    return dsu[x] = r;
  }
  vector<int> build(int s) {
    auto dfs = [&](auto& self, int u) -> void {
      dfn[u] = ++cur, id[cur] = u, sdom[cur] = mn[cur] = dsu[cur] = cur;
      for (int v : g[u]) if (!dfn[v]) self(self, v), fa[dfn[v]] = dfn[u];
    };
    dfs(dfs, s);
    for (int i = cur; i >= 2; --i) {
      int u = id[i];
      for (int v : rg[u]) if (dfn[v]) {
        find(dfn[v]);
        sdom[i] = min(sdom[i], sdom[mn[dfn[v]]]);
      }
      bucket[sdom[i]].push_back(i), dsu[i] = fa[i];
      for (int x : bucket[fa[i]]) {
        find(x);
        idom[x] = (sdom[mn[x]] < sdom[x] ? mn[x] : fa[i]);
      }
      bucket[fa[i]].clear();
    }
    vector<int> ans(n + 1, 0);
    for (int i = 2; i <= cur; ++i) {
      if (idom[i] != sdom[i]) idom[i] = idom[idom[i]];
      ans[id[i]] = id[idom[i]];
    }
    return ans;
  }
};
