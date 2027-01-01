// @name Lyndon 分解（Duval 算法） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6114
// @complexity Time: O(n) | Space: O(n)
// @indexing 0-based | Reset: 纯函数返回各 Lyndon 因子子串
// @notes Duval 线性分解为唯一非增 Lyndon 因子序列 w1 >= w2 >= ... >= wk。

vector<pair<int, int>> duval(const string& s) {  // 返回半开区间 [l, r)
  int n = (int)s.size(), i = 0;
  vector<pair<int, int>> res;
  while (i < n) {
    int j = i + 1, k = i;
    while (j < n && s[k] <= s[j]) k = (s[k] < s[j]) ? i : k + 1, ++j;
    while (i <= k) res.push_back({i, i + j - k}), i += j - k;
  }
  return res;
}
