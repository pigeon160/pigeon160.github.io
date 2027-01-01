// @name Trie 与 0-1 Trie（含可持久化） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4551
// @complexity Time: O(B) 单次查询/插入 | Space: O(nB)
// @indexing 根为节点 1（可持久化根 0 空） | Reset: 构造新实例 BinaryTrie(bits)
// @notes max_xor(x) 求与 x 异或最大值；insert 维护 cnt 即可轻松扩展删数与第 k 大。

struct BinaryTrie {
  struct Node { int ch[2] = {0, 0}, cnt = 0; };
  int B;
  vector<Node> tr = {{}, {}};
  BinaryTrie(int bits = 30) : B(bits) {}
  void insert(int x, int d = 1) {
    int p = 1;
    tr[p].cnt += d;
    for (int i = B; i >= 0; --i) {
      int b = (x >> i) & 1;
      if (!tr[p].ch[b]) tr[p].ch[b] = (int)tr.size(), tr.push_back({});
      p = tr[p].ch[b], tr[p].cnt += d;
    }
  }
  int max_xor(int x) const {
    int p = 1, res = 0;
    for (int i = B; i >= 0; --i) {
      int b = (x >> i) & 1;
      if (tr[p].ch[!b] && tr[tr[p].ch[!b]].cnt > 0) res |= (1 << i), p = tr[p].ch[!b];
      else p = tr[p].ch[b];
    }
    return res;
  }
};
