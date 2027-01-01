// @name 树上动态 DP（DDP，重剖 + 广义矩阵乘） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4719
// @complexity Time: O(n log^2 n) | Space: O(n)
// @indexing 0..1 矩阵下标 | Reset: 值类型 2x2 矩阵
// @notes 广义矩阵乘 (max, +) 结合律维护重链转移；单点修改沿重链向上逐条更新链顶父亲轻儿子值。

struct M2 {
  static constexpr ll NEG = -4e18;
  ll a[2][2];
  static M2 id() { return {{{0, NEG}, {NEG, 0}}}; }
  M2 operator*(const M2& o) const {
    M2 c{{{NEG, NEG}, {NEG, NEG}}};
    for (int i = 0; i < 2; ++i)
      for (int k = 0; k < 2; ++k)
        for (int j = 0; j < 2; ++j)
          if (a[i][k] > NEG / 2 && o.a[k][j] > NEG / 2)
            c.a[i][j] = max(c.a[i][j], a[i][k] + o.a[k][j]);
    return c;
  }
};
