// @name BSGS 与 ExBSGS (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4195
// @complexity Time: O(sqrt(p)) | Space: O(sqrt(p))
// @indexing — | Reset: 纯函数无全局状态
// @notes 解 a^x === b (mod p) 最小非负整数解 x（无解返回 -1）；ExBSGS 支持 gcd(a,p)!=1。

ll bsgs(ll a, ll b, ll p) {  // gcd(a, p) == 1
  a %= p, b %= p;
  if (b == 1 || p == 1) return 0;
  ll m = (ll)sqrtl((long double)p) + 1, cur = b;
  unordered_map<ll, ll> mp;
  for (ll j = 0; j < m; ++j) mp[cur] = j, cur = cur * a % p;
  ll am = 1;
  for (ll i = 0; i < m; ++i) am = am * a % p;
  cur = am;
  for (ll i = 1; i <= m; ++i, cur = cur * am % p)
    if (mp.count(cur)) return i * m - mp[cur];
  return -1;
}
ll exbsgs(ll a, ll b, ll p) {
  a %= p, b %= p;
  if (b == 1 || p == 1) return 0;
  ll k = 0, ad = 1, g;
  while ((g = gcd(a, p)) > 1) {
    if (b % g) return -1;
    b /= g, p /= g, ++k, ad = ad * (a / g) % p;
    if (ad == b) return k;
  }
  ll x = 0, y = 0;
  auto eg = [&](auto& self, ll u, ll v, ll& cx, ll& cy) -> ll {
    if (!v) return cx = 1, cy = 0, u;
    ll d = self(self, v, u % v, cy, cx); return cy -= u / v * cx, d;
  };
  eg(eg, ad, p, x, y);
  ll inv = (x % p + p) % p;
  ll ans = bsgs(a, b * inv % p, p);
  return ans == -1 ? -1 : ans + k;
}
