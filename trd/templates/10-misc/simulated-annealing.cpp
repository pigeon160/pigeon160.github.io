// @name 模拟退火（SA）与爬山 (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1337
// @complexity Time: O(卡时) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes 经典 Metropolis 准则：更优必接收，较差以 exp(-delta / T) 概率接收；卡时多轮启动最稳。

template <class State>
pair<double, State> sim_anneal(State cur, auto energy, auto perturb, double t0 = 1e4, double t1 = 1e-8, double rate = 0.996) {
  mt19937_64 rng((uint64_t)chrono::steady_clock::now().time_since_epoch().count());
  uniform_real_distribution<double> uni(0.0, 1.0);
  double cur_e = energy(cur), best_e = cur_e;
  State best = cur;
  for (double t = t0; t > t1; t *= rate) {
    State nxt = perturb(cur, t, rng);
    double nxt_e = energy(nxt), d = nxt_e - cur_e;
    if (d < 0 || exp(-d / t) > uni(rng)) cur = move(nxt), cur_e = nxt_e;
    if (cur_e < best_e) best = cur, best_e = cur_e;
  }
  return {best_e, best};
}
