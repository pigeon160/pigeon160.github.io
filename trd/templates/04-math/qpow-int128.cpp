// @name 快速幂与 __int128 模乘 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1226
// @complexity Time: O(log b) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 模数超过 2e9 时乘法用 __int128 防溢出；inv(a, mod) 要求 mod 为质数。

ll qmul(ll a, ll b, ll mod) {
  return (ll)((__int128)a * b % mod);
}

ll qpow(ll a, ll b, ll mod) {
  ll res = 1 % mod;
  for (a %= mod; b > 0; b >>= 1, a = qmul(a, a, mod)) {
    if (b & 1) res = qmul(res, a, mod);
  }
  return res;
}

ll qinv(ll a, ll mod) { return qpow(a, mod - 2, mod); }
