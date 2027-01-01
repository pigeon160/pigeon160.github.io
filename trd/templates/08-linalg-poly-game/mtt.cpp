// @name 任意模数 MTT (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4245
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes 拆系数 FFT（a = a0 + B*a1, B ≈ 32768）实现任意模数多项式卷积，仅 4 次 FFT 精度稳如老狗！

vector<ll> mtt_conv(const vector<ll>& a, const vector<ll>& b, ll mod) {
  using cd = complex<double>;
  static constexpr double PI = 3.14159265358979323846;
  auto fft = [&](vector<cd>& f, bool inv) {
    int n = (int)f.size();
    vector<int> rev(n);
    for (int i = 0; i < n; ++i) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) ? (n >> 1) : 0);
    for (int i = 0; i < n; ++i) if (i < rev[i]) swap(f[i], f[rev[i]]);
    for (int len = 2; len <= n; len <<= 1) {
      double ang = 2 * PI / len * (inv ? -1 : 1);
      cd w1(cos(ang), sin(ang));
      for (int i = 0; i < n; i += len) {
        cd w(1);
        for (int j = 0; j < len / 2; ++j, w *= w1) {
          cd u = f[i + j], v = f[i + j + len / 2] * w;
          f[i + j] = u + v, f[i + j + len / 2] = u - v;
        }
      }
    }
    if (inv) for (auto& x : f) x /= (double)n;
  };
  int sz = (int)(a.size() + b.size()) - 1, n = 1;
  while (n < sz) n <<= 1;
  vector<cd> fa(n), fb(n), p(n), q(n);
  for (size_t i = 0; i < a.size(); ++i) fa[i] = cd((double)(a[i] & 32767), (double)(a[i] >> 15));
  for (size_t i = 0; i < b.size(); ++i) fb[i] = cd((double)(b[i] & 32767), (double)(b[i] >> 15));
  fft(fa, false), fft(fb, false);
  for (int i = 0; i < n; ++i) {
    int j = (n - i) & (n - 1);
    cd a0 = (fa[i] + conj(fa[j])) * cd(0.5, 0), a1 = (fa[i] - conj(fa[j])) * cd(0, -0.5);
    cd b0 = (fb[i] + conj(fb[j])) * cd(0.5, 0), b1 = (fb[i] - conj(fb[j])) * cd(0, -0.5);
    p[i] = a0 * b0 + a0 * b1 * cd(0, 1);
    q[i] = a1 * b0 + a1 * b1 * cd(0, 1);
  }
  fft(p, true), fft(q, true);
  vector<ll> res(sz);
  for (int i = 0; i < sz; ++i) {
    ll c0 = llround(p[i].real()) % mod, c1 = (llround(p[i].imag()) + llround(q[i].real())) % mod;
    ll c2 = llround(q[i].imag()) % mod;
    res[i] = ((c0 + (c1 << 15) % mod + (c2 << 30) % mod) % mod + mod) % mod;
  }
  return res;
}
