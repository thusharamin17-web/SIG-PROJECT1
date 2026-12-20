---
name: retro-tetris-project-setup
description: Scaffolds and coordinates the full-fledged retro Pokémon-style Tetris web game inside D:/SIG PROJECT1 using Vite, React, TypeScript, and Firebase. Use when starting the Tetris project, checking folder structure, planning development phases, or coordinating between UI, engine, Firebase, GitHub, and Vercel skills.
---

# Retro Pokémon Tetris — Project Setup & Master Plan

## Target Location & Tech Stack

- **Project root**: `D:/SIG PROJECT1`
- **Frontend**: Vite + React + TypeScript (modular CSS with pixel-art styling)
- **Game rendering**: HTML5 `<canvas>` for the 10x20 Tetris board, React for HUD, menus, auth pages, and leaderboard
- **Audio**: Web Audio API synthesized 8-bit chiptune SFX and optional background music loop
- **Backend**: Firebase Authentication + Cloud Firestore (via `firebase` modular SDK)
- **Version control**: Git + GitHub
- **Hosting**: Vercel (connected to GitHub with SPA rewrites)

## Recommended Directory Structure

```text
D:/SIG PROJECT1/
├── index.html                  # Loads Press Start 2P font + title
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vercel.json                 # SPA rewrite rules for Vercel
├── .env.example                # Safe placeholder VITE_FIREBASE_* keys
├── .gitignore                  # Ignores node_modules, dist, .env*
└── src/
    ├── main.tsx
    ├── App.tsx                 # Route shell: /, /login, /signup, /play, /leaderboard
    ├── styles/
    │   ├── palette.css         # Retro Pokémon color tokens (GBA & Game Boy themes)
    │   ├── pixel-ui.css        # Dialog boxes, borders, pixel buttons, scanlines
    │   └── global.css
    ├── lib/
    │   └── firebase.ts         # Firebase init, auth, and db exports
    ├── contexts/
    │   └── AuthContext.tsx     # onAuthStateChanged provider + helpers
    ├── game/
    │   ├── types.ts            # Board, piece, state, and score types
    │   ├── constants.ts        # Tetromino matrices, SRS kicks, scoring table
    │   ├── engine.ts           # Pure headless Tetris logic + game loop
    │   ├── renderer.ts         # Pixel-art Canvas renderer for board & pieces
    │   └── audio.ts            # Web Audio 8-bit chiptune synthesizer
    ├── components/
    │   ├── DialogBox.tsx       # Classic RPG bordered container
    │   ├── PixelButton.tsx     # Retro press-down button with ▶ cursor
    │   ├── StatBar.tsx         # HP/EXP-style level progress bar
    │   ├── NextQueue.tsx       # Upcoming tetromino previews
    │   ├── HoldBox.tsx         # Held tetromino preview
    │   └── Navbar.tsx          # Compact Trainer header (avatar, name, logout)
    ├── pages/
    │   ├── TitlePage.tsx       # Start screen (PLAY / LOGIN / SIGN UP / HALL OF FAME)
    │   ├── LoginPage.tsx       # Trainer login form
    │   ├── SignupPage.tsx      # Trainer registration form
    │   ├── GamePage.tsx        # Active Tetris battle screen + pause/game-over overlays
    │   └── LeaderboardPage.tsx # Hall of Fame global top scores
    └── services/
        └── scoreService.ts     # Firestore read/write for trainer profile & scores
```

## Development Workflow Checklist

Track progress across the companion skills in order:

```text
Project Progress:
- [ ] Phase 1: Scaffold Vite + React + TypeScript inside D:/SIG PROJECT1
- [ ] Phase 2: Build retro Pokémon CSS theme & reusable UI (retro-pokemon-ui)
- [ ] Phase 3: Implement core Tetris engine, canvas renderer, and audio (tetris-game-engine)
- [ ] Phase 4: Add Sign Up, Login, AuthContext, and Firestore leaderboard (firebase-auth-firestore)
- [ ] Phase 5: Initialize Git, commit safely, and push to GitHub (git-github-workflow)
- [ ] Phase 6: Configure Vercel env vars, deploy, and authorize domain in Firebase (vercel-deployment)
```

## Scaffolding Commands (Windows PowerShell)

Run inside `D:\SIG PROJECT1`:

```powershell
npm create vite@latest . -- --template react-ts
npm install
npm install react-router-dom firebase
```

## Key Conventions

- Keep `src/game/engine.ts` completely decoupled from React state so the 60fps loop never triggers unnecessary React re-renders.
- Push throttled HUD snapshots (score, level, lines, combo, next, hold, phase) to React only when values change.
- Never commit `.env` or `.env.local`; keep only `.env.example` in Git.
- Always test `npm run build` locally before pushing to GitHub or deploying to Vercel.
