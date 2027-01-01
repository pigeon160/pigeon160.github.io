// @name bitset 串匹配（支持单点修改） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF914F
// @complexity Time: O(|S| |P| / w) 查询 / O(1) 单点改 | Space: O(26 * |S| / w)
// @indexing 0-based | Reset: 构造新实例 BitsetMatch<N>(s)
// @notes 原生支持单点修改字符与区间 [l, r] 内模式串出现次数统计！

template <size_t N>
struct BitsetMatch {
  array<bitset<N>, 26> pos;
  string s;
  BitsetMatch(const string& str) : s(str) {
    for (size_t i = 0; i < s.size(); ++i) pos[s[i] - 'a'].set(i);
  }
  void set_char(int i, char c) {
    pos[s[i] - 'a'].reset(i), s[i] = c, pos[c - 'a'].set(i);
  }
  int count(int l, int r, const string& p) const {  // 0-based 闭区间 [l, r]
    if (r - l + 1 < (int)p.size()) return 0;
    bitset<N> ans; ans.set();
    for (size_t i = 0; i < p.size(); ++i) ans &= (pos[p[i] - 'a'] >> i);
    return (int)((ans >> l).count() - (ans >> (r - (int)p.size() + 2)).count());
  }
};
