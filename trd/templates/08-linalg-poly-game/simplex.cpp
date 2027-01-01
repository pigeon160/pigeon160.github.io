// @name 单纯形法（Simplex） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3980
// @complexity Time: 指数最坏 / 实际极快 | Space: O(nm)
// @indexing 0-based（m 约束, n 变量） | Reset: 构造新实例 Simplex(A, b, c)
// @notes 标准型：max c^T x subject to A x <= b, x >= 0；无界返回 +INF，无解返回 -INF。

struct Simplex {
  static constexpr double EPS = 1e-8;
  int m, n;
  vector<int> N, B;
  vector<vector<double>> D;
  Simplex(const vector<vector<double>>& A, const vector<double>& b, const vector<double>& c)
      : m((int)b.size()), n((int)c.size()), N(n + 1), B(m), D(m + 2, vector<double>(n + 2, 0)) {
    for (int i = 0; i < m; ++i) for (int j = 0; j < n; ++j) D[i][j] = A[i][j];
    for (int i = 0; i < m; ++i) B[i] = n + i, D[i][n] = -1, D[i][n + 1] = b[i];
    for (int j = 0; j < n; ++j) N[j] = j, D[m][j] = -c[j];
    N[n] = -1, D[m + 1][n] = 1;
  }
  void pivot(int r, int s) {
    double inv = 1.0 / D[r][s];
    for (int i = 0; i < m + 2; ++i) if (i != r && fabs(D[i][s]) > EPS)
      for (int j = 0; j < n + 2; ++j) if (j != s) D[i][j] -= D[r][j] * D[i][s] * inv;
    for (int j = 0; j < n + 2; ++j) if (j != s) D[r][j] *= inv;
    for (int i = 0; i < m + 2; ++i) if (i != r) D[i][s] *= -inv;
    D[r][s] = inv, swap(B[r], N[s]);
  }
  bool phase(int p) {
    int x = m + (p == 1);
    while (true) {
      int s = -1;
      for (int j = 0; j <= n; ++j) {
        if (p == 2 && N[j] == -1) continue;
        if (s == -1 || D[x][j] < D[x][s] - EPS || (fabs(D[x][j] - D[x][s]) <= EPS && N[j] < N[s])) s = j;
      }
      if (D[x][s] > -EPS) return true;
      int r = -1;
      for (int i = 0; i < m; ++i) if (D[i][s] > EPS) {
        if (r == -1 || D[i][n + 1] / D[i][s] < D[r][n + 1] / D[r][s] - EPS ||
            (fabs(D[i][n + 1] / D[i][s] - D[r][n + 1] / D[r][s]) <= EPS && B[i] < B[r])) r = i;
      }
      if (r == -1) return false;
      pivot(r, s);
    }
  }
  double solve() {
    int r = 0;
    for (int i = 1; i < m; ++i) if (D[i][n + 1] < D[r][n + 1]) r = i;
    if (D[r][n + 1] < -EPS) {
      pivot(r, n);
      if (!phase(1) || D[m + 1][n + 1] < -EPS) return -1e100;
      for (int i = 0; i < m; ++i) if (B[i] == -1) {
        int s = 0;
        for (int j = 1; j <= n; ++j) if (fabs(D[i][j]) > fabs(D[i][s])) s = j;
        pivot(i, s);
      }
    }
    if (!phase(2)) return 1e100;
    return D[m][n + 1];
  }
};
