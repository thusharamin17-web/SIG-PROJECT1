---
name: git-github-workflow
description: Initializes a Git repository in D:/SIG PROJECT1, protects environment secrets with .gitignore, creates clean commits, and uploads the Tetris game source code to GitHub. Use when initializing git, creating commits, connecting a GitHub remote, or pushing code.
---

# Git Initialization & GitHub Upload Workflow

Safely version-control the Tetris project in `D:\SIG PROJECT1` and push it to GitHub without leaking `.env` files or build artifacts.

## Step 1: Verify `.gitignore`

Ensure `D:\SIG PROJECT1\.gitignore` includes at minimum:

```gitignore
node_modules/
dist/
dist-ssr/
.env
.env.local
.env.*.local
*.log
.DS_Store
Thumbs.db
.vscode/*
!.vscode/extensions.json
```

Keep `.env.example` committed with placeholder values only.

## Step 2: Initialize & Initial Commit (Windows PowerShell)

Run inside `D:\SIG PROJECT1`:

```powershell
git init
git branch -M main
git status
```

Inspect `git status` to confirm `.env.local` and `node_modules/` are **not** staged, then commit:

```powershell
git add .
git commit -m "feat: initial retro pokemon tetris game with firebase"
```

## Step 3: Create & Push to GitHub

### Option A: Using GitHub CLI (`gh`)

```powershell
gh auth status
gh repo create retro-pokemon-tetris --public --source=. --remote=origin --push
```

(Change `--public` to `--private` if preferred.)

### Option B: Manual GitHub Repo

1. Create a new empty repository on GitHub (do **not** initialize with README/license if pushing an existing commit).
2. Connect and push:

```powershell
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

## Ongoing Commit Convention

Use short conventional commits:
- `feat: add hold piece preview and srs wall kicks`
- `style: polish gba dialog borders and dmg theme toggle`
- `fix: prevent arrow keys from scrolling during gameplay`
- `chore: add vercel.json spa rewrite config`

## Pre-Push Safety Checklist

- [ ] `npm run build` succeeds with zero TypeScript or Vite errors.
- [ ] `git status` shows no `.env`, `.env.local`, `node_modules/`, or `dist/`.
- [ ] Remote URL matches the intended GitHub account and repo.
- [ ] Pushing to `main` succeeds and files appear on GitHub.
