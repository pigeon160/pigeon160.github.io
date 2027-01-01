// @name Min-Max 容斥 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4707
// @complexity Time: O(2^n) | Space: O(2^n)
// @indexing 0-based 位掩码 | Reset: 纯函数无全局状态
// @notes E[max(S)] = sum_{T subset S, T!=0} (-1)^(|T|-1) E[min(T)]；期望意义下同样成立。

double minmax_ie_max_expect(int n, const vector<double>& e_min) {
  int full = 1 << n;
  double ans = 0;
  for (int mask = 1; mask < full; ++mask) {
    double sgn = (popcount((unsigned)mask) & 1) ? 1.0 : -1.0;
    ans += sgn * e_min[mask];
  }
  return ans;
}
