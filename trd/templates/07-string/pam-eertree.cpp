// @name 回文自动机（PAM / Eertree） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5496
// @complexity Time: O(n) | Space: O(n * 26)
// @indexing 0 为偶根(len=0)，1 为奇根(len=-1) | Reset: 构造新实例 PAM()
// @notes 总本质不同回文子串数 = st.size() - 2；num[p] 记录以当前位置结尾的回文后缀数。

struct PAM {
  struct Node { array<int, 26> ch{}; int fail = 0, len = 0, cnt = 0, dep = 0; };
  vector<Node> st = {{{}, 1, 0, 0, 0}, {{}, 0, -1, 0, 0}};
  string s = "#";
  int last = 0;
  int get_fail(int p, int i) const {
    while (s[i - st[p].len - 1] != s[i]) p = st[p].fail;
    return p;
  }
  void extend(char ch) {
    s.push_back(ch);
    int i = (int)s.size() - 1, c = ch - 'a', p = get_fail(last, i);
    if (!st[p].ch[c]) {
      int np = (int)st.size();
      st.push_back({});
      st[np].len = st[p].len + 2;
      st[np].fail = st[get_fail(st[p].fail, i)].ch[c];
      st[np].dep = st[st[np].fail].dep + 1;
      st[p].ch[c] = np;
    }
    last = st[p].ch[c], ++st[last].cnt;
  }
};
