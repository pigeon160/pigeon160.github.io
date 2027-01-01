// @name 后缀数组（SA + height + ST 表查 LCP） (07-string)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3809
// @complexity Time: O(n log n) 建表 / O(1) LCP | Space: O(n log n)
// @indexing 0-based（sa[0..n-1]） | Reset: 构造新实例 SA(s)
// @notes height[i] = LCP(sa[i-1], sa[i])；配合 ST 表即可 O(1) 查任意两后缀 LCP。

struct SuffixArray {
  vector<int> sa, rk, lcp;
  SuffixArray(const string& s) {
    int n = (int)s.size(), lim = max(256, n + 1);
    sa.resize(n), rk.assign(n, 0);
    vector<int> x(n), y(n), c(lim, 0);
    for (int i = 0; i < n; ++i) ++c[x[i] = (unsigned char)s[i]];
    for (int i = 1; i < lim; ++i) c[i] += c[i - 1];
    for (int i = n - 1; i >= 0; --i) sa[--c[x[i]]] = i;
    for (int k = 1; k < n; k <<= 1) {
      int p = 0;
      for (int i = n - k; i < n; ++i) y[p++] = i;
      for (int i = 0; i < n; ++i) if (sa[i] >= k) y[p++] = sa[i] - k;
      fill(c.begin(), c.begin() + lim, 0);
      for (int i = 0; i < n; ++i) ++c[x[y[i]]];
      for (int i = 1; i < lim; ++i) c[i] += c[i - 1];
      for (int i = n - 1; i >= 0; --i) sa[--c[x[y[i]]]] = y[i];
      swap(x, y);
      x[sa[0]] = 0, p = 1;
      for (int i = 1; i < n; ++i) {
        int a = sa[i - 1], b = sa[i];
        bool eq = (y[a] == y[b]) && ((a + k < n ? y[a + k] : -1) == (b + k < n ? y[b + k] : -1));
        x[b] = eq ? p - 1 : p++;
      }
      if (p == n) break;
      lim = p;
    }
    rk = x, lcp.assign(n, 0);
    for (int i = 0, h = 0; i < n; ++i) {
      if (!rk[i]) continue;
      int j = sa[rk[i] - 1];
      while (i + h < n && j + h < n && s[i + h] == s[j + h]) ++h;
      lcp[rk[i]] = h;
      if (h) --h;
    }
  }
};
