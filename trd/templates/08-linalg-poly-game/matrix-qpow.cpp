// @name 矩阵快速幂（及广义矩阵乘） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3390
// @complexity Time: O(n^3 log k) | Space: O(n^2)
// @indexing 1-based（1..n） | Reset: 构造新实例 Mat(n, mod)
// @notes 广义矩阵乘（min, +）只需把 += 与 * 替换为 min 与 +，单位阵对角 0 其余 INF。

struct Mat {
  int n;
  ll mod;
  vector<vector<ll>> a;
  Mat(int n_, ll mod_, ll diag = 0) : n(n_), mod(mod_), a(n_ + 1, vector<ll>(n_ + 1, 0)) {
    for (int i = 1; i <= n; ++i) a[i][i] = diag % mod;
  }
  Mat mul(const Mat& o) const {
    Mat c(n, mod);
    for (int i = 1; i <= n; ++i) {
      for (int k = 1; k <= n; ++k) {
        if (!a[i][k]) continue;
        for (int j = 1; j <= n; ++j) c.a[i][j] = (c.a[i][j] + a[i][k] * o.a[k][j]) % mod;
      }
    }
    return c;
  }
  Mat pow(ll e) const {
    Mat res(n, mod, 1), base = *this;
    for (; e > 0; e >>= 1, base = base.mul(base)) if (e & 1) res = res.mul(base);
    return res;
  }
};
