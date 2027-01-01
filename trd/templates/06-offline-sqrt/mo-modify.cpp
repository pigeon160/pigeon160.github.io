// @name 带修莫队（块长 n^(2/3)） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1903
// @complexity Time: O(n^(5/3)) | Space: O(n + q)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 最优块长 B = n^(2/3)；时间轴 t 移动时若 pos 在 [L, R] 内需同步 del 旧值并 add 新值。

struct MoModQ { int l, r, t, id; };
void sort_mo_mod(int n, vector<MoModQ>& qs) {
  int B = max(1, (int)cbrt((double)n * n));
  sort(qs.begin(), qs.end(), [&](const auto& a, const auto& b) {
    int la = a.l / B, lb = b.l / B;
    if (la != lb) return la < lb;
    int ra = a.r / B, rb = b.r / B;
    if (ra != rb) return (la & 1) ? ra > rb : ra < rb;
    return (ra & 1) ? a.t > b.t : a.t < b.t;
  });
}
