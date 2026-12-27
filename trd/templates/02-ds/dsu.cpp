// @name 并查集 DSU（路径压缩 + 按大小合并）
// @time O(alpha(n)) 均摊
// @space O(n)
// @indexing 0-based（若用 1-based 可构造 DSU(n + 1)）
// @notes 内置连通分量计数与 reset()；多测请复用 reset() 避免重复申请内存。

#include <numeric>
#include <utility>
#include <vector>

struct DSU {
  int n;
  int comp;
  std::vector<int> parent;
  std::vector<int> sz;

  explicit DSU(int n = 0) { reset(n); }

  void reset(int new_n) {
    n = new_n;
    comp = new_n;
    parent.resize(new_n);
    std::iota(parent.begin(), parent.end(), 0);
    sz.assign(new_n, 1);
  }

  int find(int x) {
    if (parent[x] == x) return x;
    return parent[x] = find(parent[x]);
  }

  bool same(int x, int y) { return find(x) == find(y); }

  bool merge(int x, int y) {
    x = find(x);
    y = find(y);
    if (x == y) return false;
    if (sz[x] < sz[y]) std::swap(x, y);
    parent[y] = x;
    sz[x] += sz[y];
    --comp;
    return true;
  }

  int size(int x) { return sz[find(x)]; }

  int components() const { return comp; }
};
