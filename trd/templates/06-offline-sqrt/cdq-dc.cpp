// @name CDQ 分治（三维偏序去重 / 动态转静态 / 中序优化 DP） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3810
// @complexity Time: O(n log^2 n) | Space: O(n)
// @indexing 1-based 值域 | Reset: 纯函数无全局状态
// @notes 三维偏序标准模板：调用前先对完全相同的三元组去重合并 w！

struct CDQItem { int a, b, c, w, id; };
vector<int> cdq_3d(vector<CDQItem> q, int max_c) {
  sort(q.begin(), q.end(), [](const auto& x, const auto& y) {
    return tie(x.a, x.b, x.c) < tie(y.a, y.b, y.c);
  });
  int n = (int)q.size();
  vector<int> bit(max_c + 2, 0), ans(n, 0);
  auto add = [&](int i, int v) { for (; i <= max_c; i += i & -i) bit[i] += v; };
  auto qry = [&](int i) { int s = 0; for (; i > 0; i -= i & -i) s += bit[i]; return s; };
  auto cdq = [&](auto& self, int l, int r) -> void {
    if (l >= r) return;
    int m = (l + r) >> 1;
    self(self, l, m), self(self, m + 1, r);
    int i = l;
    vector<CDQItem> tmp;
    for (int j = m + 1; j <= r; ++j) {
      while (i <= m && q[i].b <= q[j].b) add(q[i].c, q[i].w), tmp.push_back(q[i++]);
      ans[q[j].id] += qry(q[j].c), tmp.push_back(q[j]);
    }
    for (int k = l; k < i; ++k) add(q[k].c, -q[k].w);
    while (i <= m) tmp.push_back(q[i++]);
    copy(tmp.begin(), tmp.end(), q.begin() + l);
  };
  cdq(cdq, 0, n - 1);
  return ans;
}
