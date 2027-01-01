// @name 连续段 DP（插入法计数 DP） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5999
// @complexity Time: O(n^2) | Space: O(n)
// @indexing 1..n 依次插入 | Reset: 纯函数无全局状态
// @notes 插入法计数 DP 经典模板：dp[i][j] 表示前 i 个数构成 j 个连续段的方案数。

ll kangaroo_segments(int n, int s, int t, ll mod) {  // 洛谷 P5999 波动排列计数
  vector<ll> dp(n + 2, 0), nxt(n + 2, 0);
  dp[1] = 1;
  for (int i = 2; i <= n; ++i) {
    nxt.assign(n + 2, 0);
    for (int j = 1; j <= i; ++j) {
      if (i == s || i == t) nxt[j] = (dp[j - 1] + dp[j]) % mod;
      else {
        int ends = (i > s) + (i > t);
        nxt[j] = (dp[j - 1] * (j - ends) + dp[j + 1] * j) % mod;
      }
    }
    swap(dp, nxt);
  }
  return dp[1];
}
