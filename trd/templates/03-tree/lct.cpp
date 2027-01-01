// @name Link-Cut Tree（LCT） (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3690
// @complexity Time: O(log n) 均摊 | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 LCT(n)
// @notes 动态维护森林的连边 link / 断边 cut / 换根 make_root / 路径异或和 query。

struct LCT {
  vector<int> ch[2], fa, rev;
  vector<ll> val, xr;
  LCT(int n) : fa(n + 1), rev(n + 1), val(n + 1), xr(n + 1) {
    ch[0].assign(n + 1, 0), ch[1].assign(n + 1, 0);
  }
  bool is_root(int x) const { return ch[0][fa[x]] != x && ch[1][fa[x]] != x; }
  void pull(int x) { xr[x] = xr[ch[0][x]] ^ xr[ch[1][x]] ^ val[x]; }
  void push(int x) {
    if (!rev[x]) return;
    swap(ch[0][x], ch[1][x]), rev[x] = 0;
    if (ch[0][x]) rev[ch[0][x]] ^= 1;
    if (ch[1][x]) rev[ch[1][x]] ^= 1;
  }
  void rotate(int x) {
    int y = fa[x], z = fa[y], k = (ch[1][y] == x);
    if (!is_root(y)) ch[ch[1][z] == y][z] = x;
    fa[x] = z, ch[k][y] = ch[!k][x];
    if (ch[!k][x]) fa[ch[!k][x]] = y;
    ch[!k][x] = y, fa[y] = x, pull(y), pull(x);
  }
  void splay(int x) {
    vector<int> stk = {x};
    for (int y = x; !is_root(y); y = fa[y]) stk.push_back(fa[y]);
    while (!stk.empty()) push(stk.back()), stk.pop_back();
    while (!is_root(x)) {
      int y = fa[x], z = fa[y];
      if (!is_root(y)) rotate((ch[1][z] == y) == (ch[1][y] == x) ? y : x);
      rotate(x);
    }
  }
  void access(int x) {
    for (int y = 0; x; y = x, x = fa[x]) splay(x), ch[1][x] = y, pull(x);
  }
  void make_root(int x) { access(x), splay(x), rev[x] ^= 1; }
  int find_root(int x) {
    access(x), splay(x);
    while (ch[0][x]) push(x), x = ch[0][x];
    return splay(x), x;
  }
  void split(int x, int y) { make_root(x), access(y), splay(y); }
  void link(int x, int y) { make_root(x); if (find_root(y) != x) fa[x] = y; }
  void cut(int x, int y) {
    make_root(x);
    if (find_root(y) == x && fa[y] == x && !ch[0][y]) fa[y] = ch[1][x] = 0, pull(x);
  }
};
