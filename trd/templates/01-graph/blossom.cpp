// @name 一般图最大匹配（带花树 Blossom） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6113
// @complexity Time: O(V^3) | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 Blossom(n)
// @notes 一般无向图最大匹配（Edmonds 带花树算法），支持含奇环的非二分图。

struct Blossom {
  int n, timer = 0;
  vector<vector<int>> g;
  vector<int> match, p, base, vis, used;
  queue<int> q;
  Blossom(int n_) : n(n_), g(n_ + 1), match(n_ + 1, 0), p(n_ + 1), base(n_ + 1), vis(n_ + 1, 0), used(n_ + 1) {}
  void add(int u, int v) { g[u].push_back(v), g[v].push_back(u); }
  int lca(int u, int v) {
    ++timer;
    while (true) {
      if (u) { u = base[u]; if (used[u] == timer) return u; used[u] = timer; u = p[match[u]]; }
      swap(u, v);
    }
  }
  void shrink(int u, int v, int b) {
    while (base[u] != b) {
      p[u] = v, v = match[u];
      if (vis[v] == 2) vis[v] = 1, q.push(v);
      base[u] = base[v] = b, u = p[v];
    }
  }
  bool bfs(int s) {
    iota(base.begin(), base.end(), 0), p.assign(n + 1, 0), vis.assign(n + 1, 0);
    while (!q.empty()) q.pop();
    q.push(s), vis[s] = 1;
    while (!q.empty()) {
      int u = q.front(); q.pop();
      for (int v : g[u]) {
        if (base[u] == base[v] || match[u] == v) continue;
        if (v == s || (match[v] && p[match[v]])) {
          int b = lca(u, v);
          shrink(u, v, b), shrink(v, u, b);
        } else if (!p[v]) {
          p[v] = u;
          if (!match[v]) {
            for (int x = v, y, nxt; x; x = nxt) y = p[x], nxt = match[y], match[x] = y, match[y] = x;
            return true;
          }
          vis[match[v]] = 1, vis[v] = 2, q.push(match[v]);
        }
      }
    }
    return false;
  }
  int solve() {
    int ans = 0;
    for (int i = 1; i <= n; ++i) if (!match[i]) ans += bfs(i);
    return ans;
  }
};
