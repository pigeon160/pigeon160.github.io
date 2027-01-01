// @name SOS DP（高维前缀和）与子集卷积 (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF165E
// @complexity Time: O(n 2^n) | Space: O(2^n)
// @indexing 0..2^n-1 | Reset: 原地变换数组 f
// @notes sos_sub 求子集和，sos_sup 求超集和；子集卷积需额外增加 popcount 维度。

void sos_sub(int n, vector<ll>& f) {
  for (int i = 0; i < n; ++i)
    for (int m = 0; m < (1 << n); ++m)
      if (m >> i & 1) f[m] += f[m ^ (1 << i)];
}
void sos_sup(int n, vector<ll>& f) {
  for (int i = 0; i < n; ++i)
    for (int m = 0; m < (1 << n); ++m)
      if (!(m >> i & 1)) f[m] += f[m | (1 << i)];
}
