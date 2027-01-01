// @name 杜教筛 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4213
// @complexity Time: O(n^(2/3)) | Space: O(n^(2/3))
// @indexing — | Reset: 构造新实例 Dujiao(pre_mu, pre_phi)
// @notes 预处理前 LIM ≈ 1e6 项前缀和，大于 LIM 部分记忆化整除分块递归计算 sum_mu 与 sum_phi。

struct Dujiao {
  int lim;
  vector<ll> pmu, pphi;
  unordered_map<ll, ll> m_mu, m_phi;
  Dujiao(const vector<ll>& pre_mu, const vector<ll>& pre_phi)
      : lim((int)pre_mu.size() - 1), pmu(pre_mu), pphi(pre_phi) {}
  ll sum_mu(ll n) {
    if (n <= lim) return pmu[n];
    if (m_mu.count(n)) return m_mu[n];
    ll ans = 1;
    for (ll l = 2, r; l <= n; l = r + 1) r = n / (n / l), ans -= (r - l + 1) * sum_mu(n / l);
    return m_mu[n] = ans;
  }
  ll sum_phi(ll n) {
    if (n <= lim) return pphi[n];
    if (m_phi.count(n)) return m_phi[n];
    ll ans = (__int128)n * (n + 1) / 2;
    for (ll l = 2, r; l <= n; l = r + 1) r = n / (n / l), ans -= (r - l + 1) * sum_phi(n / l);
    return m_phi[n] = ans;
  }
};
