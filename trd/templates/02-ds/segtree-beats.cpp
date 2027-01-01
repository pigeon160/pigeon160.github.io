// @name 吉司机线段树（Segment Tree Beats） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6242
// @complexity Time: O((n + q) log n) 均摊 | Space: O(4n)
// @indexing 1-based | Reset: 构造新实例 SegBeats(n, a)
// @notes 区间对 x 取 min（chmin）+ 区间和/区间最大值查询标准势能写法。

struct SegBeats {
  static constexpr ll NEG = -4e18;
  int n;
  vector<ll> sum, mx, se;
  vector<int> cnt;
  SegBeats(int n_, const vector<ll>& a) : n(n_), sum(4 * n_ + 5), mx(4 * n_ + 5), se(4 * n_ + 5), cnt(4 * n_ + 5) {
    build(1, 1, n, a);
  }
  void pull(int p) {
    int l = p << 1, r = p << 1 | 1;
    sum[p] = sum[l] + sum[r];
    if (mx[l] > mx[r]) mx[p] = mx[l], cnt[p] = cnt[l], se[p] = max(se[l], mx[r]);
    else if (mx[r] > mx[l]) mx[p] = mx[r], cnt[p] = cnt[r], se[p] = max(mx[l], se[r]);
    else mx[p] = mx[l], cnt[p] = cnt[l] + cnt[r], se[p] = max(se[l], se[r]);
  }
  void build(int p, int l, int r, const vector<ll>& a) {
    if (l == r) { sum[p] = mx[p] = a[l], se[p] = NEG, cnt[p] = 1; return; }
    int m = (l + r) >> 1;
    build(p << 1, l, m, a), build(p << 1 | 1, m + 1, r, a), pull(p);
  }
  void apply_min(int p, ll v) {
    if (v >= mx[p]) return;
    sum[p] -= (mx[p] - v) * cnt[p], mx[p] = v;
  }
  void push(int p) { apply_min(p << 1, mx[p]), apply_min(p << 1 | 1, mx[p]); }
  void chmin(int ql, int qr, ll v, int p = 1, int l = 1, int r = -1) {
    if (r == -1) r = n;
    if (ql > r || qr < l || mx[p] <= v) return;
    if (ql <= l && r <= qr && se[p] < v) { apply_min(p, v); return; }
    push(p);
    int m = (l + r) >> 1;
    chmin(ql, qr, v, p << 1, l, m), chmin(ql, qr, v, p << 1 | 1, m + 1, r), pull(p);
  }
};
