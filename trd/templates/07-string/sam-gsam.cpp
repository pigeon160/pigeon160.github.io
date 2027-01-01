// @name 后缀自动机（SAM 与广义 SAM） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3804
// @complexity Time: O(n)（字符集 26） | Space: O(2n * 26)
// @indexing 根为 0 | Reset: 构造新实例 SAM()
// @notes 广义 SAM 只需每次插入新串前重置 last = 0 并特判 ch[c] 已存在分支；总本质不同子串 = sum len[i] - len[link[i]]。

struct SAM {
  struct Node { array<int, 26> ch{}; int link = -1, len = 0; };
  vector<Node> st = {{}};
  int last = 0;
  void extend(char ch) {
    int c = ch - 'a', cur = (int)st.size();
    st.push_back({{}, -1, st[last].len + 1});
    int p = last;
    while (p != -1 && !st[p].ch[c]) st[p].ch[c] = cur, p = st[p].link;
    if (p == -1) st[cur].link = 0;
    else {
      int q = st[p].ch[c];
      if (st[p].len + 1 == st[q].len) st[cur].link = q;
      else {
        int clone = (int)st.size();
        st.push_back({st[q].ch, st[q].link, st[p].len + 1});
        while (p != -1 && st[p].ch[c] == q) st[p].ch[c] = clone, p = st[p].link;
        st[q].link = st[cur].link = clone;
      }
    }
    last = cur;
  }
  void add_str(const string& s) { for (char c : s) extend(c); }
};
