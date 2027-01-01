// @name PBDS 与防卡 custom_hash (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3369
// @complexity Time: O(log n) 平衡树 / O(1) 哈希 | Space: O(n)
// @indexing 0-based order_of_key | Reset: 局部变量自动清空
// @notes splitmix64 custom_hash 彻底防 CF 针对 unordered_map 的卡常 hack。

struct CustomHash {
  static uint64_t splitmix64(uint64_t x) {
    x += 0x9e3779b97f4a7c15;
    x = (x ^ (x >> 30)) * 0xbf58476d1ce4e5b9;
    x = (x ^ (x >> 27)) * 0x94d049bb133111eb;
    return x ^ (x >> 31);
  }
  size_t operator()(uint64_t x) const {
    static const uint64_t salt = chrono::steady_clock::now().time_since_epoch().count();
    return splitmix64(x + salt);
  }
};
// unordered_map<ll, ll, CustomHash> mp;
// PBDS 需头 <ext/pb_ds/assoc_container.hpp>:
// template <class T> using ordered_set = __gnu_pbds::tree<T, __gnu_pbds::null_type, less<T>, __gnu_pbds::rb_tree_tag, __gnu_pbds::tree_order_statistics_node_update>;
