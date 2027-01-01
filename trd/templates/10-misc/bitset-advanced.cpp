// @name bitset 进阶（_Find_first/_Find_next 与倍增长度封装） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3674
// @complexity Time: O(N / w) 位运算 / O(popcount) 遍历 1 位 | Space: O(N / 8)
// @indexing 0-based | Reset: bs.reset()
// @notes _Find_first/_Find_next 为 libstdc++ 扩展，只跳过 0 位直达下一个 1 位。

template <size_t N>
vector<int> bitset_ones(const bitset<N>& bs) {
  vector<int> pos;
  for (size_t i = bs._Find_first(); i < N; i = bs._Find_next(i)) pos.push_back((int)i);
  return pos;
}

template <int K = 16>
void dispatch_bitset(int n, auto&& fn) {
  if constexpr (K > (1 << 18)) return;
  else if (n <= K) fn(bitset<K>{});
  else dispatch_bitset<K * 2>(n, fn);
}
