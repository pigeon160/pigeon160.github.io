// @name 扩展 KMP（Z 函数） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5410
// @complexity Time: O(n) | Space: O(n)
// @indexing 0-based（z[0] = n） | Reset: 纯函数无全局状态
// @notes z[i] 为 s 与后缀 s[i..n-1] 的最长公共前缀 LCP；匹配模式串可拼 pat + "#" + text。

vector<int> z_func(const string& s) {
  int n = (int)s.size();
  vector<int> z(n, 0);
  z[0] = n;
  for (int i = 1, l = 0, r = 0; i < n; ++i) {
    if (i <= r) z[i] = min(r - i + 1, z[i - l]);
    while (i + z[i] < n && s[z[i]] == s[i + z[i]]) ++z[i];
    if (i + z[i] - 1 > r) l = i, r = i + z[i] - 1;
  }
  return z;
}
