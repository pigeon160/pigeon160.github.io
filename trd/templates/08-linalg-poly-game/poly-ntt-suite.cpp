// @name FFT / NTT 与多项式全家桶（乘/求逆/ln/exp/开根） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4238
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 0-based 多项式系数（模 998244353） | Reset: 纯函数无全局状态
// @notes 合并 FFT/NTT 与牛顿迭代全家桶，共享迭代 NTT；常用原根 998244353/1004535809/469762049 均为 g=3。

// --- fft-ntt
namespace Poly {
  using cd = complex<double>;
  static constexpr double PI = 3.14159265358979323846;
  static constexpr ll M = 998244353, G = 3;
  ll qp(ll a, ll b) { ll r = 1; for (; b; b >>= 1, a = a * a % M) if (b & 1) r = r * a % M; return r; }
  vector<int> make_rev(int n) {
    vector<int> rev(n);
    for (int i = 0; i < n; ++i) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) ? (n >> 1) : 0);
    return rev;
  }
  void fft(vector<cd>& a, bool inv) {
    int n = (int)a.size(); auto rev = make_rev(n);
    for (int i = 0; i < n; ++i) if (i < rev[i]) swap(a[i], a[rev[i]]);
    for (int len = 2; len <= n; len <<= 1) {
      double ang = 2 * PI / len * (inv ? -1 : 1);
      cd w1(cos(ang), sin(ang));
      for (int i = 0; i < n; i += len) {
        cd w(1);
        for (int j = 0; j < len / 2; ++j, w *= w1) {
          cd u = a[i + j], v = a[i + j + len / 2] * w;
          a[i + j] = u + v, a[i + j + len / 2] = u - v;
        }
      }
    }
    if (inv) for (auto& x : a) x /= n;
  }
  void ntt(vector<ll>& a, bool inv) {
    int n = (int)a.size(); auto rev = make_rev(n);
    for (int i = 0; i < n; ++i) if (i < rev[i]) swap(a[i], a[rev[i]]);
    for (int len = 2; len <= n; len <<= 1) {
      ll w1 = qp(G, inv ? M - 1 - (M - 1) / len : (M - 1) / len);
      for (int i = 0; i < n; i += len) {
        ll w = 1;
        for (int j = 0; j < len / 2; ++j, w = w * w1 % M) {
          ll u = a[i + j], v = a[i + j + len / 2] * w % M;
          a[i + j] = u + v >= M ? u + v - M : u + v;
          a[i + j + len / 2] = u - v < 0 ? u - v + M : u - v;
        }
      }
    }
    if (inv) { ll in = qp(n, M - 2); for (ll& x : a) x = x * in % M; }
  }

// --- poly-ops
  vector<ll> mul(vector<ll> a, vector<ll> b, int lim = -1) {
    int sz = (int)(a.size() + b.size()) - 1, n = 1;
    while (n < sz) n <<= 1;
    a.resize(n), b.resize(n), ntt(a, false), ntt(b, false);
    for (int i = 0; i < n; ++i) a[i] = a[i] * b[i] % M;
    ntt(a, true), a.resize(lim < 0 ? sz : min(sz, lim)); return a;
  }
  vector<ll> inv(const vector<ll>& a, int n) {  // 需 a[0] != 0
    vector<ll> g = {qp(a[0], M - 2)};
    for (int k = 2; k < 2 * n; k <<= 1) {
      vector<ll> f(a.begin(), a.begin() + min((int)a.size(), k));
      auto t = mul(f, g, k);
      for (ll& x : t) x = (M - x) % M;
      t[0] = (t[0] + 2) % M; g = mul(g, t, k);
    }
    return g.resize(n), g;
  }
  vector<ll> ln(const vector<ll>& a, int n) {  // 需 a[0] == 1
    vector<ll> d(n, 0), r(n, 0);
    for (int i = 1; i < min((int)a.size(), n); ++i) d[i - 1] = a[i] * i % M;
    auto c = mul(d, inv(a, n), n);
    for (int i = 1; i < n; ++i) r[i] = c[i - 1] * qp(i, M - 2) % M;
    return r;
  }
  vector<ll> exp(const vector<ll>& a, int n) {  // 需 a[0] == 0
    vector<ll> g = {1};
    for (int k = 2; k < 2 * n; k <<= 1) {
      auto t = ln(g, k);
      for (int i = 0; i < k; ++i) t[i] = ((i < (int)a.size() ? a[i] : 0) - t[i] + M) % M;
      t[0] = (t[0] + 1) % M; g = mul(g, t, k);
    }
    return g.resize(n), g;
  }
  vector<ll> sqrt(const vector<ll>& a, int n) {  // 需 a[0] == 1
    vector<ll> g = {1}; ll inv2 = (M + 1) / 2;
    for (int k = 2; k < 2 * n; k <<= 1) {
      vector<ll> f(a.begin(), a.begin() + min((int)a.size(), k));
      auto t = mul(f, inv(g, k), k); g.resize(k);
      for (int i = 0; i < k; ++i) g[i] = (g[i] + t[i]) * inv2 % M;
    }
    return g.resize(n), g;
  }
}
