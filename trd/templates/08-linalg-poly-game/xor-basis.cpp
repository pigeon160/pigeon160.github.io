// @name 线性基（XOR Basis，含前缀 / 合并 / 第 k 小） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3812
// @complexity Time: O(B) 插入/查询（B=62） | Space: O(B)
// @indexing 0..62 位 | Reset: 构造新实例 XorBasis()
// @notes zero 标记是否可表出 0（即出现过线性相关插入），用于第 k 小异或和（k 从 1 计）。

struct XorBasis {
  static constexpr int B = 62;
  ll b[B + 1]{};
  bool zero = false;
  void insert(ll x) {
    for (int i = B; i >= 0; --i) {
      if (!(x >> i & 1)) continue;
      if (!b[i]) { b[i] = x; return; }
      x ^= b[i];
    }
    zero = true;
  }
  ll query_max(ll x = 0) const {
    for (int i = B; i >= 0; --i) x = max(x, x ^ b[i]);
    return x;
  }
  void merge(const XorBasis& o) {
    zero |= o.zero;
    for (int i = B; i >= 0; --i) if (o.b[i]) insert(o.b[i]);
  }
  ll kth(ll k) const {  // 非空子集第 k 小（若 zero 为真第 1 小为 0）
    if (zero && --k == 0) return 0;
    vector<ll> d;
    for (int i = 0; i <= B; ++i) if (b[i]) {
      ll v = b[i];
      for (ll t : d) v = min(v, v ^ t);
      d.push_back(v);
    }
    for (int i = (int)d.size() - 1; i >= 0; --i)
      for (int j = i - 1; j >= 0; --j) d[i] = min(d[i], d[i] ^ d[j]);
    if (k >= (1LL << d.size())) return -1;
    ll res = 0;
    for (int i = 0; i < (int)d.size(); ++i) if (k >> i & 1) res ^= d[i];
    return res;
  }
};
