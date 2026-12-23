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
    id: 'matrix-4x4',
    name: '03 · 矩阵进阶 (4×4)',
    size: 4,
    par: 5,
    initialGrid: [
      [1, 0, 1, 1],
      [0, 1, 1, 1],
      [1, 1, 0, 1],
      [1, 1, 1, 1],
    ],
  },
];
