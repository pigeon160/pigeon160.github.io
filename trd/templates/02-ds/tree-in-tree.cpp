// @name 树套树（BIT 套主席树 / 线段树套平衡树） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2617
// @complexity Time: O((n + q) log^2 n) | Space: O(n log^2 n)
// @indexing 1-based | Reset: 构造新实例 BitSegTree(n, V)
// @notes 带修区间第 k 小标准树套树（BIT 套动态开点权值线段树），比线段树套平衡树好写十倍。

struct BitSegTree {
  struct Node { int l = 0, r = 0, cnt = 0; };
  int n, V;
  vector<int> roots;
  vector<Node> tr = {{}};
  BitSegTree(int n_, int V_) : n(n_), V(V_), roots(n_ + 1, 0) {}
  void seg_add(int& p, int l, int r, int pos, int d) {
    if (!p) p = (int)tr.size(), tr.push_back({});
    tr[p].cnt += d;
    if (l == r) return;
    int m = (l + r) >> 1;
    if (pos <= m) { int nl = tr[p].l; seg_add(nl, l, m, pos, d); tr[p].l = nl; }
    else { int nr = tr[p].r; seg_add(nr, m + 1, r, pos, d); tr[p].r = nr; }
  }
  void add(int idx, int val, int d) {
    for (; idx <= n; idx += idx & -idx) seg_add(roots[idx], 1, V, val, d);
  }
  int kth(int ql, int qr, int k) const {
    vector<int> sub, addv;
    for (int i = ql - 1; i > 0; i -= i & -i) sub.push_back(roots[i]);
    for (int i = qr; i > 0; i -= i & -i) addv.push_back(roots[i]);
    int l = 1, r = V;
    while (l < r) {
      int m = (l + r) >> 1, lcnt = 0;
      for (int p : addv) lcnt += tr[tr[p].l].cnt;
      for (int p : sub) lcnt -= tr[tr[p].l].cnt;
      if (k <= lcnt) {
        for (int& p : addv) p = tr[p].l;
        for (int& p : sub) p = tr[p].l;
        r = m;
      } else {
        k -= lcnt;
        for (int& p : addv) p = tr[p].r;
        for (int& p : sub) p = tr[p].r;
        l = m + 1;
      }
    }
    return l;
  }
};
