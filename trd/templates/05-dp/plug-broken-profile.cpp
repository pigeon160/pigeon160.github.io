// @name 插头 DP / 轮廓线 DP (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1707
// @complexity Time: O(nm 2^m) | Space: O(2^m)
// @indexing 0-based 轮廓线 | Reset: 纯函数无全局状态
// @notes 骨牌覆盖（1x2 与 2x1）标准轮廓线 DP，滚动哈希表可进一步扩展到哈密顿回路插头 DP。

ll domino_tiling(int n, int m, ll mod) {  // n 行 m 列 1x2 骨牌覆盖方案数
  int full = 1 << m;
  vector<ll> dp(full, 0), nxt(full, 0);
  dp[0] = 1;
  for (int i = 0; i < n; ++i) {
    for (int j = 0; j < m; ++j) {
      nxt.assign(full, 0);
      for (int mask = 0; mask < full; ++mask) if (dp[mask]) {
        if (mask >> j & 1) nxt[mask ^ (1 << j)] = (nxt[mask ^ (1 << j)] + dp[mask]) % mod;
        else {
          nxt[mask | (1 << j)] = (nxt[mask | (1 << j)] + dp[mask]) % mod;
          if (j + 1 < m && !(mask >> (j + 1) & 1))
            nxt[mask | (1 << (j + 1))] = (nxt[mask | (1 << (j + 1))] + dp[mask]) % mod;
        }
      }
      swap(dp, nxt);
    }
  }
  return dp[0];
}
