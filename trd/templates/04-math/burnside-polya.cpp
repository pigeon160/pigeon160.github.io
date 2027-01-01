// @name Burnside 引理与 Pólya 定理 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4980
// @complexity Time: O(sqrt(n) log n) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes n 珠 m 色仅旋转等价的项链计数：ans = (1/n) * sum_{d|n} phi(n/d) * m^d。

ll necklace_rotate(ll n, ll m, ll mod) {
  auto qp = [&](ll a, ll b) { ll r = 1; for (a %= mod; b; b >>= 1, a = a * a % mod) if (b & 1) r = r * a % mod; return r; };
  auto phi = [&](ll x) {
    ll r = x;
    for (ll i = 2; i * i <= x; ++i) if (x % i == 0) { r -= r / i; while (x % i == 0) x /= i; }
    return x > 1 ? r - r / x : r;
  };
  ll ans = 0;
  for (ll d = 1; d * d <= n; ++d) if (n % d == 0) {
    ans = (ans + phi(n / d) % mod * qp(m, d)) % mod;
    if (d * d != n) ans = (ans + phi(d) % mod * qp(m, n / d)) % mod;
  }
  return ans * qp(n, mod - 2) % mod;
}
