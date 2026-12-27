# 末页救命表 · C++20 / STL 接口与高危雷区

## 1. `<bit>` 标准位运算头文件（C++20，参数必须为无符号整数）

> **高危提示**：`std::popcount` 等 `<bit>` 函数仅接受**无符号**整数类型（`unsigned` / `uint64_t` / `size_t`），传入有符号 `int` 会直接编译报错！

| 函数签名 | 作用 | 示例 / 等价 GCC 内建 |
| :--- | :--- | :--- |
| `std::popcount(x)` | 二进制 `1` 的个数 | `popcount(13u) == 3` / `__builtin_popcount(x)` |
| `std::countl_zero(x)` | 高位前导 `0` 个数 | `countl_zero(uint32_t(1)) == 31` |
| `std::countr_zero(x)` | 低位末尾 `0` 个数 | `countr_zero(12u) == 2` / `__builtin_ctz(x)` |
| `std::bit_width(x)` | 表示 `x` 所需最少位数（`0 → 0`） | `bit_width(8u) == 4` |
| `std::has_single_bit(x)` | 是否为 `2` 的幂（`0 → false`） | `has_single_bit(16u) == true` |
| `std::bit_floor(x)` | `<= x` 的最大 `2` 的幂（`0 → 0`） | `bit_floor(13u) == 8` |
| `std::bit_ceil(x)` | `>= x` 的最小 `2` 的幂 | `bit_ceil(13u) == 16` |

## 2. `__gnu_cxx::rope`（可持久化区间分裂/拼接/翻转黑科技）

```cpp
#include <ext/rope>
using namespace __gnu_cxx;
rope<char> r("hello");       // 也可用 rope<int>
r.insert(2, "XY");           // 在下标 2 插入，O(log n)
r.erase(2, 2);               // 删除 [2, 4)
auto sub = r.substr(1, 3);   // 截取 [1, 4)，O(log n)
auto copy = r;               // O(1) 可持久化快照（共享底层块）
```

> 仅在 GCC 环境可用；常数偏大，`n <= 10^5` 且时间充裕时使用；区间翻转需维护正反两个 `rope`。

## 3. `std::nth_element` 线性第 `k` 小

```cpp
// 将第 k 小元素（0-based）放到 a[k]，左侧 <= a[k]，右侧 >= a[k]，均摊 O(n)
std::nth_element(a.begin(), a.begin() + k, a.end());
int kth = a[k];
// 自定义降序求第 k 大（0-based）：
std::nth_element(a.begin(), a.begin() + k, a.end(), std::greater<int>());
```

> 注意：操作会**原地重排** `a`，但左侧与右侧内部**不保证有序**。

## 4. GCC 高危雷区清单（考场必避）

- **严禁开大数组 `std::deque<T> d[N]`**：libstdc++ 的每个空 `deque<int>` 默认预分配约 **512 字节**缓冲区（加控制结构），开 `deque<int> d[500000]` 即使一个元素都不 push 也会瞬间吃掉 **>250MB** 直接 **MLE**！
  - 替代方案：邻接表用 `vector<vector<int>>` 或链式前向星；0-1 BFS 只需单个 `deque` 或双端数组。
- **`std::unordered_map` 防卡常/防 Hack**：CF/ICPC 赛场存在针对 GCC `std::hash<int>` 的碰撞卡常数据（退化至 `O(n^2)`），务必配合 `splitmix64` `custom_hash` 或改用 `std::map` / 排序离散化。
- **`std::pow` 精度**：整数幂与平方根不要直接用 `pow(a, b)` 或 `(int)sqrt(x)`；大整数开方建议 `long long r = sqrtl(x); while ((r+1)*(r+1) <= x) r++; while (r*r > x) r--;`。
- **`size_t` 无符号下溢**：`for (int i = 0; i + 1 < (int)v.size(); ++i)`，**严禁**写 `i < v.size() - 1`（空容器时 `0u - 1` 变成极大正数导致 RE/MLE）。
- **多测清空禁用 `memset` 大数组**：`memset(a, 0, sizeof(a))` 在 `T = 10^5, sum(n) = 10^5` 时会退化成 `O(T · MAXN)` TLE；仅清空 `0..n` 或用 `vector` 按 `n` 局部构造。
