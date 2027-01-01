// @name 欧拉筛（同步筛 φ/μ/d 与最小质因子） (04-math)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P3383
// @complexity Time: O(n) | Space: O(n)
// @indexing 1-based | Reset: 构造新实例 Sieve(n)
// @notes 同步得到 primes、mpf（最小质因子）、phi、mu 与约数个数 d。

struct Sieve {
  vector<int> primes, mpf, phi, mu, d, cnt;
  Sieve(int n) : mpf(n + 1, 0), phi(n + 1, 0), mu(n + 1, 0), d(n + 1, 0), cnt(n + 1, 0) {
    phi[1] = mu[1] = d[1] = 1;
    for (int i = 2; i <= n; ++i) {
      if (!mpf[i]) {
        mpf[i] = i, primes.push_back(i);
        phi[i] = i - 1, mu[i] = -1, d[i] = 2, cnt[i] = 1;
      }
      for (int p : primes) {
        if (i * 1LL * p > n) break;
        int x = i * p;
        mpf[x] = p;
        if (i % p == 0) {
          phi[x] = phi[i] * p, mu[x] = 0;
          cnt[x] = cnt[i] + 1, d[x] = d[i] / (cnt[i] + 1) * (cnt[x] + 1);
          break;
        }
        phi[x] = phi[i] * (p - 1), mu[x] = -mu[i];
        cnt[x] = 1, d[x] = d[i] * 2;
      }
    }
  }
};
