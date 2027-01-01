// @name 期望线性性与基础概率递推 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4316
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 函数内局部构造
// @notes DAG 上期望步数/距离标准逆推：dp[u] = sum_v p(u->v) * (dp[v] + w)。

vector<double> dag_expected_cost(int n, const vector<vector<pair<int, double>>>& g, int target) {
  vector<vector<pair<int, double>>> rg(n + 1);
  vector<int> outdeg(n + 1, 0), rem(n + 1, 0);
  for (int u = 1; u <= n; ++u) {
    outdeg[u] = rem[u] = (int)g[u].size();
    for (auto [v, w] : g[u]) rg[v].push_back({u, w});
  }
  vector<double> dp(n + 1, 0.0);
  queue<int> q;
  q.push(target);
  while (!q.empty()) {
    int v = q.front(); q.pop();
    for (auto [u, w] : rg[v]) {
      dp[u] += (dp[v] + w) / outdeg[u];
      if (--rem[u] == 0) q.push(u);
    }
  }
  return dp;
}
