// @name 工程底盘（编译命令 / duipai.sh / mt19937_64 生成器 / mkfifo 交互脚本） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1001
// @complexity Time: O(1) | Space: O(1)
// @indexing — | Reset: 静态随机引擎
// @notes 配套脚本 duipai.sh 与 mkfifo 见首页附录 front-init.md；此处封装 mt19937_64 随机工具。

struct Rng {
  mt19937_64 eng{(uint64_t)chrono::steady_clock::now().time_since_epoch().count()};
  ll randint(ll l, ll r) { return uniform_int_distribution<ll>(l, r)(eng); }
  vector<int> rand_perm(int n) {
    vector<int> p(n + 1);
    iota(p.begin(), p.end(), 0);
    shuffle(p.begin() + 1, p.end(), eng);
    return p;
  }
  vector<pair<int, int>> rand_tree(int n) {
    vector<pair<int, int>> e;
    for (int i = 2; i <= n; ++i) e.push_back({(int)randint(1, i - 1), i});
    return e;
  }
};
