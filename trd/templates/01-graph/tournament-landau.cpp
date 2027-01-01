// @name 竞赛图性质与兰道定理 (01-graph)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF1268D
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 0-based 出度序列 | Reset: 纯函数无全局状态
// @notes 兰道定理：排序后前 k 项和 >= C(k, 2) 且总和 == C(n, 2) 为合法竞赛图出度序列；前 k 项取等号即为 SCC 划分点！

pair<bool, bool> landau_check(vector<int> deg) {  // {是否合法, 是否强连通}
  sort(deg.begin(), deg.end());
  int n = (int)deg.size();
  ll sum = 0;
  bool strong = true;
  for (int i = 0; i < n; ++i) {
    sum += deg[i];
    ll need = 1LL * i * (i + 1) / 2;
    if (sum < need) return {false, false};
    if (i < n - 1 && sum == need) strong = false;
  }
  return {sum == 1LL * n * (n - 1) / 2, strong};
}
