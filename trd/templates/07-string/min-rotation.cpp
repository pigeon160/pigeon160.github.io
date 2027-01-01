// @name 最小表示法 (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1368
// @complexity Time: O(n) | Space: O(1)
// @indexing 0-based 返回最小循环同构起点 | Reset: 纯函数无全局状态
// @notes 将求字典序最小循环表示法的代码压到极致 10 行，字符串/整数序列通用。

int min_rotation(const string& s) {
  int n = (int)s.size(), i = 0, j = 1, k = 0;
  while (i < n && j < n && k < n) {
    char a = s[(i + k) % n], b = s[(j + k) % n];
    if (a == b) ++k;
    else {
      if (a > b) i += k + 1;
      else j += k + 1;
      if (i == j) ++j;
      k = 0;
    }
  }
  return min(i, j);
}
