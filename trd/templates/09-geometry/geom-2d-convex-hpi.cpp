// @name 2D 凸包进阶与半平面交全家桶 (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4557
// @complexity Time: O(log n) 判定/切线 | O(n) 卡壳/闵可夫斯基 | O(n log n) 半平面交 | Space: O(n)
// @indexing 0-based 逆时针凸包；半平面为向量左侧 | Reset: 纯函数无全局状态
// @notes 含点在凸包二分、极值点/切线、旋转卡壳直径平方、闵可夫斯基和及半平面交。

// --- convex-ops
struct P {
  double x, y;
  P operator+(P o) const { return {x + o.x, y + o.y}; }
  P operator-(P o) const { return {x - o.x, y - o.y}; }
  P operator*(double k) const { return {x * k, y * k}; }
  double cross(P o) const { return x * o.y - y * o.x; }
};
struct Pll {
  ll x, y;
  Pll operator+(Pll o) const { return {x + o.x, y + o.y}; }
  Pll operator-(Pll o) const { return {x - o.x, y - o.y}; }
  ll dot(Pll o) const { return x * o.x + y * o.y; }
  ll cross(Pll o) const { return x * o.y - y * o.x; }
};
ll cr(Pll o, Pll a, Pll b) { return (a - o).cross(b - o); }
bool in_convex(const vector<Pll>& h, Pll q) {  // h CCW, n>=3
  int n = (int)h.size();
  if (cr(h[0], h[1], q) < 0 || cr(h[0], h[n - 1], q) > 0) return false;
  int l = 1, r = n - 2;
  while (l < r) { int m = (l + r + 1) >> 1; if (cr(h[0], h[m], q) >= 0) l = m; else r = m - 1; }
  return cr(h[l], h[l + 1], q) >= 0;
}
int convex_extreme(const vector<Pll>& h, Pll dir) {  // 沿 dir 点积最大顶点
  int n = (int)h.size(); if (n == 1) return 0;
  auto cmp = [&](int i, int j) { return h[(i + n) % n].dot(dir) < h[(j + n) % n].dot(dir); };
  int l = 0, r = n;
  while (l + 1 < r) {
    int m = (l + r) >> 1; bool u = cmp(l, l + 1), um = cmp(m, m + 1);
    if (u && !um) r = m;
    else if (um && !u) l = m;
    else if (h[m].dot(dir) > h[l].dot(dir)) l = m;
    else r = m;
  }
  return cmp(l, r) ? r % n : l % n;
}
ll convex_diam2(const vector<Pll>& h) {  // 旋转卡壳求直径平方
  int n = (int)h.size(); if (n <= 1) return 0;
  auto d2 = [&](int i, int j) { Pll t = h[i] - h[j]; return t.dot(t); };
  if (n == 2) return d2(0, 1);
  ll ans = 0;
  for (int i = 0, j = 1; i < n; ++i) {
    int ni = (i + 1) % n;
    while (cr(h[i], h[ni], h[(j + 1) % n]) > cr(h[i], h[ni], h[j])) j = (j + 1) % n;
    ans = max({ans, d2(i, j), d2(ni, j)});
  }
  return ans;
}

// --- hpi-minkowski
vector<Pll> minkowski(const vector<Pll>& A, const vector<Pll>& B) {
  int n = (int)A.size(), m = (int)B.size(), i = 0, j = 0;
  vector<Pll> ea(n), eb(m), r = {A[0] + B[0]};
  for (int k = 0; k < n; ++k) ea[k] = A[(k + 1) % n] - A[k];
  for (int k = 0; k < m; ++k) eb[k] = B[(k + 1) % m] - B[k];
  while (i < n || j < m) {
    Pll nw = r.back() + ((i < n && (j == m || ea[i].cross(eb[j]) >= 0)) ? ea[i++] : eb[j++]);
    while (r.size() >= 2 && (r.back() - r[r.size() - 2]).cross(nw - r.back()) == 0) r.pop_back();
    r.push_back(nw);
  }
  return r.pop_back(), r;
}
struct HPL { P p, v; double ang; };
P hp_inter(HPL a, HPL b) { return a.p + a.v * ((b.p - a.p).cross(b.v) / a.v.cross(b.v)); }
bool hp_out(HPL l, P pt) { return l.v.cross(pt - l.p) < -1e-9; }
vector<P> half_plane(vector<HPL> ls) {
  for (auto& l : ls) l.ang = atan2(l.v.y, l.v.x);
  sort(ls.begin(), ls.end(), [](const auto& a, const auto& b) {
    return fabs(a.ang - b.ang) > 1e-9 ? a.ang < b.ang : a.v.cross(b.p - a.p) < 0;
  });
  deque<HPL> q;
  for (auto& l : ls) {
    if (!q.empty() && fabs(l.ang - q.back().ang) <= 1e-9) continue;
    while (q.size() >= 2 && hp_out(l, hp_inter(q[q.size() - 2], q.back()))) q.pop_back();
    while (q.size() >= 2 && hp_out(l, hp_inter(q[0], q[1]))) q.pop_front();
    q.push_back(l);
  }
  while (q.size() >= 3 && hp_out(q[0], hp_inter(q[q.size() - 2], q.back()))) q.pop_back();
  while (q.size() >= 3 && hp_out(q.back(), hp_inter(q[0], q[1]))) q.pop_front();
  if (q.size() < 3) return {};
  vector<P> poly;
  for (int i = 0; i < (int)q.size(); ++i) poly.push_back(hp_inter(q[i], q[(i + 1) % q.size()]));
  return poly;
}
