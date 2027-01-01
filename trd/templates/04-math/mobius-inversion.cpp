// @name 莫比乌斯反演与狄利克雷卷积 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2522
// @complexity Time: O(n) 预处理 / O(sqrt(n)) 查询 | Space: O(n)
// @indexing 1-based | Reset: 传入 mu 前缀和 pre_mu
// @notes 核心式：sum_{i=1..n} sum_{j=1..m} [gcd(i,j)==k] = sum_{d<=min(n/k,m/k)} mu(d) floor(n/kd) floor(m/kd)。

ll count_gcd_k(ll n, ll m, ll k, const vector<ll>& pre_mu) {
  n /= k, m /= k;
  ll lim = min(n, m), ans = 0;
  for (ll l = 1, r; l <= lim; l = r + 1) {
    r = min(n / (n / l), m / (m / l));
    ans += (pre_mu[r] - pre_mu[l - 1]) * (n / l) * (m / l);
  }
  return ans;
}
