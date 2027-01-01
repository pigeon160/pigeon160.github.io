// @name 回退背包（可撤销计数背包） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1450
// @complexity Time: O(V) 单次添加/撤销 | Space: O(V)
// @indexing 0..V | Reset: 构造新实例 RollbackKnapsack(V, mod)
// @notes 仅适用于无序组合计数（满足加减可逆）；add 倒序，del 正序。

struct RollbackKnapsack {
  int V;
  ll mod;
  vector<ll> dp;
  RollbackKnapsack(int V_, ll mod_) : V(V_), mod(mod_), dp(V_ + 1, 0) { dp[0] = 1; }
  void add(int w) {
    for (int j = V; j >= w; --j) {
      dp[j] += dp[j - w];
      if (dp[j] >= mod) dp[j] -= mod;
    }
  }
  void del(int w) {
    for (int j = w; j <= V; ++j) {
      dp[j] -= dp[j - w];
      if (dp[j] < 0) dp[j] += mod;
    }
  }
};
