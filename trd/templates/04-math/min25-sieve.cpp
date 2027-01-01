// @name Min_25 筛 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5325
// @complexity Time: O(n^(3/4) / log n) | Space: O(sqrt(n))
// @indexing 1-based 质数表 | Reset: 纯函数无全局状态
// @notes 亚线性质数计数 π(n)（Lucy_Hedgehog / Min_25 第一阶段核心 DP），n=10^11 秒出。

ll prime_count(ll n) {  // Min_25 第一阶段：亚线性计算 <= n 的质数个数
  ll r = (ll)sqrtl((long double)n);
  vector<ll> w;
  for (ll l = 1, nxt; l <= n; l = nxt + 1) w.push_back(n / l), nxt = n / (n / l);
  int m = (int)w.size();
  vector<ll> g(m);
  vector<int> id1(r + 1), id2(r + 1);
  auto idx = [&](ll x) { return x <= r ? id1[x] : id2[n / x]; };
  for (int i = 0; i < m; ++i) {
    g[i] = w[i] - 1;
    if (w[i] <= r) id1[w[i]] = i;
    else id2[n / w[i]] = i;
  }
  vector<char> np(r + 1, 0);
  ll pcnt = 0;
  for (ll p = 2; p <= r; ++p) if (!np[p]) {
    for (ll j = p * p; j <= r; j += p) np[j] = 1;
    for (int i = 0; i < m && w[i] >= p * p; ++i) g[i] -= g[idx(w[i] / p)] - pcnt;
    ++pcnt;
  }
  return g[0];
}
