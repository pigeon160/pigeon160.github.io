// @name 笛卡尔树 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P5854
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 纯函数返回 {lc, rc, root}
// @notes 小根笛卡尔树：a[i] > a[j] 改为 < 即大根；子树对应极长最小值管辖区间。

tuple<vector<int>, vector<int>, int> cartesian_min(int n, const vector<ll>& a) {
  vector<int> lc(n + 1, 0), rc(n + 1, 0), stk;
  for (int i = 1; i <= n; ++i) {
    int last = 0;
    while (!stk.empty() && a[stk.back()] > a[i]) last = stk.back(), stk.pop_back();
    if (!stk.empty()) rc[stk.back()] = i;
    lc[i] = last, stk.push_back(i);
  }
  return {lc, rc, stk.empty() ? 0 : stk.front()};
}
