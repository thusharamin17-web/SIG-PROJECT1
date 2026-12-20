---
name: firebase-auth-firestore
description: Connects the Tetris game to Firebase Authentication and Cloud Firestore for Trainer account creation, login, persistent sessions, personal high scores, and the global Hall of Fame leaderboard. Use when implementing signup/login pages, Firebase config, AuthContext, score saving, leaderboard queries, or Firestore security rules.
---

# Firebase Authentication & Cloud Firestore Integration

Use the Firebase modular JS SDK (`firebase` v10+) with Vite environment variables so credentials stay out of Git.

## Environment Configuration

Create `.env.example` (committed) and `.env.local` (git-ignored):

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

Initialize once in `src/lib/firebase.ts`:

```ts
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
```

## Authentication Flows (`src/contexts/AuthContext.tsx`)

Provide via React Context:
- `user`: current Firebase `User | null`
- `profile`: Firestore Trainer profile (`trainerName`, `highScore`, `bestLevel`, `totalLines`, `gamesPlayed`)
- `loading`: `boolean` while `onAuthStateChanged` resolves
- `signUp(email, password, trainerName)`:
  1. `createUserWithEmailAndPassword(auth, email, password)`
  2. `updateProfile(user, { displayName: trainerName })`
  3. Create initial `users/{uid}` document with `highScore: 0`, `bestLevel: 1`, `totalLines: 0`, `gamesPlayed: 0`, `createdAt: serverTimestamp()`
- `logIn(email, password)`: `signInWithEmailAndPassword`
- `logInWithGoogle()` (optional): `GoogleAuthProvider` + `signInWithPopup` (auto-create `users/{uid}` if first sign-in)
- `resetPassword(email)`: `sendPasswordResetEmail`
- `logOut()`: `signOut(auth)`

### Friendly Retro Error Mapping

Map Firebase error codes to short, user-friendly RPG dialog messages:
- `auth/invalid-credential` → `"Invalid email or password!"`
- `auth/email-already-in-use` → `"That Trainer email is already registered!"`
- `auth/weak-password` → `"Password must be at least 6 characters!"`
- `auth/invalid-email` → `"Please enter a valid email address!"`
- `auth/too-many-requests` → `"Too many tries! Wait a moment and retry."`

## Firestore Data Model

### Collection: `users/{uid}`

```ts
export interface TrainerProfile {
  uid: string;
  trainerName: string;
  highScore: number;
  bestLevel: number;
  totalLines: number;
  gamesPlayed: number;
  theme?: 'gba' | 'dmg';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### Collection: `scores/{scoreId}`

```ts
export interface ScoreEntry {
  uid: string;
  trainerName: string;
  score: number;
  level: number;
  lines: number;
  createdAt: Timestamp;
}
```

## Score Service (`src/services/scoreService.ts`)

- **`submitGameScore(user, stats)`**:
  - Save new record in `scores` collection (skip if `score <= 0`).
  - Update `users/{uid}` atomically: increment `gamesPlayed` and `totalLines`, update `highScore` and `bestLevel` only if beaten.
  - Return `{ isNewRecord: boolean }`.
- **`fetchTopScores(max = 20)`**:
  - `query(collection(db, 'scores'), orderBy('score', 'desc'), limit(max))`
  - Used by `/leaderboard` Hall of Fame page.

## Firestore Security Rules Baseline

Keep rules strict (when authoring or modifying `firestore.rules` directly, use the `firestore-rules-author` subagent):

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read: if request.auth != null;
      allow create, update: if request.auth != null && request.auth.uid == uid;
      allow delete: if false;
    }

    match /scores/{scoreId} {
      allow read: if true;
      allow create: if request.auth != null
                    && request.resource.data.uid == request.auth.uid
                    && request.resource.data.score is int
                    && request.resource.data.score > 0
                    && request.resource.data.level is int
                    && request.resource.data.lines is int;
      allow update, delete: if false;
    }
  }
}
```

## Firebase Console Setup Checklist

- [ ] Enable **Email/Password** (and optionally **Google**) in Firebase Console → Authentication → Sign-in method.
- [ ] Create **Cloud Firestore** database (Production mode) and publish security rules.
- [ ] Add `localhost` (auto-added) and your Vercel production domain under Authentication → Settings → Authorized domains.
- [ ] Verify Sign Up creates both an Auth user and `users/{uid}` doc.
- [ ] Verify finishing a game records the score and appears in Hall of Fame after refresh.
