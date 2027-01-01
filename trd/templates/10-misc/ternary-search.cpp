// @name 整数与实数三分 (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3382
// @complexity Time: O(log((r-l)/eps)) | Space: O(1)
// @indexing 闭区间 [l, r] | Reset: 纯函数无全局状态
// @notes 仅适用于严格单峰函数（平台段会失效）；整数版最后暴力扫剩余 <= 5 个点最稳。

ll ternary_max_int(ll l, ll r, auto f) {
  while (r - l > 5) {
    ll m1 = l + (r - l) / 3, m2 = r - (r - l) / 3;
    if (f(m1) < f(m2)) l = m1;
    else r = m2;
  }
  ll best = l;
  for (ll i = l + 1; i <= r; ++i) if (f(i) > f(best)) best = i;
  return best;
}

double ternary_max_real(double l, double r, auto f, int iters = 100) {
  for (int i = 0; i < iters; ++i) {
    double m1 = l + (r - l) / 3.0, m2 = r - (r - l) / 3.0;
    if (f(m1) < f(m2)) l = m1;
    else r = m2;
  }
  return (l + r) * 0.5;
}
