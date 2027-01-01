// @name 异或哈希与和哈希（Xor-Hashing） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF1175F
// @complexity Time: O(n + q) | Space: O(n)
// @indexing 1-based | Reset: 每次赋新随机权重
// @notes Xor-Hashing 判出现次数奇偶（每个元素偶次等价于异或为 0）；和哈希判多重集相等。

struct XorHash {
  mt19937_64 rng{(uint64_t)chrono::steady_clock::now().time_since_epoch().count()};
  vector<uint64_t> w, px, ps;
  XorHash(int max_val, const vector<int>& a) : w(max_val + 1), px(a.size()), ps(a.size()) {
    for (int i = 1; i <= max_val; ++i) w[i] = rng();
    for (int i = 1; i < (int)a.size(); ++i) {
      px[i] = px[i - 1] ^ w[a[i]];
      ps[i] = ps[i - 1] + w[a[i]];
    }
  }
  uint64_t seg_xor(int l, int r) const { return px[r] ^ px[l - 1]; }
  uint64_t seg_sum(int l, int r) const { return ps[r] - ps[l - 1]; }
};
