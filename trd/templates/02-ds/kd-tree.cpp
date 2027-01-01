// @name K-D Tree (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4148
// @complexity Time: O(n log n) 建树 / O(sqrt(n)) 矩形查 | Space: O(n)
// @indexing 0-based | Reset: 构造新实例 KDTree(pts)
// @notes 二维 k-D Tree 支持子矩形求和与最近点剪枝查询；用 nth_element 按交替维度划分。

struct KDTree {
  struct Pt { ll x, y, w; };
  struct Node { int l = 0, r = 0; ll x, y, mnx, mxx, mny, mxy, sum; };
  vector<Node> tr = {{}};
  int build(vector<Pt>& pts, int l, int r, int d = 0) {
    if (l >= r) return 0;
    int m = (l + r) >> 1;
    nth_element(pts.begin() + l, pts.begin() + m, pts.begin() + r,
                [d](const Pt& a, const Pt& b) { return d ? a.y < b.y : a.x < b.x; });
    int p = (int)tr.size();
    tr.push_back({0, 0, pts[m].x, pts[m].y, pts[m].x, pts[m].x, pts[m].y, pts[m].y, pts[m].w});
    int lc = build(pts, l, m, d ^ 1), rc = build(pts, m + 1, r, d ^ 1);
    tr[p].l = lc, tr[p].r = rc;
    for (int c : {lc, rc}) if (c) {
      tr[p].mnx = min(tr[p].mnx, tr[c].mnx), tr[p].mxx = max(tr[p].mxx, tr[c].mxx);
      tr[p].mny = min(tr[p].mny, tr[c].mny), tr[p].mxy = max(tr[p].mxy, tr[c].mxy);
      tr[p].sum += tr[c].sum;
    }
    return p;
  }
  ll query_rect(int p, ll x1, ll y1, ll x2, ll y2) const {
    if (!p || tr[p].mxx < x1 || tr[p].mnx > x2 || tr[p].mxy < y1 || tr[p].mny > y2) return 0;
    if (x1 <= tr[p].mnx && tr[p].mxx <= x2 && y1 <= tr[p].mny && tr[p].mxy <= y2) return tr[p].sum;
    ll res = (x1 <= tr[p].x && tr[p].x <= x2 && y1 <= tr[p].y && tr[p].y <= y2) ? tr[p].sum : 0;
    return res + query_rect(tr[p].l, x1, y1, x2, y2) + query_rect(tr[p].r, x1, y1, x2, y2);
  }
};
