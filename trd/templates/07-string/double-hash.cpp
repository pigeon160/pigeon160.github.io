// @name 双模哈希（O(1) 区间截取与正反拼接） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3370
// @complexity Time: O(n) 预处理 / O(1) 查询 | Space: O(n)
// @indexing 1-based 闭区间 [l, r] | Reset: 构造新实例 DoubleHash(s)
// @notes 双模防碰撞；concat 可 O(1) 拼接两子串哈希，配合反串即可 O(1) 判回文。

struct DoubleHash {
  static constexpr ll M1 = 1000000007, M2 = 1000000009;
  static inline ll B1 = 0, B2 = 0;
  vector<ll> p1, p2, h1, h2;
  DoubleHash(const string& s) {
    if (!B1) {
      mt19937_64 rng(chrono::steady_clock::now().time_since_epoch().count());
      B1 = 131 + rng() % 1000000, B2 = 13331 + rng() % 1000000;
    }
    int n = (int)s.size();
    p1.assign(n + 1, 1), p2.assign(n + 1, 1), h1.assign(n + 1, 0), h2.assign(n + 1, 0);
    for (int i = 1; i <= n; ++i) {
      p1[i] = p1[i - 1] * B1 % M1, p2[i] = p2[i - 1] * B2 % M2;
      h1[i] = (h1[i - 1] * B1 + s[i - 1]) % M1;
      h2[i] = (h2[i - 1] * B2 + s[i - 1]) % M2;
    }
  }
  pair<ll, ll> get(int l, int r) const {
    return {(h1[r] - h1[l - 1] * p1[r - l + 1] % M1 + M1) % M1,
            (h2[r] - h2[l - 1] * p2[r - l + 1] % M2 + M2) % M2};
  }
  pair<ll, ll> concat(pair<ll, ll> a, pair<ll, ll> b, int len_b) const {
    return {(a.first * p1[len_b] + b.first) % M1, (a.second * p2[len_b] + b.second) % M2};
  }
};
