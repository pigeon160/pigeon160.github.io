// @name 动态开点线段树 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3919
// @complexity Time: O(log V) | Space: O(Q log V)
// @indexing 值域 [lo, hi]（默认 1..V，支持负值） | Reset: 构造新实例 DynSeg(lo, hi)
// @notes 节点 0 作空哨兵；适合值域达 10^9 且无需离散化的单点加/区间和。

struct DynSeg {
  struct Node { int l = 0, r = 0; ll sum = 0; };
  ll lo, hi;
  vector<Node> tr = {{}};
  DynSeg(ll lo_, ll hi_) : lo(lo_), hi(hi_) { tr.reserve(1 << 18); }
  int new_node() { tr.push_back({}); return (int)tr.size() - 1; }
  void add(int& p, ll l, ll r, ll pos, ll v) {
    if (!p) p = new_node();
    tr[p].sum += v;
    if (l == r) return;
    ll m = l + ((r - l) >> 1);
    if (pos <= m) add(tr[p].l, l, m, pos, v);
    else add(tr[p].r, m + 1, r, pos, v);
  }
  ll query(int p, ll l, ll r, ll ql, ll qr) const {
    if (!p || qr < l || r < ql) return 0;
    if (ql <= l && r <= qr) return tr[p].sum;
    ll m = l + ((r - l) >> 1);
    return query(tr[p].l, l, m, ql, qr) + query(tr[p].r, m + 1, r, ql, qr);
  }
};
