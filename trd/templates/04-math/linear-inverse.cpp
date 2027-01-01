// @name 线性求逆元 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3811
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 纯函数返回 inv[1..n]
// @notes inv_batch 可 O(n) 求任意非零数组 a[1..n] 的逆元（仅一次快速幂）。

vector<ll> linear_inv(int n, ll mod) {
  vector<ll> inv(n + 1, 1);
  for (int i = 2; i <= n; ++i) {
    inv[i] = (mod - mod / i) * inv[mod % i] % mod;
  }
  return inv;
}

vector<ll> batch_inv(int n, const vector<ll>& a, ll mod) {
  vector<ll> pre(n + 1, 1), res(n + 1);
  for (int i = 1; i <= n; ++i) pre[i] = pre[i - 1] * (a[i] % mod) % mod;
  ll sv = 1, b = mod - 2, x = pre[n];
  for (; b > 0; b >>= 1, x = x * x % mod) if (b & 1) sv = sv * x % mod;
  for (int i = n; i >= 1; --i) {
    res[i] = sv * pre[i - 1] % mod;
    sv = sv * (a[i] % mod) % mod;
  }
  return res;
}
