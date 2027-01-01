// @name KMP 与失配树（Border 性质） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3375
// @complexity Time: O(n + m) | Space: O(n)
// @indexing 1-based（pi[1..n]） | Reset: 纯函数无全局状态
// @notes 最小周期 p = n - pi[n]（整周期需满足 n % p == 0）；失配树父边为 i -> pi[i]。

vector<int> prefix_fn(const string& s) {
  int n = (int)s.size();
  vector<int> pi(n + 1, 0);
  for (int i = 2, j = 0; i <= n; ++i) {
    while (j > 0 && s[i - 1] != s[j]) j = pi[j];
    if (s[i - 1] == s[j]) ++j;
    pi[i] = j;
  }
  return pi;
}

vector<int> kmp_match(const string& text, const string& pat) {
  auto pi = prefix_fn(pat);
  int m = (int)pat.size();
  vector<int> pos;
  for (int i = 1, j = 0; i <= (int)text.size(); ++i) {
    while (j > 0 && text[i - 1] != pat[j]) j = pi[j];
    if (text[i - 1] == pat[j]) ++j;
    if (j == m) pos.push_back(i - m + 1), j = pi[j];
  }
  return pos;
}
