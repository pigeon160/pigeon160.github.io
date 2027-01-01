// @name 2D 圆几何全家桶（圆交/最小圆覆盖/面积交/面积并） (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1742
// @complexity Time: O(1) 圆交 | O(n) 最小圆/多边形交 | O(n^2 log n) 圆并 | Space: O(n)
// @indexing 0-based 逆时针多边形 | Reset: 纯函数无全局状态
// @notes 统一 C{o, r}；MEC 内部已随机 shuffle；圆面积并采用格林公式弧积分。

// --- circle-basic-mec
struct P {
  double x, y;
  P operator+(P o) const { return {x + o.x, y + o.y}; }
  P operator-(P o) const { return {x - o.x, y - o.y}; }
  P operator*(double k) const { return {x * k, y * k}; }
  double dot(P o) const { return x * o.x + y * o.y; }
  double cross(P o) const { return x * o.y - y * o.x; }
  double len2() const { return dot(*this); }
  double len() const { return hypot(x, y); }
};
struct C { P o; double r; };
vector<P> circle_inter(C a, C b) {
  P v = b.o - a.o; double d = v.len();
  if (d < 1e-12 || d > a.r + b.r + 1e-9 || d < fabs(a.r - b.r) - 1e-9) return {};
  double base = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
  double h = sqrt(max(0.0, a.r * a.r - base * base));
  P m = a.o + v * (base / d), perp{-v.y * (h / d), v.x * (h / d)};
  if (h < 1e-9) return {m};
  return {m + perp, m - perp};
}
vector<P> line_circle_inter(P a, P b, C c) {
  P u = b - a, f = a - c.o;
  double A = u.len2(), B = f.dot(u), D = B * B - A * (f.len2() - c.r * c.r);
  if (D < -1e-9) return {};
  double s = sqrt(max(0.0, D));
  if (s < 1e-9) return {a + u * (-B / A)};
  return {a + u * ((-B - s) / A), a + u * ((-B + s) / A)};
}
C circum3(P a, P b, P c) {
  double A = b.x - a.x, B = b.y - a.y, Cc = c.x - a.x, D = c.y - a.y;
  double E = A * (a.x + b.x) + B * (a.y + b.y), F = Cc * (a.x + c.x) + D * (a.y + c.y);
  double G = 2 * (A * (c.y - b.y) - B * (c.x - b.x));
  if (fabs(G) < 1e-12) return {a, 0};
  P o{(D * E - B * F) / G, (A * F - Cc * E) / G};
  return {o, (a - o).len()};
}
C min_enclosing_circle(vector<P> pts) {
  mt19937 rng(42); shuffle(pts.begin(), pts.end(), rng);
  C c{{0, 0}, 0}; int n = (int)pts.size();
  auto in = [&](P p) { return (p - c.o).len() <= c.r + 1e-9; };
  for (int i = 0; i < n; ++i) if (!in(pts[i])) {
    c = {pts[i], 0};
    for (int j = 0; j < i; ++j) if (!in(pts[j])) {
      c = {(pts[i] + pts[j]) * 0.5, (pts[i] - pts[j]).len() * 0.5};
      for (int k = 0; k < j; ++k) if (!in(pts[k])) c = circum3(pts[i], pts[j], pts[k]);
    }
  }
  return c;
}

// --- circle-area
double tri_circle_area(P a, P b, double r) {
  auto ang = [](P p, P q) { return atan2(p.cross(q), p.dot(q)); };
  double r2 = r * r;
  if (a.len2() <= r2 && b.len2() <= r2) return a.cross(b) * 0.5;
  P d = b - a; double A = d.len2(), B = a.dot(d), D = B * B - A * (a.len2() - r2);
  if (D < 0) return r2 * ang(a, b) * 0.5;
  double s = sqrt(D), t1 = clamp((-B - s) / A, 0.0, 1.0), t2 = clamp((-B + s) / A, 0.0, 1.0);
  P p1 = a + d * t1, p2 = a + d * t2;
  return 0.5 * (r2 * (ang(a, p1) + ang(p2, b)) + p1.cross(p2));
}
double circle_poly_area(const vector<P>& poly, C c) {
  double s = 0; int n = (int)poly.size();
  for (int i = 0; i < n; ++i) s += tri_circle_area(poly[i] - c.o, poly[(i + 1) % n] - c.o, c.r);
  return fabs(s);
}
double circle_union_area(vector<C> cs) {
  static constexpr double PI = 3.14159265358979323846;
  int n = (int)cs.size(); double ans = 0;
  for (int i = 0; i < n; ++i) {
    bool cov = false; vector<pair<double, double>> segs;
    for (int j = 0; j < n; ++j) if (i != j) {
      P v = cs[j].o - cs[i].o; double d = v.len();
      if (cs[j].r >= d + cs[i].r - 1e-11 && (cs[j].r > cs[i].r + 1e-11 || j < i)) { cov = true; break; }
      if (d >= cs[i].r + cs[j].r - 1e-11 || d + cs[j].r <= cs[i].r + 1e-11) continue;
      double base = atan2(v.y, v.x);
      double ang = acos(clamp((cs[i].r * cs[i].r + d * d - cs[j].r * cs[j].r) / (2 * cs[i].r * d), -1.0, 1.0));
      double l = base - ang, r = base + ang;
      if (l < 0) l += 2 * PI, r += 2 * PI;
      if (r <= 2 * PI) segs.push_back({l, r});
      else segs.push_back({l, 2 * PI}), segs.push_back({0, r - 2 * PI});
    }
    if (cov) continue;
    sort(segs.begin(), segs.end());
    auto arc = [&](double a, double b) {
      ans += 0.5 * cs[i].r * (cs[i].r * (b - a) + cs[i].o.x * (sin(b) - sin(a)) - cs[i].o.y * (cos(b) - cos(a)));
    };
    double cur = 0;
    for (auto [l, r] : segs) { if (l > cur) arc(cur, l); cur = max(cur, r); }
    if (cur < 2 * PI) arc(cur, 2 * PI);
  }
  return ans;
}
