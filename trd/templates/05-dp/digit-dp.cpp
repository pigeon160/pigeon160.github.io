// @name 数位 DP 通用记忆化框架 (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2602
// @complexity Time: O(len * state * 10) | Space: O(len * state)
// @indexing 十进制高位到低位 | Reset: 每次 solve(x) 内重置 memo
// @notes 仅在 !tight && !lead 时读写 memo，保证状态完全可跨上界复用。

ll digit_dp_count(ll x) {  // 示例：统计 [0, x] 中不含 4 且不含 62 的数字个数
  if (x < 0) return 0;
  string s = to_string(x);
  int m = (int)s.size();
  vector<array<ll, 2>> memo(m, {-1, -1});  // state: prev_is_6
  auto dfs = [&](auto& self, int pos, int prev6, bool tight, bool lead) -> ll {
    if (pos == m) return 1;
    if (!tight && !lead && memo[pos][prev6] != -1) return memo[pos][prev6];
    int up = tight ? (s[pos] - '0') : 9;
    ll res = 0;
    for (int d = 0; d <= up; ++d) {
      if (d == 4 || (prev6 && d == 2)) continue;
      bool nlead = lead && (d == 0);
      res += self(self, pos + 1, !nlead && d == 6, tight && (d == up), nlead);
    }
    if (!tight && !lead) memo[pos][prev6] = res;
    return res;
  };
  return dfs(dfs, 0, 0, true, true);
}
