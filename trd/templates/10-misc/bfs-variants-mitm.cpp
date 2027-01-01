// @name 0-1 BFS / 双向 BFS / 折半搜索（Meet-in-the-Middle） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4554
// @complexity Time: O(V + E) 0-1 BFS / O(2^(n/2)) MITM | Space: O(V) / O(2^(n/2))
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 0-1 BFS 边权 0 放队首、边权 1 放队尾，严格线性替代 Dijkstra。

vector<int> bfs01(int n, const vector<vector<pair<int, int>>>& g, int s) {
  vector<int> d(n + 1, 1e9);
  deque<int> q;
  d[s] = 0, q.push_back(s);
  while (!q.empty()) {
    int u = q.front(); q.pop_front();
    for (auto [v, w] : g[u]) if (d[u] + w < d[v]) {
      d[v] = d[u] + w;
      w == 0 ? q.push_front(v) : q.push_back(v);
    }
  }
  return d;
}

vector<ll> subset_sums(const vector<ll>& a, int l, int r) {  // [l, r)
  vector<ll> res = {0};
  for (int i = l; i < r; ++i) {
    int sz = (int)res.size();
    for (int j = 0; j < sz; ++j) res.push_back(res[j] + a[i]);
  }
  sort(res.begin(), res.end());
  return res;
}
