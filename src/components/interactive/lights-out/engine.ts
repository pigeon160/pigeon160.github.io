export type CellValue = 0 | 1;
export type Grid = CellValue[][];

export interface Coord {
  row: number;
  col: number;
}

export interface LevelDefinition {
  id: string;
  name: string;
  size: number;
  initialGrid: Grid;
  par: number;
}

export interface LightsOutState {
  levelId: string;
  size: number;
  grid: Grid;
  moves: number;
  history: Coord[];
  solved: boolean;
}

const DIRECTIONS: readonly Coord[] = [
  { row: 0, col: 0 },
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => [...row]);
}

export function isValidCoord(size: number, row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < size &&
    col >= 0 &&
    col < size
  );
}

export function isSolved(grid: Grid): boolean {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 1) return false;
    }
  }
  return true;
}

export function applyToggle(grid: Grid, row: number, col: number): Grid {
  const size = grid.length;
  if (!isValidCoord(size, row, col)) {
    return grid;
  }

  const next = cloneGrid(grid);
  for (const d of DIRECTIONS) {
    const nr = row + d.row;
    const nc = col + d.col;
    if (isValidCoord(size, nr, nc)) {
      next[nr][nc] = next[nr][nc] === 1 ? 0 : 1;
    }
  }
  return next;
}

export function createInitialState(level: LevelDefinition): LightsOutState {
  const grid = cloneGrid(level.initialGrid);
  return {
    levelId: level.id,
    size: level.size,
    grid,
    moves: 0,
    history: [],
    solved: isSolved(grid),
  };
}

export function toggleCell(state: LightsOutState, row: number, col: number): LightsOutState {
  if (!isValidCoord(state.size, row, col)) {
    return state;
  }

  const nextGrid = applyToggle(state.grid, row, col);
  return {
    ...state,
    grid: nextGrid,
    moves: state.moves + 1,
    history: [...state.history, { row, col }],
    solved: isSolved(nextGrid),
  };
}

export function undoMove(state: LightsOutState): LightsOutState {
  if (state.history.length === 0) {
    return state;
  }

  const last = state.history[state.history.length - 1];
  const nextGrid = applyToggle(state.grid, last.row, last.col);
  return {
    ...state,
    grid: nextGrid,
    moves: Math.max(0, state.moves - 1),
    history: state.history.slice(0, -1),
    solved: isSolved(nextGrid),
  };
}

export function resetLevel(level: LevelDefinition): LightsOutState {
  return createInitialState(level);
}

/**
 * Solve any n x n Lights Out grid over GF(2) via Gaussian elimination.
 * Returns a list of coordinates to toggle, or null if unsolvable.
 */
export function solveLightsOut(grid: Grid): Coord[] | null {
  const size = grid.length;
  const total = size * size;

  const aug: number[][] = Array.from({ length: total }, () =>
    new Array<number>(total + 1).fill(0)
  );

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      aug[idx][total] = grid[r][c];
      for (const d of DIRECTIONS) {
        const nr = r + d.row;
        const nc = c + d.col;
        if (isValidCoord(size, nr, nc)) {
          aug[idx][nr * size + nc] = 1;
        }
      }
    }
  }

  let pivotRow = 0;
  const pivotCols: number[] = [];

  for (let col = 0; col < total && pivotRow < total; col++) {
    let found = -1;
    for (let r = pivotRow; r < total; r++) {
      if (aug[r][col] === 1) {
        found = r;
        break;
      }
    }
    if (found === -1) continue;

    [aug[pivotRow], aug[found]] = [aug[found], aug[pivotRow]];
    pivotCols.push(col);

    for (let r = 0; r < total; r++) {
      if (r !== pivotRow && aug[r][col] === 1) {
        for (let c = col; c <= total; c++) {
          aug[r][c] ^= aug[pivotRow][c];
        }
      }
    }
    pivotRow++;
  }

  for (let r = pivotRow; r < total; r++) {
    if (aug[r][total] === 1) {
      return null;
    }
  }

  const solution = new Array<number>(total).fill(0);
  pivotCols.forEach((col, r) => {
    solution[col] = aug[r][total];
  });

  const coords: Coord[] = [];
  for (let i = 0; i < total; i++) {
    if (solution[i] === 1) {
      coords.push({ row: Math.floor(i / size), col: i % size });
    }
  }
  return coords;
}

export function getHint(state: LightsOutState): Coord | null {
  if (state.solved) return null;
  const steps = solveLightsOut(state.grid);
  if (!steps || steps.length === 0) return null;
  return steps[0];
}

/**
 * Generate a random, guaranteed-solvable n x n Lights Out grid by toggling
 * `k ∈ [minPresses, maxPresses]` distinct cells starting from the all-off board.
 */
export function generateRandomSolvableGrid(
  size: number,
  minPresses = 3,
  maxPresses = 6,
  rng: () => number = Math.random
): { grid: Grid; par: number } {
  const total = size * size;
  const lo = Math.max(1, Math.min(total, Math.floor(minPresses)));
  const hi = Math.max(lo, Math.min(total, Math.floor(maxPresses)));

  for (let attempt = 0; attempt < 12; attempt++) {
    const indices = Array.from({ length: total }, (_, i) => i);
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const presses = lo + Math.floor(rng() * (hi - lo + 1));
    let grid: Grid = Array.from({ length: size }, () => new Array<0 | 1>(size).fill(0));
    for (let i = 0; i < presses; i++) {
      const idx = indices[i];
      grid = applyToggle(grid, Math.floor(idx / size), idx % size);
    }
    if (!isSolved(grid)) {
      const sol = solveLightsOut(grid);
      if (sol && sol.length > 0) {
        return { grid, par: sol.length };
      }
    }
  }

  let fallback: Grid = Array.from({ length: size }, () => new Array<0 | 1>(size).fill(0));
  fallback = applyToggle(fallback, 0, 0);
  fallback = applyToggle(fallback, size - 1, size - 1);
  const sol = solveLightsOut(fallback);
  return { grid: fallback, par: sol && sol.length > 0 ? sol.length : 2 };
}
