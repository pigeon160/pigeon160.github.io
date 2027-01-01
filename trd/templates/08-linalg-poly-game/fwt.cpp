// @name FWT（OR / AND / XOR 卷积） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4717
// @complexity Time: O(n 2^n) | Space: O(2^n)
// @indexing 0..2^n-1 | Reset: 原地修改数组
// @notes XOR 逆变换需乘 2 的模逆元 inv2；OR/AND 无需除法，直接加减。

void fwt_or(vector<ll>& a, bool inv, ll mod) {
  int n = (int)a.size();
  for (int len = 1; len < n; len <<= 1)
    for (int i = 0; i < n; i += len << 1)
      for (int j = 0; j < len; ++j)
        a[i + j + len] = (a[i + j + len] + (inv ? mod - a[i + j] : a[i + j])) % mod;
}
void fwt_and(vector<ll>& a, bool inv, ll mod) {
  int n = (int)a.size();
  for (int len = 1; len < n; len <<= 1)
    for (int i = 0; i < n; i += len << 1)
      for (int j = 0; j < len; ++j)
        a[i + j] = (a[i + j] + (inv ? mod - a[i + j + len] : a[i + j + len])) % mod;
}
void fwt_xor(vector<ll>& a, bool inv, ll mod) {
  int n = (int)a.size();
  ll inv2 = (mod + 1) / 2;
  for (int len = 1; len < n; len <<= 1)
    for (int i = 0; i < n; i += len << 1)
      for (int j = 0; j < len; ++j) {
        ll u = a[i + j], v = a[i + j + len];
        a[i + j] = (u + v) % mod, a[i + j + len] = (u - v + mod) % mod;
        if (inv) a[i + j] = a[i + j] * inv2 % mod, a[i + j + len] = a[i + j + len] * inv2 % mod;
      }
}
