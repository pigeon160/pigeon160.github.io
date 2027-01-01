// @name 离线猫树分治与静态在线猫树（O(n log n) 建表 O(1) 查） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/SP1043
// @complexity Time: O(n log n) 预处理 / O(1) 查询 | Space: O(n log n)
// @indexing 1-based（补齐为 2 的幂） | Reset: 构造新实例 CatTree(a)
// @notes 适用于一切结合律半群（如最大子段和、矩阵乘、多项式卷积）的静态在线 O(1) 区间查询！

template <class T>
struct CatTree {
  int N = 1, lg = 0;
  vector<vector<T>> t;
  CatTree(const vector<T>& a, auto merge) {  // a[0..n-1]
    int n = (int)a.size();
    while (N < n) N <<= 1, ++lg;
    t.assign(lg + 1, vector<T>(N));
    auto build = [&](auto& self, int dep, int l, int r) -> void {
      if (l == r) { t[dep][l] = l < n ? a[l] : T{}; return; }
      int m = (l + r) >> 1;
      t[dep][m] = m < n ? a[m] : T{};
      for (int i = m - 1; i >= l; --i) t[dep][i] = merge(i < n ? a[i] : T{}, t[dep][i + 1]);
      if (m + 1 <= r) t[dep][m + 1] = m + 1 < n ? a[m + 1] : T{};
      for (int i = m + 2; i <= r; ++i) t[dep][i] = merge(t[dep][i - 1], i < n ? a[i] : T{});
      self(self, dep + 1, l, m), self(self, dep + 1, m + 1, r);
    };
    build(build, 0, 0, N - 1);
  }
  T query(int l, int r, auto merge) const {  // 0-based [l, r]
    if (l == r) return t[lg][l];
    int dep = lg - (int)std::bit_width((unsigned)(l ^ r));
    return merge(t[dep][l], t[dep][r]);
  }
};
