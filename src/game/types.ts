import type { SavedGameState } from '../types/user';

export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type GamePhase = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAMEOVER';

export type GameEventType =
  | 'SINGLE'
  | 'DOUBLE'
  | 'TRIPLE'
  | 'TETRIS'
  | 'LEVEL_UP'
  | null;

export type SfxEvent =
  | 'move'
  | 'rotate'
  | 'softDrop'
  | 'hardDrop'
  | 'lock'
  | 'hold'
  | 'lineClear'
  | 'tetris'
  | 'levelUp'
  | 'gameOver';

export interface ActivePiece {
  type: PieceType;
  x: number;
  y: number;
  rotation: number; // 0, 1, 2, 3
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  level: number;
  lines: number;
  combo: number;
  backToBack: boolean;
  holdPiece: PieceType | null;
  canHold: boolean;
  nextPieces: PieceType[];
  danger: boolean;
  lastEvent: GameEventType;
  linesToNextLevel: number;
  progressPct: number; // 0..100 for EXP/level bar
}

export interface EngineCallbacks {
  onHudChange?: (snapshot: HudSnapshot) => void;
  onSfx?: (event: SfxEvent) => void;
  onGameOver?: (summary: { score: number; level: number; lines: number }) => void;
  onVisualEffect?: (effect: 'hardDrop' | 'lineClear' | 'tetris' | 'levelUp') => void;
}

export type SerializableGameState = SavedGameState;
