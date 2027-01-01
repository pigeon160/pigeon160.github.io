// @name 历史和线段树（矩阵 / 懒标记维护历史版本和） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P8868
// @complexity Time: O(log n) | Space: O(4n)
// @indexing 1-based | Reset: 构造新实例 HistSumSeg(n, a)
// @notes 懒标记四元组维护 (sum, hist_sum, add_tag, hist_add, upd_cnt)：先更新区间再 tick() 累加历史。

struct HistSumSeg {
  int n;
  vector<ll> sum, hsum, tag, htag, cnt;
  HistSumSeg(int n_, const vector<ll>& a)
      : n(n_), sum(4 * n_ + 5), hsum(4 * n_ + 5), tag(4 * n_ + 5), htag(4 * n_ + 5), cnt(4 * n_ + 5) {
    build(1, 1, n, a);
  }
  void build(int p, int l, int r, const vector<ll>& a) {
    if (l == r) { sum[p] = a[l]; return; }
    int m = (l + r) >> 1;
    build(p << 1, l, m, a), build(p << 1 | 1, m + 1, r, a);
    sum[p] = sum[p << 1] + sum[p << 1 | 1];
  }
  void apply(int p, int len, ll ad, ll had, ll c) {
    hsum[p] += c * sum[p] + had * len;
    htag[p] += c * tag[p] + had;
    sum[p] += ad * len, tag[p] += ad, cnt[p] += c;
  }
  void push(int p, int l, int r) {
    if (!tag[p] && !htag[p] && !cnt[p]) return;
    int m = (l + r) >> 1;
    apply(p << 1, m - l + 1, tag[p], htag[p], cnt[p]);
    apply(p << 1 | 1, r - m, tag[p], htag[p], cnt[p]);
    tag[p] = htag[p] = cnt[p] = 0;
  }
  void range_add(int ql, int qr, ll v, int p = 1, int l = 1, int r = -1) {
    if (r == -1) r = n;
    if (ql <= l && r <= qr) { apply(p, r - l + 1, v, 0, 0); return; }
    push(p, l, r);
    int m = (l + r) >> 1;
    if (ql <= m) range_add(ql, qr, v, p << 1, l, m);
    if (qr > m) range_add(ql, qr, v, p << 1 | 1, m + 1, r);
    sum[p] = sum[p << 1] + sum[p << 1 | 1], hsum[p] = hsum[p << 1] + hsum[p << 1 | 1];
  }
  void tick() { apply(1, n, 0, 0, 1); }
};
