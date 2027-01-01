// @name 单调栈与单调队列进阶 (02-ds)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1886
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 纯函数无全局状态
// @notes prev_less 传入 n 与 a[1..n]；sliding_min 返回长度为 n - k + 1 的滑窗最小值。

vector<int> prev_less(int n, const vector<ll>& a) {
  vector<int> res(n + 1, 0), stk;
  for (int i = 1; i <= n; ++i) {
    while (!stk.empty() && a[stk.back()] >= a[i]) stk.pop_back();
    if (!stk.empty()) res[i] = stk.back();
    stk.push_back(i);
  }
  return res;
}

vector<ll> sliding_min(int n, const vector<ll>& a, int k) {
  deque<int> q;
  vector<ll> res;
  for (int i = 1; i <= n; ++i) {
    while (!q.empty() && a[q.back()] >= a[i]) q.pop_back();
    q.push_back(i);
    if (q.front() <= i - k) q.pop_front();
    if (i >= k) res.push_back(a[q.front()]);
  }
  return res;
}
