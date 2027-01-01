// @name 颜色段均摊（ODT / map 维护区间推平） (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/CF896C
// @complexity Time: O(m log n) 随机推平期望 | Space: O(n)
// @indexing 1-based 闭区间 [l, r] | Reset: 构造新实例 ODT(n, init_val)
// @notes 无 mutable 版：mp[pos] 存从 pos 起的颜色，哨兵 mp[n+1]=0；先 split(r+1) 再 split(l)。

struct ODT {
  int n;
  map<int, ll> mp;
  ODT(int n_, ll v = 0) : n(n_) { mp[1] = v, mp[n + 1] = 0; }
  auto split(int pos) {
    auto it = mp.lower_bound(pos);
    if (it != mp.end() && it->first == pos) return it;
    return mp.emplace(pos, prev(it)->second).first;
  }
  void assign(int l, int r, ll v) {  // 区间 [l, r] 推平为 v
    auto itr = split(r + 1), itl = split(l);
    mp.erase(itl, itr), mp[l] = v;
  }
};
