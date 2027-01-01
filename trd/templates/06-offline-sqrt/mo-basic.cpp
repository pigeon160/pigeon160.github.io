// @name 普通莫队（奇偶化排序） (06-offline-sqrt)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1494
// @complexity Time: O(n sqrt(q)) | Space: O(n + q)
// @indexing 1-based 闭区间 [l, r] | Reset: 纯函数无全局状态
// @notes 奇偶化排序减少一半右端点回扫；扩区间先 ++r/--l 再 add，缩区间先 del 再 ++l/--r。

struct MoQuery { int l, r, id; };
void run_mo(int n, vector<MoQuery>& qs, auto add, auto del, auto record) {
  int B = max(1, (int)(n / max(1.0, sqrt((double)qs.size()))));
  sort(qs.begin(), qs.end(), [&](const auto& a, const auto& b) {
    int ba = a.l / B, bb = b.l / B;
    return ba != bb ? ba < bb : ((ba & 1) ? a.r > b.r : a.r < b.r);
  });
  int L = 1, R = 0;
  for (auto [l, r, id] : qs) {
    while (L > l) add(--L);
    while (R < r) add(++R);
    while (L < l) del(L++);
    while (R > r) del(R--);
    record(id);
  }
}
