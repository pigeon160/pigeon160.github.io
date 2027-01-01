// @name 序列分块 (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3372
// @complexity Time: O(sqrt(n)) 改查 | Space: O(n)
// @indexing 1-based 闭区间 [l, r] | Reset: 构造新实例 SqrtBlock(n, a)
// @notes 万能降维打击模板：区间加 + 区间和（易改为区间排序/小于 k 计数）。

struct SqrtBlock {
  int n, B;
  vector<ll> a, sum, tag;
  SqrtBlock(int n_, const vector<ll>& init) : n(n_), B(max(1, (int)sqrt((double)n_))), a(init), sum(n_ / B + 2), tag(n_ / B + 2) {
    for (int i = 1; i <= n; ++i) sum[(i - 1) / B] += a[i];
  }
  void add(int l, int r, ll v) {
    int bl = (l - 1) / B, br = (r - 1) / B;
    if (bl == br) { for (int i = l; i <= r; ++i) a[i] += v, sum[bl] += v; return; }
    for (int i = l; i <= (bl + 1) * B; ++i) a[i] += v, sum[bl] += v;
    for (int b = bl + 1; b < br; ++b) tag[b] += v, sum[b] += v * B;
    for (int i = br * B + 1; i <= r; ++i) a[i] += v, sum[br] += v;
  }
  ll query(int l, int r) const {
    int bl = (l - 1) / B, br = (r - 1) / B; ll res = 0;
    if (bl == br) { for (int i = l; i <= r; ++i) res += a[i] + tag[bl]; return res; }
    for (int i = l; i <= (bl + 1) * B; ++i) res += a[i] + tag[bl];
    for (int b = bl + 1; b < br; ++b) res += sum[b];
    for (int i = br * B + 1; i <= r; ++i) res += a[i] + tag[br];
    return res;
  }
};
