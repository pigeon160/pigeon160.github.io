// @name 阶乘逆元与基础组合恒等式 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1255
// @complexity Time: O(n) 预处理 / O(1) 查询 | Space: O(n)
// @indexing 0..n | Reset: 构造新实例 Comb(n, mod)
// @notes mod 必须为质数且 > n；含 C(n,m)、A(n,m)、隔板法与卡特兰数。

struct Comb {
  ll mod;
  vector<ll> fac, ifac;
  Comb(int n, ll mod_) : mod(mod_), fac(n + 1, 1), ifac(n + 1, 1) {
    for (int i = 1; i <= n; ++i) fac[i] = fac[i - 1] * i % mod;
    ll x = fac[n], b = mod - 2, res = 1;
    for (; b > 0; b >>= 1, x = x * x % mod) if (b & 1) res = res * x % mod;
    ifac[n] = res;
    for (int i = n; i >= 1; --i) ifac[i - 1] = ifac[i] * i % mod;
  }
  ll C(int n, int m) const {
    return (m < 0 || m > n) ? 0 : fac[n] * ifac[m] % mod * ifac[n - m] % mod;
  }
  ll A(int n, int m) const { return (m < 0 || m > n) ? 0 : fac[n] * ifac[n - m] % mod; }
  ll catalan(int n) const { return (C(2 * n, n) - C(2 * n, n - 1) + mod) % mod; }
};
