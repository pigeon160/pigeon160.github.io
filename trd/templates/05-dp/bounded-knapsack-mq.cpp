// @name 多重背包单调队列优化 (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1776
// @complexity Time: O(n * V) | Space: O(V)
// @indexing 0..V | Reset: 函数内局部构造
// @notes 按容量模重量 w 的余数 r 分组，每组用单调队列维护带偏移的最优前驱。

ll bounded_knapsack(int V, const vector<tuple<int, ll, int>>& items) {
  vector<ll> dp(V + 1, 0), pre;
  for (auto [w, v, cnt] : items) {
    pre = dp;
    for (int r = 0; r < w && r <= V; ++r) {
      deque<int> q;
      for (int j = r; j <= V; j += w) {
        while (!q.empty() && q.front() < j - cnt * w) q.pop_front();
        while (!q.empty() && pre[q.back()] + (j - q.back()) / w * v <= pre[j]) q.pop_back();
        q.push_back(j);
        dp[j] = pre[q.front()] + (j - q.front()) / w * v;
      }
    }
  }
  return dp[V];
}
