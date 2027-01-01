// @name 生成函数基础（OGF / EGF） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4238
// @complexity Time: O(n^2) 朴素 / O(n log n) NTT | Space: O(n)
// @indexing 0-based 幂次系数 | Reset: 纯函数无全局状态
// @notes OGF 用于无标号组合计数（乘积对应相加）；EGF 用于有标号计数（乘积附带二项式系数）。

vector<ll> poly_deriv(const vector<ll>& a, ll mod) {
  if (a.size() <= 1) return {0};
  vector<ll> d(a.size() - 1);
  for (size_t i = 1; i < a.size(); ++i) d[i - 1] = a[i] * (ll)i % mod;
  return d;
}
vector<ll> poly_integ(const vector<ll>& a, const vector<ll>& inv, ll mod) {
  vector<ll> r(a.size() + 1, 0);
  for (size_t i = 0; i < a.size(); ++i) r[i + 1] = a[i] * inv[i + 1] % mod;
  return r;
}
