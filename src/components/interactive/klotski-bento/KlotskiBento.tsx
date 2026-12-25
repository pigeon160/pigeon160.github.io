import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Undo,
  Shuffle,
  Reload,
  Search,
  Move,
  Lightbulb,
  Sparkles,
  Users,
  Compass,
  Code,
  BookOpen,
  Gamepad,
  Zap,
} from 'pixelarticons/react';
import {
  COLS,
  ROWS,
  DEFAULT_TILES,
  createChallengeState,
  deserializeLayout,
  getAllValidMoves,
  getValidDirections,
  moveTile,
  resetState,
  serializeLayout,
  solveMinSteps,
  undoMove,
  type Direction,
  type KlotskiMove,
  type KlotskiState,
  type KlotskiTile,
  type TileId,
} from './engine';
import { generateRandomSolvableGrid } from '../lights-out/engine';

export interface KlotskiBlogData {
  site: {
    name: string;
    author: string;
    tagline: string;
    description: string;
    avatar: string;
    social: {
      github: string;
      email: string;
    };
  };
  featuredProject: {
    href: string;
    eyebrow: string;
    ctaLabel: string;
    title: string;
    summary: string;
    stack: string[];
    cover?: string;
  };
  latestNotes: {
    id: string;
    title: string;
    category: string;
    pubDate: string;
  }[];
  friends: {
    id: string;
    name: string;
    url: string;
    description: string;
    avatar?: string;
  }[];
  counts: {
    notes: number;
    projects: number;
    lab: number;
    writing: number;
    garden: number;
    friends: number;
  };
}

const STORAGE_KEY = 'blog_home_v1:klotski';

const SHIMEJI_QUOTES = [
  '今天也在模拟日常中…',
  '头上的蘑菇好像又长高了一点。',
  '方块自己滑走了呢。',
  '发呆也是算法优化的一部分。',
  '雪山和电线杆，都很安静。',
  '今天也去挖洞吗？',
  '天空里好像游过去一条鱼。',
  '模拟世界里开始下雪了。',
  '方块堆起来就会变成城市吗？',
  '壁橱外面，好像又重置了一次。',
];

const EGG_QUOTES = [
  '滋滋——差点翻出平底锅了！',
  '我不是蘑菇哦，我是煎蛋。',
  '半熟蛋黄才是灵魂所在。',
  '和蘑菇一样，晒不到太阳也能圆滚滚的。',
  '今天也要记得吃早餐呀。',
];

const MOBIUS_IDENTITIES = [
  { formula: 'μ*1 = ε', hint: '莫比乌斯反演恒等式' },
  { formula: 'φ*1 = id', hint: '欧拉反演恒等式' },
  { formula: 'd = 1*1', hint: '约数个数卷积' },
  { formula: 'T = kd', hint: '经典整除分块换元' },
];

// Deterministic 4x4 SSR fallback (replaced with a fresh random solvable 4x4 board on client mount)
const MINI_TOY_SSR_BOARD: number[] = [
  1, 1, 1, 0,
  1, 0, 1, 1,
  1, 1, 0, 1,
  0, 1, 1, 1,
];

const AVATAR_BOUNCE_DELAYS = ['delay-0', 'delay-75', 'delay-150'];

const RATION_QUOTES = [
  '啃了一口压缩口粮，干干的但是很安心。',
  '尤莉：「小千，这块再分我一半嘛！」',
  '还剩一半，留着爬下一层再吃吧。',
  '最后一口！嚼嚼……好像有小麦的香味。',
  '袋子空了。再点一下从履带车补给箱掏新的！',
];

const NUKO_QUOTES = [
  'キュッ…♪',
  '（啃掉了一颗多余的像素点）',
  '接收到来自上一层的微弱电波…',
  '雨滴打在钢盔上，叮咚叮咚♪',
  '★ 奏响了雨滴之歌！',
  '啾…远处似乎还没传来几声落雨的回响呢。',
];

const DIARY_PAGES = [
  { day: 'Day 42', text: '在废墟图书馆找到了莫比乌斯反演的公式残页，小千说写得很整齐。' },
  { day: 'Day 58', text: '尤莉差点把华容道的方块拿去垫履带车的车轮，被我及时拉住了。' },
  { day: 'Day 71', text: '今天雪下得很轻。对着铁罐接雨水，叮咚叮咚的像一首歌。' },
  { day: 'Day 89', text: '最上层的风很冷，但两顶钢盔靠在一起就不那么安静了。' },
  { day: 'Day 103', text: '和绝望好好相处的方法，大概就是先把今天的口粮分完吧。' },
];

const LAYER_LABELS = ['LAYER 01', 'LAYER 02', 'LAYER 03', 'LAYER 04', 'TOP'];

type RelicId = 'shimeji3' | 'doubleEgg' | 'rationEmpty' | 'nukoSong' | 'topLayer' | 'berry';

const PROFILE_TAGS = ['C++20 / OI', 'PyTorch / WM', 'Astro / TS', '数论反演'];

const RELIC_DEFS: { id: RelicId; name: string; memory: string; hint: string; reward: string }[] = [
  {
    id: 'shimeji3',
    name: '三株蘑菇',
    memory: '已收集「三株蘑菇」：飘雪的夜晚交替轻敲蘑菇与煎蛋，悄悄长出了第三根！',
    hint: '寒夜落雪时，两位邻居你一言我一语，或许会生出一点意料之外的新芽。',
    reward: '顶栏粒子天气切换（落雪 / 孢子 / 樱瓣）',
  },
  {
    id: 'doubleEgg',
    name: '双黄荷包蛋',
    memory: '已收集「双黄荷包蛋」：晴天配上暖好的小炉子，收获双倍好运！',
    hint: '清晨的阳光还不够，得先让暗下来的方格替早餐借一点余温。',
    reward: '隐藏主题「暖阳琥珀」皮肤开关',
  },
  {
    id: 'rationEmpty',
    name: '光盘口粮',
    memory: '已收集「光盘口粮」：读完了小千的全部日记，压缩口粮也吃得干干净净！',
    hint: '行囊里最后一点干粮，总要配着一段从头读到尾的旧日记录，才舍得咽下。',
    reward: '图书馆「今日运势签」像素抽签',
  },
  {
    id: 'nukoSong',
    name: '雨滴之歌',
    memory: '已收集「雨滴之歌」：♪ 钢盔接住雨声，Nuko 也跟着唱起了歌。',
    hint: '旅途尽头藏着一顶能接住雨声的器物。待回响在耳畔落定，白耳小生物自会应和。',
    reward: '全局《雨だれの歌》音乐播放器',
  },
  {
    id: 'topLayer',
    name: '最上层钢盔',
    memory: '已收集「最上层钢盔」：能够活着真是太好了。',
    hint: '向上的阶梯总会在尽头之前停驻。届时唯有仰望寒夜银盘，或轻唤那只白耳小生物的名字，方可见雪原。',
    reward: '首页「观景挂机模式」',
  },
  {
    id: 'berry',
    name: '山顶草莓',
    memory: '已收集「山顶草莓」：成功把个人名片护送至顶部最上层出口！',
    hint: '打乱这片方格世界，再亲手把最初的自己一路护送到高处的红门。',
    reward: '华容道「自动解局演示」与金草莓',
  },
];

const OMIKUJI_POOL = [
  { rank: '特吉', yi: '一发 AC · 开新坑', ji: '无端内耗', key: 'S(N) = 1 - ∑', note: '所有复杂求和今天都会自己找到最漂亮的换元。' },
  { rank: '大吉', yi: '整除分块 · 提前睡觉', ji: '不写取模', key: 'μ * 1 = ε', note: '今天的每一道推柿子都会自然坍缩。' },
  { rank: '蘑菇吉', yi: '听雨发呆 · 补充口粮', ji: '熬夜改 Bug', key: 'φ * 1 = id', note: '下雪天慢慢走也没关系，鞋底不会打滑。' },
  { rank: '双黄吉', yi: '清点笔记 · 晨跑晒太阳', ji: '数组越界', key: 'O(N^(2/3))', note: '幸运会像两枚蛋黄一样并排落在盘子里。' },
  { rank: '晴空吉', yi: '重构旧代码 · 喝热茶', ji: '忘关调试输出', key: 'std::gcd', note: '抬头看看天，今天的光线很适合开履带车。' },
  { rank: '满月吉', yi: '重读旧日记 · 放空十分钟', ji: '与绝望硬碰硬', key: 'T = kd', note: '和绝望好好相处，先分完今天的口粮吧。' },
  { rank: '中吉', yi: '写对拍脚本 · 散步', ji: '凭直觉省 long long', key: '1LL << 60', note: '稳稳当当地多查一行边界，就能少吃一发罚时。' },
  { rank: '小吉', yi: '整理草稿 · 补一局华容道', ji: '强行压行', key: 'd = 1 * 1', note: '步子小一点也没关系，每一格都在靠近山顶。' },
  { rank: '末吉', yi: '吃顿热的 · 关机早歇', ji: '盲交最后一分钟', key: 'WA on #2', note: '小坑都踩在测试样例上，算不算一种提前排雷。' },
  { rank: '莫反吉', yi: '画约数表 · 推演恒等式', ji: '跳步漏负号', key: '∑_{d|gcd} μ(d)', note: '把 ∑ 拉到最前面，世界忽然就清爽起来了。' },
  { rank: '履带吉', yi: '备份存档 · 缓慢前行', ji: '油量见底还不歇', key: 'Kettenkrad', note: '哪怕路面满是废墟，只要履带还在转就不算停下。' },
  { rank: '雪夜吉', yi: '调暗屏幕 · 听《雨だれの歌》', ji: '开太猛的暖气', key: 'VOL.3 // MOON', note: '安静的夜晚很适合把思绪叠进笔记本里。' },
  { rank: '草莓吉', yi: '挑战难关 · 收集彩蛋', ji: '半途放弃冲刺', key: 'DASH ✦', note: '只要敢向高处再冲刺一次，悬崖边也有草莓。' },
  { rank: '雨滴吉', yi: '打扫桌面 · 记下灵感', ji: '忘关窗口淋湿键帽', key: '叮咚 · 叮咚', note: '接住几滴无声落下的灵感，连成一首短歌。' },
  { rank: '摸鱼吉', yi: '发呆看云 · 吃块巧克力', ji: '假装很忙', key: 'git status', note: '什么都不做的一小时，有时比连肝三小时更管用。' },
  { rank: '补给吉', yi: '多喝热水 · 整理书签', ji: '拿空口粮凑数', key: 'RATION 4/4', note: '胃里暖起来之后，卡住的 DP 状态转移也会亮起来。' },
  { rank: '静思吉', yi: '写篇短记 · 跑个小实验', ji: '同时开二十个标签页', key: 'RoPE Sink', note: '关掉多余的噪音，让注意力回到最长的那条上下文。' },
  { rank: '奇妙吉', yi: '翻看旧照片 · 随手推一题', ji: '过度怀疑直觉', key: 'NUKO ♪', note: '也许明天会在某个不起眼的角落，撞见新的彩蛋。' },
];

// Lightweight zero-dep Web Audio synthesizer for raindrop chimes & ration bites
let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioCtx = sharedAudioCtx || new Ctx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playRaindropTone(freq?: number) {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const targetFreq = freq ?? pentatonic[Math.floor(Math.random() * pentatonic.length)];
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(targetFreq, now);
    osc2.frequency.setValueAtTime(targetFreq * 2, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.18, now);

    osc1.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.24);
    osc2.stop(now + 0.24);
  } catch {}
}

// Ascending 8-bit fanfare for relic discovery
function playFanfare(grand = true) {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const notes = grand
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [659.25, 987.77];
    const start = ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = start + i * 0.1;
      const last = i === notes.length - 1;
      const dur = last ? 0.55 : 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.045, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      if (last) {
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(freq / 2, t);
        g2.gain.setValueAtTime(0.05, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o2.connect(g2);
        g2.connect(ctx.destination);
        o2.start(t);
        o2.stop(t + dur + 0.02);
      }
    });
  } catch {}
}

const CONFETTI_COLORS = ['#7ec8e3', '#e88b9c', '#f2cc8f', '#98c1a9', '#b89ee8', '#f7f4ec', '#d49635'];

function playShimejiPop(accent = false) {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = accent ? 380 : 320;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.55, now + 0.085);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {}
}

function playEggTap(warm = false) {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    const f = warm ? 620 : 520;
    osc1.frequency.setValueAtTime(f, now);
    osc1.frequency.exponentialRampToValueAtTime(f * 1.42, now + 0.07);
    osc2.frequency.setValueAtTime(f * 2, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.11);
    osc2.stop(now + 0.11);
  } catch {}
}

function playBiteSound(refill = false) {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = refill ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(refill ? 392 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(refill ? 587.33 : 110, now + 0.08);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {}
}

// Girls' Last Tour ration bar (4 crisp blocks, bites: 4 -> 0)
function PixelRation({ bites }: { bites: number }) {
  return (
    <svg width="24" height="14" viewBox="0 0 12 7" shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      {/* Foil wrapper frame */}
      <rect x="0" y="1" width="12" height="5" fill="#464a54" />
      <rect x="1" y="2" width="10" height="3" fill={bites === 0 ? '#2b2e38' : '#7b6c55'} />
      {bites === 0 ? (
        <>
          <rect x="2" y="2" width="1" height="1" fill="#9ea3b0" />
          <rect x="5" y="4" width="2" height="1" fill="#9ea3b0" />
          <rect x="9" y="2" width="1" height="2" fill="#9ea3b0" />
        </>
      ) : (
        Array.from({ length: bites }).map((_, i) => (
          <g key={i}>
            <rect x={1 + i * 2.5} y="2" width="2" height="3" fill="#e6cfa3" />
            <rect x={1 + i * 2.5} y="2" width="2" height="1" fill="#f5e7c9" />
          </g>
        ))
      )}
    </svg>
  );
}

// Girls' Last Tour white long-eared Nuko creature
function PixelNuko({ size = 26, glowing = false }: { size?: number; glowing?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={[
        'shrink-0 transition-all duration-200',
        glowing ? 'drop-shadow-[0_0_8px_rgba(126,200,227,0.9)]' : '',
      ].join(' ')}
    >
      {/* Long drooping bunny-like ears */}
      <rect x="2" y="1" width="2" height="4" fill={glowing ? '#e0f7ff' : '#f2efe9'} />
      <rect x="8" y="1" width="2" height="4" fill={glowing ? '#e0f7ff' : '#f2efe9'} />
      <rect x="2" y="2" width="1" height="2" fill="#dcd6ca" />
      <rect x="9" y="2" width="1" height="2" fill="#dcd6ca" />
      {/* Round body */}
      <rect x="3" y="4" width="6" height="6" fill={glowing ? '#fffbe6' : '#f2efe9'} />
      <rect x="2" y="5" width="8" height="4" fill={glowing ? '#fffbe6' : '#f2efe9'} />
      {/* Soft side shading */}
      <rect x="9" y="6" width="1" height="3" fill="#d8d1c5" />
      {/* Tiny dot eyes */}
      <rect x="4" y="6" width="1" height="1" fill={glowing ? '#4c82ad' : '#232533'} />
      <rect x="7" y="6" width="1" height="1" fill={glowing ? '#4c82ad' : '#232533'} />
      {/* Tiny feet */}
      <rect x="3" y="10" width="2" height="1" fill="#c9c2b5" />
      <rect x="7" y="10" width="2" height="1" fill="#c9c2b5" />
    </svg>
  );
}

// Girls' Last Tour olive steel helmet icon
function PixelHelmet({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      <rect x="3" y="2" width="6" height="2" fill="#6b806e" />
      <rect x="2" y="4" width="8" height="3" fill="#586b5c" />
      <rect x="1" y="7" width="10" height="2" fill="#46564a" />
      <rect x="3" y="3" width="2" height="1" fill="#98c1a9" />
      <rect x="3" y="9" width="1" height="1" fill="#2d2b2a" />
      <rect x="8" y="9" width="1" height="1" fill="#2d2b2a" />
    </svg>
  );
}

const CAT_DOT_CLASS: Record<string, string> = {
  algorithm: 'bg-[var(--accent)]',
  tech: 'bg-[var(--shimeji-sage)]',
  paper: 'bg-[var(--celeste-dream)]',
};

const DIR_LABEL: Record<Direction, string> = {
  up: '上',
  down: '下',
  left: '左',
  right: '右',
};

// Crisp twin (or rainy-day triple!) pixel mushrooms (Shimeji Simulation signature)
function PixelShimeji({ size = 24, thirdSprout = false }: { size?: number; thirdSprout?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Left taller mushroom */}
      <rect x="2" y="2" width="4" height="1" fill="#8a6449" />
      <rect x="1" y="3" width="6" height="2" fill="#b08968" />
      <rect x="2" y="3" width="1" height="1" fill="#d4b499" />
      <rect x="3" y="5" width="2" height="5" fill="#f2efe9" />
      <rect x="4" y="5" width="1" height="5" fill="#dfd9cd" />
      {/* Right smaller mushroom */}
      <rect x="8" y="5" width="2" height="1" fill="#8a6449" />
      <rect x="7" y="6" width="4" height="2" fill="#b08968" />
      <rect x="8" y="6" width="1" height="1" fill="#e8c8b0" />
      <rect x="8" y="8" width="2" height="2" fill="#f2efe9" />
      {/* Rainy / snow-day 3rd mini mushroom easter egg */}
      {thirdSprout && (
        <>
          <rect x="5" y="7" width="2" height="1" fill="#8a6449" />
          <rect x="5" y="8" width="1" height="2" fill="#f2efe9" />
        </>
      )}
      {/* Soft moss ground */}
      <rect x="1" y="10" width="10" height="1" fill="#98c1a9" />
    </svg>
  );
}

// Mini pixel shovel for Digging Club (穴掘り部) empty slots
function PixelShovel({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      <rect x="4" y="1" width="2" height="1" fill="currentColor" />
      <rect x="4.5" y="2" width="1" height="4" fill="currentColor" />
      <rect x="3" y="6" width="4" height="2" fill="currentColor" />
      <rect x="4" y="8" width="2" height="1" fill="currentColor" />
    </svg>
  );
}

// Crisp pixel fried egg (Shimeji Simulation's Majime / egg motif)
function PixelFriedEgg({ size = 20, doubleYolk = false }: { size?: number; doubleYolk?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="3" y="2" width="6" height="8" fill="#2d2b2a" opacity="0.22" />
      <rect x="2" y="3" width="8" height="6" fill="#fdfbf5" />
      <rect x="3" y="2" width="6" height="8" fill="#fdfbf5" />
      <rect x="1" y="4" width="10" height="4" fill="#fdfbf5" />
      {doubleYolk ? (
        <>
          <rect x="2" y="4" width="3" height="3" fill="#f2cc8f" />
          <rect x="2" y="4" width="1" height="1" fill="#fff7d6" />
          <rect x="4" y="6" width="1" height="1" fill="#d49635" />
          <rect x="6" y="5" width="3" height="3" fill="#f2cc8f" />
          <rect x="6" y="5" width="1" height="1" fill="#fff7d6" />
          <rect x="8" y="7" width="1" height="1" fill="#d49635" />
        </>
      ) : (
        <>
          <rect x="4" y="4" width="4" height="4" fill="#f2cc8f" />
          <rect x="5" y="4" width="2" height="1" fill="#fff7d6" />
          <rect x="4" y="5" width="1" height="1" fill="#fff7d6" />
          <rect x="7" y="6" width="1" height="2" fill="#d49635" />
        </>
      )}
    </svg>
  );
}

// Soft pastel pixel strawberry
function PixelStrawberry({ golden = false, size = 18 }: { golden?: boolean; size?: number }) {
  const body = golden ? '#f2cc8f' : '#e88b9c';
  const dark = golden ? '#c99748' : '#b85568';
  const seed = '#fdfbf5';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 10 10"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="0" width="2" height="1" fill="#5d8a70" />
      <rect x="2" y="1" width="6" height="1" fill="#98c1a9" />
      <rect x="1" y="2" width="8" height="4" fill={body} />
      <rect x="2" y="6" width="6" height="2" fill={body} />
      <rect x="3" y="8" width="4" height="1" fill={dark} />
      <rect x="4" y="9" width="2" height="1" fill={dark} />
      <rect x="2" y="3" width="1" height="1" fill={seed} />
      <rect x="6" y="3" width="1" height="1" fill={seed} />
      <rect x="4" y="5" width="1" height="1" fill={seed} />
    </svg>
  );
}

function DirIcon({ dir, size = 16 }: { dir: Direction; size?: number }) {
  if (dir === 'up') return <ArrowUp width={size} height={size} />;
  if (dir === 'down') return <ArrowDown width={size} height={size} />;
  if (dir === 'left') return <ArrowLeft width={size} height={size} />;
  return <ArrowRight width={size} height={size} />;
}

// Interactive 4x4 pastel Lights Out mini-toy (random solvable board on every homepage load)
function MiniPixelLights({
  interactive,
  onClear,
}: {
  interactive: boolean;
  onClear?: () => void;
}) {
  const [board, setBoard] = useState<number[]>(() => [...MINI_TOY_SSR_BOARD]);
  const [steps, setSteps] = useState<number>(0);
  const cleared = board.every((v) => v === 0);
  const clearNotifiedRef = useRef<boolean>(false);
  const hasRandomizedRef = useRef<boolean>(false);

  const rollRandomBoard = useCallback(() => {
    const { grid } = generateRandomSolvableGrid(4, 3, 6);
    setBoard(grid.flat());
    setSteps(0);
    clearNotifiedRef.current = false;
  }, []);

  useEffect(() => {
    if (!hasRandomizedRef.current) {
      hasRandomizedRef.current = true;
      rollRandomBoard();
    }
  }, [rollRandomBoard]);

  const press = (idx: number) => {
    if (!interactive || cleared) return;
    const r = Math.floor(idx / 4);
    const c = idx % 4;
    playRaindropTone(board[idx] ? 587.33 : 440);
    setSteps((s) => s + 1);
    setBoard((prev) => {
      const next = [...prev];
      const flip = (nr: number, nc: number) => {
        if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4) {
          const i = nr * 4 + nc;
          next[i] = next[i] ? 0 : 1;
        }
      };
      flip(r, c);
      flip(r - 1, c);
      flip(r + 1, c);
      flip(r, c - 1);
      flip(r, c + 1);
      return next;
    });
  };

  useEffect(() => {
    if (cleared && !clearNotifiedRef.current) {
      clearNotifiedRef.current = true;
      onClear?.();
    } else if (!cleared) {
      clearNotifiedRef.current = false;
    }
  }, [cleared, onClear]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 p-1.5">
      <div
        className={[
          'grid grid-cols-4 gap-1 border-2 bg-[var(--lab-board-bg)] p-1.5 transition-colors',
          cleared ? 'border-[var(--celeste-gold)]' : 'border-[var(--border-strong)]',
        ].join(' ')}
      >
        {board.map((on, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => press(idx)}
            aria-label={`切换灯 ${idx + 1}`}
            className={[
              'relative flex h-9 w-9 cursor-pointer touch-manipulation items-center justify-center border-2 transition-colors duration-150 active:scale-90 lg:h-6 lg:w-6',
              on
                ? 'border-[#fff7d6] bg-[var(--celeste-gold)]'
                : cleared
                  ? 'border-[var(--celeste-gold)]/40 bg-[var(--bg-surface)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--celeste-gold)]',
            ].join(' ')}
          >
            {!on && cleared && (
              <span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--celeste-gold)]/70" />
            )}
          </button>
        ))}
      </div>
      <div className="flex w-full items-center justify-center gap-2 font-mono text-[10px] tabular-nums">
        {cleared ? (
          <button
            type="button"
            onClick={rollRandomBoard}
            className="cursor-pointer font-pixel text-[9px] text-[var(--celeste-gold)] hover:underline"
          >
            ★ 余温已蓄 · 下一局 ({steps}步)
          </button>
        ) : (
          <>
            <span className="text-[var(--text-muted)]">
              4×4 · {steps}步
            </span>
            <button
              type="button"
              onClick={rollRandomBoard}
              className="cursor-pointer text-[var(--celeste-gold)] hover:underline"
            >
              换一局
            </button>
            <a href="/lab/lights-out" className="text-[var(--accent)] hover:underline">
              完整 ↗
            </a>
          </>
        )}
      </div>
    </div>
  );
}

interface SlideFx {
  seq: number;
  tileId: TileId;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  w: number;
  h: number;
  dir: Direction;
}

interface Particle {
  id: number;
  leftPct: number;
  topPct: number;
  dx: number;
  dy: number;
  color: string;
}

interface StoredMeta {
  layout?: string;
  berries?: number;
  topLayerUnlocked?: boolean;
  relics?: RelicId[];
}

interface FloatingNote {
  id: number;
  dx: number;
  color: string;
  symbol: string;
}

function loadStored(): StoredMeta {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function saveStored(patch: StoredMeta) {
  try {
    const prev = loadStored();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {}
}

export default function KlotskiBento({ data }: { data: KlotskiBlogData }) {
  const [game, setGame] = useState<KlotskiState>(() => resetState('free'));
  const [slideMode, setSlideMode] = useState<boolean>(false);
  const [mobileKlotskiOpen, setMobileKlotskiOpen] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<TileId | null>(null);
  const [hintMove, setHintMove] = useState<KlotskiMove | null>(null);
  const [berries, setBerries] = useState<number>(0);
  const [rewardedRun, setRewardedRun] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  // Interactive visual FX state
  const [fx, setFx] = useState<SlideFx | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [popTileId, setPopTileId] = useState<TileId | null>(null);
  const [mobiusActive, setMobiusActive] = useState<boolean>(false);
  const [mobiusIdIdx, setMobiusIdIdx] = useState<number>(0);
  const [quoteIdx, setQuoteIdx] = useState<number>(0);
  const [shimejiAnim, setShimejiAnim] = useState<number>(0);
  const [eggQuoteIdx, setEggQuoteIdx] = useState<number>(0);
  const [eggAnim, setEggAnim] = useState<number>(0);
  const [thirdSprout, setThirdSprout] = useState<boolean>(false);
  const [doubleYolk, setDoubleYolk] = useState<boolean>(false);
  const [stoveWarm, setStoveWarm] = useState<boolean>(false);
  const [celebration, setCelebration] = useState<{
    seq: number;
    relicId: RelicId;
    count: number;
    confetti: { id: number; left: number; dx: number; dy: number; rot: number; size: number; delay: number; color: string }[];
  } | null>(null);
  const relicsRef = useRef<RelicId[]>([]);
  const celebrateTimerRef = useRef<number>(0);
  const suppressClickRef = useRef<boolean>(false);
  const shimejiEggSeqRef = useRef<string>('');
  const diarySeenRef = useRef<Set<number>>(new Set());
  const helmetChimesRef = useRef<number>(0);
  const layerIdxRef = useRef<number>(0);
  const [speaker, setSpeaker] = useState<'shimeji' | 'egg'>('shimeji');
  const [showBubble, setShowBubble] = useState<boolean>(true);
  const [relics, setRelics] = useState<RelicId[]>([]);
  const [relicMsg, setRelicMsg] = useState<string | null>(null);

  // Girls' Last Tour easter egg states
  const [rationBites, setRationBites] = useState<number>(4);
  const [rationBiting, setRationBiting] = useState<boolean>(false);
  const [rationMsg, setRationMsg] = useState<string>('');
  const [showRationMsg, setShowRationMsg] = useState<boolean>(false);
  const [layerIdx, setLayerIdx] = useState<number>(0);
  const [topLayerUnlocked, setTopLayerUnlocked] = useState<boolean>(false);
  const [showTopModal, setShowTopModal] = useState<boolean>(false);
  const [nukoClicks, setNukoClicks] = useState<number>(0);
  const [nukoPop, setNukoPop] = useState<boolean>(false);
  const [nukoGlowing, setNukoGlowing] = useState<boolean>(false);
  const [nukoQuoteIdx, setNukoQuoteIdx] = useState<number>(0);
  const [showNukoBubble, setShowNukoBubble] = useState<boolean>(false);
  const [notesFx, setNotesFx] = useState<FloatingNote[]>([]);
  const [diaryOpen, setDiaryOpen] = useState<boolean>(false);
  const [diaryIdx, setDiaryIdx] = useState<number>(0);
  const [fortuneOpen, setFortuneOpen] = useState<boolean>(false);
  const [fortuneIdx, setFortuneIdx] = useState<number>(0);
  const [autoSolving, setAutoSolving] = useState<boolean>(false);
  const [resetArmed, setResetArmed] = useState<boolean>(false);
  const autoSolveTimerRef = useRef<number>(0);
  const resetArmTimerRef = useRef<number>(0);

  const rationTimerRef = useRef<number>(0);
  const nukoTimerRef = useRef<number>(0);
  const secretBufRef = useRef<string>('');

  const fxSeqRef = useRef<number>(0);
  const seedRef = useRef<number>(20261225);
  const dragRef = useRef<{
    tileId: TileId;
    startX: number;
    startY: number;
    pointerId: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const stored = loadStored();
    const restored = deserializeLayout(stored.layout);
    if (restored) {
      setGame({ tiles: restored, moves: 0, mode: 'free', solved: false, history: [] });
    }
    if (typeof stored.berries === 'number' && stored.berries > 0) setBerries(stored.berries);
    if (stored.topLayerUnlocked) setTopLayerUnlocked(true);
    const initialRelics = new Set<RelicId>(Array.isArray(stored.relics) ? stored.relics : []);
    if (typeof stored.berries === 'number' && stored.berries > 0) initialRelics.add('berry');
    if (stored.topLayerUnlocked) initialRelics.add('topLayer');
    relicsRef.current = Array.from(initialRelics);
    setRelics(relicsRef.current);
    if (initialRelics.has('shimeji3')) setThirdSprout(true);
    if (initialRelics.has('doubleEgg')) setDoubleYolk(true);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || game.mode !== 'free') return;
    saveStored({ layout: serializeLayout(game.tiles) });
  }, [game.tiles, game.mode, hydrated]);

  const unlockRelic = useCallback((id: RelicId) => {
    if (relicsRef.current.includes(id)) return;
    const next = [...relicsRef.current, id];
    relicsRef.current = next;
    setRelics(next);
    saveStored({ relics: next });

    // Big celebration ONLY on first discovery
    const base = Date.now();
    const confetti = Array.from({ length: 42 }).map((_, i) => ({
      id: base + i,
      left: 8 + Math.random() * 84,
      dx: (Math.random() - 0.5) * 260,
      dy: 260 + Math.random() * 420,
      rot: (Math.random() - 0.5) * 720,
      size: 5 + Math.floor(Math.random() * 3) * 2,
      delay: Math.random() * 260 + (i > 21 ? 320 : 0),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    }));
    setCelebration({ seq: base, relicId: id, count: next.length, confetti });
    if (id !== 'nukoSong') {
      playFanfare(true);
    }
    window.dispatchEvent(new CustomEvent('relic-unlocked', { detail: { id } }));
    if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
    celebrateTimerRef.current = window.setTimeout(() => setCelebration(null), 3800);
  }, []);

  useEffect(() => {
    if (game.mode === 'challenge' && game.solved && !rewardedRun) {
      setRewardedRun(true);
      unlockRelic('berry');
      setBerries((prev) => {
        const next = prev + 1;
        saveStored({ berries: next });
        return next;
      });
    }
  }, [game.mode, game.solved, rewardedRun, unlockRelic]);

  const spawnBurst = useCallback(
    (cxPct: number, cyPct: number, dir: Direction, customColors?: string[]) => {
      const colors = customColors ?? ['#7ec8e3', '#e88b9c', '#f2cc8f', '#98c1a9', '#b89ee8', '#f2efe9'];
      const base = fxSeqRef.current * 10;
      const revX = dir === 'right' ? -1 : dir === 'left' ? 1 : 0;
      const revY = dir === 'down' ? -1 : dir === 'up' ? 1 : 0;

      const batch: Particle[] = Array.from({ length: 6 }).map((_, i) => {
        const spread = (i - 2.5) * 12;
        return {
          id: base + i,
          leftPct: cxPct,
          topPct: cyPct,
          dx: revX * (28 + (i % 3) * 12) + (revX === 0 ? spread : 0),
          dy: revY * (28 + (i % 3) * 12) + (revY === 0 ? spread : 0),
          color: colors[i % colors.length],
        };
      });
      setParticles((prev) => [...prev.slice(-12), ...batch]);
      setTimeout(() => {
        setParticles((prev) => prev.filter((p) => !batch.some((b) => b.id === p.id)));
      }, 480);
    },
    []
  );

  const performMove = useCallback(
    (tileId: TileId, dir: Direction) => {
      setHintMove(null);
      setGame((prev) => {
        const before = prev.tiles.find((t) => t.id === tileId);
        const next = moveTile(prev, tileId, dir);
        if (next === prev || !before) return prev;
        const after = next.tiles.find((t) => t.id === tileId)!;

        fxSeqRef.current += 1;
        const seq = fxSeqRef.current;
        setFx({
          seq,
          tileId,
          fromX: before.x,
          fromY: before.y,
          toX: after.x,
          toY: after.y,
          w: before.w,
          h: before.h,
          dir,
        });
        setPopTileId(tileId);
        spawnBurst(((before.x + before.w / 2) * 100) / COLS, ((before.y + before.h / 2) * 100) / ROWS, dir);

        if (tileId === 'mobius') {
          setMobiusActive(true);
          setTimeout(() => setMobiusActive(false), 650);
        }
        setTimeout(() => {
          setFx((cur) => (cur && cur.seq === seq ? null : cur));
          setPopTileId((cur) => (cur === tileId ? null : cur));
        }, 320);
        return next;
      });
    },
    [spawnBurst]
  );

  const stopAutoSolve = useCallback(() => {
    if (autoSolveTimerRef.current) {
      window.clearTimeout(autoSolveTimerRef.current);
      autoSolveTimerRef.current = 0;
    }
    setAutoSolving(false);
  }, []);

  const handleToggleAutoSolve = useCallback(() => {
    if (autoSolving) {
      stopAutoSolve();
      return;
    }
    if (!relicsRef.current.includes('berry')) return;
    const sol = solveMinSteps(game.tiles, 40000);
    if (!sol || sol.length === 0) return;
    setAutoSolving(true);
    setSlideMode(true);
    let idx = 0;
    const step = () => {
      if (idx >= sol.length) {
        autoSolveTimerRef.current = 0;
        setAutoSolving(false);
        return;
      }
      const m = sol[idx];
      idx += 1;
      performMove(m.tileId, m.dir);
      autoSolveTimerRef.current = window.setTimeout(step, 220);
    };
    step();
  }, [autoSolving, game.tiles, performMove, stopAutoSolve]);

  const handleDrawFortune = useCallback(() => {
    if (!relicsRef.current.includes('rationEmpty')) return;
    setDiaryOpen(false);
    setFortuneOpen(true);
    const next = (fortuneIdx + 1 + Math.floor(Math.random() * (OMIKUJI_POOL.length - 1))) % OMIKUJI_POOL.length;
    setFortuneIdx(next);
    playRaindropTone(659.25);
    window.setTimeout(() => playRaindropTone(880), 90);
  }, [fortuneIdx]);

  const handleResetAllRelics = useCallback(() => {
    if (!resetArmed) {
      setResetArmed(true);
      if (resetArmTimerRef.current) window.clearTimeout(resetArmTimerRef.current);
      resetArmTimerRef.current = window.setTimeout(() => setResetArmed(false), 3200);
      return;
    }
    if (resetArmTimerRef.current) window.clearTimeout(resetArmTimerRef.current);
    setResetArmed(false);
    stopAutoSolve();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem('blog_weather_fx_v1');
      window.localStorage.removeItem('blog_sparkle_fx_v1');
      window.localStorage.removeItem('blog_focus_timer_v1');
      window.localStorage.removeItem('blog_golden_palette_v1');
      window.localStorage.removeItem('blog_music_prefs_v1');
    } catch {}
    relicsRef.current = [];
    setRelics([]);
    setBerries(0);
    setRewardedRun(false);
    setTopLayerUnlocked(false);
    setShowTopModal(false);
    setThirdSprout(false);
    setDoubleYolk(false);
    setStoveWarm(false);
    setRationBites(4);
    setLayerIdx(0);
    layerIdxRef.current = 0;
    setNukoClicks(0);
    setNukoGlowing(false);
    setFortuneOpen(false);
    setDiaryOpen(false);
    setCelebration(null);
    shimejiEggSeqRef.current = '';
    diarySeenRef.current.clear();
    helmetChimesRef.current = 0;
    setRelicMsg('已清空全部彩蛋存档，欢迎重新探索。');
    setShowBubble(true);
    window.dispatchEvent(new CustomEvent('relics-reset'));
  }, [resetArmed, stopAutoSolve]);

  const handleUndo = useCallback(() => {
    stopAutoSolve();
    setHintMove(null);
    setGame((prev) => undoMove(prev));
  }, [stopAutoSolve]);

  const handleReset = useCallback(() => {
    stopAutoSolve();
    setHintMove(null);
    setSelectedId(null);
    setRewardedRun(false);
    setSlideMode(false);
    setGame(resetState('free'));
  }, [stopAutoSolve]);

  const handleStartChallenge = useCallback(() => {
    stopAutoSolve();
    seedRef.current += 137;
    setHintMove(null);
    setSelectedId(null);
    setRewardedRun(false);
    setSlideMode(true);
    setMobileKlotskiOpen(true);
    setGame(createChallengeState(seedRef.current));
  }, [stopAutoSolve]);

  const handleHint = useCallback(() => {
    const sol = solveMinSteps(game.tiles, 25000);
    if (sol && sol.length > 0) {
      setHintMove(sol[0]);
      setSelectedId(sol[0].tileId);
    }
  }, [game.tiles]);

  const handleBoopShimeji = useCallback(() => {
    fxSeqRef.current += 1;
    setSpeaker('shimeji');
    setShowBubble(true);
    setShimejiAnim((k) => k + 1);
    const pTile = game.tiles.find((t) => t.id === 'profile');
    if (pTile) {
      spawnBurst(((pTile.x + 1.72) * 100) / COLS, ((pTile.y + 0.34) * 100) / ROWS, 'up');
    }

    if (relicsRef.current.includes('shimeji3')) {
      playShimejiPop(false);
      setRelicMsg(null);
      setQuoteIdx((q) => ((q < 0 ? 0 : q) + 1) % SHIMEJI_QUOTES.length);
      return;
    }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    let snowOn = true;
    try {
      snowOn = window.localStorage.getItem('pixel-snow') !== 'off';
    } catch {}

    playShimejiPop(isDark && snowOn);

    if (!isDark) {
      shimejiEggSeqRef.current = '';
      setRelicMsg('太阳晒得菌伞干巴巴的…');
      return;
    }
    if (!snowOn) {
      shimejiEggSeqRef.current = '';
      setRelicMsg('今天好像太干燥了，少了点湿气…');
      return;
    }

    const nextSeq = (shimejiEggSeqRef.current + 'M').slice(-5);
    shimejiEggSeqRef.current = nextSeq;
    if (nextSeq === 'MEMEM') {
      shimejiEggSeqRef.current = '';
      setThirdSprout(true);
      setQuoteIdx(-1);
      setRelicMsg('飘雪的夜晚交替轻敲蘑菇与煎蛋，悄悄长出第三根蘑菇了…！');
      unlockRelic('shimeji3');
      return;
    }
    setRelicMsg(null);
    setQuoteIdx((q) => ((q < 0 ? 0 : q) + 1) % SHIMEJI_QUOTES.length);
  }, [game.tiles, spawnBurst, unlockRelic]);

  const handleBoopEgg = useCallback(() => {
    fxSeqRef.current += 1;
    setSpeaker('egg');
    setShowBubble(true);
    setEggAnim((k) => k + 1);
    const pTile = game.tiles.find((t) => t.id === 'profile');
    if (pTile) {
      spawnBurst(((pTile.x + 1.72) * 100) / COLS, ((pTile.y + 0.62) * 100) / ROWS, 'up', [
        '#f2cc8f',
        '#fff7d6',
        '#fdfbf5',
        '#d49635',
      ]);
    }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    let snowOn = true;
    try {
      snowOn = window.localStorage.getItem('pixel-snow') !== 'off';
    } catch {}

    if (isDark && snowOn && !relicsRef.current.includes('shimeji3')) {
      shimejiEggSeqRef.current = (shimejiEggSeqRef.current + 'E').slice(-5);
    } else if (!isDark || !snowOn) {
      shimejiEggSeqRef.current = '';
    }

    playEggTap(!isDark && stoveWarm);

    if (relicsRef.current.includes('doubleEgg')) {
      setRelicMsg(null);
      setEggQuoteIdx((q) => ((q < 0 ? 0 : q) + 1) % EGG_QUOTES.length);
      return;
    }

    if (isDark) {
      setRelicMsg('夜色还浓，现在不是吃早餐的时辰…');
      return;
    }

    if (!stoveWarm) {
      setRelicMsg('阳光很好，只是锅底还凉着…');
      return;
    }

    setDoubleYolk(true);
    setEggQuoteIdx(-1);
    setRelicMsg('暖好的小炉子配上晨光，煎蛋变成双黄的了…好兆头！');
    unlockRelic('doubleEgg');
  }, [game.tiles, spawnBurst, stoveWarm, unlockRelic]);

  const handleToyClear = useCallback(() => {
    fxSeqRef.current += 1;
    setStoveWarm(true);
    if (!relicsRef.current.includes('doubleEgg')) {
      setSpeaker('egg');
      setRelicMsg('咔哒——仿佛有微弱的暖意散开了。');
      setShowBubble(true);
    }
    const tTile = game.tiles.find((t) => t.id === 'toy');
    if (tTile) {
      spawnBurst(((tTile.x + 0.5) * 100) / COLS, ((tTile.y + 0.5) * 100) / ROWS, 'up', [
        '#f2cc8f',
        '#7ec8e3',
        '#e88b9c',
        '#98c1a9',
      ]);
    }
  }, [game.tiles, spawnBurst]);

  const handleRandomNote = useCallback(() => {
    if (!data.latestNotes.length) return;
    const pick = data.latestNotes[Math.floor(Math.random() * data.latestNotes.length)];
    window.location.href = `/notes/${pick.id}`;
  }, [data.latestNotes]);

  const spawnFloatingNotes = useCallback((count = 1) => {
    const palette = ['#7ec8e3', '#f2cc8f', '#e88b9c', '#98c1a9'];
    const base = Date.now() + Math.floor(Math.random() * 1000);
    const batch: FloatingNote[] = Array.from({ length: count }).map((_, i) => ({
      id: base + i,
      dx: (i - (count - 1) / 2) * 18 + (Math.random() * 8 - 4),
      color: palette[i % palette.length],
      symbol: i % 2 === 0 ? '♪' : '♫',
    }));
    setNotesFx((prev) => [...prev.slice(-6), ...batch]);
    window.setTimeout(() => {
      setNotesFx((prev) => prev.filter((n) => !batch.some((b) => b.id === n.id)));
    }, 1050);
  }, []);

  const openTopLayerModal = useCallback(() => {
    if (relicsRef.current.includes('topLayer')) return;
    setShowTopModal(true);
    setTopLayerUnlocked(true);
    unlockRelic('topLayer');
    saveStored({ topLayerUnlocked: true });
  }, [unlockRelic]);

  const showStatusToast = useCallback((msg: string, ms = 3200) => {
    setRationMsg(msg);
    setShowRationMsg(true);
    if (rationTimerRef.current) window.clearTimeout(rationTimerRef.current);
    rationTimerRef.current = window.setTimeout(() => setShowRationMsg(false), ms);
  }, []);

  const handleBiteRation = useCallback(() => {
    setRationBiting(false);
    requestAnimationFrame(() => setRationBiting(true));
    window.setTimeout(() => setRationBiting(false), 280);

    if (rationBites === 0) {
      playBiteSound(true);
      setRationBites(4);
      showStatusToast('从凯特克拉德补给箱里又摸出一整块新口粮！', 2800);
      return;
    }

    if (
      rationBites === 1 &&
      !relicsRef.current.includes('rationEmpty') &&
      diarySeenRef.current.size < DIARY_PAGES.length
    ) {
      playBiteSound(false);
      showStatusToast('最后一口还舍不得吃…总觉得有一本旧笔记还没翻完。', 3400);
      return;
    }

    playBiteSound(false);
    const next = rationBites - 1;
    setRationBites(next);
    if (next === 0) {
      if (!relicsRef.current.includes('rationEmpty')) {
        unlockRelic('rationEmpty');
      }
      showStatusToast(RATION_QUOTES[4], 3200);
    } else {
      showStatusToast(RATION_QUOTES[4 - rationBites] ?? RATION_QUOTES[0], 2800);
    }
  }, [rationBites, showStatusToast, unlockRelic]);

  const handleCycleLayer = useCallback(() => {
    const cur = layerIdxRef.current;
    if (cur >= 3) {
      playRaindropTone(587.33);
      if (cur < 4 && !relicsRef.current.includes('topLayer')) {
        showStatusToast('缆绳到此为止了。夜空似乎很近…', 3600);
      }
      return;
    }
    const next = cur + 1;
    layerIdxRef.current = next;
    setLayerIdx(next);
    const scale = [392, 440, 523.25, 587.33];
    playRaindropTone(scale[next]);
    if (next === 3 && !relicsRef.current.includes('topLayer')) {
      showStatusToast('缆绳到此为止了。夜空似乎很近…', 3600);
    }
  }, [showStatusToast]);

  const handleBoopNuko = useCallback(() => {
    setNukoPop(false);
    requestAnimationFrame(() => setNukoPop(true));
    window.setTimeout(() => setNukoPop(false), 450);

    const next = nukoClicks + 1;
    setNukoClicks(next);
    if (relicsRef.current.includes('nukoSong')) {
      setNukoQuoteIdx((next - 1) % 4);
      playRaindropTone();
      spawnFloatingNotes(1);
    } else if (helmetChimesRef.current >= 3) {
      setNukoQuoteIdx(4);
      setNukoGlowing(true);
      unlockRelic('nukoSong');
      window.dispatchEvent(new CustomEvent('unlock-amadare-song', { detail: { autoplay: true } }));
      spawnFloatingNotes(3);
      window.setTimeout(() => setNukoGlowing(false), 2100);
    } else if (next % 3 === 0) {
      setNukoQuoteIdx(5);
      playRaindropTone();
      spawnFloatingNotes(1);
    } else {
      setNukoQuoteIdx((next - 1) % 4);
      playRaindropTone();
      spawnFloatingNotes(1);
    }
    setShowNukoBubble(true);
    if (nukoTimerRef.current) window.clearTimeout(nukoTimerRef.current);
    nukoTimerRef.current = window.setTimeout(() => setShowNukoBubble(false), 2800);
  }, [nukoClicks, spawnFloatingNotes, unlockRelic]);

  const handleToggleDiary = useCallback(() => {
    setFortuneOpen(false);
    if (!diaryOpen) {
      diarySeenRef.current.add(diaryIdx);
      setDiaryOpen(true);
      return;
    }
    const next = (diaryIdx + 1) % DIARY_PAGES.length;
    diarySeenRef.current.add(next);
    setDiaryIdx(next);
  }, [diaryIdx, diaryOpen]);

  // Listen to cross-page easter egg triggers (footer helmet raindrop chime & moonlight click)
  useEffect(() => {
    const onHelmetChime = () => {
      helmetChimesRef.current += 1;
    };
    const onCelestialClick = (e: Event) => {
      const detail = (e as CustomEvent<{ isDark?: boolean }>).detail;
      if (detail?.isDark && layerIdxRef.current >= 3 && !relicsRef.current.includes('topLayer')) {
        layerIdxRef.current = LAYER_LABELS.length - 1;
        setLayerIdx(LAYER_LABELS.length - 1);
        openTopLayerModal();
      }
    };
    window.addEventListener('helmet-raindrop-chime', onHelmetChime);
    window.addEventListener('celestial-click', onCelestialClick);
    return () => {
      window.removeEventListener('helmet-raindrop-chime', onHelmetChime);
      window.removeEventListener('celestial-click', onCelestialClick);
    };
  }, [openTopLayerModal]);

  // Secret keyboard code: type "nuko" after reaching LAYER 04 to unlock TOP LAYER
  useEffect(() => {
    const onSecretKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showTopModal) {
        setShowTopModal(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      const next = (secretBufRef.current + e.key.toLowerCase()).slice(-8);
      secretBufRef.current = next;
      if (next.endsWith('nuko')) {
        secretBufRef.current = '';
        if (relicsRef.current.includes('topLayer')) return;
        if (layerIdxRef.current < 3) {
          showStatusToast('还不够高，风声传不到这里…', 3400);
          return;
        }
        layerIdxRef.current = LAYER_LABELS.length - 1;
        setLayerIdx(LAYER_LABELS.length - 1);
        openTopLayerModal();
      }
    };
    window.addEventListener('keydown', onSecretKey);
    return () => window.removeEventListener('keydown', onSecretKey);
  }, [openTopLayerModal, showStatusToast, showTopModal]);

  useEffect(() => {
    return () => {
      if (rationTimerRef.current) window.clearTimeout(rationTimerRef.current);
      if (nukoTimerRef.current) window.clearTimeout(nukoTimerRef.current);
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
      if (autoSolveTimerRef.current) window.clearTimeout(autoSolveTimerRef.current);
      if (resetArmTimerRef.current) window.clearTimeout(resetArmTimerRef.current);
    };
  }, []);

  // Keyboard arrows move selected tile
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedId) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        setSelectedId(null);
        return;
      }
      const map: Record<string, Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      performMove(selectedId, dir);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, performMove]);

  const onDragStart = (e: React.PointerEvent<HTMLElement>, tileId: TileId) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    setSelectedId(tileId);
    dragRef.current = {
      tileId,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onDragMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.moved || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    const dir: Direction =
      Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    drag.moved = true;
    // A completed drag must never be followed by the trailing click (which used to slide the tile back)
    suppressClickRef.current = true;
    performMove(drag.tileId, dir);
  };

  const onDragEnd = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (drag && e.currentTarget.hasPointerCapture?.(drag.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(drag.pointerId);
      } catch {}
    }
    dragRef.current = null;
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }
  };

  const triggerGlobalSearch = () => {
    document.querySelector<HTMLButtonElement>('[data-search-open]')?.click();
  };

  const tileById = useMemo(() => {
    const map = new Map<TileId, KlotskiTile>();
    for (const t of game.tiles) map.set(t.id, t);
    return map;
  }, [game.tiles]);

  const validDirsMap = useMemo(() => {
    const map = new Map<TileId, Direction[]>();
    for (const t of game.tiles) map.set(t.id, getValidDirections(game.tiles, t.id));
    return map;
  }, [game.tiles]);

  // Empty cell -> list of moves that land into this empty cell
  const emptyCellMoves = useMemo(() => {
    const occupied = new Set<string>();
    for (const t of game.tiles) {
      for (let dy = 0; dy < t.h; dy += 1) {
        for (let dx = 0; dx < t.w; dx += 1) {
          occupied.add(`${t.x + dx},${t.y + dy}`);
        }
      }
    }
    const empties: { x: number; y: number; move: KlotskiMove | null }[] = [];
    const allValid = getAllValidMoves(game.tiles);

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (occupied.has(`${x},${y}`)) continue;
        const candidates = allValid.filter((m) => {
          const t = tileById.get(m.tileId)!;
          const nx = t.x + (m.dir === 'right' ? 1 : m.dir === 'left' ? -1 : 0);
          const ny = t.y + (m.dir === 'down' ? 1 : m.dir === 'up' ? -1 : 0);
          return x >= nx && x < nx + t.w && y >= ny && y < ny + t.h;
        });
        empties.push({ x, y, move: candidates.length === 1 ? candidates[0] : null });
      }
    }
    return empties;
  }, [game.tiles, tileById]);

  const isPlayOverlay = slideMode || game.mode === 'challenge';

  const renderTileChrome = (
    tileId: TileId,
    label: string,
    opts?: { barClass?: string; labelClass?: string; isDesktop?: boolean; icon?: React.ReactNode }
  ) => (
    <div
      onPointerDown={opts?.isDesktop && !isPlayOverlay ? (e) => onDragStart(e, tileId) : undefined}
      onPointerMove={opts?.isDesktop && !isPlayOverlay ? onDragMove : undefined}
      onPointerUp={opts?.isDesktop && !isPlayOverlay ? onDragEnd : undefined}
      onPointerCancel={opts?.isDesktop && !isPlayOverlay ? onDragEnd : undefined}
      title={opts?.isDesktop ? '拖动顶栏，或点卡片四侧半透明箭头 / 空格滑动' : undefined}
      className={[
        'flex h-8 shrink-0 items-center justify-between gap-2 border-b-2 px-3 select-none',
        opts?.isDesktop ? 'cursor-grab touch-none active:cursor-grabbing' : '',
        opts?.barClass ?? 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]',
      ].join(' ')}
    >
      <div
        className={[
          'flex min-w-0 items-center gap-1.5 font-pixel text-[9.5px] uppercase',
          opts?.labelClass ?? 'text-[var(--text-secondary)]',
        ].join(' ')}
      >
        {opts?.icon}
        <span className="truncate">{label}</span>
      </div>
      {opts?.isDesktop && (
        <span className="inline-flex shrink-0 items-center opacity-50" aria-hidden="true">
          <Move width={12} height={12} />
        </span>
      )}
    </div>
  );

  // Translucent outer-edge directional slide buttons sitting completely OUTSIDE the card inside the adjacent empty slot (0px card overlap!)
  const renderEdgeWings = (tileId: TileId) => {
    const dirs = validDirsMap.get(tileId) ?? [];
    if (!dirs.length) return null;
    const isHintTile = hintMove?.tileId === tileId;

    return dirs.map((d) => {
      const isHintDir = isHintTile && hintMove?.dir === d;
      const posClass =
        d === 'up'
          ? 'left-1/2 -top-3 -translate-x-1/2 h-6 w-12'
          : d === 'down'
            ? 'left-1/2 -bottom-3 -translate-x-1/2 h-6 w-12'
            : d === 'left'
              ? 'top-1/2 -left-3 -translate-y-1/2 w-6 h-12'
              : 'top-1/2 -right-3 -translate-y-1/2 w-6 h-12';
      return (
        <button
          key={d}
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            performMove(tileId, d);
          }}
          aria-label={`向${DIR_LABEL[d]}滑动`}
          title={`点击向${DIR_LABEL[d]}滑动`}
          className={['edge-wing-btn', posClass, isHintDir ? 'edge-wing-hint' : ''].join(' ')}
        >
          <DirIcon dir={d} size={14} />
        </button>
      );
    });
  };


  const renderTileInner = (tileId: TileId, isDesktop: boolean) => {
    const { site, featuredProject, latestNotes, friends, counts } = data;
    const isHintTile = isDesktop && hintMove?.tileId === tileId;
    const isPop = isDesktop && popTileId === tileId;
    const bodyDim = isDesktop && isPlayOverlay ? 'pointer-events-none opacity-65' : '';
    const ring = isHintTile
      ? 'ring-2 ring-[var(--celeste-gold)] ring-offset-2 ring-offset-[var(--bg-canvas)]'
      : '';

    switch (tileId) {
      case 'profile':
        return (
          <div className={`surface-card celeste-snow-cap flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('profile', '00 // SHIMEJI', {
              isDesktop,
              icon: <PixelStrawberry size={13} />,
              barClass: 'border-[var(--border-strong)] bg-[var(--celeste-berry)] text-[#151621]',
              labelClass: 'text-[#151621] font-bold',
            })}
            <div className={`flex flex-1 flex-col justify-between p-4 ${bodyDim}`}>
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0 border-2 border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1 shadow-[3px_3px_0_rgba(0,0,0,0.28)]">
                      <img
                        src={site.avatar}
                        alt={site.name}
                        width="80"
                        height="80"
                        className="h-16 w-16 object-cover sm:h-[80px] sm:w-[80px]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 border-2 border-[var(--bg-surface)] bg-[var(--shimeji-sage)]"
                      />
                    </div>
                    <div className="min-w-0">
                      <h1 className="font-pixel-zh text-xl font-normal leading-snug tracking-tight text-[var(--text-primary)] sm:text-2xl">
                        {site.name}
                      </h1>
                      <p className="mt-1 font-mono text-xs leading-relaxed text-[var(--text-muted)]">
                        {site.tagline}
                      </p>
                      <div className="mt-1.5 inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-0.5 font-pixel text-[9px] text-[var(--accent)]">
                        <span className="pixel-dot bg-[var(--shimeji-brown)]" style={{ width: 5, height: 5 }} />
                        <span>{site.author}</span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Shimeji Mushroom & Egg Mascots */}
                  <div className="pointer-events-auto flex shrink-0 flex-col gap-1.5">
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBoopShimeji();
                      }}
                      title="戳一戳小蘑菇"
                      aria-label="戳一戳小蘑菇"
                      className="relative z-20 flex min-h-[40px] min-w-[40px] cursor-pointer touch-manipulation items-center justify-center border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 hover:border-[var(--shimeji-brown)] active:scale-95"
                    >
                      <span key={shimejiAnim} className={shimejiAnim ? 'shimeji-wiggle block' : 'block'}>
                        <PixelShimeji size={24} thirdSprout={thirdSprout} />
                      </span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBoopEgg();
                      }}
                      title="戳一戳荷包蛋"
                      aria-label="戳一戳荷包蛋"
                      className="relative z-20 flex min-h-[40px] min-w-[40px] cursor-pointer touch-manipulation items-center justify-center border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 hover:border-[var(--celeste-gold)] active:scale-95"
                    >
                      <span key={eggAnim} className={eggAnim ? 'egg-bounce block' : 'block'}>
                        <PixelFriedEgg size={24} doubleYolk={doubleYolk} />
                      </span>
                    </button>
                  </div>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {site.description}
                </p>

                {/* Always-visible compact JRPG dialogue bubble */}
                {showBubble && (
                  <div className="mt-2.5 flex items-start gap-2 border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 font-pixel-zh text-xs text-[var(--text-secondary)] shadow-[2px_2px_0_rgba(0,0,0,0.2)]">
                    <span className="mt-0.5 shrink-0">
                      {speaker === 'egg' ? (
                        <PixelFriedEgg size={14} doubleYolk={doubleYolk} />
                      ) : (
                        <PixelShimeji size={14} thirdSprout={thirdSprout} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      「
                      {relicMsg
                        ? relicMsg
                        : speaker === 'egg'
                          ? eggQuoteIdx < 0
                            ? '煎蛋变成双黄的了…好兆头！'
                            : EGG_QUOTES[eggQuoteIdx]
                          : quoteIdx < 0
                            ? '下雪太潮湿，长出第三根蘑菇了…！'
                            : SHIMEJI_QUOTES[quoteIdx]}
                      」
                    </span>
                  </div>
                )}

                {/* Non-redundant profile badges + 6-slot Easter Egg Relic Collection */}
                <div className="mt-3 space-y-2.5 border-t border-dashed border-[var(--border-subtle)] pt-3 font-mono text-[11px]">
                  <div className="flex flex-wrap gap-1.5">
                    {PROFILE_TAGS.map((tag) => (
                      <span
                        key={tag}
                        className="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10.5px] text-[var(--text-secondary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                      <span className="font-pixel text-[8.5px] text-[var(--text-muted)]">
                        RELICS // 彩蛋图鉴
                      </span>
                      <div className="flex items-center gap-2">
                        {relics.length > 0 && (
                          <button
                            type="button"
                            onClick={handleResetAllRelics}
                            title="清空全部本地彩蛋存档重新体验"
                            className={[
                              'cursor-pointer border px-1.5 py-0.5 font-mono text-[9.5px] transition-colors',
                              resetArmed
                                ? 'border-[var(--celeste-berry)] bg-[var(--celeste-berry-soft)] text-[var(--celeste-berry)]'
                                : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                            ].join(' ')}
                          >
                            {resetArmed ? '确认清空?' : '重置'}
                          </button>
                        )}
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          <strong className="text-[var(--celeste-gold)]">{relics.length}</strong> / 6
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {RELIC_DEFS.map((r) => {
                        const unlocked = relics.includes(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              setRelicMsg(unlocked ? `${r.memory}（已解锁：${r.reward}）` : r.hint);
                              setShowBubble(true);
                              playRaindropTone(unlocked ? 783.99 : 440);
                            }}
                            title={unlocked ? `${r.name} · ${r.reward}` : '点击查看探索线索'}
                            aria-label={unlocked ? `已收集：${r.name}` : '未解锁彩蛋'}
                            className={[
                              'flex h-10 cursor-pointer items-center justify-center border-2 transition-colors',
                              unlocked
                                ? 'border-[var(--celeste-gold)]/70 bg-[var(--bg-canvas)] hover:border-[var(--accent)]'
                                : 'border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 text-[var(--text-muted)] hover:border-[var(--text-secondary)]',
                            ].join(' ')}
                          >
                            {!unlocked ? (
                              <span className="font-pixel text-[11px] opacity-65">?</span>
                            ) : r.id === 'shimeji3' ? (
                              <PixelShimeji size={20} thirdSprout={true} />
                            ) : r.id === 'doubleEgg' ? (
                              <PixelFriedEgg size={20} doubleYolk={true} />
                            ) : r.id === 'rationEmpty' ? (
                              <PixelRation bites={0} />
                            ) : r.id === 'nukoSong' ? (
                              <PixelNuko size={20} glowing={true} />
                            ) : r.id === 'topLayer' ? (
                              <PixelHelmet size={18} />
                            ) : (
                              <PixelStrawberry golden={true} size={18} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--border-subtle)] pt-3 font-mono text-xs tabular-nums">
                <div className="flex flex-wrap gap-1.5">
                  <a href="/notes" className="pixel-tag hover:border-[var(--accent)] hover:text-[var(--accent)]">
                    {String(counts.notes).padStart(2, '0')} 笔记
                  </a>
                  <a href="/projects" className="pixel-tag hover:border-[var(--shimeji-sage)] hover:text-[var(--shimeji-sage)]">
                    {String(counts.projects).padStart(2, '0')} 项目
                  </a>
                  <a href="/lab/mobius-tactics" className="pixel-tag hover:border-[var(--celeste-berry)] hover:text-[var(--celeste-berry)]">
                    28 推演关
                  </a>
                  {counts.friends > 0 && (
                    <a href="/friends" className="pixel-tag hover:border-[var(--celeste-gold)] hover:text-[var(--celeste-gold)]">
                      {String(counts.friends).padStart(2, '0')} 友链
                    </a>
                  )}
                </div>
                {(site.social.github || site.social.email) && (
                  <div className="flex gap-1.5">
                    {site.social.github && (
                      <a href={site.social.github} target="_blank" rel="noreferrer" className="pixel-btn px-2.5 py-1 text-[11px]">
                        GitHub ↗
                      </a>
                    )}
                    {site.social.email && (
                      <a href={`mailto:${site.social.email}`} className="pixel-btn px-2.5 py-1 text-[11px]">
                        Email
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case 'featured':
        return (
          <div className={`celeste-dream-block flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('featured', '01 // DREAM BLOCK', {
              isDesktop,
              icon: <Sparkles width={13} height={13} />,
              barClass: 'border-[var(--dream-chrome-border)] bg-[var(--dream-chrome-bg)] text-[var(--dream-chrome-text)]',
              labelClass: 'text-[var(--dream-chrome-text)]',
            })}
            <a
              href={featuredProject.href}
              className={`group flex flex-1 items-center justify-between gap-3.5 px-4 py-2.5 transition-colors hover:bg-[var(--dream-hover-bg)] ${bodyDim}`}
            >
              <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                <div className="flex items-center gap-2">
                  <span className="font-pixel text-[9px] text-[var(--dream-eyebrow)]">{featuredProject.eyebrow}</span>
                  <span
                    aria-hidden="true"
                    className="border border-[var(--dream-chrome-text)]/70 bg-[var(--dream-dash-bg)] px-1 py-0.5 font-pixel text-[7.5px] leading-none text-[var(--dream-chrome-text)] opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    ✦ DASH
                  </span>
                </div>
                <h2 className="truncate text-[16.5px] font-bold text-[var(--dream-title)] group-hover:text-[var(--dream-chrome-text)]">
                  {featuredProject.title}
                </h2>
                <p className="line-clamp-2 text-xs leading-relaxed text-[var(--dream-summary)]">
                  {featuredProject.summary}
                </p>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {featuredProject.stack.slice(0, 4).map((tech) => (
                    <span
                      key={tech}
                      className="border border-[var(--dream-tag-border)] bg-[var(--dream-tag-bg)] px-1.5 py-0.5 font-mono text-[10px] leading-tight text-[var(--dream-tag-text)]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
              {featuredProject.cover && (
                <div className="hidden shrink-0 border-2 border-[var(--dream-cover-border)] bg-white p-0.5 shadow-[3px_3px_0_rgba(126,200,227,0.32)] transition-transform duration-150 group-hover:-translate-y-0.5 sm:block">
                  <img
                    src={featuredProject.cover}
                    alt={featuredProject.title}
                    className="h-[82px] w-[116px] object-cover object-top"
                  />
                </div>
              )}
            </a>
          </div>
        );

      case 'notes':
        return (
          <div className={`surface-card celeste-snow-cap relative flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('notes', '02 // LIBRARY', {
              isDesktop,
              icon: <BookOpen width={13} height={13} />,
              barClass: 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]',
              labelClass: 'text-[var(--accent)]',
            })}
            <div className={`relative flex flex-1 flex-col justify-between px-4 py-2 ${bodyDim}`}>
              <div className="divide-y divide-[var(--border-subtle)]">
                {latestNotes.slice(0, 3).map((n) => (
                  <a
                    key={n.id}
                    href={`/notes/${n.id}`}
                    className="group flex items-center justify-between gap-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="w-0 overflow-hidden font-mono text-[11px] text-[var(--accent)] opacity-0 transition-all duration-150 group-hover:w-3 group-hover:opacity-100"
                      >
                        ▸
                      </span>
                      <span
                        className={`pixel-dot ${CAT_DOT_CLASS[n.category] ?? 'bg-[var(--accent)]'}`}
                        style={{ width: 6, height: 6 }}
                      />
                      <span className="truncate text-[13.5px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                        {n.title}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums">
                      {n.pubDate}
                    </span>
                  </a>
                ))}
              </div>

              {diaryOpen && (
                <div
                  className={[
                    'z-20 border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 shadow-[3px_3px_0_rgba(10,11,18,0.38)]',
                    isDesktop ? 'absolute inset-x-3 bottom-10' : 'mt-2',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2 font-pixel text-[8.5px] text-[var(--shimeji-brown)]">
                    <span>CHITO&apos;S DIARY · {DIARY_PAGES[diaryIdx].day} ({diaryIdx + 1}/{DIARY_PAGES.length})</span>
                    <button
                      type="button"
                      onClick={() => setDiaryOpen(false)}
                      aria-label="收起日记"
                      className="cursor-pointer border border-transparent px-1 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                    >
                      ×
                    </button>
                  </div>
                  <p className="mt-1 font-pixel-zh text-[11.5px] leading-snug text-[var(--text-secondary)]">
                    「{DIARY_PAGES[diaryIdx].text}」
                  </p>
                </div>
              )}

              {fortuneOpen && relics.includes('rationEmpty') && (
                <div
                  className={[
                    'z-20 border-2 border-[var(--celeste-gold)] bg-[var(--bg-surface)] px-3 py-2 shadow-[3px_3px_0_rgba(10,11,18,0.4)]',
                    isDesktop ? 'absolute inset-x-3 bottom-10' : 'mt-2',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2 font-pixel text-[8.5px] text-[var(--celeste-gold)]">
                    <span>OMIKUJI · 今日运势【{OMIKUJI_POOL[fortuneIdx].rank}】</span>
                    <button
                      type="button"
                      onClick={() => setFortuneOpen(false)}
                      aria-label="收起运势签"
                      className="cursor-pointer border border-transparent px-1 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                    >
                      ×
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
                    <span>宜：{OMIKUJI_POOL[fortuneIdx].yi}</span>
                    <span>忌：{OMIKUJI_POOL[fortuneIdx].ji}</span>
                  </div>
                  <p className="mt-1 font-pixel-zh text-[11.5px] leading-snug text-[var(--text-primary)]">
                    「{OMIKUJI_POOL[fortuneIdx].note}」
                  </p>
                  <div className="mt-1 font-mono text-[10px] text-[var(--accent)]">
                    LUCKY KEY // {OMIKUJI_POOL[fortuneIdx].key}
                  </div>
                </div>
              )}

              <div className="mt-0.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-1.5 font-mono text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="hidden text-[var(--text-muted)] sm:inline">KaTeX</span>
                  {latestNotes.length > 0 && (
                    <button
                      type="button"
                      onClick={handleRandomNote}
                      className="cursor-pointer border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      随机一篇
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleDiary}
                    title={diaryOpen ? '翻到下一篇小千的日记' : '翻开小千的旅行日记'}
                    className={[
                      'cursor-pointer border px-1.5 py-0.5 text-[10px]',
                      diaryOpen
                        ? 'border-[var(--shimeji-brown)] bg-[var(--shimeji-brown)]/20 text-[var(--shimeji-brown)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--shimeji-brown)] hover:text-[var(--shimeji-brown)]',
                    ].join(' ')}
                  >
                    {diaryOpen ? '下一页' : '日记'}
                  </button>
                  {relics.includes('rationEmpty') && (
                    <button
                      type="button"
                      onClick={handleDrawFortune}
                      title="彩蛋奖励：抽取今日像素运势签"
                      className={[
                        'cursor-pointer border px-1.5 py-0.5 text-[10px]',
                        fortuneOpen
                          ? 'border-[var(--celeste-gold)] bg-[var(--celeste-gold)]/20 text-[var(--celeste-gold)]'
                          : 'border-[var(--celeste-gold)]/70 bg-[var(--bg-surface-elevated)] text-[var(--celeste-gold)] hover:border-[var(--celeste-gold)]',
                      ].join(' ')}
                    >
                      {fortuneOpen ? '再抽' : '抽签'}
                    </button>
                  )}
                </div>
                <a href="/notes" className="text-[var(--accent)] hover:underline">
                  全部 {counts.notes} 篇 →
                </a>
              </div>
            </div>
          </div>
        );

      case 'mobius':
        return (
          <div
            onMouseEnter={() => setMobiusActive(true)}
            onMouseLeave={() => setMobiusActive(false)}
            className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}
          >
            {renderTileChrome('mobius', '03 // MOBIUS LAB', {
              isDesktop,
              icon: (
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className={`h-2.5 w-2.5 border border-black/40 transition-colors ${mobiusActive ? 'bg-[#34d399] shadow-[0_0_6px_#34d399]' : 'bg-[#e88b9c]'}`} />
                  <span className={`h-2.5 w-2.5 border border-black/40 transition-colors ${mobiusActive ? 'bg-[#f2cc8f] shadow-[0_0_6px_#f2cc8f]' : 'bg-[#585f85]'}`} />
                  <span className={`h-2.5 w-2.5 border border-black/40 transition-colors ${mobiusActive ? 'bg-[#7ec8e3] shadow-[0_0_6px_#7ec8e3]' : 'bg-[#585f85]'}`} />
                </span>
              ),
              barClass: 'border-[var(--border-strong)] bg-[var(--mobius-chrome-bg)] text-[var(--mobius-chrome-text)]',
              labelClass: 'text-[var(--mobius-chrome-text)]',
            })}
            <div className={`relative flex flex-1 items-center justify-between gap-4 overflow-hidden px-4 py-3 ${bodyDim}`}>
              {mobiusActive && <span aria-hidden="true" className="mobius-sweep" />}
              <div className="relative z-10 min-w-0">
                <h3 className="truncate font-pixel-zh text-lg text-[var(--text-primary)]">
                  Mobius Tactics · 莫反推柿子
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  28 道经典数论好题，18 张 AST 战术卡，双模 Oracle 实时验算并生成 C++20 蓝图。
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="pixel-tag text-[10.5px]">基础 11</span>
                  <span className="pixel-tag text-[10.5px]">进阶 04</span>
                  <span className="pixel-tag text-[10.5px]">杜教 07</span>
                  <span className="pixel-tag text-[10.5px]">连乘 06</span>
                  <button
                    type="button"
                    onClick={() => setMobiusIdIdx((i) => (i + 1) % MOBIUS_IDENTITIES.length)}
                    title={`点击切换恒等式：${MOBIUS_IDENTITIES[mobiusIdIdx].hint}`}
                    className="cursor-pointer border border-[var(--accent)] bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[#11121d]"
                  >
                    {MOBIUS_IDENTITIES[mobiusIdIdx].formula}
                  </button>
                </div>
              </div>
              <a
                href="/lab/mobius-tactics"
                className="pixel-btn relative z-10 shrink-0 border-[var(--border-strong)] bg-[var(--accent)] px-3.5 py-2.5 font-pixel text-[10px] text-[#11121d]"
              >
                <Zap width={14} height={14} />
                <span>PLAY</span>
              </a>
            </div>
          </div>
        );

      case 'toy':
        return (
          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('toy', '04 // TOY', {
              isDesktop,
              icon: <Gamepad width={13} height={13} />,
              barClass: 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]',
              labelClass: 'text-[var(--accent)]',
            })}
            <div className={`flex flex-1 ${bodyDim}`}>
              <MiniPixelLights
                interactive={!isPlayOverlay || !isDesktop}
                onClear={handleToyClear}
              />
            </div>
          </div>
        );

      case 'friends':
        return (
          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('friends', '05 // ROOFTOP', {
              isDesktop,
              icon: <Users width={13} height={13} />,
              barClass: 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]',
              labelClass: 'text-[var(--shimeji-sage)]',
            })}
            <a
              href="/friends"
              className={`group relative flex flex-1 flex-col items-center justify-center gap-3 overflow-hidden p-4 hover:bg-[var(--bg-surface-hover)] ${bodyDim}`}
            >
              <div className="relative z-10 flex items-center justify-center gap-2">
                {friends.slice(0, 3).map((f, idx) =>
                  f.avatar ? (
                    <img
                      key={f.id}
                      src={f.avatar}
                      alt={f.name}
                      title={f.name}
                      className={`h-10 w-10 border-2 border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] object-cover transition-transform duration-150 group-hover:-translate-y-0.5 ${AVATAR_BOUNCE_DELAYS[idx] ?? ''}`}
                    />
                  ) : (
                    <span
                      key={f.id}
                      title={f.name}
                      className={`flex h-10 w-10 items-center justify-center border-2 border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] font-pixel text-xs text-[var(--accent)] transition-transform duration-150 group-hover:-translate-y-0.5 ${AVATAR_BOUNCE_DELAYS[idx] ?? ''}`}
                    >
                      {f.name.slice(0, 1).toUpperCase()}
                    </span>
                  )
                )}
              </div>
              <div className="relative z-10 text-center">
                <div className="font-pixel-zh text-sm text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  营地友链 ({counts.friends})
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">申请交换 →</div>
              </div>
              {/* Pixel rooftop wire railing */}
              <svg
                aria-hidden="true"
                viewBox="0 0 160 22"
                preserveAspectRatio="none"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-5 w-full text-[var(--border-strong)] opacity-45"
              >
                <rect x="0" y="3" width="160" height="2" fill="currentColor" />
                <rect x="0" y="10" width="160" height="1" fill="currentColor" />
                <rect x="0" y="17" width="160" height="1" fill="currentColor" />
                <rect x="14" y="0" width="2" height="22" fill="currentColor" />
                <rect x="52" y="0" width="2" height="22" fill="currentColor" />
                <rect x="106" y="0" width="2" height="22" fill="currentColor" />
                <rect x="144" y="0" width="2" height="22" fill="currentColor" />
              </svg>
            </a>
          </div>
        );

      case 'deck':
        return (
          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('deck', '06 // CLOSET', {
              isDesktop,
              icon: <Compass width={13} height={13} />,
              barClass: 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]',
              labelClass: 'text-[var(--celeste-dream)]',
            })}
            <div className={`grid flex-1 grid-cols-2 gap-2 p-3 font-mono text-[11px] tabular-nums ${bodyDim}`}>
              <a href="/notes" className="pixel-btn group flex-col gap-0.5 py-2 hover:border-[var(--accent)] hover:text-[var(--accent)]">
                <span aria-hidden="true" className="mb-0.5 h-[2px] w-5 bg-[var(--border-strong)] transition-colors group-hover:bg-[var(--accent)]" />
                <BookOpen width={15} height={15} />
                <span>笔记 {String(counts.notes).padStart(2, '0')}</span>
              </a>
              <a href="/projects" className="pixel-btn group flex-col gap-0.5 py-2 hover:border-[var(--shimeji-sage)] hover:text-[var(--shimeji-sage)]">
                <span aria-hidden="true" className="mb-0.5 h-[2px] w-5 bg-[var(--border-strong)] transition-colors group-hover:bg-[var(--shimeji-sage)]" />
                <Code width={15} height={15} />
                <span>项目 {String(counts.projects).padStart(2, '0')}</span>
              </a>
              <a href="/lab" className="pixel-btn group flex-col gap-0.5 py-2 hover:border-[var(--celeste-berry)] hover:text-[var(--celeste-berry)]">
                <span aria-hidden="true" className="mb-0.5 h-[2px] w-5 bg-[var(--border-strong)] transition-colors group-hover:bg-[var(--celeste-berry)]" />
                <Gamepad width={15} height={15} />
                <span>实验 {String(counts.lab).padStart(2, '0')}</span>
              </a>
              <a href="/garden" className="pixel-btn group flex-col gap-0.5 py-2 hover:border-[var(--celeste-dream)] hover:text-[var(--celeste-dream)]">
                <span aria-hidden="true" className="mb-0.5 h-[2px] w-5 bg-[var(--border-strong)] transition-colors group-hover:bg-[var(--celeste-dream)]" />
                <Sparkles width={15} height={15} />
                <span>花园 {String(counts.garden).padStart(2, '0')}</span>
              </a>
            </div>
          </div>
        );

      case 'search':
        return (
          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
            {renderTileChrome('search', '07 // FIND', {
              isDesktop,
              icon: <Search width={13} height={13} />,
              barClass: 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]',
              labelClass: 'text-[var(--celeste-berry)]',
            })}
            <button
              type="button"
              onClick={triggerGlobalSearch}
              className={`group flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 p-4 hover:bg-[var(--accent-soft)] ${bodyDim}`}
            >
              <span className="pixel-radar flex h-12 w-12 items-center justify-center border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--accent)] group-hover:border-[var(--accent)]">
                <Search width={24} height={24} />
              </span>
              <span className="font-pixel text-[10px] text-[var(--text-primary)]">⌘K SEARCH</span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                READY // {counts.notes + counts.projects + counts.lab} ITEMS
              </span>
            </button>
          </div>
        );
    }
  };

  return (
    <div className="w-full">
      {/* Shimeji × GLT × Celeste HUD Bar */}
      <div className="shimeji-hatch-chip relative mb-4 flex flex-wrap items-center justify-between gap-2.5 border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-[var(--shadow-pixel-sm)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-pixel text-[11px] text-[var(--text-primary)]">
            <PixelShimeji size={15} />
            <PixelFriedEgg size={15} />
            <PixelStrawberry golden={game.solved || relics.includes('berry')} size={15} />
            <span className="tabular-nums">x{berries}</span>
            {topLayerUnlocked && (
              <span
                title="已抵达最上层"
                className="ml-0.5 inline-flex items-center border-l border-[var(--border-subtle)] pl-1.5"
              >
                <PixelHelmet size={14} />
              </span>
            )}
          </div>

          {/* Clickable compressed ration bar */}
          <button
            type="button"
            onClick={handleBiteRation}
            title={rationBites > 0 ? '啃一口压缩口粮！' : '口粮空了，点击重新补充'}
            className={[
              'inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-pixel text-[9.5px] tabular-nums text-[var(--text-secondary)] hover:border-[var(--shimeji-brown)]',
              rationBiting ? 'glt-ration-bite' : '',
            ].join(' ')}
          >
            <PixelRation bites={rationBites} />
            <span>{rationBites}/4</span>
          </button>

          <span
            className={[
              'border px-2 py-0.5 font-pixel-zh text-xs',
              game.mode === 'challenge'
                ? 'border-[var(--celeste-berry)] bg-[var(--celeste-berry-soft)] text-[var(--celeste-berry)]'
                : slideMode || mobileKlotskiOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
            ].join(' ')}
          >
            <span className="hidden lg:inline">
              {game.mode === 'challenge'
                ? '挑战中：把个人名片向上护送至顶部最上层出口'
                : slideMode
                  ? '滑块模式：直接点方块或拖向空槽'
                  : '浏览模式：点卡片四侧半透明箭头、空槽或拖动顶栏滑动'}
            </span>
            <span className="lg:hidden">
              {game.mode === 'challenge'
                ? '挑战中：把个人名片向上护送至顶部最上层出口'
                : mobileKlotskiOpen
                  ? '滑块棋盘：手指拖动方块，或点方块/空槽滑动'
                  : '浏览模式：点「华容道」或「洗牌挑战」开玩'}
            </span>
          </span>

          {/* Clickable Stratum Elevator Button -> TOP opens monument modal */}
          <button
            type="button"
            onClick={handleCycleLayer}
            title="楼层电梯：点一下上升一层"
            className={[
              'cursor-pointer border px-2 py-0.5 font-pixel text-[9px] transition-colors',
              layerIdx === LAYER_LABELS.length - 1
                ? 'border-[var(--celeste-gold)] bg-[var(--celeste-gold)]/20 text-[var(--celeste-gold)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]',
            ].join(' ')}
          >
            {LAYER_LABELS[layerIdx]} ↑
          </button>

          <span className="hidden font-mono text-[11px] tabular-nums text-[var(--text-muted)] sm:inline">
            STEPS {String(game.moves).padStart(3, '0')}
          </span>
        </div>

        {showRationMsg && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute left-2 right-2 top-full z-40 mt-1.5 w-fit max-w-[calc(100vw-2.5rem)] whitespace-normal border-2 border-[var(--shimeji-brown)] bg-[var(--bg-surface)] px-3 py-1.5 font-pixel-zh text-xs text-[var(--text-primary)] shadow-[3px_3px_0_rgba(10,11,18,0.4)] sm:left-4 sm:right-auto"
          >
            {rationMsg}
          </div>
        )}

        {/* Mobile / Tablet Klotski Toolbar */}
        <div className="flex w-full flex-wrap items-center gap-1.5 lg:hidden">
          {!mobileKlotskiOpen ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMobileKlotskiOpen(true);
                  setSlideMode(true);
                }}
                className="pixel-btn cursor-pointer touch-manipulation px-2.5 py-1 font-mono text-[11.5px]"
              >
                <Move width={14} height={14} />
                <span>华容道</span>
              </button>
              <button
                type="button"
                onClick={handleStartChallenge}
                className="pixel-btn cursor-pointer touch-manipulation border-[var(--celeste-berry)] bg-[var(--celeste-berry)] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#151621]"
              >
                <Shuffle width={14} height={14} />
                <span>洗牌挑战</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  stopAutoSolve();
                  setSelectedId(null);
                  setHintMove(null);
                  setSlideMode(false);
                  setMobileKlotskiOpen(false);
                }}
                className="pixel-btn cursor-pointer touch-manipulation border-[var(--accent)] bg-[var(--accent)] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#11121d]"
              >
                <span>返回浏览</span>
              </button>
              {game.mode === 'challenge' && !game.solved && (
                <button
                  type="button"
                  onClick={handleHint}
                  className="pixel-btn cursor-pointer touch-manipulation px-2.5 py-1 font-mono text-[11.5px] text-[var(--celeste-gold)]"
                >
                  <Lightbulb width={14} height={14} />
                  <span>提示</span>
                </button>
              )}
              {relics.includes('berry') && !game.solved && (
                <button
                  type="button"
                  onClick={handleToggleAutoSolve}
                  title="彩蛋奖励：自动推演并把名片护送到顶部出口"
                  className={[
                    'pixel-btn cursor-pointer touch-manipulation px-2.5 py-1 font-mono text-[11.5px]',
                    autoSolving
                      ? 'border-[var(--celeste-gold)] bg-[var(--celeste-gold)] text-[#151621] font-semibold'
                      : 'text-[var(--celeste-gold)]',
                  ].join(' ')}
                >
                  <Sparkles width={14} height={14} />
                  <span>{autoSolving ? '暂停演示' : '自动演示'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleUndo}
                disabled={game.history.length === 0}
                className="pixel-btn cursor-pointer touch-manipulation px-2.5 py-1 font-mono text-[11.5px] disabled:opacity-40"
              >
                <Undo width={14} height={14} />
                <span>撤销</span>
              </button>
              <button
                type="button"
                onClick={handleStartChallenge}
                className="pixel-btn cursor-pointer touch-manipulation border-[var(--celeste-berry)] bg-[var(--celeste-berry)] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#151621]"
              >
                <Shuffle width={14} height={14} />
                <span>洗牌挑战</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="重置并重构默认布局"
                className="pixel-btn cursor-pointer touch-manipulation px-2.5 py-1 font-mono text-[11.5px]"
              >
                <Reload width={14} height={14} />
                <span>重构</span>
              </button>
              <span className="ml-auto font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                STEPS {String(game.moves).padStart(3, '0')}
              </span>
            </>
          )}
        </div>

        <div className="hidden flex-wrap items-center gap-1.5 lg:flex">
          {game.mode === 'free' && (
            <button
              type="button"
              onClick={() => setSlideMode((prev) => !prev)}
              className={[
                'pixel-btn cursor-pointer px-2.5 py-1 font-mono text-[11.5px]',
                slideMode ? 'border-[var(--accent)] bg-[var(--accent)] text-[#11121d] font-semibold' : '',
              ].join(' ')}
            >
              <Move width={14} height={14} />
              <span>{slideMode ? '退出滑块模式' : '滑块模式'}</span>
            </button>
          )}
          {game.mode === 'challenge' && !game.solved && (
            <button
              type="button"
              onClick={handleHint}
              className="pixel-btn cursor-pointer px-2.5 py-1 font-mono text-[11.5px] text-[var(--celeste-gold)]"
            >
              <Lightbulb width={14} height={14} />
              <span>提示</span>
            </button>
          )}
          {relics.includes('berry') && !game.solved && (
            <button
              type="button"
              onClick={handleToggleAutoSolve}
              title="彩蛋奖励：自动推演并把名片护送到顶部出口"
              className={[
                'pixel-btn cursor-pointer px-2.5 py-1 font-mono text-[11.5px]',
                autoSolving
                  ? 'border-[var(--celeste-gold)] bg-[var(--celeste-gold)] text-[#151621] font-semibold'
                  : 'text-[var(--celeste-gold)]',
              ].join(' ')}
            >
              <Sparkles width={14} height={14} />
              <span>{autoSolving ? '暂停演示' : '自动演示'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleUndo}
            disabled={game.history.length === 0}
            className="pixel-btn cursor-pointer px-2.5 py-1 font-mono text-[11.5px] disabled:opacity-40"
          >
            <Undo width={14} height={14} />
            <span>撤销</span>
          </button>
          <button
            type="button"
            onClick={handleStartChallenge}
            className="pixel-btn cursor-pointer border-[var(--celeste-berry)] bg-[var(--celeste-berry)] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#151621]"
          >
            <Shuffle width={14} height={14} />
            <span>洗牌挑战</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="重置并重构默认布局"
            className="pixel-btn cursor-pointer px-2.5 py-1 font-mono text-[11.5px]"
          >
            <Reload width={14} height={14} />
            <span>重构</span>
          </button>
        </div>
      </div>

      {/* Solved Banner */}
      {game.mode === 'challenge' && game.solved && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--celeste-gold)] bg-[#232033] px-4 py-3 text-[#f2efe9] shadow-[4px_4px_0_rgba(242,204,143,0.32)]">
          <div className="flex items-center gap-3">
            <PixelStrawberry golden size={24} />
            <div>
              <div className="font-pixel text-xs text-[#f2cc8f]">STRAWBERRY COLLECTED!</div>
              <div className="mt-0.5 text-xs text-[#cdc9c2]">
                已将个人名片护送至顶部最上层出口 · 共用 <strong className="text-[#7ec8e3]">{game.moves}</strong> 步
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleStartChallenge}
              className="pixel-btn cursor-pointer border-[#f2cc8f] bg-[#f2cc8f] px-3 py-1 font-mono text-xs font-bold text-[#151621]"
            >
              再来一局
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="pixel-btn cursor-pointer border-white/40 bg-transparent px-3 py-1 font-mono text-xs text-white"
            >
              切回浏览
            </button>
          </div>
        </div>
      )}

      {/* Desktop 4x5 Interactive Klotski Board (1080px = 216px/row, 4 empty slots) */}
      <div className="hidden lg:block">
        {/* Top Summit Exit Gate + Interactive Nuko Mascot (faces the moon/sun stage above!) */}
        <div className="grid grid-cols-4 items-end px-3">
          <div className="col-start-2 col-span-2 flex items-center justify-center gap-2 border-x-4 border-t-4 border-[var(--celeste-berry)] bg-[var(--celeste-berry-soft)] py-1.5 font-pixel-zh text-xs text-[var(--celeste-berry)]">
            <span>▲</span>
            <span>SUMMIT EXIT · 最上层出口</span>
            <span>▲</span>
          </div>
          <div className="relative flex items-center justify-start pb-1 pl-4">
            {showNukoBubble && (
              <div className="pointer-events-none absolute -top-9 left-0 z-30 whitespace-nowrap border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-pixel-zh text-[11px] text-[var(--text-primary)] shadow-[2px_2px_0_rgba(10,11,18,0.35)]">
                {NUKO_QUOTES[nukoQuoteIdx]}
              </div>
            )}
            {notesFx.map((n) => (
              <span
                key={n.id}
                aria-hidden="true"
                className="glt-note-float absolute left-6 -top-2 z-30 font-mono text-sm font-bold"
                style={{
                  color: n.color,
                  // @ts-expect-error custom CSS var for note drift
                  '--nx': `${n.dx}px`,
                }}
              >
                {n.symbol}
              </span>
            ))}
            <button
              type="button"
              onClick={handleBoopNuko}
              title="摸摸菇猫 Nuko"
              aria-label="点击菇猫 Nuko"
              className={[
                'inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--accent)]',
                nukoPop ? 'glt-nuko-pop' : '',
                nukoGlowing ? 'border-[var(--celeste-gold)] shadow-[0_0_12px_rgba(242,204,143,0.55)]' : '',
              ].join(' ')}
            >
              <PixelNuko size={22} glowing={nukoGlowing} />
              <span className="font-pixel text-[8.5px] text-[var(--text-muted)]">
                NUKO {nukoClicks > 0 ? `×${nukoClicks}` : '♪'}
              </span>
            </button>
          </div>
        </div>

        <div className="shimeji-hatch-box border-4 border-[var(--border-strong)] bg-[var(--bg-canvas)]/72 p-3">
          <div className="relative h-[1080px] w-full">
            {/* Recessed 4x5 track + Clickable Empty Slots */}
            <div className="absolute inset-0 grid grid-cols-4 grid-rows-5 gap-3" aria-hidden="false">
              {Array.from({ length: COLS * ROWS }).map((_, idx) => {
                const x = idx % COLS;
                const y = Math.floor(idx / COLS);
                const isExitZone = y === 0 && (x === 1 || x === 2);
                const empty = emptyCellMoves.find((e) => e.x === x && e.y === y);

                if (empty) {
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!empty.move}
                      onClick={() => empty.move && performMove(empty.move.tileId, empty.move.dir)}
                      title={empty.move ? '点击把相邻方块滑入此空槽' : '空槽'}
                      className={[
                        'klotski-track-cell flex flex-col items-center justify-center gap-1 transition-colors',
                        isExitZone ? 'border-[var(--celeste-berry)]/65 bg-[var(--celeste-berry-soft)]/25' : '',
                        empty.move ? 'cursor-pointer hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]' : 'cursor-default',
                      ].join(' ')}
                    >
                      {isExitZone ? (
                        <span className="font-pixel text-[10px] text-[var(--celeste-berry)]">EXIT</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-pixel text-[9px] text-[var(--text-muted)]">
                          <PixelShovel size={12} />
                          <span>HOLE</span>
                        </span>
                      )}
                      {empty.move ? (
                        <span className="font-pixel-zh text-[11px] text-[var(--accent)]">
                          {isExitZone ? '点击滑入' : '点击填洞'}
                        </span>
                      ) : (
                        !isExitZone && (
                          <span className="font-pixel-zh text-[10px] text-[var(--text-muted)] opacity-70">
                            挖洞社
                          </span>
                        )
                      )}
                    </button>
                  );
                }

                return (
                  <div
                    key={idx}
                    className={[
                      'klotski-track-cell flex items-center justify-center',
                      isExitZone ? 'border-[var(--celeste-berry)]/45' : '',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                );
              })}
            </div>

            {/* Dash Ghost Trail on previous position */}
            {fx && (
              <div
                key={`ghost-${fx.seq}`}
                style={{
                  left: `${(fx.fromX * 100) / COLS}%`,
                  top: `${(fx.fromY * 100) / ROWS}%`,
                  width: `${(fx.w * 100) / COLS}%`,
                  height: `${(fx.h * 100) / ROWS}%`,
                  padding: '6px',
                }}
                className="pointer-events-none absolute z-[5]"
                aria-hidden="true"
              >
                <div className="klotski-ghost h-full w-full" />
              </div>
            )}

            {/* Pixel Particle Burst */}
            {particles.map((p) => (
              <span
                key={p.id}
                className="klotski-particle"
                style={{
                  left: `${p.leftPct}%`,
                  top: `${p.topPct}%`,
                  backgroundColor: p.color,
                  // @ts-expect-error custom CSS var for particle burst offset
                  '--px': `${p.dx}px`,
                  '--py': `${p.dy}px`,
                }}
              />
            ))}

            {/* Sliding Tiles */}
            {DEFAULT_TILES.map((def) => {
              const t = tileById.get(def.id) ?? def;
              const dirs = validDirsMap.get(t.id) ?? [];
              return (
                <div
                  key={t.id}
                  onPointerDown={isPlayOverlay ? (e) => onDragStart(e, t.id) : undefined}
                  onPointerMove={isPlayOverlay ? onDragMove : undefined}
                  onPointerUp={isPlayOverlay ? onDragEnd : undefined}
                  onPointerCancel={isPlayOverlay ? onDragEnd : undefined}
                  onClick={
                    isPlayOverlay
                      ? (e) => {
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false;
                            return;
                          }
                          if ((e.target as HTMLElement).closest('button, a')) return;
                          if (dirs.length === 1) performMove(t.id, dirs[0]);
                        }
                      : undefined
                  }
                  style={{
                    left: `${(t.x * 100) / COLS}%`,
                    top: `${(t.y * 100) / ROWS}%`,
                    width: `${(t.w * 100) / COLS}%`,
                    height: `${(t.h * 100) / ROWS}%`,
                    padding: '6px',
                    transition:
                      'left 190ms cubic-bezier(0.22, 1, 0.36, 1), top 190ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className={[
                    'group/tile absolute z-10 motion-reduce:transition-none',
                    isPlayOverlay ? 'touch-none' : '',
                    isPlayOverlay && dirs.length > 0 ? 'cursor-pointer' : '',
                  ].join(' ')}
                >
                  <div className="relative h-full w-full">
                    {renderTileInner(t.id, true)}
                    {renderEdgeWings(t.id)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tablet / Mobile Responsive Stack OR Playable Compact 4x5 Klotski Board */}
      <div className="lg:hidden">
        {mobileKlotskiOpen ? (
          <div className="mx-auto w-full max-w-[390px]">
            {/* Top Summit Exit Gate + Interactive Nuko Mascot */}
            <div className="grid grid-cols-4 items-end px-1.5">
              <div className="col-start-2 col-span-2 flex items-center justify-center gap-1 border-x-4 border-t-4 border-[var(--celeste-berry)] bg-[var(--celeste-berry-soft)] py-1 font-pixel-zh text-[10.5px] text-[var(--celeste-berry)]">
                <span>▲</span>
                <span>SUMMIT EXIT</span>
                <span>▲</span>
              </div>
              <div className="relative flex items-center justify-end pb-1 pl-1">
                {showNukoBubble && (
                  <div className="pointer-events-none absolute -top-9 right-0 z-30 w-max max-w-[calc(100vw-2.5rem)] whitespace-normal border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 font-pixel-zh text-[11px] text-[var(--text-primary)] shadow-[2px_2px_0_rgba(10,11,18,0.35)]">
                    {NUKO_QUOTES[nukoQuoteIdx]}
                  </div>
                )}
                {notesFx.map((n) => (
                  <span
                    key={n.id}
                    aria-hidden="true"
                    className="glt-note-float absolute right-4 -top-2 z-30 font-mono text-sm font-bold"
                    style={{
                      color: n.color,
                      // @ts-expect-error custom CSS var for note drift
                      '--nx': `${n.dx}px`,
                    }}
                  >
                    {n.symbol}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={handleBoopNuko}
                  title="摸摸菇猫 Nuko"
                  aria-label="点击菇猫 Nuko"
                  className={[
                    'inline-flex cursor-pointer touch-manipulation items-center gap-1 border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 hover:border-[var(--accent)]',
                    nukoPop ? 'glt-nuko-pop' : '',
                    nukoGlowing ? 'border-[var(--celeste-gold)] shadow-[0_0_12px_rgba(242,204,143,0.55)]' : '',
                  ].join(' ')}
                >
                  <PixelNuko size={18} glowing={nukoGlowing} />
                  <span className="font-pixel text-[8px] text-[var(--text-muted)]">♪</span>
                </button>
              </div>
            </div>

            <div className="shimeji-hatch-box border-4 border-[var(--border-strong)] bg-[var(--bg-canvas)]/72 p-1.5">
              <div className="relative aspect-[4/5] w-full touch-none select-none">
                {/* 4x5 Recessed Slots & Clickable Empty Cells */}
                <div className="absolute inset-0 grid grid-cols-4 grid-rows-5 gap-1.5" aria-hidden="false">
                  {Array.from({ length: COLS * ROWS }).map((_, idx) => {
                    const x = idx % COLS;
                    const y = Math.floor(idx / COLS);
                    const isExitZone = y === 0 && (x === 1 || x === 2);
                    const empty = emptyCellMoves.find((e) => e.x === x && e.y === y);

                    if (empty) {
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!empty.move}
                          onClick={() => empty.move && performMove(empty.move.tileId, empty.move.dir)}
                          aria-label={empty.move ? '点击把相邻方块滑入此空槽' : '空槽'}
                          className={[
                            'klotski-track-cell flex flex-col items-center justify-center gap-0.5 touch-manipulation transition-colors',
                            isExitZone ? 'border-[var(--celeste-berry)]/65 bg-[var(--celeste-berry-soft)]/25' : '',
                            empty.move ? 'cursor-pointer hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]' : 'cursor-default',
                          ].join(' ')}
                        >
                          {isExitZone ? (
                            <span className="font-pixel text-[9px] text-[var(--celeste-berry)]">EXIT</span>
                          ) : (
                            <PixelShovel size={12} />
                          )}
                          {empty.move && (
                            <span className="font-pixel-zh text-[9px] text-[var(--accent)]">滑入</span>
                          )}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={idx}
                        className={[
                          'klotski-track-cell',
                          isExitZone ? 'border-[var(--celeste-berry)]/45' : '',
                        ].join(' ')}
                        aria-hidden="true"
                      />
                    );
                  })}
                </div>

                {/* Ghost trail */}
                {fx && (
                  <div
                    key={`m-ghost-${fx.seq}`}
                    style={{
                      left: `${(fx.fromX * 100) / COLS}%`,
                      top: `${(fx.fromY * 100) / ROWS}%`,
                      width: `${(fx.w * 100) / COLS}%`,
                      height: `${(fx.h * 100) / ROWS}%`,
                      padding: '3px',
                    }}
                    className="pointer-events-none absolute z-[5]"
                    aria-hidden="true"
                  >
                    <div className="klotski-ghost h-full w-full" />
                  </div>
                )}

                {/* Particle burst */}
                {particles.map((p) => (
                  <span
                    key={`m-${p.id}`}
                    className="klotski-particle"
                    style={{
                      left: `${p.leftPct}%`,
                      top: `${p.topPct}%`,
                      backgroundColor: p.color,
                      // @ts-expect-error custom CSS var for particle burst offset
                      '--px': `${p.dx * 0.7}px`,
                      '--py': `${p.dy * 0.7}px`,
                    }}
                  />
                ))}

                {/* Compact Movable Tiles */}
                {DEFAULT_TILES.map((def) => {
                  const t = tileById.get(def.id) ?? def;
                  const dirs = validDirsMap.get(t.id) ?? [];
                  const isSelected = selectedId === t.id;
                  const isHintTile = hintMove?.tileId === t.id;
                  const isPop = popTileId === t.id;
                  const showDirs = (isSelected || isHintTile) && dirs.length > 0;
                  const ring = isHintTile
                    ? 'ring-2 ring-[var(--celeste-gold)]'
                    : isSelected && dirs.length > 0
                      ? 'ring-2 ring-[var(--accent)]'
                      : '';

                  const tileBody = (() => {
                    switch (t.id) {
                      case 'profile':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-6 shrink-0 items-center justify-between border-b-2 border-[var(--border-strong)] bg-[var(--celeste-berry)] px-1.5 font-pixel text-[8px] font-bold text-[#151621]">
                              <span className="truncate">00 // SHIMEJI</span>
                              <PixelStrawberry size={11} />
                            </div>
                            <div className="flex flex-1 flex-col items-center justify-center gap-1 p-1.5 text-center">
                              <img
                                src={data.site.avatar}
                                alt={data.site.name}
                                width="36"
                                height="36"
                                className="h-9 w-9 border-2 border-[var(--border-strong)] object-cover"
                              />
                              <span className="font-pixel-zh text-[11px] leading-none text-[var(--text-primary)]">
                                个人名片
                              </span>
                              <span className="font-mono text-[8.5px] leading-none text-[var(--celeste-berry)]">
                                ▲ 护送至出口
                              </span>
                            </div>
                          </div>
                        );
                      case 'featured':
                        return (
                          <div className={`celeste-dream-block flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-5 shrink-0 items-center gap-1 border-b border-[var(--dream-chrome-border)] bg-[var(--dream-chrome-bg)] px-1.5 font-pixel text-[7.5px] text-[var(--dream-chrome-text)]">
                              <Sparkles width={10} height={10} />
                              <span className="truncate">01 // DREAM</span>
                            </div>
                            <div className="flex flex-1 items-center justify-center px-1.5 font-pixel-zh text-xs text-[var(--dream-title)]">
                              精选项目
                            </div>
                          </div>
                        );
                      case 'notes':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-5 shrink-0 items-center gap-1 border-b border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-1.5 font-pixel text-[7.5px] text-[var(--accent)]">
                              <BookOpen width={10} height={10} />
                              <span className="truncate">02 // LIBRARY</span>
                            </div>
                            <div className="flex flex-1 items-center justify-center px-1.5 font-pixel-zh text-xs text-[var(--text-primary)]">
                              笔记
                            </div>
                          </div>
                        );
                      case 'mobius':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-5 shrink-0 items-center gap-1 border-b border-[var(--border-strong)] bg-[var(--mobius-chrome-bg)] px-1.5 font-pixel text-[7.5px] text-[var(--mobius-chrome-text)]">
                              <Zap width={10} height={10} />
                              <span className="truncate">03 // MOBIUS</span>
                            </div>
                            <div className="flex flex-1 items-center justify-center px-1.5 font-pixel-zh text-xs text-[var(--text-primary)]">
                              莫反
                            </div>
                          </div>
                        );
                      case 'friends':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-5 shrink-0 items-center justify-center border-b border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] font-pixel text-[8px] text-[var(--shimeji-sage)]">
                              05
                            </div>
                            <div className="flex flex-1 flex-col items-center justify-center gap-1 p-1 font-pixel-zh text-xs text-[var(--text-primary)]">
                              <Users width={16} height={16} />
                              <span>友链</span>
                            </div>
                          </div>
                        );
                      case 'deck':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-5 shrink-0 items-center justify-center border-b border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] font-pixel text-[8px] text-[var(--celeste-dream)]">
                              06
                            </div>
                            <div className="flex flex-1 flex-col items-center justify-center gap-1 p-1 font-pixel-zh text-xs text-[var(--text-primary)]">
                              <Compass width={16} height={16} />
                              <span>入口</span>
                            </div>
                          </div>
                        );
                      case 'toy':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-4 shrink-0 items-center justify-center border-b border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] font-pixel text-[7px] text-[var(--accent)]">
                              04
                            </div>
                            <div className="flex flex-1 flex-col items-center justify-center gap-0.5 font-pixel text-[8px] text-[var(--text-primary)]">
                              <Gamepad width={14} height={14} />
                              <span>TOY</span>
                            </div>
                          </div>
                        );
                      case 'search':
                        return (
                          <div className={`surface-card flex h-full w-full flex-col overflow-hidden ${ring} ${isPop ? 'klotski-pop' : ''}`}>
                            <div className="flex h-4 shrink-0 items-center justify-center border-b border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] font-pixel text-[7px] text-[var(--celeste-berry)]">
                              07
                            </div>
                            <div className="flex flex-1 flex-col items-center justify-center gap-0.5 font-pixel text-[8px] text-[var(--text-primary)]">
                              <Search width={14} height={14} />
                              <span>FIND</span>
                            </div>
                          </div>
                        );
                    }
                  })();

                  return (
                    <div
                      key={`m-${t.id}`}
                      onPointerDown={(e) => onDragStart(e, t.id)}
                      onPointerMove={onDragMove}
                      onPointerUp={onDragEnd}
                      onPointerCancel={onDragEnd}
                      onClick={(e) => {
                        if (suppressClickRef.current) {
                          suppressClickRef.current = false;
                          return;
                        }
                        if ((e.target as HTMLElement).closest('button')) return;
                        if (dirs.length === 1) {
                          performMove(t.id, dirs[0]);
                        } else if (dirs.length > 1) {
                          setSelectedId(t.id);
                        }
                      }}
                      style={{
                        left: `${(t.x * 100) / COLS}%`,
                        top: `${(t.y * 100) / ROWS}%`,
                        width: `${(t.w * 100) / COLS}%`,
                        height: `${(t.h * 100) / ROWS}%`,
                        padding: '3px',
                        transition:
                          'left 180ms cubic-bezier(0.22, 1, 0.36, 1), top 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      className={[
                        'absolute touch-none select-none motion-reduce:transition-none',
                        isSelected || isHintTile ? 'z-20' : 'z-10',
                        dirs.length > 0 ? 'cursor-pointer' : '',
                      ].join(' ')}
                    >
                      <div className="relative h-full w-full">
                        {tileBody}
                        {showDirs &&
                          dirs.map((d) => {
                            const isHintDir = isHintTile && hintMove?.dir === d;
                            const posClass =
                              d === 'up'
                                ? 'left-1/2 top-0.5 -translate-x-1/2 h-6 w-10'
                                : d === 'down'
                                  ? 'left-1/2 bottom-0.5 -translate-x-1/2 h-6 w-10'
                                  : d === 'left'
                                    ? 'top-1/2 left-0.5 -translate-y-1/2 w-6 h-10'
                                    : 'top-1/2 right-0.5 -translate-y-1/2 w-6 h-10';
                            return (
                              <button
                                key={d}
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  performMove(t.id, d);
                                }}
                                aria-label={`向${DIR_LABEL[d]}滑动`}
                                className={[
                                  'edge-wing-btn touch-manipulation opacity-95',
                                  posClass,
                                  isHintDir ? 'edge-wing-hint' : '',
                                ].join(' ')}
                              >
                                <DirIcon dir={d} size={13} />
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-2 text-center font-mono text-[10.5px] text-[var(--text-muted)]">
              手指滑动方块 · 单击单向快移 · 也可点空槽滑入
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Mobile Top Nuko Exit Strip */}
            <div className="relative flex items-center justify-between border-2 border-[var(--celeste-berry)] bg-[var(--celeste-berry-soft)] px-3 py-2 md:col-span-2">
              <span className="font-pixel-zh text-xs text-[var(--celeste-berry)]">
                ▲ 最上层出口 · 试着摸摸 Nuko
              </span>
              <button
                type="button"
                onClick={handleBoopNuko}
                className={[
                  'inline-flex cursor-pointer touch-manipulation items-center gap-1.5 border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1',
                  nukoPop ? 'glt-nuko-pop' : '',
                ].join(' ')}
              >
                <PixelNuko size={20} glowing={nukoGlowing} />
                <span className="font-pixel text-[8.5px] text-[var(--text-muted)]">♪</span>
              </button>
              {showNukoBubble && (
                <div className="pointer-events-none absolute -top-9 right-2 z-30 w-max max-w-[calc(100vw-2.5rem)] whitespace-normal border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 font-pixel-zh text-[11px] text-[var(--text-primary)]">
                  {NUKO_QUOTES[nukoQuoteIdx]}
                </div>
              )}
            </div>
            {DEFAULT_TILES.map((t) => (
              <div key={t.id} className={t.id === 'profile' || t.id === 'featured' ? 'md:col-span-2' : ''}>
                {renderTileInner(t.id, false)}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Relic discovery celebration: confetti rain + JRPG achievement banner */}
      {celebration && (() => {
        const def = RELIC_DEFS.find((r) => r.id === celebration.relicId)!;
        return (
          <div key={celebration.seq} className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-live="polite">
            <div className="relic-flash absolute inset-0" />
            {celebration.confetti.map((c) => (
              <span
                key={c.id}
                className="relic-confetti"
                style={{
                  left: `${c.left}%`,
                  width: c.size,
                  height: c.size,
                  backgroundColor: c.color,
                  animationDelay: `${c.delay}ms`,
                  // @ts-expect-error custom CSS vars for confetti trajectory
                  '--cx': `${c.dx}px`,
                  '--cy': `${c.dy}px`,
                  '--cr': `${c.rot}deg`,
                }}
              />
            ))}
            <div className="relic-banner absolute left-1/2 top-20 w-[min(92vw,440px)] -translate-x-1/2 border-4 border-[var(--celeste-gold)] bg-[#151621] px-4 py-3 text-[#f2efe9] shadow-[6px_6px_0_rgba(10,11,18,0.6),0_0_28px_rgba(242,204,143,0.45)]">
              <div className="flex items-center justify-between font-pixel text-[9px] text-[#f2cc8f]">
                <span>★ RELIC FOUND // 发现彩蛋 ★</span>
                <span className="tabular-nums">{celebration.count} / 6</span>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <span className="relic-icon-pop flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#f2cc8f] bg-[#232033]">
                  {def.id === 'shimeji3' ? (
                    <PixelShimeji size={30} thirdSprout />
                  ) : def.id === 'doubleEgg' ? (
                    <PixelFriedEgg size={30} doubleYolk />
                  ) : def.id === 'rationEmpty' ? (
                    <PixelRation bites={0} />
                  ) : def.id === 'nukoSong' ? (
                    <PixelNuko size={30} glowing />
                  ) : def.id === 'topLayer' ? (
                    <PixelHelmet size={26} />
                  ) : (
                    <PixelStrawberry golden size={26} />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="font-pixel-zh text-lg leading-tight text-[#f7f4ec]">{def.name}</div>
                  <div className="mt-1 text-xs leading-snug text-[#cdc9c2]">{def.memory.replace(/^已收集「[^」]*」：/, '')}</div>
                </div>
              </div>
              <div className="mt-2.5 border border-[#7ec8e3]/45 bg-[#1f2438] px-2.5 py-1 font-mono text-[10.5px] text-[#7ec8e3]">
                NEW FEATURE // 已解锁：{def.reward}
              </div>
              <div className="mt-3 grid grid-cols-6 gap-1">
                {RELIC_DEFS.map((r) => (
                  <span
                    key={r.id}
                    className={[
                      'h-1.5',
                      relics.includes(r.id) ? 'bg-[#f2cc8f]' : 'bg-white/15',
                      r.id === def.id ? 'relic-seg-pop' : '',
                    ].join(' ')}
                  />
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Hidden Easter Egg Modal: Top Layer Black Cube Monument */}
      {showTopModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="top-layer-title"
          onClick={() => setShowTopModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--dialog-backdrop)] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border-4 border-[#f2efe9] bg-[#141622] p-5 text-[#f2efe9] shadow-[8px_8px_0_rgba(10,11,18,0.85)]"
          >
            <div className="flex items-center justify-between gap-2 font-pixel text-[10px] text-[#7ec8e3]">
              <span id="top-layer-title">TOP LAYER // 最高层到达</span>
              <button
                type="button"
                onClick={() => setShowTopModal(false)}
                aria-label="关闭弹窗"
                className="cursor-pointer border border-white/25 px-1.5 py-0.5 font-mono text-xs text-[#cdc9c2] hover:border-[#7ec8e3] hover:text-white"
              >
                ESC
              </button>
            </div>

            {/* Pixel Snowfield & Black Cube Obelisk Scene */}
            <div className="mt-3 overflow-hidden border-2 border-white/30 bg-gradient-to-b from-[#171929] via-[#2b2e42] to-[#cfd3dc]">
              <svg viewBox="0 0 240 120" shapeRendering="crispEdges" className="block h-40 w-full" aria-hidden="true">
                {/* Faint snowfall dots */}
                <rect x="24" y="14" width="2" height="2" fill="#ffffff" opacity="0.8" />
                <rect x="68" y="28" width="2" height="2" fill="#ffffff" opacity="0.65" />
                <rect x="112" y="12" width="3" height="3" fill="#7ec8e3" opacity="0.55" />
                <rect x="172" y="22" width="2" height="2" fill="#ffffff" opacity="0.75" />
                <rect x="208" y="38" width="2" height="2" fill="#e88b9c" opacity="0.6" />
                <rect x="44" y="48" width="2" height="2" fill="#ffffff" opacity="0.5" />
                <rect x="190" y="54" width="2" height="2" fill="#ffffff" opacity="0.7" />
                {/* Distant moon */}
                <rect x="188" y="14" width="12" height="12" fill="#f2cc8f" opacity="0.8" />
                <rect x="192" y="14" width="8" height="8" fill="#1b1d2e" opacity="0.85" />
                {/* Iconic Giant Black Cube Monolith */}
                <rect x="96" y="26" width="48" height="62" fill="#090a0f" />
                <rect x="96" y="26" width="48" height="4" fill="#e9ecf2" />
                <rect x="96" y="30" width="2" height="58" fill="#1e2030" />
                <rect x="142" y="30" width="2" height="58" fill="#161824" />
                {/* Snowfield ground */}
                <rect x="0" y="84" width="240" height="36" fill="#e8ecf2" />
                <rect x="0" y="84" width="240" height="3" fill="#ffffff" />
                <rect x="28" y="96" width="46" height="3" fill="#d0d6e0" />
                <rect x="164" y="102" width="52" height="3" fill="#d0d6e0" />
                {/* Twin steel helmets resting side-by-side in the snow */}
                <g transform="translate(84,78)">
                  <rect x="3" y="2" width="6" height="2" fill="#6b806e" />
                  <rect x="2" y="4" width="8" height="3" fill="#586b5c" />
                  <rect x="1" y="7" width="10" height="2" fill="#46564a" />
                  <rect x="3" y="3" width="2" height="1" fill="#98c1a9" />
                </g>
                <g transform="translate(100,79)">
                  <rect x="3" y="2" width="6" height="2" fill="#6b806e" />
                  <rect x="2" y="4" width="8" height="3" fill="#586b5c" />
                  <rect x="1" y="7" width="10" height="2" fill="#46564a" />
                  <rect x="3" y="3" width="2" height="1" fill="#98c1a9" />
                </g>
                {/* Tiny Nuko silhouette watching from the right */}
                <g transform="translate(166,77)">
                  <rect x="2" y="0" width="2" height="4" fill="#ffffff" />
                  <rect x="6" y="0" width="2" height="4" fill="#ffffff" />
                  <rect x="2" y="4" width="6" height="5" fill="#ffffff" />
                  <rect x="3" y="6" width="1" height="1" fill="#141622" />
                  <rect x="6" y="6" width="1" height="1" fill="#141622" />
                </g>
              </svg>
            </div>

            <p className="mt-4 text-center font-pixel-zh text-sm leading-relaxed text-[#f2efe9]">
              「能够活着真是太好了。」
            </p>
            <p className="mt-1 text-center font-mono text-[11px] text-[#9aa0b8]">
              少女终末旅行 × 蘑菇的拟态日常 · 秘密指令: nuko
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowTopModal(false)}
                className="pixel-btn cursor-pointer border-[#f2cc8f] bg-[#f2cc8f] px-3 py-1.5 font-mono text-xs font-bold text-[#141622]"
              >
                收下钢盔徽章
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
