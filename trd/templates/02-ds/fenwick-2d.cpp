// @name 二维树状数组（区间改查） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4514
// @complexity Time: O(log n log m) | Space: O(nm)
// @indexing 1-based | Reset: 构造新实例 BIT2D(n, m)
// @notes 基于二维差分展开式维护 4 个树状数组，支持子矩阵区间加与子矩阵区间和。

struct BIT2D {
  int n, m;
  vector<vector<ll>> t1, t2, t3, t4;
  BIT2D(int n_, int m_) : n(n_), m(m_), t1(n_ + 2, vector<ll>(m_ + 2)), t2(t1), t3(t1), t4(t1) {}
  void add_raw(int x, int y, ll v) {
    for (int i = x; i <= n; i += i & -i)
      for (int j = y; j <= m; j += j & -j)
        t1[i][j] += v, t2[i][j] += v * x, t3[i][j] += v * y, t4[i][j] += v * x * y;
  }
  void add_rect(int x1, int y1, int x2, int y2, ll v) {
    add_raw(x1, y1, v), add_raw(x1, y2 + 1, -v), add_raw(x2 + 1, y1, -v), add_raw(x2 + 1, y2 + 1, v);
  }
  ll pre(int x, int y) const {
    ll s = 0;
    for (int i = x; i > 0; i -= i & -i)
      for (int j = y; j > 0; j -= j & -j)
        s += t1[i][j] * (x + 1) * (y + 1) - t2[i][j] * (y + 1) - t3[i][j] * (x + 1) + t4[i][j];
    return s;
  }
  ll sum_rect(int x1, int y1, int x2, int y2) const {
    return pre(x2, y2) - pre(x1 - 1, y2) - pre(x2, y1 - 1) + pre(x1 - 1, y1 - 1);
  }
};
