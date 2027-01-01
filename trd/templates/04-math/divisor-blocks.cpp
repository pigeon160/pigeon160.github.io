// @name 整除分块（数论分块） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2261
// @complexity Time: O(sqrt(n)) | Space: O(1)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 一维求 sum_{i=1..n} floor(n/i)；二维整除分块上界取 min(n, m)。

ll floor_div_sum(ll n) {
  ll ans = 0;
  for (ll l = 1, r; l <= n; l = r + 1) {
    ll q = n / l;
    r = n / q;
    ans += (r - l + 1) * q;
  }
  return ans;
}

ll floor_div_2d_sum(ll n, ll m) {
  ll ans = 0, lim = min(n, m);
  for (ll l = 1, r; l <= lim; l = r + 1) {
    r = min(n / (n / l), m / (m / l));
    ans += (r - l + 1) * (n / l) * (m / l);
  }
  return ans;
}
