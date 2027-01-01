// @name 线段树分治（时间轴分治 + 可撤销并查集） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5787
// @complexity Time: O((q + m) log q log n) | Space: O(m log q + n)
// @indexing 1-based 时间轴 [1, T] | Reset: 构造新实例 SegTreeDC(T)
// @notes 将边生命周期拆到 O(log T) 个线段树节点，DFS 时 apply / 回溯时 rollback。

template <class Op>
struct SegTreeDC {
  int T;
  vector<vector<Op>> tr;
  SegTreeDC(int T_) : T(T_), tr(4 * T_ + 5) {}
  void add(int ql, int qr, const Op& op, int p = 1, int l = 1, int r = -1) {
    if (r == -1) r = T;
    if (ql > qr) return;
    if (ql <= l && r <= qr) { tr[p].push_back(op); return; }
    int m = (l + r) >> 1;
    if (ql <= m) add(ql, qr, op, p << 1, l, m);
    if (qr > m) add(ql, qr, op, p << 1 | 1, m + 1, r);
  }
  // apply(op) 施加修改，snapshot() 取版本，rollback(snap) 回退，answer(t) 记录时刻 t 答案
  void solve(auto apply, auto snapshot, auto rollback, auto answer) {
    auto dfs = [&](auto& self, int p, int l, int r) -> void {
      int snap = snapshot();
      for (const auto& op : tr[p]) apply(op);
      if (l == r) answer(l);
      else {
        int m = (l + r) >> 1;
        self(self, p << 1, l, m), self(self, p << 1 | 1, m + 1, r);
      }
      rollback(snap);
    };
    dfs(dfs, 1, 1, T);
  }
};
