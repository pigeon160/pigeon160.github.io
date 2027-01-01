// @name 拉格朗日插值（一般点集 O(n^2) 与连续点值 O(n)） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4781
// @complexity Time: O(n^2) 一般点集 / O(n) 连续点值 | Space: O(n)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes 连续点值 x=0..n 配合前后缀积与阶乘逆元即可 O(n) 求任意位置 f(k)（如自然数幂和）。

ll lagrange_eval(const vector<ll>& x, const vector<ll>& y, ll k, ll mod) {
  auto inv = [&](ll a) { ll r = 1, b = mod - 2; for (a = (a % mod + mod) % mod; b; b >>= 1, a = a * a % mod) if (b & 1) r = r * a % mod; return r; };
  int n = (int)x.size();
  ll ans = 0;
  for (int i = 0; i < n; ++i) {
    ll num = y[i] % mod, den = 1;
    for (int j = 0; j < n; ++j) if (i != j) {
      num = num * ((k - x[j]) % mod + mod) % mod;
      den = den * ((x[i] - x[j]) % mod + mod) % mod;
    }
    ans = (ans + num * inv(den)) % mod;
  }
  return ans;
}
ll lagrange_seq(const vector<ll>& y, ll k, const vector<ll>& ifac, ll mod) {  // x = 0..n
  int n = (int)y.size() - 1;
  if (k >= 0 && k <= n) return y[k];
  vector<ll> pre(n + 2, 1), suf(n + 2, 1);
  for (int i = 0; i <= n; ++i) pre[i + 1] = pre[i] * ((k - i) % mod + mod) % mod;
  for (int i = n; i >= 0; --i) suf[i] = suf[i + 1] * ((k - i) % mod + mod) % mod;
  ll ans = 0;
  for (int i = 0; i <= n; ++i) {
    ll term = y[i] * pre[i] % mod * suf[i + 1] % mod * ifac[i] % mod * ifac[n - i] % mod;
    ans = ((n - i) & 1) ? (ans - term + mod) % mod : (ans + term) % mod;
  }
  return ans;
}
