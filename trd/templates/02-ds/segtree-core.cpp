// @name 线段树核心（双 LazyTag / 线段树二分） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3373
// @complexity Time: O(log n) | Space: O(4n)
// @indexing 1-based 闭区间 [l, r] | Reset: 构造新实例 SegTree(n, a, mod)
// @notes 区间乘传 (ml, 0)，区间加传 (1, ad)；find_first 求首个前缀和 >= k 位置。

struct SegTree {
  int n;
  ll mod;
  vector<ll> sum, mul, add;
  SegTree(int n_, const vector<ll>& a, ll mod_)
      : n(n_), mod(mod_), sum(4 * n_ + 5), mul(4 * n_ + 5, 1), add(4 * n_ + 5, 0) {
    build(1, 1, n, a);
  }
  void build(int p, int l, int r, const vector<ll>& a) {
    if (l == r) { sum[p] = a[l] % mod; return; }
    int m = (l + r) >> 1;
    build(p << 1, l, m, a), build(p << 1 | 1, m + 1, r, a);
    sum[p] = (sum[p << 1] + sum[p << 1 | 1]) % mod;
  }
  void apply(int p, int l, int r, ll ml, ll ad) {
    sum[p] = (sum[p] * ml + ad * (r - l + 1)) % mod;
    mul[p] = mul[p] * ml % mod, add[p] = (add[p] * ml + ad) % mod;
  }
  void push(int p, int l, int r) {
    if (mul[p] == 1 && add[p] == 0) return;
    int m = (l + r) >> 1;
    apply(p << 1, l, m, mul[p], add[p]), apply(p << 1 | 1, m + 1, r, mul[p], add[p]);
    mul[p] = 1, add[p] = 0;
  }
  void update(int ql, int qr, ll ml, ll ad, int p, int l, int r) {
    if (ql <= l && r <= qr) { apply(p, l, r, ml, ad); return; }
    push(p, l, r);
    int m = (l + r) >> 1;
    if (ql <= m) update(ql, qr, ml, ad, p << 1, l, m);
    if (qr > m) update(ql, qr, ml, ad, p << 1 | 1, m + 1, r);
    sum[p] = (sum[p << 1] + sum[p << 1 | 1]) % mod;
  }
  ll query(int ql, int qr, int p, int l, int r) {
    if (ql <= l && r <= qr) return sum[p];
    push(p, l, r);
    int m = (l + r) >> 1;
    ll res = 0;
    if (ql <= m) res += query(ql, qr, p << 1, l, m);
    if (qr > m) res += query(ql, qr, p << 1 | 1, m + 1, r);
    return res % mod;
  }
  int find_first(ll k, int p, int l, int r) {
    if (sum[p] < k) return -1;
    if (l == r) return l;
    push(p, l, r);
    int m = (l + r) >> 1;
    return sum[p << 1] >= k ? find_first(k, p << 1, l, m) : find_first(k - sum[p << 1], p << 1 | 1, m + 1, r);
  }
};
