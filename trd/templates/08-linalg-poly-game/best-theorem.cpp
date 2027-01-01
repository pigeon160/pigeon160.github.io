// @name BEST 定理（有向欧拉回路计数） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5807
// @complexity Time: O(n^3) | Space: O(n^2)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes BEST 定理：有向欧拉图不同欧拉回路数 = T_root * prod_{v} (deg(v) - 1)!，T_root 为内向生成树数。

ll best_theorem(int n, const vector<int>& deg, ll tree_cnt, const vector<ll>& fac, ll mod) {
  // 调用前需保证图强连通且每点入度 == 出度 == deg[i]
  ll ans = tree_cnt % mod;
  for (int i = 0; i < n; ++i) if (deg[i] > 0) ans = ans * fac[deg[i] - 1] % mod;
  return ans;
}
