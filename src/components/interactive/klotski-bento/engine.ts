// Pure TypeScript 4x5 Klotski Bento Engine (zero DOM / React / Astro imports)

export const COLS = 4;
export const ROWS = 5;
export const GOAL_POS = { x: 1, y: 0 } as const;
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
  friends: { w: 1, h: 2 },
  deck: { w: 1, h: 2 },
  search: { w: 1, h: 1 },
};

export const OCCUPIED_CELLS = Object.values(EXPECTED_SIZES).reduce((s, t) => s + t.w * t.h, 0);
export const EMPTY_CELLS = COLS * ROWS - OCCUPIED_CELLS;

// Default 4x5 = 20 cells (16 occupied + 4 empty), classic Huarong-Dao mix of 2x2 / 2x1 / 1x2 / 1x1
export const DEFAULT_TILES: readonly KlotskiTile[] = [
  { id: 'profile', x: 0, y: 0, w: 2, h: 2 },
  { id: 'featured', x: 2, y: 0, w: 2, h: 1 },
  { id: 'notes', x: 2, y: 1, w: 2, h: 1 },
  { id: 'mobius', x: 0, y: 2, w: 2, h: 1 },
  { id: 'friends', x: 2, y: 2, w: 1, h: 2 },
  { id: 'deck', x: 3, y: 2, w: 1, h: 2 },
  { id: 'toy', x: 0, y: 3, w: 1, h: 1 },
  { id: 'search', x: 0, y: 4, w: 1, h: 1 },
] as const;

// Vertical mirror of DEFAULT_TILES: profile starts at the bottom (0, 3) and climbs to GOAL_POS (1, 0)
export const CHALLENGE_BASE: readonly KlotskiTile[] = DEFAULT_TILES.map((t) => ({
  ...t,
  y: ROWS - t.y - t.h,
}));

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
  return emptyCount === EMPTY_CELLS;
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
  // Build the occupancy grid once per state (hot path for the solver).
  const grid = buildGrid(tiles);
  const moves: KlotskiMove[] = [];
  for (const t of tiles) {
    for (const dir of ALL_DIRS) {
      const { dx, dy } = DIR_DELTA[dir];
      const nx = t.x + dx;
      const ny = t.y + dy;
      if (nx < 0 || ny < 0 || nx + t.w > COLS || ny + t.h > ROWS) continue;
      let ok = true;
      for (let ry = 0; ry < t.h && ok; ry += 1) {
        for (let rx = 0; rx < t.w; rx += 1) {
          const occ = grid[ny + ry][nx + rx];
          if (occ !== null && occ !== t.id) {
            ok = false;
            break;
          }
        }
      }
      if (ok) moves.push({ tileId: t.id, dir });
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

function profileDistTo(tiles: readonly KlotskiTile[], goal: { x: number; y: number }): number {
  const profile = tiles.find((t) => t.id === 'profile');
  if (!profile) return 0;
  return Math.abs(profile.x - goal.x) + Math.abs(profile.y - goal.y);
}

// Weighted bucket-queue A* (f = g + 2 * Manhattan distance of the profile card to `goal`).
function searchProfileTo(
  startTiles: readonly KlotskiTile[],
  goal: { x: number; y: number },
  maxStates: number
): KlotskiMove[] | null {
  if (profileDistTo(startTiles, goal) === 0) return [];
  const startKey = stateKey(startTiles);
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, { prev: string; move: KlotskiMove }>();
  const buckets: { tiles: KlotskiTile[]; g: number }[][] = [];
  const push = (f: number, tiles: KlotskiTile[], g: number) => {
    if (!buckets[f]) buckets[f] = [];
    buckets[f].push({ tiles, g });
  };
  let minF = profileDistTo(startTiles, goal) * 2;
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

    for (const move of getAllValidMoves(cur)) {
      const next = applyRawMove(cur, move.tileId, move.dir);
      const nextKey = stateKey(next);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      parent.set(nextKey, { prev: curKey, move });

      const h = profileDistTo(next, goal);
      if (h === 0) {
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
      const f = nextG + h * 2;
      if (f < minF) minF = f;
      push(f, next, nextG);
    }
  }
  return null;
}

export function solveMinSteps(
  startTiles: readonly KlotskiTile[],
  maxStates = 40000
): KlotskiMove[] | null {
  return searchProfileTo(startTiles, GOAL_POS, maxStates);
}

function randomWalk(
  start: readonly KlotskiTile[],
  steps: number,
  rng: () => number,
  allowProfile: boolean
): KlotskiTile[] {
  let tiles = cloneTiles(start);
  let lastMove: KlotskiMove | null = null;
  for (let s = 0; s < steps; s += 1) {
    const prev: KlotskiMove | null = lastMove;
    const valid = getAllValidMoves(tiles).filter((m) => allowProfile || m.tileId !== 'profile');
    if (!valid.length) break;
    const filtered: KlotskiMove[] = prev
      ? valid.filter((m) => !(m.tileId === prev.tileId && m.dir === OPPOSITE_DIR[prev.dir]))
      : valid;
    const pool: KlotskiMove[] = filtered.length > 0 ? filtered : valid;
    const pick: KlotskiMove = pool[Math.floor(rng() * pool.length)];
    tiles = applyRawMove(tiles, pick.tileId, pick.dir);
    lastMove = pick;
  }
  return tiles;
}

export function createChallengeState(seed = 20261225): KlotskiState {
  const rng = createRng(seed);
  // CHALLENGE_BASE puts the profile card at the bottom so the player climbs UP to GOAL_POS (1, 0).
  // Both vertical and horizontal mirrors keep solvability intact because the exit is horizontally centred.
  let tiles = cloneTiles(CHALLENGE_BASE);
  let found = false;
  for (let attempt = 0; attempt < 8 && !found; attempt += 1) {
    let cand = cloneTiles(CHALLENGE_BASE);
    if (rng() < 0.5) {
      cand = cand.map((t) => ({ ...t, x: COLS - t.x - t.w }));
    }
    cand = randomWalk(cand, 60 + Math.floor(rng() * 60), rng, false);
    if (isSolved(cand) || profileDistTo(cand, GOAL_POS) < 2) continue;
    // Keep only layouts the in-browser hint solver can crack quickly.
    const sol = solveMinSteps(cand, 30000);
    if (sol && sol.length >= 12) {
      tiles = cand;
      found = true;
    }
  }

  return {
    tiles,
    moves: 0,
    mode: 'challenge',
    solved: false,
    history: [],
  };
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
