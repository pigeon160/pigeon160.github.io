// @name 类欧几里得算法（Floor Sum） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5170
// @complexity Time: O(log m) | Space: O(1)
// @indexing 0 <= i < n | Reset: 纯函数无全局状态
// @notes 求 sum_{i=0..n-1} floor((a*i + b) / m)；迭代版类似欧几里得永不爆栈（同 AtCoder floor_sum）。

ll floor_sum(ll n, ll m, ll a, ll b) {
  ll ans = 0;
  while (true) {
    if (a >= m) ans += (n - 1) * n / 2 * (a / m), a %= m;
    if (b >= m) ans += n * (b / m), b %= m;
    ll y = a * n + b;
    if (y < m) break;
    n = y / m, b = y % m, swap(m, a);
  }
  return ans;
}
