import { describe, expect, it } from 'vitest';
import {
  clearCurtain,
  createInitialGame,
  diffSymbol,
  forfeitAtCorridor,
  generatePerms,
  getAvailableEndRewindNodes,
  getEarlierRewindNodes,
  getRemainingResources,
  nemoChooseKeys,
  shuffleNemoDraft,
  simulate,
  solveMixedStrategy,
  submitAllenSegment,
  submitNemoHotseat,
  toggleNemoDraftSlot,
  triggerRewind,
  validateConfig,
  type GameState,
  type LockChar,
} from './engine';

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function setDraftLocks(state: GameState, target: string): GameState {
  const chars = target.split('') as LockChar[];
  return { ...state, draftLocks: chars };
}

describe('Eightfold Sundial engine — core simulation & symbols', () => {
  it('simulates O / A vs S / P consumption accurately', () => {
    // O opens S & P consuming both
    expect(simulate('SP', 'OO')).toEqual({
      locksOpened: 2,
      keysUsed: 2,
      remLocks: 0,
      remKeys: 0,
      allenWins: false,
    });

    // A opens S without consuming; A hitting P is destroyed and advances key index
    expect(simulate('SSP', 'A')).toEqual({
      locksOpened: 2,
      keysUsed: 1,
      remLocks: 1,
      remKeys: 0,
      allenWins: true,
    });

    // Classic endgame check: SPPS vs AOAO
    // S opened by A (keep A), P breaks A, P opened by O, P breaks A, P opened by O -> keys exhausted at lock #4!
    const r = simulate('SPPS', 'AOAO');
    expect(r.locksOpened).toBe(3);
    expect(r.keysUsed).toBe(4);
    expect(r.allenWins).toBe(true);

    // PPSS vs OOAA -> two O open two P, first A sweeps both S keeping both A alive
    const r2 = simulate('PPSS', 'OOAA');
    expect(r2.locksOpened).toBe(4);
    expect(r2.keysUsed).toBe(2);
    expect(r2.remKeys).toBe(2);
    expect(r2.allenWins).toBe(false);

    // SS vs A keeps A alive after opening both S locks
    expect(simulate('SS', 'A')).toEqual({
      locksOpened: 2,
      keysUsed: 0,
      remLocks: 0,
      remKeys: 1,
      allenWins: false,
    });
  });

  it('returns exact diff symbols including Unicode minus U+2212', () => {
    expect(diffSymbol(3, 2)).toBe('+');
    expect(diffSymbol(2, 2)).toBe('0');
    expect(diffSymbol(1, 2)).toBe('\u2212');
    expect(diffSymbol(1, 2).charCodeAt(0)).toBe(0x2212);
  });

  it('validates 8-lock (0..2 cuts) and 6-lock (0..1 cut) configurations', () => {
    expect(validateConfig({ mode: 'ai-nash', scale: 8, cuts: [] }).ok).toBe(true);
    expect(validateConfig({ mode: 'ai-nash', scale: 8, cuts: [3] }).ok).toBe(true);
    expect(validateConfig({ mode: 'ai-nash', scale: 8, cuts: [2, 4] }).ok).toBe(true);
    expect(validateConfig({ mode: 'ai-nash', scale: 8, cuts: [2, 4, 6] }).ok).toBe(false);
    expect(validateConfig({ mode: 'ai-nash', scale: 8, cuts: [2, 2] }).ok).toBe(false);
    expect(validateConfig({ mode: 'ai-nash', scale: 8, cuts: [0, 4] }).ok).toBe(false);
    expect(validateConfig({ mode: 'ai-nash', scale: 6, cuts: [] }).ok).toBe(true);
    expect(validateConfig({ mode: 'ai-nash', scale: 6, cuts: [2] }).ok).toBe(true);
    expect(validateConfig({ mode: 'ai-nash', scale: 6, cuts: [2, 4] }).ok).toBe(false);
  });

  it('supports 8-lock games with only 1 intermediate control room or 0 (direct)', () => {
    const rng = makeRng(777);

    // 1 intermediate control room: [0, 3, 8]
    let st1 = createInitialGame({ mode: 'ai-nash', scale: 8, cuts: [3] }, rng);
    expect(st1.nodes).toEqual([0, 3, 8]);
    st1 = {
      ...st1,
      fullKeys: ['O', 'O', 'O', 'O', 'O', 'A', 'A', 'A'],
      checkpoints: { 0: { placedLocks: [], keysUsedCount: 0, lockedKeysPrefix: [], lastSymbol: null } },
    };
    st1 = submitAllenSegment(setDraftLocks(st1, 'PPP'), rng);
    expect(st1.nodes[st1.segIndex]).toBe(3);
    st1 = submitAllenSegment(setDraftLocks(st1, 'SSSSS'), rng);
    expect(st1.phase).toBe('corridor-end');
    expect(getAvailableEndRewindNodes(st1)).toEqual([0, 3]);
    st1 = triggerRewind(st1, 3, rng);
    expect(st1.rewindAvail[3]).toBe(false);
    expect(st1.placedLocks.length).toBe(3);

    // 0 intermediate control rooms: [0, 8]
    let st0 = createInitialGame({ mode: 'ai-nash', scale: 8, cuts: [] }, rng);
    expect(st0.nodes).toEqual([0, 8]);
    st0 = {
      ...st0,
      fullKeys: ['O', 'O', 'O', 'O', 'O', 'A', 'A', 'A'],
      checkpoints: { 0: { placedLocks: [], keysUsedCount: 0, lockedKeysPrefix: [], lastSymbol: null } },
    };
    st0 = submitAllenSegment(setDraftLocks(st0, 'PPPSSSSS'), rng);
    expect(st0.phase).toBe('corridor-end');
    expect(getAvailableEndRewindNodes(st0)).toEqual([0]);
    st0 = triggerRewind(st0, 0, rng);
    expect(st0.rewindAvail[0]).toBe(false);
    expect(st0.placedLocks.length).toBe(0);
  });
});

describe('Eightfold Sundial engine — Fictitious Play solver', () => {
  it('computes valid mixed strategy distributions summing to 1', () => {
    const rng = makeRng(42);
    const locks = generatePerms<LockChar>(2, 'S', 2, 'P');
    const keys = generatePerms(2, 'O', 2, 'A');
    const res = solveMixedStrategy(locks, keys, 400, rng);

    expect(res.keyProbs.length).toBe(keys.length);
    expect(res.lockProbs.length).toBe(locks.length);
    expect(res.keyProbs.every((p) => p >= 0 && Number.isFinite(p))).toBe(true);
    expect(res.lockProbs.every((p) => p >= 0 && Number.isFinite(p))).toBe(true);

    const kSum = res.keyProbs.reduce((a, b) => a + b, 0);
    const lSum = res.lockProbs.reduce((a, b) => a + b, 0);
    expect(kSum).toBeCloseTo(1, 5);
    expect(lSum).toBeCloseTo(1, 5);
    expect(res.value).toBeGreaterThanOrEqual(0);
    expect(res.value).toBeLessThanOrEqual(1);

    const pick = nemoChooseKeys(2, 2, 2, 2, 'ai-psych', 'SPPS', rng);
    expect(pick.length).toBe(4);
    expect(pick.split('').filter((c) => c === 'O').length).toBe(2);
    expect(pick.split('').filter((c) => c === 'A').length).toBe(2);
  });
});

describe('Eightfold Sundial engine — nested rewinds & hotseat privacy', () => {
  it('refreshes subsequent control room green lights on nested rewind (8-lock [2,4])', () => {
    const rng = makeRng(1234);
    let st = createInitialGame({ mode: 'ai-nash', scale: 8, cuts: [2, 4] }, rng);
    // Force full keys to all O-first so Allen reliably reaches C8 without early win
    st = { ...st, fullKeys: ['O', 'O', 'O', 'O', 'O', 'A', 'A', 'A'] };
    st = {
      ...st,
      checkpoints: {
        0: { placedLocks: [], keysUsedCount: 0, lockedKeysPrefix: [], lastSymbol: null },
      },
    };

    // Play 0->2 (PP), 2->4 (PS), 4->8 (SSSS) against OOOOOAAA -> O opens 3P+2S, A sweeps remaining 3S -> Nemo wins -> corridor-end
    st = submitAllenSegment(setDraftLocks(st, 'PP'), rng);
    expect(st.nodes[st.segIndex]).toBe(2);
    st = submitAllenSegment(setDraftLocks(st, 'PS'), rng);
    expect(st.nodes[st.segIndex]).toBe(4);
    st = submitAllenSegment(setDraftLocks(st, 'SSSS'), rng);

    expect(st.phase).toBe('corridor-end');
    expect(getAvailableEndRewindNodes(st)).toEqual([0, 2, 4]);

    // First rewind: C8 -> C4 (C4 becomes used; 0 and 2 remain available)
    st = triggerRewind(st, 4, rng);
    expect(st.timeline).toBe(2);
    expect(st.rewindAvail[4]).toBe(false);
    expect(st.rewindAvail[2]).toBe(true);
    expect(st.rewindAvail[0]).toBe(true);
    expect(st.placedLocks.length).toBe(4);

    // Also verify early rewind from C4 -> C2 resets C4 back to green!
    expect(getEarlierRewindNodes(st)).toEqual([0, 2]);
    st = triggerRewind(st, 2, rng);
    expect(st.timeline).toBe(3);
    expect(st.rewindAvail[2]).toBe(false);
    expect(st.rewindAvail[4]).toBe(true); // Refreshed!
    expect(st.rewindAvail[0]).toBe(true);
    expect(st.placedLocks.length).toBe(2);

    // Early rewind from C2 -> C0 resets BOTH C2 and C4 back to green!
    st = triggerRewind(st, 0, rng);
    expect(st.timeline).toBe(4);
    expect(st.rewindAvail[0]).toBe(false);
    expect(st.rewindAvail[2]).toBe(true);
    expect(st.rewindAvail[4]).toBe(true);
    expect(st.placedLocks.length).toBe(0);

    // Verify resources strictly conserved
    const rem = getRemainingResources(st);
    expect(rem.remS).toBe(5);
    expect(rem.remP).toBe(3);
    expect(rem.remO).toBe(5);
    expect(rem.remA).toBe(3);
  });

  it('forbids rewind during nemo-place in hotseat mode and completes full loop', () => {
    const rng = makeRng(99);
    let st = createInitialGame({ mode: 'hotseat', scale: 6, cuts: [2] }, rng);
    expect(st.phase).toBe('nemo-place');
    expect(st.pendingCurtain).not.toBeNull();
    st = clearCurtain(st);

    // Shuffle and swap Nemo's keys while preserving 4O + 2A
    st = shuffleNemoDraft(st, rng);
    st = toggleNemoDraftSlot(st, 0);
    expect(st.draftKeys.filter((c) => c === 'O').length).toBe(4);
    expect(st.draftKeys.filter((c) => c === 'A').length).toBe(2);

    // Submit Nemo's keys -> Allen places 0->2 (SS) -> 2->6
    st = submitNemoHotseat(st, rng);
    expect(st.pendingCurtain).not.toBeNull();
    st = clearCurtain(st);
    expect(st.phase).toBe('allen-place');

    // Force all keys to OOOOA A (still valid 4O+2A) to reach C6 reliably
    st = { ...st, fullKeys: ['O', 'O', 'O', 'O', 'A', 'A'] };
    st = submitAllenSegment(setDraftLocks(st, 'SS'), rng);
    expect(st.phase).toBe('allen-place');
    expect(st.nodes[st.segIndex]).toBe(2);

    // Allen triggers early rewind from C2 -> C0; hotseat switches to nemo-place
    st = triggerRewind(st, 0, rng);
    expect(st.phase).toBe('nemo-place');
    expect(st.pendingCurtain).not.toBeNull();
    st = clearCurtain(st);

    // CRITICAL regression test: Nemo MUST NOT see or execute Allen's rewind actions
    expect(getEarlierRewindNodes(st)).toEqual([]);
    const blocked = triggerRewind(st, 0, rng);
    expect(blocked).toBe(st);

    // Re-submit keys and play to end (PP + SSSS vs OOOOAA) -> forfeit settles Nemo victory
    st = submitNemoHotseat(st, rng);
    st = clearCurtain(st);
    st = { ...st, fullKeys: ['O', 'O', 'O', 'O', 'A', 'A'] };
    st = submitAllenSegment(setDraftLocks(st, 'PP'), rng);
    st = submitAllenSegment(setDraftLocks(st, 'SSSS'), rng);
    expect(st.phase).toBe('corridor-end');

    st = forfeitAtCorridor(st);
    expect(st.phase).toBe('finished');
    expect(st.winner).toBe('nemo');
    expect(st.replay.length).toBeGreaterThanOrEqual(4);
  });
});
