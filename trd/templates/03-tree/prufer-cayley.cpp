// @name Prüfer 序列与 Cayley 公式 (03-tree)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6086
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based（根为 n） | Reset: 纯函数无全局状态
// @notes Cayley 公式：n 个有标号点无根树数量 = n^(n-2)；Prüfer 序列与树一一双射。

vector<int> tree_to_prufer(int n, const vector<int>& fa) {  // 以 n 为根
  vector<int> deg(n + 1, 0), pr(n - 1, 0);
  for (int i = 1; i < n; ++i) ++deg[fa[i]];
  for (int i = 1, ptr = 1; i <= n - 2; ++i) {
    while (deg[ptr]) ++ptr;
    pr[i] = fa[ptr];
    int p = fa[ptr];
    while (--deg[p] == 0 && p < ptr && i < n - 2) pr[++i] = fa[p], p = fa[p];
    ++ptr;
  }
  return pr;
}
vector<int> prufer_to_tree(int n, const vector<int>& pr) {  // pr[1..n-2]
  vector<int> deg(n + 1, 0), fa(n + 1, 0);
  for (int i = 1; i <= n - 2; ++i) ++deg[pr[i]];
  for (int i = 1, ptr = 1; i <= n - 2; ++i) {
    while (deg[ptr]) ++ptr;
    fa[ptr] = pr[i];
    int p = pr[i];
    while (--deg[p] == 0 && p < ptr && i < n - 2) fa[p] = pr[++i], p = pr[i];
    ++ptr;
  }
  for (int i = 1; i < n; ++i) if (!fa[i]) fa[i] = n;
  return fa;
}
