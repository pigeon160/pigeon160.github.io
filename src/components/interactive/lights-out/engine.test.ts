import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  getHint,
  isSolved,
  resetLevel,
  solveLightsOut,
  toggleCell,
  undoMove,
} from './engine';
import { LIGHTS_OUT_LEVELS } from './levels';

describe('Lights Out engine', () => {
  it('proves every shipped level is solvable via GF(2) solver', () => {
    for (const level of LIGHTS_OUT_LEVELS) {
      let state = createInitialState(level);
      expect(state.solved).toBe(false);

      const solution = solveLightsOut(state.grid);
      expect(solution).not.toBeNull();
      expect(solution!.length).toBeGreaterThan(0);

      for (const step of solution!) {
        state = toggleCell(state, step.row, step.col);
      }

      expect(state.solved).toBe(true);
      expect(isSolved(state.grid)).toBe(true);
    }
  });

  it('safely rejects out-of-bounds and non-integer moves without mutating state', () => {
    const level = LIGHTS_OUT_LEVELS[0];
    const initial = createInitialState(level);

    const invalidInputs: Array<[number, number]> = [
      [-1, 0],
      [0, -1],
      [level.size, 0],
      [0, level.size],
      [99, 99],
      [1.5, 0],
      [Number.NaN, 1],
    ];

    for (const [r, c] of invalidInputs) {
      const next = toggleCell(initial, r, c);
      expect(next).toBe(initial);
      expect(next.moves).toBe(0);
      expect(next.grid).toEqual(level.initialGrid);
    }
  });

  it('supports undo and clean reset with involution invariant', () => {
    const level = LIGHTS_OUT_LEVELS[1];
    const s0 = createInitialState(level);
    const s1 = toggleCell(s0, 1, 1);
    const s2 = toggleCell(s1, 0, 2);

    expect(s2.moves).toBe(2);
    expect(s2.history).toHaveLength(2);

    // Involution: toggling same cell twice restores previous grid
    const sDouble = toggleCell(toggleCell(s0, 1, 1), 1, 1);
    expect(sDouble.grid).toEqual(s0.grid);

    // Undo step-by-step restores exact initial grid
    const u1 = undoMove(s2);
    const u2 = undoMove(u1);
    expect(u2.moves).toBe(0);
    expect(u2.history).toHaveLength(0);
    expect(u2.grid).toEqual(level.initialGrid);

    // Undo on empty history is a safe no-op
    expect(undoMove(u2)).toBe(u2);

    // Reset returns clean initial state
    const reset = resetLevel(level);
    expect(reset.moves).toBe(0);
    expect(reset.grid).toEqual(level.initialGrid);
  });

  it('provides valid progressive hints until solved', () => {
    const level = LIGHTS_OUT_LEVELS[0];
    let state = createInitialState(level);

    let guard = 0;
    while (!state.solved && guard < 20) {
      const hint = getHint(state);
      expect(hint).not.toBeNull();
      state = toggleCell(state, hint!.row, hint!.col);
      guard++;
    }

    expect(state.solved).toBe(true);
    expect(getHint(state)).toBeNull();
  });
});
