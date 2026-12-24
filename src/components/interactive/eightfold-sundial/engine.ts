// Pure TypeScript engine & Fictitious Play solver for "八重日晷 · 试炼场"
// Zero React / Astro / DOM / window / document dependencies.

export type GameMode = 'ai-psych' | 'ai-nash' | 'hotseat';
export type GameScale = 8 | 6;
export type LockChar = 'S' | 'P';
export type KeyChar = 'O' | 'A';
export type DiffSymbol = '+' | '0' | '\u2212'; // Unicode minus U+2212
export type GamePhase = 'nemo-place' | 'allen-place' | 'corridor-end' | 'finished';
export type Winner = 'allen' | 'nemo' | null;
export type TauntEvent = 'start' | 'segment-done' | 'rewind';

export interface GameConfig {
  mode: GameMode;
  scale: GameScale;
  cuts: number[];
}

export interface SimulateResult {
  locksOpened: number;
  keysUsed: number;
  remLocks: number;
  remKeys: number;
  allenWins: boolean;
}

export interface MixedStrategyResult {
  keyProbs: number[];
  lockProbs: number[];
  value: number;
}

export interface Checkpoint {
  placedLocks: LockChar[];
  keysUsedCount: number;
  lockedKeysPrefix: KeyChar[];
  lastSymbol: DiffSymbol | null;
}

export interface ReplayRecord {
  timeline: number;
  action: string;
  locks: string;
  keys: string;
  symbol: string;
}

export interface GameLogEntry {
  timeline: number;
  text: string;
}

export interface CurtainInfo {
  title: string;
  desc: string;
}

export interface GameState {
  mode: GameMode;
  scale: GameScale;
  totalLocks: number;
  totalS: number;
  totalP: number;
  totalO: number;
  totalA: number;
  nodes: number[];
  segIndex: number;
  timeline: number;
  rewindAvail: Record<number, boolean>;
  placedLocks: LockChar[];
  checkpoints: Record<number, Checkpoint>;
  fullKeys: KeyChar[];
  keysUsedCount: number;
  lastSymbol: DiffSymbol | null;
  lastPlayerSegLocks: Record<number, string>;
  logs: GameLogEntry[];
  replay: ReplayRecord[];
  phase: GamePhase;
  winner: Winner;
  endSummary: string;
  draftLocks: LockChar[];
  draftKeys: KeyChar[];
  nemoArrangeFromKeyIdx: number;
  nemoArrangeNode: number;
  nemoText: string;
  pendingCurtain: CurtainInfo | null;
}

export interface SundialStats {
  totalGames: number;
  allenWins: number;
  nemoWins: number;
  bestAllenTimelines: Partial<Record<GameScale, number>>;
}

export const DEFAULT_STATS: SundialStats = {
  totalGames: 0,
  allenWins: 0,
  nemoWins: 0,
  bestAllenTimelines: {},
};

const SUBSCRIPT_DIGITS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

export function formatSubscript(n: number): string {
  return String(n)
    .split('')
    .map((ch) => SUBSCRIPT_DIGITS[ch] ?? ch)
    .join('');
}

export function maxCutsForScale(scale: GameScale): number {
  return scale === 8 ? 2 : 1;
}

export function defaultCutsForScale(scale: GameScale): number[] {
  return scale === 8 ? [2, 4] : [2];
}

export function validateConfig(cfg: GameConfig): { ok: boolean; error?: string } {
  const maxCuts = maxCutsForScale(cfg.scale);
  if (cfg.cuts.length > maxCuts) {
    return { ok: false, error: `最多只能选择 ${maxCuts} 个中间控制室位置。` };
  }
  const seen = new Set<number>();
  for (let i = 0; i < cfg.cuts.length; i++) {
    const cut = cfg.cuts[i];
    if (!Number.isInteger(cut) || cut <= 0 || cut >= cfg.scale) {
      return { ok: false, error: `控制室位置必须为 1 至 ${cfg.scale - 1} 之间的整数。` };
    }
    if (seen.has(cut)) {
      return { ok: false, error: '中间控制室位置不能重复。' };
    }
    seen.add(cut);
  }
  return { ok: true };
}

/* ----------------------------- Core Simulation ----------------------------- */

export function simulate(locks: string, keys: string): SimulateResult {
  let li = 0;
  let ki = 0;
  while (li < locks.length && ki < keys.length) {
    const lk = locks[li];
    const k = keys[ki];
    if (k === 'O') {
      li++;
      ki++;
    } else if (lk === 'S') {
      li++;
    } else {
      ki++;
    }
  }
  return {
    locksOpened: li,
    keysUsed: ki,
    remLocks: locks.length - li,
    remKeys: keys.length - ki,
    allenWins: li < locks.length,
  };
}

export function diffSymbol(remLocks: number, remKeys: number): DiffSymbol {
  if (remLocks > remKeys) return '+';
  if (remLocks === remKeys) return '0';
  return '\u2212';
}

export function generatePerms<T extends string>(
  countA: number,
  charA: T,
  countB: number,
  charB: T
): string[] {
  const res: string[] = [];
  function bt(path: string, a: number, b: number) {
    if (a === 0 && b === 0) {
      res.push(path);
      return;
    }
    if (a > 0) bt(path + charA, a - 1, b);
    if (b > 0) bt(path + charB, a, b - 1);
  }
  bt('', countA, countB);
  return res;
}

/* ------------------------ Local Fictitious Play Solver --------------------- */

export function solveMixedStrategy(
  locksList: readonly string[],
  keysList: readonly string[],
  iterations = 350,
  rng: () => number = Math.random
): MixedStrategyResult {
  const m = locksList.length;
  const n = keysList.length;
  if (m === 0 || n === 0) {
    return { keyProbs: n === 0 ? [] : Array(n).fill(1 / n), lockProbs: m === 0 ? [] : Array(m).fill(1 / m), value: 0 };
  }
  if (n === 1) {
    return { keyProbs: [1], lockProbs: Array(m).fill(1 / m), value: simulate(locksList[0], keysList[0]).allenWins ? 1 : 0 };
  }

  const matrix: Uint8Array[] = new Array(m);
  for (let i = 0; i < m; i++) {
    const row = new Uint8Array(n);
    for (let j = 0; j < n; j++) {
      row[j] = simulate(locksList[i], keysList[j]).allenWins ? 1 : 0;
    }
    matrix[i] = row;
  }

  const lockCounts = new Float64Array(m);
  const keyCounts = new Float64Array(n);
  const lockPayoffSum = new Float64Array(m);
  const keyLossSum = new Float64Array(n);

  let lastL = 0;
  let lastK = 0;
  const iters = Math.max(1, iterations);

  for (let t = 0; t < iters; t++) {
    lockCounts[lastL]++;
    keyCounts[lastK]++;
    for (let i = 0; i < m; i++) lockPayoffSum[i] += matrix[i][lastK];
    for (let j = 0; j < n; j++) keyLossSum[j] += matrix[lastL][j];

    let maxV = -1;
    let bestLs: number[] = [];
    for (let i = 0; i < m; i++) {
      if (lockPayoffSum[i] > maxV) {
        maxV = lockPayoffSum[i];
        bestLs = [i];
      } else if (lockPayoffSum[i] === maxV) {
        bestLs.push(i);
      }
    }
    lastL = bestLs[Math.floor(rng() * bestLs.length)];

    let minV = Infinity;
    let bestKs: number[] = [];
    for (let j = 0; j < n; j++) {
      if (keyLossSum[j] < minV) {
        minV = keyLossSum[j];
        bestKs = [j];
      } else if (keyLossSum[j] === minV) {
        bestKs.push(j);
      }
    }
    lastK = bestKs[Math.floor(rng() * bestKs.length)];
  }

  const keyProbs = Array.from(keyCounts, (c) => c / iters);
  const lockProbs = Array.from(lockCounts, (c) => c / iters);
  let value = 0;
  for (let i = 0; i < m; i++) {
    if (lockProbs[i] === 0) continue;
    for (let j = 0; j < n; j++) {
      if (keyProbs[j] === 0) continue;
      value += lockProbs[i] * keyProbs[j] * matrix[i][j];
    }
  }
  return { keyProbs, lockProbs, value };
}

export function sampleByProbs<T>(
  items: readonly T[],
  probs: readonly number[],
  rng: () => number = Math.random
): T {
  const r = rng();
  let acc = 0;
  for (let i = 0; i < items.length; i++) {
    acc += probs[i];
    if (r <= acc) return items[i];
  }
  return items[items.length - 1];
}

export function nemoChooseKeys(
  remS: number,
  remP: number,
  remO: number,
  remA: number,
  mode: GameMode,
  prevPlayerLocks: string | null,
  rng: () => number = Math.random
): string {
  const keysList = generatePerms<KeyChar>(remO, 'O', remA, 'A');
  if (keysList.length <= 1) return keysList[0] ?? '';

  const locksList = generatePerms<LockChar>(remS, 'S', remP, 'P');
  if (locksList.length === 0) return keysList[0];

  const solved = solveMixedStrategy(locksList, keysList, 360, rng);

  if (mode === 'ai-psych' && prevPlayerLocks && prevPlayerLocks.length === remS + remP) {
    const adjusted = solved.keyProbs.slice();
    for (let j = 0; j < keysList.length; j++) {
      if (!simulate(prevPlayerLocks, keysList[j]).allenWins) {
        adjusted[j] += 0.08;
      }
    }
    const sum = adjusted.reduce((a, b) => a + b, 0);
    return sampleByProbs(
      keysList,
      adjusted.map((x) => x / sum),
      rng
    );
  }

  return sampleByProbs(keysList, solved.keyProbs, rng);
}

export function generateNemoTaunt(
  state: Pick<GameState, 'mode' | 'totalS' | 'totalP' | 'totalLocks' | 'placedLocks' | 'lastSymbol'>,
  eventType: TauntEvent,
  rng: () => number = Math.random
): string {
  const isPsych = state.mode === 'ai-psych';
  if (state.mode === 'hotseat') {
    if (eventType === 'start') return '双人热座模式已就绪。屏风会替你们守住底牌，终端只输出差额符号。';
    if (eventType === 'segment-done') return '差额状态已更新。请在控制台确认下一步布锁。';
    if (eventType === 'rewind') return '时间锚点已触发。后续控制室已重置，进攻方重排密钥完毕。';
    return '请按当前提示操作。';
  }

  const remS = state.totalS - state.placedLocks.filter((c) => c === 'S').length;
  const remP = state.totalP - state.placedLocks.filter((c) => c === 'P').length;

  if (eventType === 'start') {
    return isPsych
      ? '规则摊在桌面上：你能回溯，我能改密钥，双方都心知肚明。顺带一提——头两道锁，你该不会老实摆 SS 吧？'
      : '试炼启动。双方均知晓回溯与密钥重排权限。请分配第一段锁。';
  }

  if (eventType === 'rewind') {
    const lines = isPsych
      ? [
          '你动用了能力。那么这一刻之后的密钥，我已经重新排好了——你打算重复上一把，还是换一套？',
          '欢迎回到过去。为了排除被你套路的可能，我刚刚调换了剩余密钥的顺序。祝你好运。',
          '又见面了。刚才那一轮的记忆留在你脑子里，究竟是帮手，还是干扰项呢？',
        ]
      : [
          '检测到时间回溯。该节点之后的剩余常规密钥已按均衡分布重新排定。',
          '回溯完成。后续密钥顺序已更新，请重新布置本段锁。',
        ];
    return lines[Math.floor(rng() * lines.length)];
  }

  if (isPsych && remS === 2 && remP === 2 && state.totalLocks - state.placedLocks.length === 4) {
    return '只剩最后四道锁了。单从概率上讲，只要你真的做得到随机出招，你的胜率很可观哦？比如，第一次排 SPPS 如何呢？或者，你有注意到 SPSP 和 PSPS 是互补的吗？';
  }
  if (isPsych && state.lastSymbol === '\u2212') {
    return '一枚负号。我的 A 型密钥已经尝到甜头了——下一段你准备把 P 锁藏在哪里？';
  }
  if (isPsych && state.lastSymbol === '0') {
    return '差额归零。消耗持平听起来很体面，不过别忘了：平局到终点，算你输。';
  }
  if (isPsych && state.lastSymbol === '+') {
    return '居然让你撞死了我的 A。不过只要还没到终点，局势就还没盖棺定论。';
  }
  return '差额状态已刷新。请分配下一段锁。';
}

/* -------------------------- State Machine Helpers -------------------------- */

export function getRemainingResources(state: GameState): {
  remS: number;
  remP: number;
  remO: number;
  remA: number;
} {
  const usedS = state.placedLocks.filter((c) => c === 'S').length;
  const usedP = state.placedLocks.filter((c) => c === 'P').length;
  const lockedPrefix = state.fullKeys.slice(0, state.keysUsedCount);
  const usedO = lockedPrefix.filter((c) => c === 'O').length;
  const usedA = lockedPrefix.filter((c) => c === 'A').length;
  return {
    remS: state.totalS - usedS,
    remP: state.totalP - usedP,
    remO: state.totalO - usedO,
    remA: state.totalA - usedA,
  };
}

function buildDefaultAllenDraft(state: Pick<GameState, 'nodes' | 'segIndex' | 'totalS' | 'totalP' | 'placedLocks'>): LockChar[] {
  const segStart = state.nodes[state.segIndex];
  const segEnd = state.nodes[state.segIndex + 1];
  const segLen = segEnd - segStart;
  let s = state.totalS - state.placedLocks.filter((c) => c === 'S').length;
  let p = state.totalP - state.placedLocks.filter((c) => c === 'P').length;
  const slots: LockChar[] = [];
  for (let i = 0; i < segLen; i++) {
    if (s > 0) {
      slots.push('S');
      s--;
    } else {
      slots.push('P');
      p--;
    }
  }
  return slots;
}

function buildDefaultNemoDraft(remO: number, remA: number): KeyChar[] {
  const slots: KeyChar[] = [];
  for (let i = 0; i < remO; i++) slots.push('O');
  for (let i = 0; i < remA; i++) slots.push('A');
  return slots;
}

function cloneCheckpoints(cps: Record<number, Checkpoint>): Record<number, Checkpoint> {
  const next: Record<number, Checkpoint> = {};
  for (const key of Object.keys(cps)) {
    const n = Number(key);
    const cp = cps[n];
    next[n] = {
      placedLocks: [...cp.placedLocks],
      keysUsedCount: cp.keysUsedCount,
      lockedKeysPrefix: [...cp.lockedKeysPrefix],
      lastSymbol: cp.lastSymbol,
    };
  }
  return next;
}

function saveCheckpointRecord(
  cps: Record<number, Checkpoint>,
  nodePos: number,
  placedLocks: LockChar[],
  keysUsedCount: number,
  fullKeys: KeyChar[],
  lastSymbol: DiffSymbol | null
): Record<number, Checkpoint> {
  const next = cloneCheckpoints(cps);
  next[nodePos] = {
    placedLocks: [...placedLocks],
    keysUsedCount,
    lockedKeysPrefix: fullKeys.slice(0, keysUsedCount),
    lastSymbol,
  };
  return next;
}

export function createInitialGame(cfg: GameConfig, rng: () => number = Math.random): GameState {
  const check = validateConfig(cfg);
  if (!check.ok) {
    throw new Error(check.error ?? '无效的对局配置');
  }

  const sortedCuts = [...cfg.cuts].sort((a, b) => a - b);
  const totalLocks = cfg.scale;
  const totalP = cfg.scale === 8 ? 3 : 2;
  const totalS = totalLocks - totalP;
  const totalA = totalP;
  const totalO = totalS;
  const nodes = [0, ...sortedCuts, totalLocks];

  const rewindAvail: Record<number, boolean> = {};
  for (let i = 0; i < nodes.length - 1; i++) {
    rewindAvail[nodes[i]] = true;
  }

  const baseState: GameState = {
    mode: cfg.mode,
    scale: cfg.scale,
    totalLocks,
    totalS,
    totalP,
    totalO,
    totalA,
    nodes,
    segIndex: 0,
    timeline: 1,
    rewindAvail,
    placedLocks: [],
    checkpoints: {},
    fullKeys: [],
    keysUsedCount: 0,
    lastSymbol: null,
    lastPlayerSegLocks: {},
    logs: [
      {
        timeline: 1,
        text: `试炼启动（${totalLocks} 锁 · ${nodes.map((n) => `C${formatSubscript(n)}`).join(' → ')}）`,
      },
    ],
    replay: [],
    phase: cfg.mode === 'hotseat' ? 'nemo-place' : 'allen-place',
    winner: null,
    endSummary: '',
    draftLocks: [],
    draftKeys: [],
    nemoArrangeFromKeyIdx: 0,
    nemoArrangeNode: 0,
    nemoText: '',
    pendingCurtain: null,
  };

  if (cfg.mode === 'hotseat') {
    return {
      ...baseState,
      draftKeys: buildDefaultNemoDraft(totalO, totalA),
      pendingCurtain: {
        title: '请将设备交给【进攻方】',
        desc: `请秘密排定全部 ${totalLocks} 道常规密钥（${totalO}O + ${totalA}A）。排定后将交回给防守方。`,
      },
    };
  }

  const aiKeys = nemoChooseKeys(totalS, totalP, totalO, totalA, cfg.mode, null, rng).split('') as KeyChar[];
  const checkpoints = saveCheckpointRecord({}, 0, [], 0, aiKeys, null);
  return {
    ...baseState,
    fullKeys: aiKeys,
    checkpoints,
    draftLocks: buildDefaultAllenDraft(baseState),
    nemoText: generateNemoTaunt(baseState, 'start', rng),
  };
}

export function clearCurtain(state: GameState): GameState {
  if (!state.pendingCurtain) return state;
  return { ...state, pendingCurtain: null };
}

export function toggleAllenDraftSlot(state: GameState, idx: number): GameState {
  if (state.phase !== 'allen-place') return state;
  if (idx < 0 || idx >= state.draftLocks.length) return state;
  const cur = state.draftLocks[idx];
  const nextChar: LockChar = cur === 'S' ? 'P' : 'S';
  const remS = state.totalS - state.placedLocks.filter((c) => c === 'S').length;
  const remP = state.totalP - state.placedLocks.filter((c) => c === 'P').length;
  const countS = state.draftLocks.filter((c) => c === 'S').length + (nextChar === 'S' ? 1 : -1);
  const countP = state.draftLocks.filter((c) => c === 'P').length + (nextChar === 'P' ? 1 : -1);
  if (countS > remS || countP > remP) return state;

  const nextDraft = [...state.draftLocks];
  nextDraft[idx] = nextChar;
  return { ...state, draftLocks: nextDraft };
}

export function toggleNemoDraftSlot(state: GameState, idx: number): GameState {
  if (state.phase !== 'nemo-place') return state;
  if (idx < 0 || idx >= state.draftKeys.length) return state;
  const cur = state.draftKeys[idx];
  const other: KeyChar = cur === 'O' ? 'A' : 'O';
  let swapIdx = -1;
  for (let d = 1; d < state.draftKeys.length; d++) {
    const right = (idx + d) % state.draftKeys.length;
    if (state.draftKeys[right] === other) {
      swapIdx = right;
      break;
    }
  }
  if (swapIdx === -1) return state;
  const nextDraft = [...state.draftKeys];
  nextDraft[idx] = other;
  nextDraft[swapIdx] = cur;
  return { ...state, draftKeys: nextDraft };
}

export function shuffleNemoDraft(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase !== 'nemo-place') return state;
  const nextDraft = [...state.draftKeys];
  for (let i = nextDraft.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [nextDraft[i], nextDraft[j]] = [nextDraft[j], nextDraft[i]];
  }
  return { ...state, draftKeys: nextDraft };
}

export function submitNemoHotseat(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase !== 'nemo-place') return state;
  const lockedPrefix = state.fullKeys.slice(0, state.nemoArrangeFromKeyIdx);
  const fullKeys = lockedPrefix.concat(state.draftKeys);
  const checkpoints = saveCheckpointRecord(
    state.checkpoints,
    state.nemoArrangeNode,
    state.placedLocks,
    state.keysUsedCount,
    fullKeys,
    state.lastSymbol
  );

  const nextBase: GameState = {
    ...state,
    fullKeys,
    checkpoints,
    phase: 'allen-place',
    draftLocks: buildDefaultAllenDraft(state),
    pendingCurtain: {
      title: '请将设备交回【防守方】',
      desc: `进攻方已排定密钥。现在轮到你从 C${formatSubscript(state.nemoArrangeNode)} 出发布置下一段锁。`,
    },
  };

  return {
    ...nextBase,
    nemoText: generateNemoTaunt(nextBase, state.timeline === 1 ? 'start' : 'rewind', rng),
  };
}

export function submitAllenSegment(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase !== 'allen-place') return state;
  const segStart = state.nodes[state.segIndex];
  const segEnd = state.nodes[state.segIndex + 1];
  const segLocks = [...state.draftLocks];
  const segStr = segLocks.join('');

  const lastPlayerSegLocks = { ...state.lastPlayerSegLocks, [state.segIndex]: segStr };
  const placedLocks = state.placedLocks.concat(segLocks);

  const simRes = simulate(placedLocks.join(''), state.fullKeys.join(''));
  const totalRemLocks = state.totalLocks - simRes.locksOpened;
  const totalRemKeys = state.totalLocks - simRes.keysUsed;
  const sym = diffSymbol(totalRemLocks, totalRemKeys);

  const replay: ReplayRecord[] = [
    ...state.replay,
    {
      timeline: state.timeline,
      action: `布锁 C${formatSubscript(segStart)}→C${formatSubscript(segEnd)}`,
      locks: placedLocks.join(''),
      keys: state.fullKeys.join(''),
      symbol: sym,
    },
  ];
  const logs: GameLogEntry[] = [
    {
      timeline: state.timeline,
      text: `第 ${segStart + 1}~${segEnd} 锁布防 ${segStr} → 抵达 C${formatSubscript(segEnd)}，屏显 [ ${sym} ]`,
    },
    ...state.logs,
  ];

  if (simRes.allenWins) {
    return {
      ...state,
      placedLocks,
      keysUsedCount: simRes.keysUsed,
      lastSymbol: sym,
      lastPlayerSegLocks,
      replay,
      logs,
      phase: 'finished',
      winner: 'allen',
      endSummary: `在第 ${simRes.locksOpened + 1} 道锁前，进攻方的全部 ${state.totalLocks} 道常规密钥已耗尽！`,
    };
  }

  const nextSegIndex = state.segIndex + 1;
  const currentNode = state.nodes[nextSegIndex];

  if (currentNode === state.totalLocks) {
    const nemoText =
      state.mode === 'hotseat'
        ? `全部 ${state.totalLocks} 道锁已解开，终端亮出 ${sym}。防守方可在离开终点控制室前发动回溯。`
        : `全部 ${state.totalLocks} 道锁都开了，屏幕上悬着一枚 ${sym}。要走出这扇门认输，还是踩上绿光地板回溯？`;
    return {
      ...state,
      placedLocks,
      keysUsedCount: simRes.keysUsed,
      lastSymbol: sym,
      lastPlayerSegLocks,
      replay,
      logs,
      segIndex: nextSegIndex,
      phase: 'corridor-end',
      nemoText,
    };
  }

  const checkpoints = saveCheckpointRecord(
    state.checkpoints,
    currentNode,
    placedLocks,
    simRes.keysUsed,
    state.fullKeys,
    sym
  );
  const nextBase: GameState = {
    ...state,
    placedLocks,
    keysUsedCount: simRes.keysUsed,
    lastSymbol: sym,
    lastPlayerSegLocks,
    replay,
    logs,
    segIndex: nextSegIndex,
    checkpoints,
    phase: 'allen-place',
  };
  return {
    ...nextBase,
    draftLocks: buildDefaultAllenDraft(nextBase),
    nemoText: generateNemoTaunt(nextBase, 'segment-done', rng),
  };
}

/**
 * Only returns earlier available rewind anchors during Allen's placement phase.
 * Fixes the original hotseat bug where Nemo saw Allen's rewind buttons during nemo-place.
 */
export function getEarlierRewindNodes(state: GameState): number[] {
  if (state.phase !== 'allen-place') return [];
  const curNode = state.nodes[state.segIndex];
  return state.nodes.filter((n) => n < curNode && Boolean(state.rewindAvail[n]));
}

export function getAvailableEndRewindNodes(state: GameState): number[] {
  if (state.phase !== 'corridor-end') return [];
  return state.nodes.slice(0, -1).filter((n) => Boolean(state.rewindAvail[n]));
}

export function triggerRewind(
  state: GameState,
  targetNode: number,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'allen-place' && state.phase !== 'corridor-end') return state;
  const curNode = state.nodes[state.segIndex];
  if (targetNode >= curNode) return state;
  if (!state.rewindAvail[targetNode]) return state;

  const cp = state.checkpoints[targetNode];
  if (!cp) return state;

  const nextTimeline = state.timeline + 1;
  const rewindAvail: Record<number, boolean> = { ...state.rewindAvail };
  rewindAvail[targetNode] = false;
  for (let i = 0; i < state.nodes.length - 1; i++) {
    const n = state.nodes[i];
    if (n > targetNode) {
      rewindAvail[n] = true;
    }
  }

  const placedLocks = [...cp.placedLocks];
  const keysUsedCount = cp.keysUsedCount;
  const segIndex = state.nodes.indexOf(targetNode);
  const lastSymbol = targetNode === 0 ? null : cp.lastSymbol;

  const lockedPrefix = [...cp.lockedKeysPrefix];
  const usedO = lockedPrefix.filter((c) => c === 'O').length;
  const usedA = lockedPrefix.filter((c) => c === 'A').length;
  const remO = state.totalO - usedO;
  const remA = state.totalA - usedA;

  const remS = state.totalS - placedLocks.filter((c) => c === 'S').length;
  const remP = state.totalP - placedLocks.filter((c) => c === 'P').length;

  const replay: ReplayRecord[] = [
    ...state.replay,
    {
      timeline: nextTimeline,
      action: `回溯至 C${formatSubscript(targetNode)}`,
      locks: placedLocks.join('') || '（重置）',
      keys: lockedPrefix.join('') + ' + [重排中]',
      symbol: '↺',
    },
  ];
  const logs: GameLogEntry[] = [
    {
      timeline: nextTimeline,
      text: `发动时间回溯 → 落点 C${formatSubscript(targetNode)} 红板（后续锚点已刷新）`,
    },
    ...state.logs,
  ];

  if (state.mode === 'hotseat') {
    return {
      ...state,
      timeline: nextTimeline,
      rewindAvail,
      placedLocks,
      keysUsedCount,
      segIndex,
      lastSymbol,
      fullKeys: lockedPrefix,
      replay,
      logs,
      phase: 'nemo-place',
      nemoArrangeFromKeyIdx: lockedPrefix.length,
      nemoArrangeNode: targetNode,
      draftKeys: buildDefaultNemoDraft(remO, remA),
      pendingCurtain: {
        title: '请将设备交给【进攻方】',
        desc: `防守方刚刚回溯到了 C${formatSubscript(targetNode)}！你已得知此事，现在可以暗中重排剩余的 ${remO}O + ${remA}A 密钥。`,
      },
    };
  }

  const prevChoice = state.lastPlayerSegLocks[segIndex] ?? null;
  const newRemKeys = nemoChooseKeys(remS, remP, remO, remA, state.mode, prevChoice, rng).split('') as KeyChar[];
  const fullKeys = lockedPrefix.concat(newRemKeys);
  const checkpoints = saveCheckpointRecord(
    state.checkpoints,
    targetNode,
    placedLocks,
    keysUsedCount,
    fullKeys,
    lastSymbol
  );

  const nextBase: GameState = {
    ...state,
    timeline: nextTimeline,
    rewindAvail,
    placedLocks,
    keysUsedCount,
    segIndex,
    lastSymbol,
    fullKeys,
    checkpoints,
    replay,
    logs,
    phase: 'allen-place',
  };
  return {
    ...nextBase,
    draftLocks: buildDefaultAllenDraft(nextBase),
    nemoText: generateNemoTaunt(nextBase, 'rewind', rng),
  };
}

export function forfeitAtCorridor(state: GameState): GameState {
  if (state.phase !== 'corridor-end') return state;
  return {
    ...state,
    phase: 'finished',
    winner: 'nemo',
    endSummary: `全部 ${state.totalLocks} 道锁已被解开（终点屏显 ${state.lastSymbol ?? '0'}），防守方放弃回溯并离开控制室，进攻方获胜。`,
  };
}

export function recordGameStats(prev: SundialStats, state: GameState): SundialStats {
  if (state.phase !== 'finished' || !state.winner) return prev;
  const nextBest = { ...prev.bestAllenTimelines };
  if (state.winner === 'allen') {
    const old = nextBest[state.scale];
    if (old === undefined || state.timeline < old) {
      nextBest[state.scale] = state.timeline;
    }
  }
  return {
    totalGames: prev.totalGames + 1,
    allenWins: prev.allenWins + (state.winner === 'allen' ? 1 : 0),
    nemoWins: prev.nemoWins + (state.winner === 'nemo' ? 1 : 0),
    bestAllenTimelines: nextBest,
  };
}
