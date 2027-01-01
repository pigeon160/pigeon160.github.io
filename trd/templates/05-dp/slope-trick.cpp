// @name Slope Trick (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4597
// @complexity Time: O(n log n) | Space: O(n)
// @indexing — | Reset: 纯函数无全局状态
// @notes 维护凸分段线性函数最小值：dp[i](x) = min_{y<=x} dp[i-1](y) + |x - a[i]|。

ll slope_trick_nondec(const vector<ll>& a) {
  priority_queue<ll> pq;
  ll ans = 0;
  for (ll x : a) {
    pq.push(x), pq.push(x);
    ans += pq.top() - x;
    pq.pop();
  }
  return ans;
}
