// @name DP 套 DP（内层 DFA 状态压缩框架） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4590
// @complexity Time: O(n * S * |Sigma|) | Space: O(S)
// @indexing 0-based DFA 状态 | Reset: 纯函数无全局状态
// @notes 内层将 LCS/匹配 DP 差分数组压缩为二进制掩码，外层对 DFA 状态做转移计数 DP。

vector<ll> dp_on_dfa(int len, int num_states, const vector<vector<int>>& trans, int init_state, ll mod) {
  vector<ll> dp(num_states, 0), nxt(num_states, 0);
  dp[init_state] = 1;
  for (int i = 0; i < len; ++i) {
    nxt.assign(num_states, 0);
    for (int s = 0; s < num_states; ++s) if (dp[s]) {
      for (int ns : trans[s]) nxt[ns] = (nxt[ns] + dp[s]) % mod;
    }
    swap(dp, nxt);
  }
  return dp;
}
