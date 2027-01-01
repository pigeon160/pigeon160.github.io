// @name 平衡树（FHQ-Treap 区间维护与可持久化） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3391
// @complexity Time: O(log n) 期望 | Space: O(n)
// @indexing 1-based 排名 | Reset: 构造新实例 FHQTreap()
// @notes 文艺平衡树区间翻转版；无旋转仅 split/merge，可轻松改写为可持久化版本。

struct FHQTreap {
  struct Node { int l = 0, r = 0, sz = 1, rev = 0; uint32_t pri; ll val; };
  mt19937 rng{(uint32_t)chrono::steady_clock::now().time_since_epoch().count()};
  vector<Node> tr = {{0, 0, 0, 0, 0, 0}};
  int root = 0;
  int make(ll v) { tr.push_back({0, 0, 1, 0, (uint32_t)rng(), v}); return (int)tr.size() - 1; }
  void pull(int p) { tr[p].sz = tr[tr[p].l].sz + tr[tr[p].r].sz + 1; }
  void push(int p) {
    if (!p || !tr[p].rev) return;
    swap(tr[p].l, tr[p].r), tr[p].rev = 0;
    if (tr[p].l) tr[tr[p].l].rev ^= 1;
    if (tr[p].r) tr[tr[p].r].rev ^= 1;
  }
  void split(int p, int k, int& x, int& y) {
    if (!p) { x = y = 0; return; }
    push(p);
    if (tr[tr[p].l].sz + 1 <= k) x = p, split(tr[p].r, k - tr[tr[p].l].sz - 1, tr[p].r, y);
    else y = p, split(tr[p].l, k, x, tr[p].l);
    pull(p);
  }
  int merge(int x, int y) {
    if (!x || !y) return x | y;
    if (tr[x].pri > tr[y].pri) { push(x), tr[x].r = merge(tr[x].r, y), pull(x); return x; }
    push(y), tr[y].l = merge(x, tr[y].l), pull(y); return y;
  }
  void reverse(int l, int r) {
    int a, b, c;
    split(root, r, b, c), split(b, l - 1, a, b);
    if (b) tr[b].rev ^= 1;
    root = merge(merge(a, b), c);
  }
};
