// @name 2D 几何核心全家桶（基础/线圆/多边形/凸包） (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2742
// @complexity Time: O(1) 基础 / O(n) 多边形 / O(n log n) 极角与凸包 | Space: O(n)
// @indexing 0-based 逆时针顶点 | Reset: 纯函数与值类型结构体
// @notes 统一 Pll(整数精确) 与 P(浮点 EPS=1e-9)；pip 2=边上 1=内 0=外；凸包 <=0 去共线。

// --- base
constexpr double EPS = 1e-9;
int sgn(double x) { return (x > EPS) - (x < -EPS); }
struct Pll {
  ll x, y;
  Pll operator+(Pll o) const { return {x + o.x, y + o.y}; }
  Pll operator-(Pll o) const { return {x - o.x, y - o.y}; }
  ll dot(Pll o) const { return x * o.x + y * o.y; }
  ll cross(Pll o) const { return x * o.y - y * o.x; }
  bool operator<(Pll o) const { return x != o.x ? x < o.x : y < o.y; }
  bool operator==(Pll o) const { return x == o.x && y == o.y; }
  int half() const { return y < 0 || (y == 0 && x < 0); }
};
bool polar_cmp(Pll a, Pll b) { return a.half() != b.half() ? a.half() < b.half() : a.cross(b) > 0; }
struct P {
  double x, y;
  P operator+(P o) const { return {x + o.x, y + o.y}; }
  P operator-(P o) const { return {x - o.x, y - o.y}; }
  P operator*(double k) const { return {x * k, y * k}; }
  double dot(P o) const { return x * o.x + y * o.y; }
  double cross(P o) const { return x * o.y - y * o.x; }
  double len2() const { return dot(*this); }
  double len() const { return hypot(x, y); }
  P rot(double a) const { return {x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)}; }
};
double cross(P o, P a, P b) { return (a - o).cross(b - o); }
ll cross(Pll o, Pll a, Pll b) { return (a - o).cross(b - o); }

// --- line-poly-hull
bool on_seg(P p, P a, P b) { return sgn(cross(p, a, b)) == 0 && sgn((a - p).dot(b - p)) <= 0; }
bool seg_inter(P a, P b, P c, P d) {
  int c1 = sgn(cross(a, b, c)), c2 = sgn(cross(a, b, d));
  int c3 = sgn(cross(c, d, a)), c4 = sgn(cross(c, d, b));
  if (c1 * c2 < 0 && c3 * c4 < 0) return true;
  return on_seg(c, a, b) || on_seg(d, a, b) || on_seg(a, c, d) || on_seg(b, c, d);
}
P line_inter(P a, P b, P c, P d) {  // 调前确保 fabs(cross)>EPS
  P u = b - a, v = d - c;
  return a + u * ((c - a).cross(v) / u.cross(v));
}
P proj_line(P p, P a, P b) {
  P u = b - a;
  return a + u * ((p - a).dot(u) / u.len2());
}
double dist_line(P p, P a, P b) { return fabs((b - a).cross(p - a)) / (b - a).len(); }
double dist_seg(P p, P a, P b) {
  P u = b - a;
  if (u.len() < 1e-12) return (p - a).len();
  return (p - (a + u * clamp((p - a).dot(u) / u.len2(), 0.0, 1.0))).len();
}
ll poly_area2(const vector<Pll>& p) {  // 2倍有向面积, CCW为正
  ll s = 0; int n = (int)p.size();
  for (int i = 0; i < n; ++i) s += p[i].cross(p[(i + 1) % n]);
  return s;
}
int pip(const vector<Pll>& p, Pll q) {  // 2:边上 1:内 0:外
  int n = (int)p.size(), wn = 0;
  for (int i = 0; i < n; ++i) {
    Pll a = p[i], b = p[(i + 1) % n];
    ll cr = cross(q, a, b), d1 = a.y - q.y, d2 = b.y - q.y;
    if (cr == 0 && (a - q).dot(b - q) <= 0) return 2;
    if (cr > 0 && d1 <= 0 && d2 > 0) ++wn;
    if (cr < 0 && d2 <= 0 && d1 > 0) --wn;
  }
  return wn != 0;
}
vector<Pll> convex_hull(vector<Pll> a) {  // Andrew CCW
  sort(a.begin(), a.end()); a.erase(unique(a.begin(), a.end()), a.end());
  int n = (int)a.size(); if (n <= 1) return a;
  vector<Pll> h;
  for (auto& pt : a) {
    while (h.size() >= 2 && cross(h[h.size() - 2], h.back(), pt) <= 0) h.pop_back();
    h.push_back(pt);
  }
  size_t lo = h.size();
  for (int i = n - 2; i >= 0; --i) {
    while (h.size() > lo && cross(h[h.size() - 2], h.back(), a[i]) <= 0) h.pop_back();
    h.push_back(a[i]);
  }
  return h.pop_back(), h;
}
