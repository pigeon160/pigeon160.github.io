// @name Lucas 与 ExLucas (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4720
// @complexity Time: O(p) Lucas / O(sum p^k) ExLucas | Space: O(max p^k)
// @indexing — | Reset: 纯函数无全局状态
// @notes ExLucas 适用于任意合数模数 mod（如 10^6 以内）；质数模直接调 lucas。

ll lucas(ll n, ll m, ll p, auto C_small) {
  if (m == 0) return 1;
  return C_small((int)(n % p), (int)(m % p)) * lucas(n / p, m / p, p, C_small) % p;
}
ll exlucas(ll n, ll m, ll mod) {
  auto qpow_l = [&](ll a, ll b, ll M) {
    ll r = 1; for (a %= M; b; b >>= 1, a = a * a % M) if (b & 1) r = r * a % M; return r;
  };
  auto inv_l = [&](ll a, ll M) {
    ll x = 0, y = 0;
    auto eg = [&](auto& self, ll u, ll v, ll& cx, ll& cy) -> ll {
      if (!v) return cx = 1, cy = 0, u;
      ll d = self(self, v, u % v, cy, cx); return cy -= u / v * cx, d;
    };
    eg(eg, a, M, x, y);
    return (x % M + M) % M;
  };
  auto fac_pk = [&](auto& self, ll x, ll p, ll pk) -> ll {
    if (!x) return 1;
    ll ans = 1;
    for (ll i = 1; i <= pk; ++i) if (i % p) ans = ans * i % pk;
    ans = qpow_l(ans, x / pk, pk);
    for (ll i = 1; i <= x % pk; ++i) if (i % p) ans = ans * i % pk;
    return ans * self(self, x / p, p, pk) % pk;
  };
  auto C_pk = [&](ll N, ll M, ll p, ll pk) -> ll {
    ll a = fac_pk(fac_pk, N, p, pk), b = fac_pk(fac_pk, M, p, pk), c = fac_pk(fac_pk, N - M, p, pk);
    ll k = 0;
    for (ll x = N; x; x /= p) k += x / p;
    for (ll x = M; x; x /= p) k -= x / p;
    for (ll x = N - M; x; x /= p) k -= x / p;
    return a * inv_l(b, pk) % pk * inv_l(c, pk) % pk * qpow_l(p, k, pk) % pk;
  };
  ll ans = 0, rem = mod;
  for (ll p = 2; p * p <= rem; ++p) if (rem % p == 0) {
    ll pk = 1; while (rem % p == 0) rem /= p, pk *= p;
    ll r = C_pk(n, m, p, pk);
    ans = (ans + r * (mod / pk) % mod * inv_l(mod / pk, pk)) % mod;
  }
  if (rem > 1) {
    ll r = C_pk(n, m, rem, rem);
    ans = (ans + r * (mod / rem) % mod * inv_l(mod / rem, rem)) % mod;
  }
  return ans;
}
