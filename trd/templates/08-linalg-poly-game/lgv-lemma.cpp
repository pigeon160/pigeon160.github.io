// @name LGV 引理 (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P6657
// @complexity Time: O(k^3) | Space: O(k^2)
// @indexing 0-based 起点/终点数组 | Reset: 纯函数无全局状态
// @notes DAG 上 k 组起点 A 与终点 B 的不相交路径方案数 = det(M)，M[i][j] = ways(A[i] -> B[j])。

ll lgv_count(int k, const vector<vector<ll>>& ways, ll mod) {  // ways[i][j] = paths(A_i -> B_j)
  auto a = ways;
  ll det = 1;
  for (int i = 0; i < k; ++i)
    for (int j = 0; j < k; ++j) a[i][j] = (a[i][j] % mod + mod) % mod;
  for (int i = 0; i < k; ++i) {
    for (int j = i + 1; j < k; ++j) {
      while (a[j][i]) {
        ll t = a[i][i] / a[j][i];
        if (t) for (int c = i; c < k; ++c) a[i][c] = (a[i][c] - t * a[j][c] % mod + mod) % mod;
        swap(a[i], a[j]), det = (mod - det) % mod;
      }
    }
    det = det * a[i][i] % mod;
    if (!det) return 0;
  }
  return det;
}
