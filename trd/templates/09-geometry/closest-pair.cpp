// @name 平面最近点对 (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1429
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 0-based | Reset: 纯函数返回最近距离平方
// @notes 纯 ll 整数版零精度误差；分治时中线附近带内最多只需检查 7 个点。

struct ClP { ll x, y; };
ll closest_pair2(vector<ClP> pts) {
  sort(pts.begin(), pts.end(), [](const auto& a, const auto& b) { return a.x < b.x; });
  auto d2 = [](ClP a, ClP b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); };
  auto solve = [&](auto& self, int l, int r) -> ll {
    if (r - l <= 3) {
      ll best = 8e18;
      for (int i = l; i < r; ++i) for (int j = i + 1; j < r; ++j) best = min(best, d2(pts[i], pts[j]));
      return best;
    }
    int m = (l + r) >> 1;
    ll mx = pts[m].x, best = min(self(self, l, m), self(self, m, r));
    vector<ClP> strip;
    for (int i = l; i < r; ++i) if ((pts[i].x - mx) * (pts[i].x - mx) < best) strip.push_back(pts[i]);
    sort(strip.begin(), strip.end(), [](const auto& a, const auto& b) { return a.y < b.y; });
    for (int i = 0; i < (int)strip.size(); ++i)
      for (int j = i + 1; j < (int)strip.size() && (strip[j].y - strip[i].y) * (strip[j].y - strip[i].y) < best; ++j)
        best = min(best, d2(strip[i], strip[j]));
    return best;
  };
  return solve(solve, 0, (int)pts.size());
}
