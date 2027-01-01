// @name 回滚莫队（只加不减） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/AT_joisc2014_c
// @complexity Time: O(n sqrt(q)) | Space: O(n)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 只加不减！适用于最大值/历史重要度等难以删除但易插入+快照回退的维护量。

void run_mo_rollback(int n, vector<pair<int, int>> qs, vector<int> ids,
                     auto add, auto snapshot, auto rollback, auto reset_all, auto brute, auto record) {
  int B = max(1, (int)sqrt((double)n)), m = (int)qs.size();
  vector<int> ord(m); iota(ord.begin(), ord.end(), 0);
  sort(ord.begin(), ord.end(), [&](int i, int j) {
    int bi = qs[i].first / B, bj = qs[j].first / B;
    return bi != bj ? bi < bj : qs[i].second < qs[j].second;
  });
  int last_blk = -1, R = 0;
  for (int idx : ord) {
    auto [l, r] = qs[idx];
    int blk = l / B, br = min(n, (blk + 1) * B - 1);
    if (blk != last_blk) reset_all(), last_blk = blk, R = br;
    if (r <= br) { brute(l, r, ids[idx]); continue; }
    while (R < r) add(++R);
    auto snap = snapshot();
    for (int i = br; i >= l; --i) add(i);
    record(ids[idx]);
    rollback(snap);
  }
}
