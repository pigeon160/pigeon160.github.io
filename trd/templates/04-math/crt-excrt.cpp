// @name CRT 与 ExCRT (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4777
// @complexity Time: O(k log M) | Space: O(1)
// @indexing 0-based 方程组 | Reset: 纯函数无全局状态
// @notes 不要求模数两两互质；返回 {r, M} 表示通解 x === r (mod M)，无解返回 {-1, -1}。

ll egcd_c(ll a, ll b, ll& x, ll& y) {
  if (!b) return x = 1, y = 0, a;
  ll g = egcd_c(b, a % b, y, x);
  return y -= a / b * x, g;
}
pair<ll, ll> excrt(const vector<pair<ll, ll>>& eqs) {  // {余数 r, 模数 m}
  ll r1 = 0, m1 = 1;
  for (auto [r2, m2] : eqs) {
    r2 = (r2 % m2 + m2) % m2;
    ll x, y, g = egcd_c(m1, m2, x, y);
    if ((r2 - r1) % g != 0) return {-1, -1};
    ll mod = m2 / g;
    ll k = (ll)((__int128)((r2 - r1) / g % mod + mod) * ((x % mod + mod) % mod) % mod);
    r1 += m1 * k, m1 *= mod, r1 = (r1 % m1 + m1) % m1;
  }
  return {r1, m1};
}
