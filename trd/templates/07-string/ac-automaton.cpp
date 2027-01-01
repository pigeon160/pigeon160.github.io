// @name AC 自动机（Trie 图 + fail 树拓扑与 DP） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5357
// @complexity Time: O(sum |p| * 26 + |S|) | Space: O(sum |p| * 26)
// @indexing 根为 0 | Reset: 构造新实例 ACAM()
// @notes build 后自动补全为 Trie 图（无需跳 fail）；按 BFS 逆序累加 fail 树统计所有模式串出现次数。

struct ACAM {
  struct Node { array<int, 26> ch{}; int fail = 0; };
  vector<Node> tr = {{}};
  vector<int> order;
  int insert(const string& s) {
    int p = 0;
    for (char c : s) {
      int x = c - 'a';
      if (!tr[p].ch[x]) tr[p].ch[x] = (int)tr.size(), tr.push_back({});
      p = tr[p].ch[x];
    }
    return p;
  }
  void build() {
    queue<int> q;
    for (int i = 0; i < 26; ++i) if (tr[0].ch[i]) q.push(tr[0].ch[i]);
    while (!q.empty()) {
      int u = q.front(); q.pop(), order.push_back(u);
      for (int i = 0; i < 26; ++i) {
        int& v = tr[u].ch[i];
        if (v) tr[v].fail = tr[tr[u].fail].ch[i], q.push(v);
        else v = tr[tr[u].fail].ch[i];
      }
    }
  }
};
