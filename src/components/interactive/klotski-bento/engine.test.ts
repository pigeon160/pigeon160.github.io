import { describe, it, expect } from 'vitest';
import {
  DEFAULT_TILES,
  GOAL_POS,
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

describe('Klotski Bento 4x5 engine (6 empty slots)', () => {
  it('DEFAULT_TILES is a valid 4x5 layout with 6 spacious empty cells', () => {
    expect(validateLayout(DEFAULT_TILES)).toBe(true);
    expect(isSolved(DEFAULT_TILES)).toBe(false);
    expect(getValidDirections(DEFAULT_TILES, 'toy')).toEqual(['left']);
    expect(getValidDirections(DEFAULT_TILES, 'mobius')).toEqual(['right']);
    expect(getValidDirections(DEFAULT_TILES, 'friends')).toEqual(['down', 'left', 'right']);
    expect(getValidDirections(DEFAULT_TILES, 'deck')).toEqual(['down', 'left']);
    expect(getValidDirections(DEFAULT_TILES, 'search')).toEqual(['up', 'right']);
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
    const s1 = moveTile(s0, 'deck', 'left');
    expect(s1.moves).toBe(1);
    expect(s1.tiles.find((t) => t.id === 'deck')?.x).toBe(2);
    expect(s0.tiles.find((t) => t.id === 'deck')?.x).toBe(3);

    const s2 = moveTile(s1, 'search', 'right');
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

  it('DEFAULT_TILES is machine-verified solvable by bucket-queue A*', () => {
    const sol = solveMinSteps(DEFAULT_TILES);
    expect(sol).not.toBeNull();
    expect((sol ?? []).length).toBeGreaterThanOrEqual(2);

    let state = resetState('challenge');
    for (const step of sol!) {
      state = moveTile(state, step.tileId, step.dir);
      expect(validateLayout(state.tiles)).toBe(true);
    }
    expect(state.solved).toBe(true);
    const profile = state.tiles.find((t) => t.id === 'profile')!;
    expect({ x: profile.x, y: profile.y }).toEqual(GOAL_POS);
  });

  it('generated challenge layouts across multiple seeds are valid and solvable', () => {
    const seeds = [1, 42, 1337, 20261225, 99999];
    for (const seed of seeds) {
      const ch = createChallengeState(seed);
      expect(validateLayout(ch.tiles)).toBe(true);
      expect(ch.solved).toBe(false);
      expect(ch.mode).toBe('challenge');
      const sol = solveMinSteps(ch.tiles, 25000);
      expect(sol).not.toBeNull();
      expect((sol ?? []).length).toBeGreaterThan(0);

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
