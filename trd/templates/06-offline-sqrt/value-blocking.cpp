// @name 值域分块 (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4396
// @complexity Time: O(1) 单点改 / O(sqrt(V)) 查 | Space: O(V)
// @indexing 1-based 值域 [1, V] | Reset: 构造新实例 ValueBlock(V)
// @notes 配合莫队平衡复杂度：O(1) 插入删除 + O(sqrt(V)) 查询第 k 小/区间和。

struct ValueBlock {
  int V, B;
  vector<int> cnt, bsum;
  ValueBlock(int V_) : V(V_), B(max(1, (int)sqrt((double)V_))), cnt(V_ + 1), bsum(V_ / B + 2) {}
  void add(int x, int d = 1) { cnt[x] += d, bsum[(x - 1) / B] += d; }
  int kth(int k) const {
    int b = 0;
    while (bsum[b] < k) k -= bsum[b++];
    for (int i = b * B + 1; i <= min(V, (b + 1) * B); ++i) {
      if (cnt[i] >= k) return i;
      k -= cnt[i];
    }
    return -1;
  }
};
