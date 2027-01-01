// @name 模意义矩阵求逆 (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4783
// @complexity Time: O(n^3) | Space: O(n^2)
// @indexing 0-based | Reset: 纯函数返回逆矩阵（奇异返回空）
// @notes 增广 [A | I] 高斯-约当消元求模质数矩阵逆；不可逆时返回空 vector。

vector<vector<ll>> mat_inv_mod(vector<vector<ll>> a, ll mod) {
  int n = (int)a.size();
  auto inv = [&](ll x) {
    ll r = 1, b = mod - 2;
    for (x = (x % mod + mod) % mod; b; b >>= 1, x = x * x % mod) if (b & 1) r = r * x % mod;
    return r;
  };
  vector<vector<ll>> id(n, vector<ll>(n, 0));
  for (int i = 0; i < n; ++i) id[i][i] = 1;
  for (int i = 0; i < n; ++i) {
    int p = i;
    while (p < n && a[p][i] == 0) ++p;
    if (p == n) return {};
    swap(a[i], a[p]), swap(id[i], id[p]);
    ll iv = inv(a[i][i]);
    for (int j = 0; j < n; ++j) a[i][j] = a[i][j] * iv % mod, id[i][j] = id[i][j] * iv % mod;
    for (int r = 0; r < n; ++r) if (r != i && a[r][i]) {
      ll f = a[r][i];
      for (int j = 0; j < n; ++j) {
        a[r][j] = (a[r][j] - f * a[i][j] % mod + mod) % mod;
        id[r][j] = (id[r][j] - f * id[i][j] % mod + mod) % mod;
      }
    }
  }
  return id;
}
