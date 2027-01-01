// @name Runs 结构 (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6656
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 0-based | Reset: 纯函数返回 {l, r, period}
// @notes Runs 定理：任意长 n 字符串的本原周期极长子串（Runs）数量不超过 n！

struct Run { int l, r, p; };  // 0-based 闭区间 [l, r], 最小周期 p
vector<Run> extract_runs(int n, const vector<int>& lyndon, auto lcp, auto lcs) {
  vector<Run> runs;
  for (int i = 0; i < n; ++i) {
    int j = lyndon[i], p = j - i;
    int l = i - lcs(i - 1, j - 1), r = j + lcp(i, j) - 1;
    if (r - l + 1 >= 2 * p) runs.push_back({l, r, p});
  }
  sort(runs.begin(), runs.end(), [](const auto& a, const auto& b) {
    return tie(a.l, a.r, a.p) < tie(b.l, b.r, b.p);
  });
  runs.erase(unique(runs.begin(), runs.end(), [](const auto& a, const auto& b) {
    return a.l == b.l && a.r == b.r;
  }), runs.end());
  return runs;
}
