# 考场 1 分钟终端初始化速查小抄

> 考场开局第一时间写入 `init.sh` 并执行 `source init.sh`，确保编译、哈希核对、对拍与交互联调全部一条命令到位。

## 1. 极简 10 行 C++20 母模板 `t.cpp`

```cpp
#include <bits/stdc++.h>
using namespace std;
using ll = long long;

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);
  int T = 1;
  // cin >> T;
  while (T--) {}
  return 0;
}
```

## 2. 一键编译运行 `r()` / `rf()` 与 KACTL 校验函数 `h()`

```bash
# 调试版：C++20 + 严格警告 + ASan/UBSan 越界与未定义行为检测
r() {
  local f="${1:-a}"
  g++ -std=c++20 -O2 -Wall -Wextra -Wshadow -fsanitize=address,undefined -DLOCAL "${f}.cpp" -o "${f}" && ./"${f}"
}

# 测速版：关闭 Sanitizer，重定向输入并统计耗时
rf() {
  local f="${1:-a}"
  g++ -std=c++20 -O2 -Wall -Wextra "${f}.cpp" -o "${f}" && time ./"${f}" < "${f}.in"
}

# KACTL 6 位无空白无注释 MD5（与 scripts/trd/hasher.ts 逐字节严格一致）
h() {
  cpp -dD -P -fpreprocessed "${1}" | tr -d '[:space:]' | md5sum | cut -c-6
}
```

## 3. 自动对拍脚本 `duipai.sh`

```bash
#!/usr/bin/env bash
set -euo pipefail
g++ -std=c++20 -O2 gen.cpp -o gen
g++ -std=c++20 -O2 brute.cpp -o brute
g++ -std=c++20 -O2 sol.cpp -o sol
for ((t = 1; ; t++)); do
  ./gen "${t}" > in.txt
  ./brute < in.txt > ans.txt
  ./sol < in.txt > out.txt
  diff -u -Z ans.txt out.txt || { echo "WA on #${t}"; exit 1; }
  (( t % 100 == 0 )) && echo "AC #${t}"
done
```

## 4. 交互题本地 FIFO 命名管道联调

```bash
mkfifo fifo
./sol < fifo | ./interactor > fifo
rm -f fifo
# 需同时落盘双方交互日志时：
# ./sol < fifo | tee sol.log | ./interactor | tee int.log > fifo
```
