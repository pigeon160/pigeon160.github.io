// @name 数据结构优化 DP（线段树 / BIT / 单调队列） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1417
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 1-based | Reset: 局部 BIT 构造
// @notes 经典范例：使用前缀最大值树状数组将 O(n^2) LIS 优化至 O(n log n)。

ll lis_weighted(int n, const vector<int>& a, const vector<ll>& w) {  // a[1..n] 已离散化到 1..n
  vector<ll> bit(n + 1, 0);
  auto upd = [&](int i, ll v) { for (; i <= n; i += i & -i) bit[i] = max(bit[i], v); };
  auto qry = [&](int i) { ll r = 0; for (; i > 0; i -= i & -i) r = max(r, bit[i]); return r; };
  ll ans = 0;
  for (int i = 1; i <= n; ++i) {
    ll dp = qry(a[i] - 1) + w[i];
    upd(a[i], dp), ans = max(ans, dp);
  }
  return ans;
}
