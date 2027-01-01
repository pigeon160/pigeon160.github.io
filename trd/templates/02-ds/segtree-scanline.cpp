// @name 线段树扫描线（矩形面积并） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5490
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 离散化半开区间 [ys[l], ys[r+1]) | Reset: 每次调用传入 rects
// @notes 每个矩形 {x1, y1, x2, y2}；覆盖次数 cnt 维护 len 无需下传懒标记。

ll rect_union_area(const vector<array<ll, 4>>& rects) {
  struct Ev { ll x, y1, y2; int d; };
  vector<Ev> ev;
  vector<ll> ys = {0};  // 1-based 占位
  for (auto [x1, y1, x2, y2] : rects) {
    ev.push_back({x1, y1, y2, 1}), ev.push_back({x2, y1, y2, -1});
    ys.push_back(y1), ys.push_back(y2);
  }
  sort(ys.begin() + 1, ys.end());
  ys.erase(unique(ys.begin() + 1, ys.end()), ys.end());
  sort(ev.begin(), ev.end(), [](const auto& a, const auto& b) { return a.x < b.x; });
  int m = (int)ys.size() - 2;
  if (m <= 0) return 0;
  vector<int> cnt(4 * m + 5, 0);
  vector<ll> len(4 * m + 5, 0);
  auto pull = [&](int p, int l, int r) {
    len[p] = cnt[p] > 0 ? ys[r + 1] - ys[l] : (l == r ? 0 : len[p << 1] + len[p << 1 | 1]);
  };
  auto upd = [&](auto& self, int p, int l, int r, int ql, int qr, int d) -> void {
    if (ql <= l && r <= qr) { cnt[p] += d, pull(p, l, r); return; }
    int mid = (l + r) >> 1;
    if (ql <= mid) self(self, p << 1, l, mid, ql, qr, d);
    if (qr > mid) self(self, p << 1 | 1, mid + 1, r, ql, qr, d);
    pull(p, l, r);
  };
  ll area = 0;
  for (int i = 0; i < (int)ev.size(); ++i) {
    if (i > 0) area += len[1] * (ev[i].x - ev[i - 1].x);
    int l = (int)(lower_bound(ys.begin() + 1, ys.end(), ev[i].y1) - ys.begin());
    int r = (int)(lower_bound(ys.begin() + 1, ys.end(), ev[i].y2) - ys.begin()) - 1;
    if (l <= r) upd(upd, 1, 1, m, l, r, ev[i].d);
  }
  return area;
}
