// @name Stern-Brocot 树与连分数 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF1043G
// @complexity Time: O(log M) 最简分数二分 | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 在分母 <= lim 的所有最简正分数中找满足 predicate(num, den) 的最优逼近分数。

pair<ll, ll> sb_approx(ll lim, auto le) {  // 返回分母 <= lim 满足 le(p, q) 的最大分数 p/q
  ll a = 0, b = 1, c = 1, d = 0;
  while (true) {
    ll p = a + c, q = b + d;
    if (q > lim) break;
    if (le(p, q)) {
      ll k = 1;
      while (q + k * d <= lim && le(p + k * c, q + k * d)) k <<= 1;
      for (k >>= 1; k; k >>= 1) if (b + (k) * d <= lim && le(a + k * c, b + k * d)) a += k * c, b += k * d;
    } else {
      ll k = 1;
      while (q + k * b <= lim && !le(p + k * a, q + k * b)) k <<= 1;
      for (k >>= 1; k; k >>= 1) if (d + k * b <= lim && !le(c + k * a, d + k * b)) c += k * a, d += k * b;
    }
  }
  return {a, b};
}
