// @name 后缀平衡树 (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5212
// @complexity Time: O(n log n) 在线前端插字符 | Space: O(n)
// @indexing 1-based 节点编号 | Reset: 构造新实例 SuffixBST()
// @notes 用替罪羊树（alpha=0.75）维护动态实数标号 tag，支持 O(1) 比较任意两后缀字典序。

struct SuffixBST {
  static constexpr double ALPHA = 0.75;
  struct Node { int l = 0, r = 0, sz = 1; char c = 0; double tag = 0; };
  vector<Node> tr = {{}};
  int root = 0;
  bool cmp(int x, int y) const {  // 新后缀 x 是否 < 旧后缀 y
    return tr[x].c != tr[y].c ? tr[x].c < tr[y].c : tr[x - 1].tag < tr[y - 1].tag;
  }
  void pull(int p) { tr[p].sz = tr[tr[p].l].sz + tr[tr[p].r].sz + 1; }
  void flat(int p, vector<int>& ord) {
    if (!p) return;
    flat(tr[p].l, ord), ord.push_back(p), flat(tr[p].r, ord);
  }
  int rebuild(const vector<int>& ord, int l, int r, double lo, double hi) {
    if (l > r) return 0;
    int m = (l + r) >> 1, p = ord[m];
    double mid = (lo + hi) * 0.5;
    tr[p].tag = mid;
    tr[p].l = rebuild(ord, l, m - 1, lo, mid);
    tr[p].r = rebuild(ord, m + 1, r, mid, hi);
    return pull(p), p;
  }
  void insert_node(int& p, int id, double lo, double hi) {
    if (!p) { p = id, tr[p].tag = (lo + hi) * 0.5, tr[p].sz = 1; return; }
    double mid = tr[p].tag;
    if (cmp(id, p)) insert_node(tr[p].l, id, lo, mid);
    else insert_node(tr[p].r, id, mid, hi);
    pull(p);
    if (max(tr[tr[p].l].sz, tr[tr[p].r].sz) > tr[p].sz * ALPHA) {
      vector<int> ord; flat(p, ord);
      p = rebuild(ord, 0, (int)ord.size() - 1, lo, hi);
    }
  }
  void push_front(char ch) {
    int id = (int)tr.size();
    tr.push_back({0, 0, 1, ch, 0});
    insert_node(root, id, 0.0, 1.0);
  }
};
