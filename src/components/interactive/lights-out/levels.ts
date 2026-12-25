import type { LevelDefinition } from './engine';

export const LIGHTS_OUT_LEVELS: readonly LevelDefinition[] = [
  {
    id: 'symmetry-3x3',
    name: '01 · 对称双角 (3×3)',
    size: 3,
    par: 2,
    initialGrid: [
      [1, 1, 0],
      [1, 0, 1],
      [0, 1, 1],
    ],
  },
  {
    id: 'diamond-3x3',
    name: '02 · 菱形共振 (3×3)',
    size: 3,
    par: 4,
    initialGrid: [
      [0, 1, 0],
      [1, 0, 1],
      [0, 1, 0],
    ],
  },
  {
    id: 'all-on-3x3',
    name: '03 · 全亮三阶 (3×3)',
    size: 3,
    par: 5,
    initialGrid: [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
  },
  {
    id: 'matrix-4x4',
    name: '04 · 矩阵进阶 (4×4)',
    size: 4,
    par: 7,
    initialGrid: [
      [1, 0, 1, 1],
      [0, 1, 1, 1],
      [1, 1, 0, 1],
      [1, 1, 1, 1],
    ],
  },
  {
    id: 'checker-4x4',
    name: '05 · 交错棋局 (4×4)',
    size: 4,
    par: 6,
    initialGrid: [
      [1, 0, 0, 1],
      [0, 1, 0, 0],
      [1, 0, 1, 0],
      [0, 0, 1, 1],
    ],
  },
  {
    id: 'frame-4x4',
    name: '06 · 环带回廊 (4×4)',
    size: 4,
    par: 8,
    initialGrid: [
      [1, 1, 1, 1],
      [1, 0, 0, 1],
      [1, 0, 0, 1],
      [1, 1, 1, 1],
    ],
  },
  {
    id: 'star-5x5',
    name: '07 · 五阶星阵 (5×5)',
    size: 5,
    par: 6,
    initialGrid: [
      [0, 0, 1, 0, 0],
      [1, 1, 0, 1, 1],
      [0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [0, 1, 0, 1, 0],
    ],
  },
  {
    id: 'all-on-5x5',
    name: '08 · 全亮五阶 (5×5)',
    size: 5,
    par: 15,
    initialGrid: [
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
    ],
  },
];
