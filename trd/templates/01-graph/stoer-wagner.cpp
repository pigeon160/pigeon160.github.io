// @name 全局最小割（Stoer-Wagner） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5632
// @complexity Time: O(n^3) | Space: O(n^2)
// @indexing 0-based 邻接矩阵 | Reset: 传入 n × n 邻接矩阵 mat
// @notes 无向正权图全局最小割（不指定源汇）；若不连通返回 0。

ll stoer_wagner(vector<vector<ll>> mat) {
  int n = (int)mat.size();
  ll best = 4e18;
  vector<int> co(n, 1);
  for (int ph = 1; ph < n; ++ph) {
    vector<ll> w = mat[0];
    size_t s = 0, t = 0;
    for (int it = 0; it < n - ph; ++it) {
      w[t] = -1, s = t;
      t = max_element(w.begin(), w.end()) - w.begin();
      for (int i = 0; i < n; ++i) w[i] += mat[t][i];
    }
    best = min(best, w[t] - mat[t][t]);
    co[s] += co[t];
    for (int i = 0; i < n; ++i) mat[s][i] += mat[t][i], mat[i][s] = mat[s][i];
    mat[0][t] = -4e18;
  }
  return best;
}
