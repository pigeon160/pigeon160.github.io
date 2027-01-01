// @name 动态凸包（std::set 维护） (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF70D
// @complexity Time: O(log n) 插入/查询 | Space: O(n)
// @indexing — | Reset: 构造新实例 UpperHull()
// @notes 维护纯 ll 整数上凸壳（无 mutable）；下凸壳只需把插入点 y 取负再建一个实例！

struct UpperHull {
  map<ll, ll> mp;
  static bool bad(pair<ll, ll> a, pair<ll, ll> b, pair<ll, ll> c) {
    return (__int128)(b.second - a.second) * (c.first - b.first) <=
           (__int128)(c.second - b.second) * (b.first - a.first);
  }
  bool inside(ll x, ll y) const {
    auto it = mp.lower_bound(x);
    if (it == mp.end()) return false;
    if (it->first == x) return y <= it->second;
    if (it == mp.begin()) return false;
    auto pv = prev(it);
    return (__int128)(y - pv->second) * (it->first - pv->first) <=
           (__int128)(it->second - pv->second) * (x - pv->first);
  }
  void add(ll x, ll y) {
    if (inside(x, y)) return;
    mp[x] = y;
    auto it = mp.find(x);
    while (next(it) != mp.end() && next(next(it)) != mp.end() && bad(*it, *next(it), *next(next(it)))) mp.erase(next(it));
    while (it != mp.begin() && prev(it) != mp.begin() && bad(*prev(prev(it)), *prev(it), *it)) mp.erase(prev(it));
  }
};
