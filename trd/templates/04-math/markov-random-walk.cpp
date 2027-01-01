// @name 马尔可夫链与随机游走 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3232
// @complexity Time: O(n^3) | Space: O(n^2)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 有环图随机游走期望：按 E[u] - sum p(u->v) E[v] = w[u] 列方程后直接高斯消元求解。

vector<double> markov_solve(int n, vector<vector<double>> a) {
  for (int i = 1; i <= n; ++i) {
    int p = i;
    for (int j = i + 1; j <= n; ++j) if (fabs(a[j][i]) > fabs(a[p][i])) p = j;
    swap(a[i], a[p]);
    double inv = 1.0 / a[i][i];
    for (int j = i; j <= n + 1; ++j) a[i][j] *= inv;
    for (int k = 1; k <= n; ++k) if (k != i) {
      double f = a[k][i];
      for (int j = i; j <= n + 1; ++j) a[k][j] -= f * a[i][j];
    }
  }
  vector<double> x(n + 1);
  for (int i = 1; i <= n; ++i) x[i] = a[i][n + 1];
  return x;
}
