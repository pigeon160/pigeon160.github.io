---
title: "minWM 复现与推理期 KV Cache 驱逐实验"
summary: "围绕 Wan2.1-1.3B 因果视频世界模型在单卡 Colab L4 上完成复现、显存剖析与 SHA-256 锁定评测，定位 5 秒跨窗闪屏并验证动态时间 RoPE 重映射 Sink 方案。"
stack: ["PyTorch", "Wan2.1-1.3B", "KV Cache", "3D RoPE", "PRoPE", "Colab L4"]
featured: true
repoUrl: "https://github.com/pigeon160/minwm-repro"
pubDate: 2026-12-19
cover: "/images/projects/minwm-repro/phase6_ablation_summary.png"
draft: false
---

## 为什么折腾这个仓库

在学习因果视频世界模型 [`shengshu-ai/minWM`](https://github.com/shengshu-ai/minWM)（`Wan2.1-1.3B` Action2V + PRoPE 相机控制支线）时，我想在单张 22 GiB 的 Colab L4 上完整跑通长程推理，顺手把它的显存账单、因果掩码和 Rolling KV Cache 机制摸一遍。

跑长序列压测时，视频播到 **5 秒附近（第 20 个 latent 帧左右，对应约第 77–82 像素帧）** 肉眼经常能看到突然闪一下或者骤糊。顺着源码查下去，干脆把排查过程、评测脚手架和几组不重训的 KV Cache 对比实验全部整理进了这个仓库。

## 项目里装了些什么

所有实验脚本都遵循一个边界：**上游 `./minWM/` 绝对只读**，全部改动以运行期 Hook / 插件形式隔离在 `repro_work/` 下：

- **本地纯 CPU 不变量测试（`repro_work/tests/`）**：在缩微配置下验证因果掩码、Rolling KV / 3D VAE 缓存等价性以及蒸馏梯度流。
- **Colab L4 / A100 压测与 Profiling（`repro_work/colab/`）**：包含 L4 冒烟、A100 1-Batch Overfit 以及长序列显存与耗时剖析脚本。
- **物理锁死的评测脚手架（`repro_work/eval/`）**：固定 4 条测试轨迹（`long_drift`、`spatial_revisit`、`high_freq_action`、`occlusion_recovery`）与 `seed=42`，由 `harness.sha256` 在每次运行前校验哈希，防止对比口径飘移。
- **4 个零侵入外挂实验插件（`repro_work/experiments/`）**：覆盖静态 Attention Sink（`exp01`）、动态时间 RoPE 重映射 Sink（`exp01b`）、位姿感知 CPU KV 召回（`exp02`）以及两者合体（`exp03`），对应 JSON 报告与文档全部归档在 `repro_work/reports/` 和 `repro_work/docs/`。

## 几个有意思的实现与踩坑

### 1. 把 8.8 秒生成压进 22 GiB L4

上游默认把 `umt5-xxl`（`10.58 GiB`）、DiT（`2.78 GiB`）和两套 20 帧 KV Cache（`kv_cache + prope_kv_cache`，共 `10.78 GiB`）同时常驻显存，在 L4 上直接 OOM。

把文本编码提前算完卸载回 CPU，解码前再卸掉 DiT 和双套 KV，并改成 `4` 帧分块 `cached_decode` 之后，DiT 阶段峰值稳在 `13.93 GiB`，VAE 解码峰值从整段 20 帧的 `7.12 GiB` 压到了 `4.19 GiB`，可以稳定跑完 36 latent 帧（141 像素帧，约 8.8 秒 @ `480×832`）。

### 2. 为什么静态 Sink 治好了闪屏，却让 5 秒后越跑越糊

看 `causal.py` 发现默认 `sink_size=0`，第一次滑窗左移把开头第 0 帧视觉锚点直接丢掉了。实验 `exp01` 把 `sink_size=1` 打开并锁步保留两套缓存的首帧后，5 秒处的驱逐锐度谷值均值确实从 `0.6344` 跳到了 `0.9118`——但 5 秒之后 `long_drift` 和 `occlusion_recovery` 却持续发糊，清晰度保持率从 `1.0204x` 掉到了 `0.8827x`。

翻完 `causal.py` / `rope.py` / `prope.py` 才定位到原因：`kv_cache["k"]` 在写进去之前就已经静态烘焙了 `t=0` 的绝对时间相位，跨过 20 帧后槽位 0 与当前块的相对时间差落在 `Δt ∈ [21, 35]` 的越界区间。好在 Wan2.1 的 3D RoPE 在 `head_dim=128` 上按 `[T, H, W] = [44, 42, 42]` 实数通道正交切分，而 `prope_kv_cache` 存的又是满足相对分解的逆投影矩阵。

于是实验 `exp01b` 只多留了一份 30 层第 0 帧 `k` 的只读 GPU 快照（`+0.134 GiB`），进入驱逐期后在每块推理前，对槽位 0 的前 44 维时间通道一次性乘复数相位差重映射到 `t_dst = f_start - 16`（保持 `Δt ∈ [16, 19]` 合法连续，避免累乘误差，也不碰后 84 维空间通道）。

![Phase 6 五组实验实测对比](/images/projects/minwm-repro/phase6_ablation_summary.png)

| 变体 | 驱逐锐度谷值（均值 ↑） | 驱逐突变 MAE（均值 ↓） | 清晰度保持率（均值 ↑） | 重访感知分（均值 ↑） | 稳态 DiT FPS | DiT 峰值显存 |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `baseline` | `0.6344` | `14.7198` | `1.0204x` | `0.4300` | `1.750` | `13.930 GiB` |
| `exp01`（静态 Sink） | `0.9118` | `10.6930` | `0.8827x` | `0.4390` | `1.724` (`-1.49%`) | `13.930 GiB` |
| `exp02`（位姿 KV 召回） | `0.6343` | `14.7202` | `1.0188x` | `0.4335` | `1.616` (`-7.66%`) | `13.930 GiB` |
| `exp01b`（RoPE 重映射 Sink） | **`0.9410`** | **`9.5361`** | **`1.0285x`** | `0.4342` | `1.722` (`-1.60%`) | `14.064 GiB` |
| `exp03`（合体版） | `0.9410` | `9.5361` | `0.9998x` | `0.4345` | `1.600` (`-8.57%`) | `14.064 GiB` |

在 `exp01b` 下，前 3 条轨迹的骤糊帧全部归零，速度只慢了 `1.60%`。

### 3. 免训练空间重访的天花板

原本也希望 `exp02` 和 `exp03` 能把大角度闭环重访（`spatial_revisit` / `occlusion_recovery`）顺手救起来，但结果挺诚实：在未经重访微调的 4 步 DMD 权重下，模型对窗口最老边缘的注意力本来就偏弱，塞回历史帧重访感知分只浮了 `+0.0003 ~ +0.0035`，同步拷贝到 CPU 还拖慢了 `7.66%–8.57%` FPS，而 `exp03` 因为额外占掉 2 个历史槽位，清晰度保持率反而从 `1.0285x` 掉回 `0.9998x`。想真解决大角度闭环重访，大概率还是得回训练或微调阶段改掩码。

## 现状与局限

这个仓库目前只是一份学习复现与消融台账，并没有重新训练模型。所有数据都来自 Colab L4、`sdpa_fallback`、单一随机种子（`seed=42`）、4 条固定轨迹和 36 latent 帧长度；其中 `occlusion_recovery` 单题在 `exp01b` 上清晰度保持率（`0.5713x`）和骤糊帧数（`93`）仍略逊于基线（`0.6621x` / `85`），更长序列（如 20 秒以上）的表现也还没测。

源码、评测脚手架和完整 JSON 报告都在 GitHub：[pigeon160/minwm-repro](https://github.com/pigeon160/minwm-repro)。
