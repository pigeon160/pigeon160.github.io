// @name 拟阵交（Matroid Intersection） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4618
// @complexity Time: O(r^2 m) 典型 | Space: O(m^2)
// @indexing 0-based 元素下标 | Reset: 纯函数无全局状态
// @notes 通用拟阵交增广框架：传入两拟阵独立性判定回调 ind1(in_set, x) / ind2(in_set, x)。

vector<int> matroid_intersection(int m, auto ok1, auto ok2) {
  // ok1(in, add_idx, rem_idx) 判断 (I - rem + add) 在拟阵 1 中是否独立
  vector<char> in(m, 0);
  while (true) {
    vector<int> pre(m, -1), q;
    vector<char> target(m, 0);
    for (int i = 0; i < m; ++i) if (!in[i]) {
      if (ok1(in, i, -1)) pre[i] = -2, q.push_back(i);
      if (ok2(in, i, -1)) target[i] = 1;
    }
    int end_node = -1;
    for (size_t qi = 0; qi < q.size() && end_node == -1; ++qi) {
      int u = q[qi];
      if (target[u]) { end_node = u; break; }
      for (int v = 0; v < m; ++v) if (pre[v] == -1 && in[v] != in[u]) {
        bool ok = in[u] ? ok1(in, v, u) : ok2(in, u, v);
        if (ok) pre[v] = u, q.push_back(v);
      }
    }
    if (end_node == -1) break;
    for (int x = end_node; x >= 0; x = pre[x]) in[x] ^= 1;
  }
  vector<int> res;
  for (int i = 0; i < m; ++i) if (in[i]) res.push_back(i);
  return res;
}
