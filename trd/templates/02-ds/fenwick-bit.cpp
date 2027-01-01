// @name 树状数组（BIT 及倍增二分） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3374
// @complexity Time: O(log n) | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 BIT(n)
// @notes kth(k) 要求所有元素非负，返回最小下标 pos 使 prefix(pos) >= k。

struct BIT {
  int n;
  vector<ll> t;
  BIT(int n_ = 0) : n(n_), t(n_ + 1, 0) {}
  void add(int i, ll v) { for (; i <= n; i += i & -i) t[i] += v; }
  ll sum(int i) const {
    ll s = 0;
    for (; i > 0; i -= i & -i) s += t[i];
    return s;
  }
  ll sum(int l, int r) const { return l > r ? 0 : sum(r) - sum(l - 1); }
  int kth(ll k) const {
    int pos = 0;
    for (int p = 1 << (std::bit_width((unsigned)n) - 1); p > 0; p >>= 1) {
      if (pos + p <= n && t[pos + p] < k) k -= t[pos += p];
    }
    return pos + 1;
  }
};
