// @name 二维 ST 表 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2216
// @complexity Time: O(nm log n log m) / O(1) 查询 | Space: O(nm log n log m)
// @indexing 1-based | Reset: 构造新实例 ST2D(n, m, a)
// @notes 仅支持静态幂等操作（max/min/gcd）；空间较大，注意 n,m <= 500 时最稳。

struct ST2D {
  vector<vector<vector<vector<ll>>>> st;
  ST2D(int n, int m, const vector<vector<ll>>& a) {
    int lx = max(1, (int)std::bit_width((unsigned)n));
    int ly = max(1, (int)std::bit_width((unsigned)m));
    st.assign(lx, vector(ly, vector(n + 1, vector<ll>(m + 1, 0))));
    for (int i = 1; i <= n; ++i) for (int j = 1; j <= m; ++j) st[0][0][i][j] = a[i][j];
    for (int ky = 1; ky < ly; ++ky)
      for (int i = 1; i <= n; ++i)
        for (int j = 1; j + (1 << ky) - 1 <= m; ++j)
          st[0][ky][i][j] = max(st[0][ky - 1][i][j], st[0][ky - 1][i][j + (1 << (ky - 1))]);
    for (int kx = 1; kx < lx; ++kx)
      for (int ky = 0; ky < ly; ++ky)
        for (int i = 1; i + (1 << kx) - 1 <= n; ++i)
          for (int j = 1; j + (1 << ky) - 1 <= m; ++j)
            st[kx][ky][i][j] = max(st[kx - 1][ky][i][j], st[kx - 1][ky][i + (1 << (kx - 1))][j]);
  }
  ll query(int x1, int y1, int x2, int y2) const {
    int kx = (int)std::bit_width((unsigned)(x2 - x1 + 1)) - 1;
    int ky = (int)std::bit_width((unsigned)(y2 - y1 + 1)) - 1;
    int dx = 1 << kx, dy = 1 << ky;
    return max({st[kx][ky][x1][y1], st[kx][ky][x2 - dx + 1][y1],
                st[kx][ky][x1][y2 - dy + 1], st[kx][ky][x2 - dx + 1][y2 - dy + 1]});
  }
};
