// @name 按秩合并可撤销并查集 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5787
// @complexity Time: O(log n) 单次 | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 RollbackDSU(n)
// @notes 严禁路径压缩；配合线段树分治，用 snapshot()/rollback(t) 回退。

struct RollbackDSU {
  int comp;
  vector<int> p, sz;
  vector<pair<int, int>> his;
  RollbackDSU(int n) : comp(n), p(n + 1), sz(n + 1, 1) { iota(p.begin(), p.end(), 0); }
  int find(int x) const { while (p[x] != x) x = p[x]; return x; }
  int snapshot() const { return (int)his.size(); }
  bool merge(int x, int y) {
    x = find(x), y = find(y);
    if (x == y) return false;
    if (sz[x] < sz[y]) swap(x, y);
    his.push_back({y, sz[x]}), p[y] = x, sz[x] += sz[y], --comp;
    return true;
  }
  void rollback(int t) {
    while ((int)his.size() > t) {
      auto [y, old_sz] = his.back(); his.pop_back();
      sz[p[y]] = old_sz, p[y] = y, ++comp;
    }
  }
};
