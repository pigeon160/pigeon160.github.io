// @name 二次离线莫队 (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4887
// @complexity Time: O(n sqrt(q))（去 log） | Space: O(n + q)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 将莫队移动时每次 O(log n) 贡献查询拆成前缀差分并二次离线到对应前缀点统一 O(1) 扫描。

struct SecOffTask { int l, r, qid, sign; };
vector<pair<int, vector<SecOffTask>>> build_secondary_offline(
    int n, const vector<pair<int, int>>& qs) {
  int m = (int)qs.size(), B = max(1, (int)(n / max(1.0, sqrt((double)m))));
  vector<int> ord(m); iota(ord.begin(), ord.end(), 0);
  sort(ord.begin(), ord.end(), [&](int i, int j) {
    int bi = qs[i].first / B, bj = qs[j].first / B;
    return bi != bj ? bi < bj : ((bi & 1) ? qs[i].second > qs[j].second : qs[i].second < qs[j].second);
  });
  vector<pair<int, vector<SecOffTask>>> tasks(n + 1);
  int L = 1, R = 0;
  for (int id : ord) {
    auto [l, r] = qs[id];
    if (R < r) tasks[L - 1].second.push_back({R + 1, r, id, -1}), R = r;
    if (L > l) tasks[R].second.push_back({l, L - 1, id, 1}), L = l;
    if (R > r) tasks[L - 1].second.push_back({r + 1, R, id, 1}), R = r;
    if (L < l) tasks[R].second.push_back({L, l - 1, id, -1}), L = l;
  }
  return tasks;
}
