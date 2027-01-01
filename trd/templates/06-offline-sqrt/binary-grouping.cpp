// @name 二进制分组（静态结构动态化） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF710F
// @complexity Time: O(n log n) 均摊重建 | Space: O(n)
// @indexing — | Reset: 构造新实例 BinaryGroup<T>()
// @notes 把只支持静态构建的结构（如 AC 自动机、凸包）动态化为支持在线插入与查询！

template <class Item, class Struct>
struct BinaryGroup {
  vector<vector<Item>> groups;
  vector<Struct> structs;
  void insert(const Item& x, auto build_fn) {
    groups.push_back({x});
    while (groups.size() >= 2 && groups[groups.size() - 1].size() == groups[groups.size() - 2].size()) {
      auto tail = move(groups.back()); groups.pop_back();
      structs.pop_back();
      groups.back().insert(groups.back().end(), tail.begin(), tail.end());
    }
    if (structs.size() < groups.size()) structs.push_back(build_fn(groups.back()));
    else structs.back() = build_fn(groups.back());
  }
};
