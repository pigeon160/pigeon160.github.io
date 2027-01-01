// @name 常系数齐次线性递推与 Bostan-Mori 算法 (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4723
// @complexity Time: O(d log d log k) | Space: O(d)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes O(d log d log k) 求有理生成函数 [x^k] P(x)/Q(x)；配合 BM 直接求任意常系数递推第 k 项。

ll bostan_mori(vector<ll> p, vector<ll> q, ll k, auto conv, ll mod) {
  while (k > 0) {
    auto nq = q;
    for (size_t i = 1; i < nq.size(); i += 2) nq[i] = (mod - nq[i]) % mod;
    auto num = conv(p, nq), den = conv(q, nq);
    vector<ll> np, nd;
    for (size_t i = (size_t)(k & 1); i < num.size(); i += 2) np.push_back(num[i]);
    for (size_t i = 0; i < den.size(); i += 2) nd.push_back(den[i]);
    p = move(np), q = move(nd), k >>= 1;
  }
  ll r = 1, b = mod - 2, x = q[0];
  for (; b; b >>= 1, x = x * x % mod) if (b & 1) r = r * x % mod;
  return p[0] * r % mod;
}
