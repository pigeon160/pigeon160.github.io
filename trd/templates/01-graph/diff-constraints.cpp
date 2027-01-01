// @name 差分约束系统 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5960
// @complexity Time: O(VE) 最坏 | Space: O(V + E)
// @indexing 1-based | Reset: 构造新实例 DiffCons(n)
// @notes x[v] - x[u] <= w 对应 add_le(u, v, w)；返回空 vector 表示无解。

struct DiffCons {
  int n;
  vector<vector<pair<int, ll>>> g;
  DiffCons(int n_) : n(n_), g(n_ + 1) {}
  void add_le(int u, int v, ll w) { g[u].push_back({v, w}); }  // x[v] - x[u] <= w
  vector<ll> solve() const {
    vector<ll> d(n + 1, 0);
    vector<int> cnt(n + 1, 0), inq(n + 1, 1);
    queue<int> q;
    for (int i = 1; i <= n; ++i) q.push(i);
    while (!q.empty()) {
      int u = q.front(); q.pop(), inq[u] = 0;
      for (auto [v, w] : g[u]) {
        if (d[u] + w < d[v]) {
          d[v] = d[u] + w, cnt[v] = cnt[u] + 1;
          if (cnt[v] >= n) return {};
          if (!inq[v]) q.push(v), inq[v] = 1;
        }
      }
    }
    return d;
  }
};
