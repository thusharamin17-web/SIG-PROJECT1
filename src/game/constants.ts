import type { PieceType } from './types';

export const COLS = 10;
export const VISIBLE_ROWS = 20;
export const BUFFER_ROWS = 2;
export const TOTAL_ROWS = VISIBLE_ROWS + BUFFER_ROWS; // 22

export const PIECE_TYPES: readonly PieceType[] = [
  'I',
  'O',
  'T',
  'S',
  'Z',
  'J',
  'L',
];

/**
 * Numeric IDs stored inside the 2D board array (compact for Firestore saves).
 * 0 = empty, 1..7 = tetromino types.
 */
export const PIECE_TO_ID: Record<PieceType, number> = {
  I: 1,
  O: 2,
  T: 3,
  S: 4,
  Z: 5,
  J: 6,
  L: 7,
};

export const ID_TO_PIECE: Record<number, PieceType | undefined> = {
  1: 'I',
  2: 'O',
  3: 'T',
  4: 'S',
  5: 'Z',
  6: 'J',
  7: 'L',
};

/**
 * Pokémon-inspired GBA retro elemental colors.
 */
export const PIECE_COLORS_GBA: Record<
  PieceType,
  { fill: string; light: string; dark: string }
> = {
  I: { fill: '#38c8e8', light: '#8cecff', dark: '#1a7a96' }, // Water
  O: { fill: '#f8d030', light: '#fff08a', dark: '#b38b0a' }, // Electric
  T: { fill: '#a855f7', light: '#d8b4fe', dark: '#6b21a8' }, // Ghost/Psychic
  S: { fill: '#48b848', light: '#90ee90', dark: '#236e23' }, // Grass
  Z: { fill: '#e5422f', light: '#ff8a7a', dark: '#941f12' }, // Fire
  J: { fill: '#3b82f6', light: '#93c5fd', dark: '#1d4ed8' }, // Ice/Water
  L: { fill: '#f08030', light: '#ffc080', dark: '#a3480b' }, // Fighting/Fire
};

/**
 * Classic Game Boy 4-shade DMG colors.
 */
export const PIECE_COLORS_DMG: Record<
  PieceType,
  { fill: string; light: string; dark: string }
> = {
  I: { fill: '#306230', light: '#8bac0f', dark: '#0f380f' },
  O: { fill: '#8bac0f', light: '#9bbc0f', dark: '#306230' },
  T: { fill: '#0f380f', light: '#306230', dark: '#071e07' },
  S: { fill: '#306230', light: '#9bbc0f', dark: '#0f380f' },
  Z: { fill: '#0f380f', light: '#8bac0f', dark: '#071e07' },
  J: { fill: '#306230', light: '#8bac0f', dark: '#0f380f' },
  L: { fill: '#8bac0f', light: '#9bbc0f', dark: '#0f380f' },
};

/**
 * SRS rotation states (0: spawn, 1: R, 2: 2, 3: L) as 4x4 or 3x3 binary matrices.
 */
export const PIECE_SHAPES: Record<PieceType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 0, 0],
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  ],
};

/**
 * Standard SRS wall kick offsets (dx, dy where +y is DOWN in canvas coordinates).
 * Key format: `${fromRotation}->${toRotation}`.
 */
export const SRS_KICKS_JLSTZ: Record<string, ReadonlyArray<[number, number]>> = {
  '0->1': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '1->0': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  '1->2': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  '2->1': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '2->3': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  '3->2': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '3->0': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '0->3': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
};

export const SRS_KICKS_I: Record<string, ReadonlyArray<[number, number]>> = {
  '0->1': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, 1],
    [1, -2],
  ],
  '1->0': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, -1],
    [-1, 2],
  ],
  '1->2': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, -2],
    [2, 1],
  ],
  '2->1': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, 2],
    [-2, -1],
  ],
  '2->3': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, -1],
    [-1, 2],
  ],
  '3->2': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, 1],
    [1, -2],
  ],
  '3->0': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, 2],
    [-2, -1],
  ],
  '0->3': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, -2],
    [2, 1],
  ],
};

export const LINE_CLEAR_POINTS: Record<number, number> = {
  1: 100,
  2: 300,
  3: 500,
  4: 800,
};

export const LOCK_DELAY_MS = 500;
export const MAX_LOCK_RESETS = 15;
export const LINE_CLEAR_FLASH_MS = 140;
export const NEXT_PREVIEW_COUNT = 5;

/**
 * Gravity drop interval in milliseconds for a given level (clamped >= 50ms).
 */
export function getDropIntervalMs(level: number): number {
  const safeLevel = Math.max(1, level);
  const seconds = Math.max(
    0.05,
    Math.pow(0.8 - (safeLevel - 1) * 0.007, safeLevel - 1)
  );
  return seconds * 1000;
}
