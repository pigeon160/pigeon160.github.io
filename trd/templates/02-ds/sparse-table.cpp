// @name ST 表 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3865
// @complexity Time: O(n log n) 预处理 / O(1) 查询 | Space: O(n log n)
// @indexing 1-based 闭区间 [l, r] | Reset: 构造新实例 ST(a)
// @notes 默认维护 max；求 min/gcd 只需把两处 max 改成 min/gcd。

struct ST {
  vector<vector<ll>> st;
  ST(const vector<ll>& a) {  // a[1..n]
    int n = (int)a.size() - 1;
    int lg = max(1, (int)std::bit_width((unsigned)n));
    st.assign(lg, a);
    for (int k = 1; k < lg; ++k) {
      int len = 1 << (k - 1);
      for (int i = 1; i + (1 << k) - 1 <= n; ++i) {
        st[k][i] = max(st[k - 1][i], st[k - 1][i + len]);
      }
    }
  }
  ll query(int l, int r) const {
    int k = (int)std::bit_width((unsigned)(r - l + 1)) - 1;
    return max(st[k][l], st[k][r - (1 << k) + 1]);
  }
};
