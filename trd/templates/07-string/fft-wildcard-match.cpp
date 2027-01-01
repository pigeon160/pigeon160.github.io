// @name FFT 带通配符字符串匹配 (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4173
// @complexity Time: O(n log n) | Space: O(n)
// @indexing 0-based | Reset: 纯函数返回所有匹配起点
// @notes 将通配符 * 映射为 0，判定式 sum (A-B)^2 * A * B == 0 拆成 3 次卷积即可精确匹配。

vector<int> wildcard_match(const string& text, const string& pat, auto conv, ll mod) {
  int n = (int)text.size(), m = (int)pat.size();
  vector<ll> a(n), b(m), a2(n), b2(m), a3(n), b3(m);
  for (int i = 0; i < n; ++i) {
    ll v = text[i] == '*' ? 0 : (text[i] - 'a' + 1);
    a[i] = v, a2[i] = v * v % mod, a3[i] = a2[i] * v % mod;
  }
  for (int i = 0; i < m; ++i) {
    ll v = pat[m - 1 - i] == '*' ? 0 : (pat[m - 1 - i] - 'a' + 1);
    b[i] = v, b2[i] = v * v % mod, b3[i] = b2[i] * v % mod;
  }
  auto c1 = conv(a3, b), c2 = conv(a2, b2), c3 = conv(a, b3);
  vector<int> ans;
  for (int i = m - 1; i < n; ++i) {
    ll val = (c1[i] - 2 * c2[i] % mod + c3[i] + mod) % mod;
    if (!val) ans.push_back(i - m + 1);
  }
  return ans;
}
