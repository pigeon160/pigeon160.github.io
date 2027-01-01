// @name 狄利克雷前缀和 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5495
// @complexity Time: O(n log log n) | Space: O(n)
// @indexing 1-based | Reset: 原地修改数组 a[1..n]
// @notes 将狄利克雷高维前缀和看作质数维度 SOS DP，正序前缀和、倒序后缀和/差分。

void dirichlet_prefix(int n, vector<ll>& a, const vector<int>& primes) {
  for (int p : primes) {
    for (int i = 1; i * p <= n; ++i) a[i * p] += a[i];
  }
}
void dirichlet_inv_prefix(int n, vector<ll>& a, const vector<int>& primes) {
  for (int p : primes) {
    for (int i = n / p; i >= 1; --i) a[i * p] -= a[i];
  }
}
