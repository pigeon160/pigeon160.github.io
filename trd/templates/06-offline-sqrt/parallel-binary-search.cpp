// @name 整体二分 (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3834
// @complexity Time: O((n + q) log V log n) | Space: O(n + q)
// @indexing 闭区间值域 [lo, hi] | Reset: 纯函数无全局状态
// @notes 同时离线二分所有询问答案，配合可撤销数据结构（如 BIT）避免主席树高空间开销。

template <class Q>
void parallel_bs(int lo, int hi, vector<Q>& qs, auto partition_fn, vector<int>& ans) {
  auto solve = [&](auto& self, int vl, int vr, vector<Q>& cur) -> void {
    if (cur.empty()) return;
    if (vl == vr) { for (const auto& q : cur) if (q.is_query) ans[q.id] = vl; return; }
    int mid = vl + ((vr - vl) >> 1);
    vector<Q> lq, rq;
    partition_fn(mid, cur, lq, rq);  // 把 <= mid 的操作/已满足的询问分入 lq，其余分入 rq 并撤销修改
    self(self, vl, mid, lq), self(self, mid + 1, vr, rq);
  };
  solve(solve, lo, hi, qs);
}
