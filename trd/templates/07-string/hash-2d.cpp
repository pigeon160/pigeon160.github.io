// @name 二维哈希（2D Matrix Hash） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2601
// @complexity Time: O(nm) 预处理 / O(1) 子矩阵查询 | Space: O(nm)
// @indexing 1-based 子矩阵 [x1,x2]×[y1,y2] | Reset: 构造新实例 Hash2D(grid)
// @notes 行列采用不同随机 base (BX, BY) 配合单 64 位自然溢出 ull 或双模防碰撞。

struct Hash2D {
  using ull = unsigned long long;
  static constexpr ull BX = 131, BY = 13331;
  vector<ull> px, py;
  vector<vector<ull>> h;
  Hash2D(const vector<string>& g) {
    int n = (int)g.size(), m = (int)g[0].size();
    px.assign(n + 1, 1), py.assign(m + 1, 1);
    for (int i = 1; i <= n; ++i) px[i] = px[i - 1] * BX;
    for (int j = 1; j <= m; ++j) py[j] = py[j - 1] * BY;
    h.assign(n + 1, vector<ull>(m + 1, 0));
    for (int i = 1; i <= n; ++i)
      for (int j = 1; j <= m; ++j)
        h[i][j] = h[i][j - 1] * BY + (ull)(unsigned char)g[i - 1][j - 1] + 1;
    for (int i = 1; i <= n; ++i)
      for (int j = 1; j <= m; ++j)
        h[i][j] += h[i - 1][j] * BX;
  }
  ull get(int x1, int y1, int x2, int y2) const {
    ull dx = px[x2 - x1 + 1], dy = py[y2 - y1 + 1];
    return h[x2][y2] - h[x1 - 1][y2] * dx - h[x2][y1 - 1] * dy + h[x1 - 1][y1 - 1] * dx * dy;
  }
};
