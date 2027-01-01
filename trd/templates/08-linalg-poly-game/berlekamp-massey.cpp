// @name Berlekamp-Massey（最短线性递推） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5487
// @complexity Time: O(n^2) | Space: O(n)
// @indexing 0-based | Reset: 纯函数返回最短线性递推系数 c
// @notes 返回满足 s[i] = sum_{j=0..L-1} c[j] * s[i-1-j] (mod p) 的最短递推式（p 为质数）。

vector<ll> berlekamp_massey(const vector<ll>& s, ll mod) {
  auto inv = [&](ll a) {
    ll r = 1, b = mod - 2;
    for (a = (a % mod + mod) % mod; b; b >>= 1, a = a * a % mod) if (b & 1) r = r * a % mod;
    return r;
  };
  vector<ll> C = {1}, B = {1};
  ll b = 1; int m = 1;
  for (int n = 0; n < (int)s.size(); ++n) {
    ll d = 0;
    for (int i = 0; i < (int)C.size(); ++i) d = (d + C[i] * s[n - i]) % mod;
    if (!d) { ++m; continue; }
    auto T = C;
    ll coef = d * inv(b) % mod;
    if (C.size() < B.size() + m) C.resize(B.size() + m, 0);
    for (size_t i = 0; i < B.size(); ++i) C[i + m] = (C[i + m] - coef * B[i] % mod + mod) % mod;
    if ((int)T.size() <= (int)B.size() + m - 1) B = move(T), b = d, m = 1;
    else ++m;
  }
  vector<ll> res;
  for (size_t i = 1; i < C.size(); ++i) res.push_back((mod - C[i]) % mod);
  return res;
}
