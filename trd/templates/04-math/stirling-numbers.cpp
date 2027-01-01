// @name 斯特林数（一 / 二类） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5395
// @complexity Time: O(n^2) 递推表 | Space: O(n^2)
// @indexing 0..n | Reset: 纯函数返回二维表
// @notes 第一类 [n,k] 为 n 元分 k 个圆排列；第二类 {n,k} 为 n 元分 k 个非空无序组。

vector<vector<ll>> stirling1(int n, ll mod) {
  vector<vector<ll>> s(n + 1, vector<ll>(n + 1, 0));
  s[0][0] = 1;
  for (int i = 1; i <= n; ++i)
    for (int j = 1; j <= i; ++j) s[i][j] = (s[i - 1][j - 1] + (i - 1) * s[i - 1][j]) % mod;
  return s;
}
vector<vector<ll>> stirling2(int n, ll mod) {
  vector<vector<ll>> s(n + 1, vector<ll>(n + 1, 0));
  s[0][0] = 1;
  for (int i = 1; i <= n; ++i)
    for (int j = 1; j <= i; ++j) s[i][j] = (s[i - 1][j - 1] + j * s[i - 1][j]) % mod;
  return s;
}
