// @name 自适应辛普森积分 (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4525
// @complexity Time: 依赖光滑度与 eps | Space: O(log((r-l)/eps))
// @indexing — | Reset: 纯函数无全局状态
// @notes 自适应辛普森数值积分，精度通常取 eps = 1e-9；注意奇点/不可导点需手动分段。

double adaptive_simpson(double l, double r, auto f, double eps = 1e-9) {
  auto simpson = [&](double a, double b) {
    return (b - a) * (f(a) + 4.0 * f((a + b) * 0.5) + f(b)) / 6.0;
  };
  auto asr = [&](auto& self, double a, double b, double cur_eps, double S) -> double {
    double m = (a + b) * 0.5, L = simpson(a, m), R = simpson(m, b);
    if (fabs(L + R - S) <= 15.0 * cur_eps) return L + R + (L + R - S) / 15.0;
    return self(self, a, m, cur_eps * 0.5, L) + self(self, m, b, cur_eps * 0.5, R);
  };
  return asr(asr, l, r, eps, simpson(l, r));
}
