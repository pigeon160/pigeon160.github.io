// @name Boyer-Moore 摩尔投票（扩展 1/k 绝对众数） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3567
// @complexity Time: O(n k) | Space: O(k)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes 候选集维护至多 k-1 个 (值, 计数)；若需确切判定出现 > n/k 需再扫一遍验证。

vector<ll> majority_candidates(int n, const vector<ll>& a, int k) {
  vector<pair<ll, int>> cands;  // 最多保留 k - 1 个候选
  for (int i = 1; i <= n; ++i) {
    bool hit = false;
    for (auto& [val, cnt] : cands) if (val == a[i]) { ++cnt, hit = true; break; }
    if (hit) continue;
    if ((int)cands.size() < k - 1) cands.push_back({a[i], 1});
    else {
      for (auto& [val, cnt] : cands) --cnt;
      erase_if(cands, [](const auto& p) { return p.second == 0; });
    }
  }
  vector<ll> res;
  for (auto [val, cnt] : cands) res.push_back(val);
  return res;
}
