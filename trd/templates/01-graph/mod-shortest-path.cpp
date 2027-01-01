// @name 同余最短路（含转圈技巧） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3403
// @complexity Time: O(n * a_min) | Space: O(a_min)
// @indexing 0..m-1 余数类 | Reset: 纯函数无全局状态
// @notes 转圈技巧无需建图与优先队列，直接按 gcd(m, v) 分环做两圈松弛。

vector<ll> mod_sp_circle(ll m, const vector<ll>& vals) {  // m = min(vals)
  static constexpr ll INF = 4e18;
  vector<ll> dp(m, INF);
  dp[0] = 0;
  for (ll v : vals) {
    ll g = gcd(m, v);
    for (ll s = 0; s < g; ++s) {
      ll cur = s;
      for (ll t = 0, nxt = (s + v) % m; t < 2 * (m / g); ++t) {
        if (dp[cur] < INF) dp[nxt] = min(dp[nxt], dp[cur] + v);
        cur = nxt, nxt = (nxt + v) % m;
      }
    }
  }
  return dp;
}
