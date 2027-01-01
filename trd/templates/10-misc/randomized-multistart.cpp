// @name 随机化算法（卡时多轮采样） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2503
// @complexity Time: O(卡时上限) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 利用 chrono::steady_clock 精确卡时（如 0.8 * TL），防止多轮随机化超时。

auto time_bounded_sample(double limit_sec, auto trial) {
  auto t0 = chrono::steady_clock::now();
  auto elapsed = [&]() {
    return chrono::duration<double>(chrono::steady_clock::now() - t0).count();
  };
  auto best = trial();
  while (elapsed() < limit_sec) {
    auto cur = trial();
    if (cur < best) best = cur;
  }
  return best;
}
