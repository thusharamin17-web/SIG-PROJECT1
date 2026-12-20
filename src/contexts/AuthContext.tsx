import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  isFirebaseConfigured,
  missingFirebaseKeys,
} from '../lib/firebase';
import {
  createUserProfile,
  getUserProfile,
  recordGameResult,
  saveGameState,
  subscribeToUserProfile,
  updateUserSettings,
} from '../services/userService';
import type {
  GameResultInput,
  SavedGameState,
  UserProfile,
  UserSettings,
} from '../types/user';

/**
 * Maps Firebase Auth error codes to crisp, Pokémon-styled user messages.
 */
export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid Trainer email or password!';
    case 'auth/email-already-in-use':
      return 'That email is already registered!';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters!';
    case 'auth/invalid-email':
      return 'Please enter a valid email address!';
    case 'auth/too-many-requests':
      return 'Too many tries! Wait a moment and retry.';
    case 'auth/network-request-failed':
      return 'Network error! Check your connection.';
    case 'auth/operation-not-allowed':
      return 'Enable Email/Password in Firebase Console!';
    case 'permission-denied':
      return 'Firestore permission denied! Check security rules.';
    default:
      if (error instanceof Error && error.message) {
        return error.message;
      }
      return 'Something went wrong. Please try again!';
  }
}

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  missingKeys: readonly string[];
  error: string | null;
  clearError: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  logOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateSettings: (settings: UserSettings) => Promise<void>;
  persistGameState: (state: SavedGameState | null) => Promise<void>;
  clearSavedGame: () => Promise<void>;
  submitGameResult: (
    result: GameResultInput
  ) => Promise<{ isNewHighScore: boolean } | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  // Listen to Firebase Auth state (auto-restores session via browserLocalPersistence)
  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (nextUser) => {
      unsubscribeProfile?.();
      unsubscribeProfile = null;
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const existing = await getUserProfile(nextUser.uid);
        if (!existing) {
          const fallbackName =
            nextUser.displayName?.trim() ||
            nextUser.email?.split('@')[0]?.slice(0, 24) ||
            'Trainer';
          const created = await createUserProfile(nextUser.uid, fallbackName);
          setProfile(created);
        }

        unsubscribeProfile = subscribeToUserProfile(
          nextUser.uid,
          (docData) => {
            setProfile(docData);
            setLoading(false);
          },
          (err) => {
            setError(mapAuthErrorMessage(err));
            setLoading(false);
          }
        );
      } catch (err) {
        setError(mapAuthErrorMessage(err));
        setLoading(false);
      }
    });

    return () => {
      unsubscribeProfile?.();
      unsubscribeAuth();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!auth) {
      const msg = 'Firebase is not configured yet. Add .env.local keys first.';
      setError(msg);
      throw new Error(msg);
    }

    setError(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const message = mapAuthErrorMessage(err);
      setError(message);
      throw new Error(message);
    }
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, username: string) => {
      if (!auth) {
        const msg = 'Firebase is not configured yet. Add .env.local keys first.';
        setError(msg);
        throw new Error(msg);
      }

      const cleanName = username.trim();
      if (cleanName.length < 2 || cleanName.length > 24) {
        const msg = 'Trainer name must be 2 to 24 characters!';
        setError(msg);
        throw new Error(msg);
      }

      setError(null);
      try {
        await setPersistence(auth, browserLocalPersistence);
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(credential.user, { displayName: cleanName });
        const initialProfile = await createUserProfile(
          credential.user.uid,
          cleanName
        );
        setProfile(initialProfile);
      } catch (err) {
        const message = mapAuthErrorMessage(err);
        setError(message);
        throw new Error(message);
      }
    },
    []
  );

  const logOut = useCallback(async () => {
    if (!auth) return;
    setError(null);
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!auth) {
      const msg = 'Firebase is not configured yet. Add .env.local keys first.';
      setError(msg);
      throw new Error(msg);
    }

    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const message = mapAuthErrorMessage(err);
      setError(message);
      throw new Error(message);
    }
  }, []);

  const updateSettings = useCallback(
    async (settings: UserSettings) => {
      if (!user) return;
      setError(null);
      setProfile((prev) => (prev ? { ...prev, settings } : prev));
      try {
        await updateUserSettings(user.uid, settings);
      } catch (err) {
        setError(mapAuthErrorMessage(err));
      }
    },
    [user]
  );

  const persistGameState = useCallback(
    async (state: SavedGameState | null) => {
      if (!user) return;
      setError(null);
      setProfile((prev) => (prev ? { ...prev, savedGameState: state } : prev));
      try {
        await saveGameState(user.uid, state);
      } catch (err) {
        setError(mapAuthErrorMessage(err));
      }
    },
    [user]
  );

  const clearSavedGame = useCallback(async () => {
    if (!user) return;
    setError(null);
    setProfile((prev) => (prev ? { ...prev, savedGameState: null } : prev));
    try {
      await saveGameState(user.uid, null);
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    }
  }, [user]);

  const submitGameResult = useCallback(
    async (result: GameResultInput) => {
      if (!user || !profile) return null;
      setError(null);
      try {
        const { isNewHighScore, nextProfile } = await recordGameResult(
          user.uid,
          profile,
          result
        );
        setProfile(nextProfile);
        return { isNewHighScore };
      } catch (err) {
        setError(mapAuthErrorMessage(err));
        return null;
      }
    },
    [user, profile]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      isConfigured: isFirebaseConfigured,
      missingKeys: missingFirebaseKeys,
      error,
      clearError,
      signIn,
      signUp,
      logOut,
      resetPassword,
      updateSettings,
      persistGameState,
      clearSavedGame,
      submitGameResult,
    }),
    [
      user,
      profile,
      loading,
      error,
      clearError,
      signIn,
      signUp,
      logOut,
      resetPassword,
      updateSettings,
      persistGameState,
      clearSavedGame,
      submitGameResult,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
