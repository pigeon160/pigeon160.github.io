// @name 高斯消元（实数 / 模意义 / bitset 异或消元） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3389
// @complexity Time: O(n^3) 实数 / O(n^3 / w) 异或 | Space: O(n^2)
// @indexing 0-based 增广矩阵 [0..n-1][0..m] | Reset: 纯函数无全局状态
// @notes 返回 -1 无解，0 唯一解，1 无穷解；实数版选主元最大行防精度炸裂。

int gauss_double(vector<vector<double>> a, vector<double>& ans) {
  static constexpr double EPS = 1e-9;
  int n = (int)a.size(), m = (int)a[0].size() - 1;
  vector<int> where(m, -1);
  for (int col = 0, row = 0; col < m && row < n; ++col) {
    int sel = row;
    for (int i = row; i < n; ++i) if (fabs(a[i][col]) > fabs(a[sel][col])) sel = i;
    if (fabs(a[sel][col]) < EPS) continue;
    swap(a[sel], a[row]), where[col] = row;
    for (int i = 0; i < n; ++i) if (i != row) {
      double c = a[i][col] / a[row][col];
      for (int j = col; j <= m; ++j) a[i][j] -= a[row][j] * c;
    }
    ++row;
  }
  ans.assign(m, 0);
  for (int i = 0; i < m; ++i) if (where[i] != -1) ans[i] = a[where[i]][m] / a[where[i]][i];
  for (int i = 0; i < n; ++i) {
    double sum = 0;
    for (int j = 0; j < m; ++j) sum += ans[j] * a[i][j];
    if (fabs(sum - a[i][m]) > EPS) return -1;
  }
  for (int i = 0; i < m; ++i) if (where[i] == -1) return 1;
  return 0;
}
