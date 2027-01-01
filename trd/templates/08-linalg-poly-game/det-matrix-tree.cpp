// @name 任意模数行列式（辗转相除消元）与 Matrix-Tree 矩阵树定理 (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P7112
// @complexity Time: O(n^3 + n^2 log mod) | Space: O(n^2)
// @indexing 0-based 方阵 | Reset: 纯函数无全局状态
// @notes 任意模数（无需质数！）辗转相除消元求行列式；Matrix-Tree 删去任意一行一列后调用即可。

ll det_mod(vector<vector<ll>> a, ll mod) {
  int n = (int)a.size();
  ll res = 1;
  for (int i = 0; i < n; ++i)
    for (int j = 0; j < n; ++j) a[i][j] = (a[i][j] % mod + mod) % mod;
  for (int i = 0; i < n; ++i) {
    for (int j = i + 1; j < n; ++j) {
      while (a[j][i]) {
        ll t = a[i][i] / a[j][i];
        if (t) for (int k = i; k < n; ++k) a[i][k] = (a[i][k] - t * a[j][k] % mod + mod) % mod;
        swap(a[i], a[j]), res = (mod - res) % mod;
      }
    }
    res = res * a[i][i] % mod;
    if (!res) return 0;
  }
  return res;
}
