// @name 可持久化线段树（主席树） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3834
// @complexity Time: O((n + q) log n) | Space: O(n log n)
// @indexing 1-based 离散化值域 [1, V] | Reset: 构造新实例 PST(V)
// @notes 区间第 k 小：kth(root[l-1], root[r], 1, V, k)；节点 0 作空哨兵。

struct PST {
  struct Node { int l = 0, r = 0, cnt = 0; };
  int V;
  vector<Node> tr = {{}};
  PST(int V_) : V(V_) { tr.reserve(V_ * 20); }
  int update(int pre, int l, int r, int pos, int d = 1) {
    int p = (int)tr.size();
    tr.push_back(tr[pre]), tr[p].cnt += d;
    if (l == r) return p;
    int m = (l + r) >> 1;
    if (pos <= m) { int nl = update(tr[pre].l, l, m, pos, d); tr[p].l = nl; }
    else { int nr = update(tr[pre].r, m + 1, r, pos, d); tr[p].r = nr; }
    return p;
  }
  int kth(int pl, int pr, int l, int r, int k) const {
    if (l == r) return l;
    int m = (l + r) >> 1, lcnt = tr[tr[pr].l].cnt - tr[tr[pl].l].cnt;
    return k <= lcnt ? kth(tr[pl].l, tr[pr].l, l, m, k) : kth(tr[pl].r, tr[pr].r, m + 1, r, k - lcnt);
  }
};
