// @name Manacher 回文半径 (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3805
// @complexity Time: O(n) | Space: O(n)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes d1[i] 为以 i 为中心的奇回文半径（含自身）；d2[i] 为以 (i-1, i) 为中心的偶回文半长。

pair<vector<int>, vector<int>> manacher(const string& s) {
  int n = (int)s.size();
  vector<int> d1(n), d2(n);
  for (int i = 0, l = 0, r = -1; i < n; ++i) {
    int k = (i > r) ? 1 : min(d1[l + r - i], r - i + 1);
    while (i - k >= 0 && i + k < n && s[i - k] == s[i + k]) ++k;
    d1[i] = k--;
    if (i + k > r) l = i - k, r = i + k;
  }
  for (int i = 0, l = 0, r = -1; i < n; ++i) {
    int k = (i > r) ? 0 : min(d2[l + r - i + 1], r - i + 1);
    while (i - k - 1 >= 0 && i + k < n && s[i - k - 1] == s[i + k]) ++k;
    d2[i] = k--;
    if (i + k > r) l = i - k - 1, r = i + k;
  }
  return {d1, d2};
}
