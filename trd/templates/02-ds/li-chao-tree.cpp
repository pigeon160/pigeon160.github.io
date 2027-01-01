// @name 李超线段树 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4097
// @complexity Time: O(log V) 直线 / O(log^2 V) 线段 | Space: O(V)
// @indexing 1-based 整数横坐标 [1, V] | Reset: 构造新实例 LiChao(V)
// @notes 默认求最大值；求最小值只需翻转 > 号并改 INF 为正。斜率优化万能平替！

struct LiChao {
  struct Line { double k = 0, b = -1e18; double eval(double x) const { return k * x + b; } };
  int n;
  vector<Line> tr;
  LiChao(int n_) : n(n_), tr(4 * n_ + 5) {}
  void add(Line nw, int ql, int qr, int p = 1, int l = 1, int r = -1) {
    if (r == -1) r = n;
    if (ql <= l && r <= qr) {
      int m = (l + r) >> 1;
      if (nw.eval(m) > tr[p].eval(m)) swap(nw, tr[p]);
      if (l == r) return;
      if (nw.eval(l) > tr[p].eval(l)) add(nw, ql, qr, p << 1, l, m);
      else if (nw.eval(r) > tr[p].eval(r)) add(nw, ql, qr, p << 1 | 1, m + 1, r);
      return;
    }
    int m = (l + r) >> 1;
    if (ql <= m) add(nw, ql, qr, p << 1, l, m);
    if (qr > m) add(nw, ql, qr, p << 1 | 1, m + 1, r);
  }
  double query(int x, int p = 1, int l = 1, int r = -1) const {
    if (r == -1) r = n;
    double res = tr[p].eval(x);
    if (l == r) return res;
    int m = (l + r) >> 1;
    return max(res, x <= m ? query(x, p << 1, l, m) : query(x, p << 1 | 1, m + 1, r));
  }
};
