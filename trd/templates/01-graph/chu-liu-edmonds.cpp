// @name 最小树形图（朱刘算法） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4716
// @complexity Time: O(VE) | Space: O(V + E)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 有向图以 root 为根的最小树形图（无解返回 -1）；经典缩环重标权实现。

ll dmst(int n, int root, vector<tuple<int, int, ll>> edges) {
  static constexpr ll INF = 4e18;
  ll ans = 0;
  while (true) {
    vector<ll> in(n + 1, INF);
    vector<int> pre(n + 1, 0), id(n + 1, 0), vis(n + 1, 0);
    for (auto [u, v, w] : edges) if (u != v && w < in[v]) in[v] = w, pre[v] = u;
    in[root] = 0;
    for (int i = 1; i <= n; ++i) if (in[i] >= INF) return -1;
    int cnt = 0;
    for (int i = 1; i <= n; ++i) {
      ans += in[i];
      int v = i;
      while (vis[v] != i && !id[v] && v != root) vis[v] = i, v = pre[v];
      if (v != root && !id[v]) {
        ++cnt;
        for (int u = pre[v]; u != v; u = pre[u]) id[u] = cnt;
        id[v] = cnt;
      }
    }
    if (!cnt) break;
    for (int i = 1; i <= n; ++i) if (!id[i]) id[i] = ++cnt;
    vector<tuple<int, int, ll>> nxt;
    for (auto [u, v, w] : edges) {
      int nu = id[u], nv = id[v];
      if (nu != nv) nxt.push_back({nu, nv, w - in[v]});
    }
    edges = move(nxt), n = cnt, root = id[root];
  }
  return ans;
}
