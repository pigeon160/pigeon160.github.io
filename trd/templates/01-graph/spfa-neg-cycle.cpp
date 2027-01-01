// @name SPFA 判负环 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3385
// @complexity Time: O(VE) 最坏 | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 SpfaNeg(n)
// @notes src=0 时所有点 1..n 初始入队（判全图负环）；否则仅判从 src 可达的负环。

struct SpfaNeg {
  static constexpr ll INF = 4e18;
  int n;
  vector<vector<pair<int, ll>>> g;
  SpfaNeg(int n_) : n(n_), g(n_ + 1) {}
  void add(int u, int v, ll w) { g[u].push_back({v, w}); }
  bool has_neg_cycle(int src = 0) const {
    vector<ll> d(n + 1, src == 0 ? 0 : INF);
    vector<int> cnt(n + 1, 0), inq(n + 1, 0);
    queue<int> q;
    auto push = [&](int x) { if (!inq[x]) q.push(x), inq[x] = 1; };
    if (src == 0) {
      for (int i = 1; i <= n; ++i) push(i);
    } else {
      d[src] = 0, push(src);
    }
    while (!q.empty()) {
      int u = q.front(); q.pop(), inq[u] = 0;
      for (auto [v, w] : g[u]) {
        if (d[u] + w < d[v]) {
          d[v] = d[u] + w, cnt[v] = cnt[u] + 1;
          if (cnt[v] >= n) return true;
          push(v);
        }
      }
    }
    return false;
  }
};
