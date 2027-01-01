// @name ExGCD 扩展欧几里得 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1082
// @complexity Time: O(log min(a, b)) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 解 ax + by = gcd(a, b)；inv_exgcd 返回 -1 表示 gcd(a, m) != 1 无逆元。

ll exgcd(ll a, ll b, ll& x, ll& y) {
  if (!b) return x = 1, y = 0, a;
  ll g = exgcd(b, a % b, y, x);
  y -= a / b * x;
  return g;
}

ll inv_exgcd(ll a, ll mod) {
  ll x, y;
  if (exgcd(a, mod, x, y) != 1) return -1;
  return (x % mod + mod) % mod;
}
