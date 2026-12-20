---
name: vercel-deployment
description: Configures, deploys, and verifies the Vite React Tetris game on Vercel with SPA routing rewrites, Firebase environment variables, automatic GitHub deployments, and authorized domain setup. Use when preparing vercel.json, setting Vercel environment variables, deploying to production, or troubleshooting live deployment issues.
---

# Vercel Hosting & Production Deployment

Deploy the retro Pokémon Tetris SPA from GitHub to Vercel with working client-side routes and live Firebase authentication.

## Step 1: Add `vercel.json` for SPA Routing

Place `vercel.json` in `D:\SIG PROJECT1\vercel.json` so refreshing routes like `/login`, `/signup`, `/play`, or `/leaderboard` never returns a 404:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Commit and push this file to GitHub before deploying.

## Step 2: Deploy to Vercel

### Option A: GitHub Integration (Recommended for auto-deploys)

1. Go to Vercel Dashboard → **Add New…** → **Project**.
2. Import your GitHub repository.
3. Confirm settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variables** (Production, Preview, Development):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
5. Click **Deploy**.

### Option B: Vercel CLI

```powershell
npm i -g vercel
vercel login
vercel
vercel --prod
```

When deploying via CLI, add the `VITE_FIREBASE_*` variables in the Vercel dashboard (or with `vercel env add`) before running `vercel --prod`.

## Step 3: Authorize Vercel Domain in Firebase

After Vercel assigns your live URL (e.g., `your-game.vercel.app`):

1. Open **Firebase Console** → **Authentication** → **Settings** → **Authorized domains**.
2. Click **Add domain** and enter your Vercel hostname (without `https://`).
3. Required for Google Sign-In popups and clean auth redirects.

## Troubleshooting Common Issues

- **404 on page refresh (`/play`, `/login`)**: Missing `vercel.json` rewrite rule.
- **Blank white screen on live site**: Missing `VITE_FIREBASE_*` environment variables (check Browser DevTools console; redeploy after adding env vars because Vite bakes them in at build time).
- **Firebase `auth/unauthorized-domain`**: Add the exact Vercel URL under Firebase Authorized domains.
- **Build fails on TypeScript**: Run `npm run build` locally to catch and fix strict TS errors before pushing.

## Post-Deploy Verification Checklist

- [ ] Title screen loads with `Press Start 2P` pixel font and crisp borders.
- [ ] Refreshing `/login`, `/signup`, `/play`, and `/leaderboard` loads properly (no 404).
- [ ] Creating a new Trainer account, logging out, and logging back in works on production.
- [ ] Playing a game and saving a score updates the live Hall of Fame leaderboard.
- [ ] Mobile layout and touch controls fit cleanly without horizontal overflow.
- [ ] Audio plays after first user tap/click and mute toggle persists on reload.
