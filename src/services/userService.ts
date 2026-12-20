import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  GameResultInput,
  LeaderboardEntry,
  SavedGameState,
  UserProfile,
  UserSettings,
} from '../types/user';

const USERS_COLLECTION = 'users';
const LEADERBOARD_COLLECTION = 'leaderboard';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  sound: true,
  volume: 0.7,
  vibration: true,
};

/**
 * Firestore-safe representation of SavedGameState.
 * Cloud Firestore forbids nested arrays (`number[][]`), so `board` is stored
 * as compact row strings (e.g. "0000123000" per row).
 */
interface FirestoreSavedGameState {
  boardRows: string[];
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

function encodeSavedGameState(
  state: SavedGameState | null
): FirestoreSavedGameState | null {
  if (!state) return null;
  return {
    boardRows: state.board.map((row) =>
      row.map((cell) => (cell >= 0 && cell <= 7 ? String(cell) : '0')).join('')
    ),
    score: Math.max(0, Math.floor(state.score || 0)),
    level: Math.max(1, Math.floor(state.level || 1)),
    lines: Math.max(0, Math.floor(state.lines || 0)),
    combo: typeof state.combo === 'number' ? Math.floor(state.combo) : -1,
    holdPiece: state.holdPiece ?? null,
    nextPieces: Array.isArray(state.nextPieces) ? state.nextPieces : [],
    activePiece: state.activePiece ? { ...state.activePiece } : null,
  };
}

function decodeSavedGameState(raw: unknown): SavedGameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<FirestoreSavedGameState> & {
    board?: unknown;
  };

  let board: number[][] = [];
  if (Array.isArray(obj.boardRows)) {
    board = obj.boardRows.map((rowStr) =>
      typeof rowStr === 'string'
        ? rowStr.split('').map((ch) => {
            const n = Number(ch);
            return n >= 0 && n <= 7 ? n : 0;
          })
        : []
    );
  } else if (Array.isArray(obj.board)) {
    board = obj.board.map((row) =>
      Array.isArray(row)
        ? row.map((v) => (typeof v === 'number' && v >= 0 && v <= 7 ? v : 0))
        : []
    );
  } else {
    return null;
  }

  return {
    board,
    score: typeof obj.score === 'number' ? obj.score : 0,
    level: typeof obj.level === 'number' ? obj.level : 1,
    lines: typeof obj.lines === 'number' ? obj.lines : 0,
    combo: typeof obj.combo === 'number' ? obj.combo : -1,
    holdPiece: typeof obj.holdPiece === 'string' ? obj.holdPiece : null,
    nextPieces: Array.isArray(obj.nextPieces)
      ? obj.nextPieces.filter((p): p is string => typeof p === 'string')
      : [],
    activePiece:
      obj.activePiece &&
      typeof obj.activePiece === 'object' &&
      typeof obj.activePiece.type === 'string' &&
      typeof obj.activePiece.x === 'number' &&
      typeof obj.activePiece.y === 'number' &&
      typeof obj.activePiece.rotation === 'number'
        ? {
            type: obj.activePiece.type,
            x: obj.activePiece.x,
            y: obj.activePiece.y,
            rotation: obj.activePiece.rotation,
          }
        : null,
  };
}

function hydrateUserProfile(raw: Record<string, unknown>): UserProfile {
  const settingsRaw = (raw.settings ?? {}) as Partial<UserSettings>;
  return {
    username: typeof raw.username === 'string' ? raw.username : 'Trainer',
    highScore: typeof raw.highScore === 'number' ? raw.highScore : 0,
    bestLevel: typeof raw.bestLevel === 'number' ? raw.bestLevel : 1,
    totalLines: typeof raw.totalLines === 'number' ? raw.totalLines : 0,
    savedGameState: decodeSavedGameState(raw.savedGameState),
    settings: {
      sound:
        typeof settingsRaw.sound === 'boolean'
          ? settingsRaw.sound
          : DEFAULT_USER_SETTINGS.sound,
      volume:
        typeof settingsRaw.volume === 'number' &&
        Number.isFinite(settingsRaw.volume)
          ? Math.min(1, Math.max(0, settingsRaw.volume))
          : DEFAULT_USER_SETTINGS.volume,
      vibration:
        typeof settingsRaw.vibration === 'boolean'
          ? settingsRaw.vibration
          : DEFAULT_USER_SETTINGS.vibration,
    },
    updatedAt: (raw.updatedAt as UserProfile['updatedAt']) ?? null,
  };
}

function requireDb() {
  if (!db) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env.local and add your VITE_FIREBASE_* keys.'
    );
  }
  return db;
}

export function getUserDocRef(uid: string) {
  return doc(requireDb(), USERS_COLLECTION, uid);
}

export function getLeaderboardDocRef(uid: string) {
  return doc(requireDb(), LEADERBOARD_COLLECTION, uid);
}

/**
 * Creates the initial `users/{uid}` document matching the required schema:
 * { username, highScore, bestLevel, totalLines, savedGameState, settings, updatedAt }
 * and seeds the user's public `leaderboard/{uid}` row.
 */
export async function createUserProfile(
  uid: string,
  username: string
): Promise<UserProfile> {
  const cleanName = username.trim().slice(0, 24);
  const initialData = {
    username: cleanName,
    highScore: 0,
    bestLevel: 1,
    totalLines: 0,
    savedGameState: null,
    settings: { ...DEFAULT_USER_SETTINGS },
    updatedAt: serverTimestamp(),
  };

  await setDoc(getUserDocRef(uid), initialData);

  // Best-effort seed to public leaderboard (non-blocking if rules aren't deployed yet)
  try {
    await setDoc(getLeaderboardDocRef(uid), {
      username: cleanName,
      highScore: 0,
      bestLevel: 1,
      totalLines: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[Firestore] Leaderboard seed skipped:', err);
  }

  return {
    username: cleanName,
    highScore: 0,
    bestLevel: 1,
    totalLines: 0,
    savedGameState: null,
    settings: { ...DEFAULT_USER_SETTINGS },
    updatedAt: null,
  };
}

/**
 * Fetches a single user profile document by `uid` (O(1) read).
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(getUserDocRef(uid));
  if (!snap.exists()) return null;
  return hydrateUserProfile(snap.data() as Record<string, unknown>);
}

/**
 * Subscribes only to the authenticated user's own document.
 * Lightweight single-doc listener — scales cleanly for 40+ concurrent users.
 */
export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    getUserDocRef(uid),
    (snap) => {
      onData(
        snap.exists()
          ? hydrateUserProfile(snap.data() as Record<string, unknown>)
          : null
      );
    },
    (error) => {
      onError?.(error);
    }
  );
}

/**
 * Updates trainer settings (`sound`, `volume`, `vibration`) with server timestamp.
 */
export async function updateUserSettings(
  uid: string,
  settings: UserSettings
): Promise<void> {
  const clampedVolume =
    typeof settings.volume === 'number' && Number.isFinite(settings.volume)
      ? Math.min(1, Math.max(0, Number(settings.volume.toFixed(2))))
      : DEFAULT_USER_SETTINGS.volume ?? 0.7;

  await updateDoc(getUserDocRef(uid), {
    settings: {
      sound: Boolean(settings.sound),
      volume: clampedVolume,
      vibration: Boolean(settings.vibration),
    },
    updatedAt: serverTimestamp(),
  });
}

/**
 * Saves or clears the in-progress Tetris game state snapshot using flat row strings
 * so Cloud Firestore accepts it without nested-array errors.
 */
export async function saveGameState(
  uid: string,
  savedGameState: SavedGameState | null
): Promise<void> {
  await updateDoc(getUserDocRef(uid), {
    savedGameState: encodeSavedGameState(savedGameState),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Atomically updates cumulative stats on `users/{uid}` and mirrors the best score
 * to `leaderboard/{uid}` using a Firestore writeBatch.
 */
export async function recordGameResult(
  uid: string,
  currentProfile: UserProfile,
  result: GameResultInput
): Promise<{ isNewHighScore: boolean; nextProfile: UserProfile }> {
  const safeScore = Math.max(0, Math.floor(result.score));
  const safeLevel = Math.max(1, Math.floor(result.level));
  const safeLines = Math.max(0, Math.floor(result.lines));

  const nextHighScore = Math.max(currentProfile.highScore, safeScore);
  const nextBestLevel = Math.max(currentProfile.bestLevel, safeLevel);
  const nextTotalLines = currentProfile.totalLines + safeLines;
  const isNewHighScore = safeScore > currentProfile.highScore;

  const batch = writeBatch(requireDb());
  batch.update(getUserDocRef(uid), {
    highScore: nextHighScore,
    bestLevel: nextBestLevel,
    totalLines: nextTotalLines,
    savedGameState: null,
    updatedAt: serverTimestamp(),
  });

  batch.set(
    getLeaderboardDocRef(uid),
    {
      username: currentProfile.username,
      highScore: nextHighScore,
      bestLevel: nextBestLevel,
      totalLines: nextTotalLines,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();

  return {
    isNewHighScore,
    nextProfile: {
      ...currentProfile,
      highScore: nextHighScore,
      bestLevel: nextBestLevel,
      totalLines: nextTotalLines,
      savedGameState: null,
    },
  };
}

/**
 * Fetches the top `max` players from the public `leaderboard` collection.
 * Uses a single bounded query (limit 10) for low read cost with 40+ concurrent users.
 */
export async function fetchTopLeaderboard(
  max = 10
): Promise<LeaderboardEntry[]> {
  const q = query(
    collection(requireDb(), LEADERBOARD_COLLECTION),
    orderBy('highScore', 'desc'),
    limit(max)
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) => {
    const data = docSnap.data() as Omit<LeaderboardEntry, 'uid'>;
    return {
      uid: docSnap.id,
      username: data.username ?? 'Trainer',
      highScore: typeof data.highScore === 'number' ? data.highScore : 0,
      bestLevel: typeof data.bestLevel === 'number' ? data.bestLevel : 1,
      totalLines: typeof data.totalLines === 'number' ? data.totalLines : 0,
      updatedAt: data.updatedAt ?? null,
    };
  });
}
