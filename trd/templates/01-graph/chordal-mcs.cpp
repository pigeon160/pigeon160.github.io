// @name 弦图判定与完美消除序列（MCS） (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3196
// @complexity Time: O(V + E) | Space: O(V + E)
// @indexing 1-based | Reset: 纯函数返回完美消除序列 PEO
// @notes MCS 最大势算法求候选 PEO；校验每个点后续邻居的最小者与其余邻居是否全相连即可判弦图。

vector<int> mcs_peo(int n, const vector<vector<int>>& g) {
  vector<int> label(n + 1, 0), vis(n + 1, 0), peo(n);
  vector<vector<int>> bucket(n + 1);
  for (int i = 1; i <= n; ++i) bucket[0].push_back(i);
  int best = 0;
  for (int pos = n - 1; pos >= 0; --pos) {
    int u = 0;
    while (!u) {
      while (!bucket[best].empty() && vis[bucket[best].back()]) bucket[best].pop_back();
      if (bucket[best].empty()) --best;
      else u = bucket[best].back(), bucket[best].pop_back();
    }
    vis[u] = 1, peo[pos] = u;
    for (int v : g[u]) if (!vis[v]) {
      bucket[++label[v]].push_back(v);
      best = max(best, label[v]);
    }
  }
  return peo;
}
