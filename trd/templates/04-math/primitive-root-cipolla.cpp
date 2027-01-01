// @name 原根与二次剩余（Cipolla） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5491
// @complexity Time: O(log p) Cipolla / O(sqrt(p)) 原根 | Space: O(log p)
// @indexing — | Reset: 纯函数无全局状态
// @notes Cipolla 要求 p 为奇质数，无解返回 -1，有解返回较小根 x（另一根为 p - x）。

ll cipolla(ll n, ll p) {  // 解 x^2 === n (mod p), p 为奇质数
  n %= p;
  if (!n) return 0;
  auto qp = [&](ll a, ll b) { ll r = 1; for (a %= p; b; b >>= 1, a = a * a % p) if (b & 1) r = r * a % p; return r; };
  if (qp(n, (p - 1) / 2) != 1) return -1;
  ll a = 0, w = 0;
  while (true) {
    w = (a * a % p - n + p) % p;
    if (qp(w, (p - 1) / 2) == p - 1) break;
    ++a;
  }
  auto mul = [&](pair<ll, ll> x, pair<ll, ll> y) {
    return pair<ll, ll>{(x.first * y.first + x.second * y.second % p * w) % p,
                        (x.first * y.second + x.second * y.first) % p};
  };
  pair<ll, ll> res = {1, 0}, base = {a, 1};
  for (ll e = (p + 1) / 2; e; e >>= 1, base = mul(base, base)) if (e & 1) res = mul(res, base);
  return min(res.first, p - res.first);
}
