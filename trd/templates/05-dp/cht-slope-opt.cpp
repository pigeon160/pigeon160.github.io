// @name 斜率优化（CHT，含李超树平替） (05-dp)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3195
// @complexity Time: O(n) 单调斜率均摊 | Space: O(n)
// @indexing — | Reset: 构造新实例 CHTMin()
// @notes 要求插入直线斜率 k 严格递减、查询 x 单调递增；非单调直接改用李超线段树！

struct CHTMin {
  struct Line { ll k, b; ll eval(ll x) const { return k * x + b; } };
  deque<Line> q;
  static bool bad(Line a, Line b, Line c) {
    return (__int128)(b.b - a.b) * (b.k - c.k) >= (__int128)(c.b - b.b) * (a.k - b.k);
  }
  void add(ll k, ll b) {  // 斜率 k 递减插入
    Line nw{k, b};
    while (q.size() >= 2 && bad(q[q.size() - 2], q.back(), nw)) q.pop_back();
    q.push_back(nw);
  }
  ll query(ll x) {  // 查询 x 递增
    while (q.size() >= 2 && q[0].eval(x) >= q[1].eval(x)) q.pop_front();
    return q.front().eval(x);
  }
};
