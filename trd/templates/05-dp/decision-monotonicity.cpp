// @name 决策单调性优化（分治版 + 二分队列版） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3515
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 分治版要求决策点单调不减（适用于分层/静态代价函数 w(k, i)）；无需队列二分不易写错。

void dnc_dp(int l, int r, int optL, int optR, auto cost, vector<ll>& dp) {
  if (l > r) return;
  int mid = (l + r) >> 1, best = optL;
  ll best_val = 4e18;
  for (int k = optL; k <= min(optR, mid); ++k) {
    ll v = cost(k, mid);
    if (v < best_val) best_val = v, best = k;
  }
  dp[mid] = best_val;
  dnc_dp(l, mid - 1, optL, best, cost, dp);
  dnc_dp(mid + 1, r, best, optR, cost, dp);
}
