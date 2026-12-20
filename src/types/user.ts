import type { Timestamp } from 'firebase/firestore';

export interface UserSettings {
  sound: boolean;
  volume?: number; // 0.0 to 1.0
  vibration: boolean;
}

/**
 * Snapshot of an in-progress Tetris game saved to Firestore.
 * Kept compact and flat so 40+ concurrent users stay well under Firestore limits.
 */
export interface SavedGameState {
  board: number[][];
  score: number;
  level: number;
  lines: number;
  combo: number;
  holdPiece: string | null;
  nextPieces: string[];
  activePiece?: {
    type: string;
    x: number;
    y: number;
    rotation: number;
  } | null;
}

/**
 * Exact Firestore schema for `users/{uid}`.
 */
export interface UserProfile {
  username: string;
  highScore: number;
  bestLevel: number;
  totalLines: number;
  savedGameState: SavedGameState | null;
  settings: UserSettings;
  updatedAt: Timestamp | null;
}

/**
 * Public-facing entry in `leaderboard/{uid}` (keeps `users/{uid}` private).
 */
export interface LeaderboardEntry {
  uid: string;
  username: string;
  highScore: number;
  bestLevel: number;
  totalLines: number;
  updatedAt: Timestamp | null;
}

export interface GameResultInput {
  score: number;
  level: number;
  lines: number;
}
