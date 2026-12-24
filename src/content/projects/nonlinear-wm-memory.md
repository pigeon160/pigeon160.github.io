---
title: "nonlinear_wm_memory：多分支时间线 KV 显存调度模拟器"
summary: "面向交互式视频世界模型多分支分叉、回档与剪接场景的本地双层显存/内存调度模拟器，对比纯 Python 启发式规则与离线 DP/BMDA 神经网络蒸馏的真实端到端开销。"
stack: ["Python", "PyTorch", "C++17", "KV Cache", "Memory Allocator", "pytest"]
featured: false
repoUrl: "https://github.com/pigeon160/nonlinear_wm_memory"
pubDate: 2026-12-20
cover: "/images/projects/nonlinear-wm-memory/test_comparison.png"
draft: false
---

## 为什么做这个

学交互式视频世界模型的 Rolling KV Cache 时，我一直在想一个偏系统侧的问题：如果时间线不是一直往前走，而是像游戏存档一样频繁**分叉、回档、改写甚至剪接**，同时显存容量紧张、KV 块又是 `1x–16x` 变长的，显存和内存之间该怎么换页、怎么处理碎片？

与其光在纸上画图，不如先搭一套本地双层模拟环境，把多分支状态管理和显存分配变成可逐字节校验的定量实验。项目目前是纯本地模拟练习，没有接入真实的视频模型。

## 它长什么样

模拟器核心（`src/hardware.py`、`src/interfaces.py`）用 Python 的 `bytearray` 和 `dict` 搭出了带线性传输与读写耗时公式的 VRAM/RAM 双层存储，配套合成场景生成器（`src/workloads.py`）、逐字节正确性校验器（`src/verifier.py`）以及跑分画图脚本（`src/benchmark.py`）。

同一个测试基准里放了 4 套实现同台对照：

- **`Naive`（`src/baseline_naive.py`）**：分支间独立副本，逻辑最直白。
- **`Strong`（`src/baseline_strong.py`）**：带引用计数与常见启发式的基线，使用全量左紧缩整理碎片。
- **`solver_v2`（`my_solver_backup/solver_v2.py`）**：把离线最优解蒸馏出来的两段轻量 PyTorch Transformer 版本。
- **`custom`（`src/solver_template.py`）**：不跑神经网络的纯 Python 启发式版本，目前是默认入口。

## 背后的实现思路与踩坑反转

### 1. 延迟引用计数 + 按需懒备份

在多分支共享和自剪接场景下，靠延迟引用计数保证死块精确回收、不误删共享块。显存和内存之间用按需懒备份（每块最多写回内存一次），再按微秒级期望传输代价决定新块留显存还是直接落内存。

### 2. 变长块局部紧缩：把写放大从 12x 压到 3x 以内

`1x–16x` 变长块跑久了极容易因为外部碎片放不下新块。如果直接做全量左紧缩，虽然不会 OOM，但 `Strong` 基线的 VRAM 内部写放大直接飙到 `11.65x–12.49x`。

改成 Best-Fit Decreasing 配合**滑动窗口最小搬移字节局部紧缩**后，既避开了 OOM，又把显存内部写放大稳稳压到了 `2.52x–2.85x`。

### 3. 最值钱的教训：为什么最后没留小模型蒸馏版

前期其实花了不少精力在 `experiments/` 里写 C++17 扫描线 DP 和 BMDA 离线算参考解，蒸馏出两个约 23 万参数的轻量 Transformer。中途还踩到一次**暖启动分布偏移**：只在“初始空显存”合成数据上训练的模型，放到显存已有残留块的暖启动场景时，精确最优率从 `94.1%` 掉到了 `87.6%`，补了暖启动样本和结构注意力偏置后才拉回 `94.1%`。

结果端到端跑分直接浇了一盆冷水：

![test/fast 实测四维对比](/images/projects/nonlinear-wm-memory/test_comparison.png)

| 数据集 | 方案 | PCIe 总流量 (MB) | 模拟硬件耗时 (ms) | CPU 调度耗时 (ms) | 总耗时 E2E (ms) | VRAM 写放大 | 峰值 RAM (MB) |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `train / fast` | `Naive` | `130.96` | `78.11` | `10.56` | `88.68` | `0.00` | `6.80` |
| | `Strong` | `30.63` | `18.06` | `23.33` | `41.40` | `12.49` | `2.53` |
| | `solver_v2`（小模型蒸馏） | `30.55` | `13.00` | `160.73` | `173.73` | `3.07` | `2.43` |
| | `custom`（纯 Py 启发式） | `30.78` | **`12.53`** | `17.81` | **`30.34`** | **`2.85`** | **`2.42`** |
| `test / fast` | `Naive` | `121.50` | `61.34` | `11.90` | `73.23` | `0.00` | `8.88` |
| | `Strong` | `25.41` | `13.56` | `17.79` | `31.35` | `11.65` | `2.41` |
| | `solver_v2`（小模型蒸馏） | `24.94` | `9.72` | `89.73` | `99.44` | `2.79` | `2.32` |
| | `custom`（纯 Py 启发式） | `25.47` | **`9.13`** | `12.06` | **`21.19`** | **`2.52`** | **`2.25`** |

![train/fast 累计 PCIe 流量与内存曲线](/images/projects/nonlinear-wm-memory/traffic_and_ram_curves.png)

问题很直白：**调度器一旦落在同步主路径上，自身开销就必须压得很低。** `solver_v2` 在模拟硬件耗时和写放大上确实赢了 `Strong`，但在 CPU 上跑两段 PyTorch 前向花了 `89.73–160.73 ms`，远超省下来的几毫秒模拟传输时间，总耗时反而比 `Naive` 还慢；反而是纯 Python 的启发式版 `custom` 靠 PCIe 耗时重叠矩阵、前瞻淘汰和局部紧缩，在模拟硬件耗时上追平甚至略胜一筹，端到端快得多。

## 现状与局限

它本质上还是一个单线程同步的 Python 模拟练习：没有建模真实 GPU 的 Pinned Memory、CUDA Stream 异步拷贝重叠，也没有做类似 PagedAttention 的非连续分页访存；`src/video_model_hook.py` 也只是用随机张量演示接口，没真正接上视频模型和回档/剪接后的 RoPE 一致性处理。

完整代码、实验记录和 `SOLUTION_LOG.md` 都在 GitHub：[pigeon160/nonlinear_wm_memory](https://github.com/pigeon160/nonlinear_wm_memory)。
