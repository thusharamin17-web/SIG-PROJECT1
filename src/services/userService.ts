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

  // Best-effort sync to public leaderboard (non-blocking if rules aren't deployed yet)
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
  return snap.data() as UserProfile;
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
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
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
 * Saves or clears the in-progress Tetris game state snapshot.
 */
export async function saveGameState(
  uid: string,
  savedGameState: SavedGameState | null
): Promise<void> {
  await updateDoc(getUserDocRef(uid), {
    savedGameState,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Updates cumulative stats after a game ends and mirrors the best score to `leaderboard/{uid}`.
 * Enforces monotonic highScore, bestLevel, and totalLines to match Firestore security rules.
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

  await updateDoc(getUserDocRef(uid), {
    highScore: nextHighScore,
    bestLevel: nextBestLevel,
    totalLines: nextTotalLines,
    savedGameState: null,
    updatedAt: serverTimestamp(),
  });

  await setDoc(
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
