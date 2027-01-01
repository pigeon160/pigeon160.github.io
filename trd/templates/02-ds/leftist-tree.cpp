// @name 可并堆（左偏树） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3377
// @complexity Time: O(log n) 合并/弹顶 | Space: O(n)
// @indexing 1-based 节点编号 | Reset: 构造新实例 LeftistTree(n)
// @notes 小根可并堆；合并两堆返回新根，维护 dist（到最近空儿子的距离）保证树高平衡。

struct LeftistTree {
  vector<ll> val;
  vector<int> l, r, dist;
  LeftistTree(int n) : val(n + 1), l(n + 1, 0), r(n + 1, 0), dist(n + 1, -1) {}
  int merge(int x, int y) {
    if (!x || !y) return x | y;
    if (val[x] > val[y] || (val[x] == val[y] && x > y)) swap(x, y);
    r[x] = merge(r[x], y);
    if (dist[l[x]] < dist[r[x]]) swap(l[x], r[x]);
    dist[x] = dist[r[x]] + 1;
    return x;
  }
  int pop(int root) { return merge(l[root], r[root]); }
};
