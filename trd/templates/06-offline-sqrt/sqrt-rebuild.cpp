// @name 根号重构（定期重建） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3203
// @complexity Time: O(q sqrt(q)) | Space: O(n + q)
// @indexing — | Reset: 构造新实例 PeriodicRebuild<T>()
// @notes 每隔 B ≈ sqrt(q) 次修改清空缓冲 buffer 并整体重构底层静态结构。

template <class Op>
struct PeriodicRebuild {
  int B;
  vector<Op> buf;
  PeriodicRebuild(int q) : B(max(1, (int)sqrt((double)q))) {}
  void push(const Op& op, auto rebuild_fn) {
    buf.push_back(op);
    if ((int)buf.size() >= B) rebuild_fn(buf), buf.clear();
  }
};
