// @name 线段树合并与分裂 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4556
// @complexity Time: O(n log V) 总合并均摊 | Space: O(n log V)
// @indexing 1-based 值域 [1, V] | Reset: 构造新实例 SegMergeSplit()
// @notes 合并直接复用节点，注意若需保留旧版本则新建节点；split 按排名 k 拆出左子树。

struct SegMergeSplit {
  struct Node { int l = 0, r = 0; ll sum = 0; };
  vector<Node> tr = {{}};
  int new_node() { tr.push_back({}); return (int)tr.size() - 1; }
  void pull(int p) { tr[p].sum = tr[tr[p].l].sum + tr[tr[p].r].sum; }
  int merge(int x, int y, int l, int r) {
    if (!x || !y) return x | y;
    if (l == r) { tr[x].sum += tr[y].sum; return x; }
    int m = (l + r) >> 1;
    tr[x].l = merge(tr[x].l, tr[y].l, l, m);
    tr[x].r = merge(tr[x].r, tr[y].r, m + 1, r);
    pull(x);
    return x;
  }
  void split(int x, int& y, ll k) {  // 将 x 中前 k 大/小保留在 x，其余移入 y
    if (!x) return;
    y = new_node();
    ll ls = tr[tr[x].l].sum;
    if (k > ls) split(tr[x].r, tr[y].r, k - ls);
    else swap(tr[x].r, tr[y].r);
    if (k < ls) split(tr[x].l, tr[y].l, k);
    tr[y].sum = tr[x].sum - k, tr[x].sum = k;
  }
};
