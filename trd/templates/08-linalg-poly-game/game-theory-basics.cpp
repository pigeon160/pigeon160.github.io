// @name 博弈论基础速查（SG / Nim / Anti-Nim / 阶梯 / 威佐夫 / Fibonacci） (08-linalg-poly-game)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P2197
// @complexity Time: O(n) / O(1) | Space: O(1)
// @indexing — | Reset: 纯函数无全局状态
// @notes SG 定理：和游戏 SG = 各子游戏 SG 异或；Nim 先手必胜 <=> XOR != 0。

bool nim_win(const vector<ll>& a) {
  ll s = 0;
  for (ll x : a) s ^= x;
  return s != 0;
}

bool anti_nim_win(const vector<ll>& a) {
  ll s = 0, mx = 0;
  for (ll x : a) s ^= x, mx = max(mx, x);
  return mx == 1 ? (s == 0) : (s != 0);
}

bool wythoff_win(ll a, ll b) {  // 两堆石子，每次取一堆或两堆同取
  if (a > b) swap(a, b);
  ll k = (ll)((b - a) * (1.0 + sqrtl(5.0)) / 2.0);
  return k != a;
}

int mex(const vector<int>& vals) {
  vector<int> vis(vals.size() + 2, 0);
  for (int x : vals) if (x >= 0 && x <= (int)vals.size()) vis[x] = 1;
  int r = 0;
  while (vis[r]) ++r;
  return r;
}
