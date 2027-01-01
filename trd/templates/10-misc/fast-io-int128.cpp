// @name fread 快读与 __int128 读写 (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P10815
// @complexity Time: O(输出/输入字节数) | Space: O(1MB) 缓冲
// @indexing — | Reset: 全局缓冲读入 EOF 后结束
// @notes fread 快读比关同步 cin 再快 2-3 倍；同时提供 __int128 的安全读写函数。

using i128 = __int128_t;
namespace FastIO {
  static char buf[1 << 20];
  static int p1 = 0, p2 = 0;
  char gc() {
    if (p1 == p2) p2 = (int)fread(buf, 1, sizeof(buf), stdin), p1 = 0;
    return p1 == p2 ? EOF : buf[p1++];
  }
  i128 read_i128() {
    i128 x = 0, s = 1;
    char c = gc();
    while (c != '-' && !isdigit(c) && c != EOF) c = gc();
    if (c == '-') s = -1, c = gc();
    for (; isdigit(c); c = gc()) x = x * 10 + (c - '0');
    return x * s;
  }
  void write_i128(i128 x) {
    if (x < 0) putchar('-'), x = -x;
    char s[45]; int t = 0;
    do { s[t++] = (char)('0' + (int)(x % 10)), x /= 10; } while (x);
    while (t--) putchar(s[t]);
  }
}
