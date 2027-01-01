// @name 带权并查集 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1196
// @complexity Time: O(alpha(n)) 均摊 | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 WeightedDSU(n)
// @notes val[x] 维护 x 到所在集合根的相对势能（pot[x] - pot[root]）。

struct WeightedDSU {
  vector<int> p;
  vector<ll> w;  // w[x] = val[x] - val[p[x]]
  WeightedDSU(int n) : p(n + 1), w(n + 1, 0) { iota(p.begin(), p.end(), 0); }
  int find(int x) {
    if (p[x] == x) return x;
    int r = find(p[x]);
    w[x] += w[p[x]];
    return p[x] = r;
  }
  bool merge(int x, int y, ll d) {  // 约束 val[x] - val[y] = d
    int rx = find(x), ry = find(y);
    if (rx == ry) return w[x] - w[y] == d;
    p[rx] = ry, w[rx] = d + w[y] - w[x];
    return true;
  }
  ll diff(int x, int y) { find(x), find(y); return w[x] - w[y]; }
};
