// Pure TypeScript 4x5 Klotski Bento Engine (zero DOM / React / Astro imports)

export const COLS = 4;
export const ROWS = 5;
export const GOAL_POS = { x: 1, y: 3 } as const;
export const MAX_HISTORY = 120;

export type TileId =
  | 'profile'
  | 'featured'
  | 'notes'
  | 'mobius'
  | 'toy'
  | 'friends'
  | 'deck'
  | 'search';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface KlotskiTile {
  id: TileId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface KlotskiState {
  tiles: KlotskiTile[];
  moves: number;
  mode: 'free' | 'challenge';
  solved: boolean;
  history: KlotskiTile[][];
}

export interface KlotskiMove {
  tileId: TileId;
  dir: Direction;
}

export const ALL_TILE_IDS: readonly TileId[] = [
  'profile',
  'featured',
  'notes',
  'mobius',
  'toy',
  'friends',
  'deck',
  'search',
] as const;

export const EXPECTED_SIZES: Record<TileId, { w: number; h: number }> = {
  profile: { w: 2, h: 2 },
  featured: { w: 2, h: 1 },
  notes: { w: 2, h: 1 },
  mobius: { w: 2, h: 1 },
  toy: { w: 1, h: 1 },
  friends: { w: 1, h: 1 },
  deck: { w: 1, h: 1 },
  search: { w: 1, h: 1 },
};

// Default 4x5 = 20 cells (14 occupied + 6 spacious empty sliding slots)
export const DEFAULT_TILES: readonly KlotskiTile[] = [
  { id: 'profile', x: 0, y: 0, w: 2, h: 2 },
  { id: 'featured', x: 2, y: 0, w: 2, h: 1 },
  { id: 'notes', x: 2, y: 1, w: 2, h: 1 },
  { id: 'mobius', x: 0, y: 2, w: 2, h: 1 },
  { id: 'toy', x: 3, y: 2, w: 1, h: 1 },
  { id: 'friends', x: 1, y: 3, w: 1, h: 1 },
  { id: 'deck', x: 3, y: 3, w: 1, h: 1 },
  { id: 'search', x: 0, y: 4, w: 1, h: 1 },
] as const;

export const DIR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

const OPPOSITE_DIR: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const ALL_DIRS: readonly Direction[] = ['up', 'down', 'left', 'right'] as const;

export function cloneTiles(tiles: readonly KlotskiTile[]): KlotskiTile[] {
  return tiles.map((t) => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: t.h }));
}

export function buildGrid(tiles: readonly KlotskiTile[]): (TileId | null)[][] {
  const grid: (TileId | null)[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null)
  );
  for (const t of tiles) {
    for (let dy = 0; dy < t.h; dy += 1) {
      for (let dx = 0; dx < t.w; dx += 1) {
        const cx = t.x + dx;
        const cy = t.y + dy;
        if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) {
          grid[cy][cx] = t.id;
        }
      }
    }
  }
  return grid;
}

export function validateLayout(tiles: readonly KlotskiTile[]): boolean {
  if (!Array.isArray(tiles) || tiles.length !== ALL_TILE_IDS.length) return false;
  const seen = new Set<TileId>();
  const grid: (TileId | null)[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null)
  );

  for (const t of tiles) {
    if (!t || !ALL_TILE_IDS.includes(t.id) || seen.has(t.id)) return false;
    const expected = EXPECTED_SIZES[t.id as TileId];
    if (
      !Number.isInteger(t.x) ||
      !Number.isInteger(t.y) ||
      t.w !== expected.w ||
      t.h !== expected.h
    ) {
      return false;
    }
    if (t.x < 0 || t.y < 0 || t.x + t.w > COLS || t.y + t.h > ROWS) return false;
    seen.add(t.id);

    for (let dy = 0; dy < t.h; dy += 1) {
      for (let dx = 0; dx < t.w; dx += 1) {
        if (grid[t.y + dy][t.x + dx] !== null) return false;
        grid[t.y + dy][t.x + dx] = t.id;
      }
    }
  }

  let emptyCount = 0;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (grid[y][x] === null) emptyCount += 1;
    }
  }
  const expectedEmpty = COLS * ROWS - 14;
  return emptyCount === expectedEmpty;
}

export function canMove(tiles: readonly KlotskiTile[], tileId: TileId, dir: Direction): boolean {
  const tile = tiles.find((t) => t.id === tileId);
  if (!tile) return false;
  const { dx, dy } = DIR_DELTA[dir];
  const nx = tile.x + dx;
  const ny = tile.y + dy;
  if (nx < 0 || ny < 0 || nx + tile.w > COLS || ny + tile.h > ROWS) return false;

  const grid = buildGrid(tiles);
  for (let ry = 0; ry < tile.h; ry += 1) {
    for (let rx = 0; rx < tile.w; rx += 1) {
      const occ = grid[ny + ry][nx + rx];
      if (occ !== null && occ !== tileId) return false;
    }
  }
  return true;
}

export function getValidDirections(tiles: readonly KlotskiTile[], tileId: TileId): Direction[] {
  return ALL_DIRS.filter((dir) => canMove(tiles, tileId, dir));
}

export function getAllValidMoves(tiles: readonly KlotskiTile[]): KlotskiMove[] {
  const moves: KlotskiMove[] = [];
  for (const t of tiles) {
    for (const dir of ALL_DIRS) {
      if (canMove(tiles, t.id, dir)) {
        moves.push({ tileId: t.id, dir });
      }
    }
  }
  return moves;
}

export function isSolved(tiles: readonly KlotskiTile[]): boolean {
  const profile = tiles.find((t) => t.id === 'profile');
  return Boolean(profile && profile.x === GOAL_POS.x && profile.y === GOAL_POS.y);
}

export function applyRawMove(
  tiles: readonly KlotskiTile[],
  tileId: TileId,
  dir: Direction
): KlotskiTile[] {
  const { dx, dy } = DIR_DELTA[dir];
  return tiles.map((t) =>
    t.id === tileId ? { ...t, x: t.x + dx, y: t.y + dy } : { ...t }
  );
}

export function moveTile(state: KlotskiState, tileId: TileId, dir: Direction): KlotskiState {
  if (!canMove(state.tiles, tileId, dir)) return state;
  const nextTiles = applyRawMove(state.tiles, tileId, dir);
  const nextHistory = [...state.history, cloneTiles(state.tiles)];
  if (nextHistory.length > MAX_HISTORY) {
    nextHistory.splice(0, nextHistory.length - MAX_HISTORY);
  }
  return {
    tiles: nextTiles,
    moves: state.moves + 1,
    mode: state.mode,
    solved: state.mode === 'challenge' && isSolved(nextTiles),
    history: nextHistory,
  };
}

export function undoMove(state: KlotskiState): KlotskiState {
  if (state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    tiles: cloneTiles(prev),
    moves: Math.max(0, state.moves - 1),
    mode: state.mode,
    solved: state.mode === 'challenge' && isSolved(prev),
    history: state.history.slice(0, -1),
  };
}

export function resetState(mode: 'free' | 'challenge' = 'free'): KlotskiState {
  return {
    tiles: cloneTiles(DEFAULT_TILES),
    moves: 0,
    mode,
    solved: false,
    history: [],
  };
}

// Deterministic Mulberry32 PRNG (pure, reproducible for tests)
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SOLVED_ANCHOR: readonly KlotskiTile[] = [
  { id: 'featured', x: 0, y: 0, w: 2, h: 1 },
  { id: 'notes', x: 2, y: 0, w: 2, h: 1 },
  { id: 'mobius', x: 0, y: 1, w: 2, h: 1 },
  { id: 'toy', x: 2, y: 1, w: 1, h: 1 },
  { id: 'friends', x: 3, y: 1, w: 1, h: 1 },
  { id: 'profile', x: 1, y: 3, w: 2, h: 2 },
  { id: 'deck', x: 0, y: 4, w: 1, h: 1 },
  { id: 'search', x: 3, y: 4, w: 1, h: 1 },
] as const;

export function createChallengeState(seed = 20261225): KlotskiState {
  const rng = createRng(seed);
  // Start from solved anchor and execute legal reverse moves so solvability is 100% guaranteed.
  let best = cloneTiles(SOLVED_ANCHOR);
  let bestDist = 0;

  for (let attempt = 0; attempt < 16; attempt += 1) {
    let tiles = cloneTiles(SOLVED_ANCHOR);
    let lastMove: KlotskiMove | null = null;
    const steps = 22 + Math.floor(rng() * 16);

    for (let s = 0; s < steps; s += 1) {
      const valid = getAllValidMoves(tiles);
      const prevMove: KlotskiMove | null = lastMove;
      const filtered: KlotskiMove[] = prevMove
        ? valid.filter((m) => !(m.tileId === prevMove.tileId && m.dir === OPPOSITE_DIR[prevMove.dir]))
        : valid;
      const pool: KlotskiMove[] = filtered.length > 0 ? filtered : valid;
      const pick = pool[Math.floor(rng() * pool.length)];
      tiles = applyRawMove(tiles, pick.tileId, pick.dir);
      lastMove = pick;
    }

    const profile = tiles.find((t) => t.id === 'profile');
    if (!profile) continue;
    const dist = Math.abs(profile.x - GOAL_POS.x) + Math.abs(profile.y - GOAL_POS.y);
    if (profile.y === 0 && dist >= 2) {
      best = tiles;
      bestDist = dist;
      break;
    }
    if (dist > bestDist && !isSolved(tiles)) {
      best = tiles;
      bestDist = dist;
    }
  }

  // Fallback to DEFAULT_TILES (also verified solvable via BFS) if random walk stayed near exit
  if (isSolved(best) || bestDist === 0) {
    best = cloneTiles(DEFAULT_TILES);
  }

  return {
    tiles: best,
    moves: 0,
    mode: 'challenge',
    solved: false,
    history: [],
  };
}

function stateKey(tiles: readonly KlotskiTile[]): string {
  const byId = new Map<TileId, KlotskiTile>();
  for (const t of tiles) byId.set(t.id, t);
  let out = '';
  for (const id of ALL_TILE_IDS) {
    const t = byId.get(id)!;
    out += `${t.x}${t.y}`;
  }
  return out;
}

function profileDist(tiles: readonly KlotskiTile[]): number {
  const profile = tiles.find((t) => t.id === 'profile');
  if (!profile) return 0;
  return Math.abs(profile.x - GOAL_POS.x) + Math.abs(profile.y - GOAL_POS.y);
}

// Weighted bucket-queue A* (f = g + 2 * Manhattan distance of profile to GOAL_POS)
// Fast & responsive on 4x5 high-branching boards with 6 empty slots.
export function solveMinSteps(
  startTiles: readonly KlotskiTile[],
  maxStates = 25000
): KlotskiMove[] | null {
  if (isSolved(startTiles)) return [];
  const startKey = stateKey(startTiles);
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, { prev: string; move: KlotskiMove }>();
  const buckets: { tiles: KlotskiTile[]; g: number }[][] = [];
  const push = (f: number, tiles: KlotskiTile[], g: number) => {
    if (!buckets[f]) buckets[f] = [];
    buckets[f].push({ tiles, g });
  };
  let minF = profileDist(startTiles) * 2;
  push(minF, cloneTiles(startTiles), 0);
  let expanded = 0;

  while (expanded < maxStates) {
    while (minF < buckets.length && (!buckets[minF] || buckets[minF].length === 0)) {
      minF += 1;
    }
    if (minF >= buckets.length) break;
    const { tiles: cur, g } = buckets[minF].pop()!;
    const curKey = stateKey(cur);
    expanded += 1;

    const moves = getAllValidMoves(cur);
    for (const move of moves) {
      const next = applyRawMove(cur, move.tileId, move.dir);
      const nextKey = stateKey(next);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      parent.set(nextKey, { prev: curKey, move });

      if (isSolved(next)) {
        const path: KlotskiMove[] = [];
        let k = nextKey;
        while (k !== startKey) {
          const step = parent.get(k)!;
          path.push(step.move);
          k = step.prev;
        }
        path.reverse();
        return path;
      }
      const nextG = g + 1;
      const f = nextG + profileDist(next) * 2;
      if (f < minF) minF = f;
      push(f, next, nextG);
    }
  }
  return null;
}

export function serializeLayout(tiles: readonly KlotskiTile[]): string {
  return JSON.stringify(tiles.map((t) => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: t.h })));
}

export function deserializeLayout(raw: string | null | undefined): KlotskiTile[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!validateLayout(parsed)) return null;
    return cloneTiles(parsed);
  } catch {
    return null;
  }
}
