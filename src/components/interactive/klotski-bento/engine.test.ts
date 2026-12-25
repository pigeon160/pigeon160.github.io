import { describe, it, expect } from 'vitest';
import {
  DEFAULT_TILES,
  CHALLENGE_BASE,
  GOAL_POS,
  EMPTY_CELLS,
  validateLayout,
  getValidDirections,
  canMove,
  moveTile,
  undoMove,
  resetState,
  isSolved,
  createChallengeState,
  solveMinSteps,
  serializeLayout,
  deserializeLayout,
} from './engine';

describe('Klotski Bento 4x5 engine (4 empty slots)', () => {
  it('GOAL_POS sits at the top exit and DEFAULT_TILES is valid with 4 empty cells', () => {
    expect(GOAL_POS).toEqual({ x: 1, y: 0 });
    expect(EMPTY_CELLS).toBe(4);
    expect(validateLayout(DEFAULT_TILES)).toBe(true);
    expect(validateLayout(CHALLENGE_BASE)).toBe(true);
    expect(isSolved(DEFAULT_TILES)).toBe(false);
    expect(isSolved(CHALLENGE_BASE)).toBe(false);
    expect(getValidDirections(DEFAULT_TILES, 'toy')).toEqual(['right']);
    expect(getValidDirections(DEFAULT_TILES, 'mobius')).toEqual([]);
    expect(getValidDirections(DEFAULT_TILES, 'friends')).toEqual(['down']);
    expect(getValidDirections(DEFAULT_TILES, 'deck')).toEqual(['down']);
    expect(getValidDirections(DEFAULT_TILES, 'search')).toEqual(['right']);
    expect(getValidDirections(DEFAULT_TILES, 'profile')).toEqual([]);
  });

  it('blocks illegal collisions and out-of-bounds moves', () => {
    const s0 = resetState('free');
    expect(canMove(s0.tiles, 'profile', 'left')).toBe(false);
    expect(canMove(s0.tiles, 'profile', 'up')).toBe(false);
    expect(canMove(s0.tiles, 'profile', 'right')).toBe(false);
    expect(moveTile(s0, 'profile', 'right')).toBe(s0);
    expect(canMove(s0.tiles, 'featured', 'right')).toBe(false);
  });

  it('supports immutable moveTile and undoMove round-trips', () => {
    const s0 = resetState('free');
    const s1 = moveTile(s0, 'deck', 'down');
    expect(s1.moves).toBe(1);
    expect(s1.tiles.find((t) => t.id === 'deck')?.y).toBe(3);
    expect(s0.tiles.find((t) => t.id === 'deck')?.y).toBe(2);

    const s2 = moveTile(s1, 'toy', 'right');
    expect(s2.moves).toBe(2);
    expect(s2.history.length).toBe(2);

    const u1 = undoMove(s2);
    expect(u1.moves).toBe(1);
    expect(validateLayout(u1.tiles)).toBe(true);

    const u0 = undoMove(u1);
    expect(u0.moves).toBe(0);
    expect(u0.tiles).toEqual(s0.tiles);
    expect(undoMove(u0)).toBe(u0);
  });

  it('DEFAULT_TILES and CHALLENGE_BASE are machine-verified solvable to top GOAL_POS', () => {
    const solDefault = solveMinSteps(DEFAULT_TILES);
    expect(solDefault).not.toBeNull();
    expect((solDefault ?? []).length).toBeGreaterThanOrEqual(1);

    const sol = solveMinSteps(CHALLENGE_BASE);
    expect(sol).not.toBeNull();
    expect((sol ?? []).length).toBeGreaterThanOrEqual(12);

    let state = { ...resetState('challenge'), tiles: CHALLENGE_BASE.map((t) => ({ ...t })) };
    for (const step of sol!) {
      state = moveTile(state, step.tileId, step.dir);
      expect(validateLayout(state.tiles)).toBe(true);
    }
    expect(state.solved).toBe(true);
    const profile = state.tiles.find((t) => t.id === 'profile')!;
    expect({ x: profile.x, y: profile.y }).toEqual(GOAL_POS);
  });

  it('generated challenge layouts start profile at bottom row and climb to top exit', () => {
    const seeds = [1, 42, 1337, 20261225, 99999];
    for (const seed of seeds) {
      const ch = createChallengeState(seed);
      expect(validateLayout(ch.tiles)).toBe(true);
      expect(ch.solved).toBe(false);
      expect(ch.mode).toBe('challenge');
      expect(ch.tiles.find((t) => t.id === 'profile')?.y).toBe(3);
      const sol = solveMinSteps(ch.tiles);
      expect(sol).not.toBeNull();
      expect((sol ?? []).length).toBeGreaterThanOrEqual(12);

      let cur = ch;
      for (const step of sol!) {
        cur = moveTile(cur, step.tileId, step.dir);
      }
      expect(cur.solved).toBe(true);
    }
  });

  it('serializes cleanly and rejects corrupted/overlapping layouts', () => {
    const raw = serializeLayout(DEFAULT_TILES);
    expect(deserializeLayout(raw)).toEqual(DEFAULT_TILES);
    expect(deserializeLayout('not-json')).toBeNull();
    expect(deserializeLayout('[]')).toBeNull();

    const overlapping = DEFAULT_TILES.map((t) =>
      t.id === 'search' ? { ...t, x: 0, y: 0 } : t
    );
    expect(deserializeLayout(JSON.stringify(overlapping))).toBeNull();
  });
});
