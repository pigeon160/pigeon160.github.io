// @name Miller-Rabin + Pollard-Rho 大数分解 (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4718
// @complexity Time: O(n^(1/4)) 期望 | Space: O(log n)
// @indexing — | Reset: 纯函数无全局状态
// @notes 确定性 Miller-Rabin 基 {2,325,9375,28178,450775,9780504,1795265022} 覆盖全部 64 位整数！

ll pmul(ll a, ll b, ll m) { return (ll)((__int128)a * b % m); }
ll ppow(ll a, ll b, ll m) {
  ll r = 1;
  for (a %= m; b; b >>= 1, a = pmul(a, a, m)) if (b & 1) r = pmul(r, a, m);
  return r;
}
bool is_prime(ll n) {
  if (n < 2 || n % 6 % 4 != 1) return (n | 1) == 3;
  ll s = countr_zero((uint64_t)(n - 1)), d = (n - 1) >> s;
  for (ll a : {2, 325, 9375, 28178, 450775, 9780504, 1795265022}) {
    if (a % n == 0) continue;
    ll x = ppow(a, d, n), i = s;
    while (x != 1 && x != n - 1 && a % n && i--) x = pmul(x, x, n);
    if (x != n - 1 && i != s) return false;
  }
  return true;
}
ll pollard(ll n) {
  auto f = [&](ll x) { return (pmul(x, x, n) + 1) % n; };
  ll x = 0, y = 0, t = 30, prd = 2, i = 1, q;
  while (t++ % 40 || gcd(prd, n) == 1) {
    if (x == y) x = ++i, y = f(x);
    if ((q = pmul(prd, max(x, y) - min(x, y), n))) prd = q;
    x = f(x), y = f(f(y));
  }
  return gcd(prd, n);
}
void factor(ll n, vector<ll>& out) {
  if (n == 1) return;
  if (is_prime(n)) { out.push_back(n); return; }
  ll d = pollard(n);
  factor(d, out), factor(n / d, out);
}
