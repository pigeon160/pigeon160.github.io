// @name 扩展欧拉定理（降幂公式） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5091
// @complexity Time: O(|s| + sqrt(m) + log m) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes b >= phi(m) 时 a^b === a^(b % phi(m) + phi(m)) (mod m)，无需 gcd(a,m)=1。

ll get_phi(ll m) {
  ll res = m;
  for (ll i = 2; i * i <= m; ++i) {
    if (m % i == 0) {
      res -= res / i;
      while (m % i == 0) m /= i;
    }
  }
  return m > 1 ? res - res / m : res;
}

ll ex_euler_pow(ll a, const string& b_str, ll mod) {
  ll phi = get_phi(mod), b = 0;
  bool big = false;
  for (char c : b_str) {
    b = b * 10 + (c - '0');
    if (b >= phi) b %= phi, big = true;
  }
  if (big) b += phi;
  ll res = 1 % mod;
  for (a %= mod; b > 0; b >>= 1, a = (ll)((__int128)a * a % mod)) {
    if (b & 1) res = (ll)((__int128)res * a % mod);
  }
  return res;
}
