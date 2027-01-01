// @name WQS 二分（带权二分与共线边界） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2619
// @complexity Time: O(log V * T_dp) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 解决“恰好选 k 个”凸优化问题；check(pen) 返回 {带罚权最优值, 取最优时的最小/最大个数}。

ll wqs_min(ll lo, ll hi, ll k, auto check) {  // check(pen) -> {min_val_with_pen, cnt}
  ll ans = 0;
  while (lo <= hi) {
    ll mid = lo + ((hi - lo) >> 1);
    auto [val, cnt] = check(mid);
    if (cnt >= k) ans = val - k * mid, lo = mid + 1;
    else hi = mid - 1;
  }
  return ans;
}
