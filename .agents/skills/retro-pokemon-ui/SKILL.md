---
name: retro-pokemon-ui
description: Designs and implements Pokémon-style retro Game Boy and GBA UI/UX for the Tetris game, including pixel typography, RPG dialog boxes, double-line pixel borders, HP/EXP stat bars, blinking cursors, retro color palettes, and responsive battle-screen layouts. Use when styling screens, building React UI components, designing the Tetris HUD, auth pages, menus, or leaderboard.
---

# Retro Pokémon-Style UI/UX Design

Create an authentic, nostalgic Game Boy / GBA-era Pokémon RPG look and feel across every screen — from Title, Login, and Sign Up to the main Tetris arena and Hall of Fame leaderboard.

## Core Aesthetic Principles

- **Crisp pixel presentation**: No soft gradients, no glassmorphism, no modern SaaS shadows. Use hard-edged pixel borders, flat solid fills, and `image-rendering: pixelated`.
- **Original Pokémon-inspired charm (no copyrighted sprites)**: Use original pixel-art UI motifs (block-ball icons, trainer badges, star emblems, sparkle particles, geometric grid backgrounds) instead of copyrighted character assets.
- **Tactile retro feedback**: Every button press feels like a handheld console D-pad click (`transform: translate(2px, 2px)` removing the hard drop shadow).
- **Clear hierarchy**: Dark ink on warm cream dialog boxes gives instant readability during fast Tetris gameplay.

## Typography

Load `Press Start 2P` from Google Fonts in `index.html` with a crisp monospace fallback:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap"
  rel="stylesheet"
/>
```

Rules:
- Base font size: `12px–14px` for body text, `18px–28px` for titles, `10px` minimum for captions/labels.
- Line height: `1.6` to `1.8` (pixel fonts feel cramped below `1.5`).
- Set `font-smooth: never; -webkit-font-smoothing: none;` on retro headings.

## Color Palettes (`src/styles/palette.css`)

Provide **GBA Retro Color** as the default theme and an optional **Classic Game Boy (DMG)** toggle stored in `localStorage`:

```css
/* Default: GBA FireRed / Emerald inspired retro palette */
:root,
[data-theme="gba"] {
  --bg-page: #1b2838;
  --bg-grid: #0f1722;
  --bg-panel: #f8f0d8;       /* Warm RPG cream dialog fill */
  --bg-panel-alt: #e8dcb8;
  --border-outer: #202028;   /* Crisp charcoal outline */
  --border-inner: #d8a038;   /* Classic gold inner trim */
  --ink: #202028;
  --ink-muted: #585868;
  --accent-red: #e03c28;     /* Primary Poké-red action */
  --accent-blue: #3868d8;    /* Secondary action / link */
  --accent-green: #48b848;   /* HP / EXP healthy bar */
  --accent-yellow: #f8d030;  /* Highlights / stars / Tetris! */
  --shadow-hard: 4px 4px 0px #0d1117;
}

/* Optional toggle: Classic 4-shade Game Boy green */
[data-theme="dmg"] {
  --bg-page: #0f380f;
  --bg-grid: #0f380f;
  --bg-panel: #9bbc0f;
  --bg-panel-alt: #8bac0f;
  --border-outer: #0f380f;
  --border-inner: #306230;
  --ink: #0f380f;
  --ink-muted: #306230;
  --accent-red: #306230;
  --accent-blue: #0f380f;
  --accent-green: #306230;
  --accent-yellow: #9bbc0f;
  --shadow-hard: 4px 4px 0px #071e07;
}
```

### Tetromino Piece Colors

Use vibrant, high-contrast GBA-era colors with a 2-pixel bright top/left bevel and dark bottom/right shadow inside each tile:
- **I** (Cyan): `#38c8e8` (Water)
- **O** (Yellow): `#f8d030` (Electric)
- **T** (Purple): `#a050d0` (Ghost/Psychic)
- **S** (Green): `#48b848` (Grass)
- **Z** (Red): `#e03c28` (Fire)
- **J** (Blue): `#3868d8` (Ice/Water)
- **L** (Orange): `#f08030` (Fighting/Fire)
- **Ghost piece**: Dashed pixel outline at 40% opacity (never obscures falling piece).

## Reusable Pixel UI Patterns (`src/styles/pixel-ui.css`)

- **RPG Dialog Box**: Double-bordered cream box (`border: 4px solid var(--border-outer)` + `box-shadow: inset 0 0 0 3px var(--border-inner), var(--shadow-hard)`).
- **Cursor Indicator**: Show `▶` before the focused/hovered menu option; hide cleanly on inactive items to prevent layout shift (`visibility: hidden`).
- **Blinking Prompt Arrow**: Animate a small `▼` triangle at bottom-right of dialog boxes with `steps(2, end)` blinking (`1s infinite`).
- **HP / EXP Level Progress Bar**: Segmented rectangular bar showing lines remaining until the next level (green ≥ 50%, yellow 20–49%, red < 20% or danger stack height).
- **Optional CRT Scanlines**: Toggleable `pointer-events: none` repeating linear gradient overlay (`rgba(0,0,0,0.12)` every 3px) so users can enjoy pure retro feel or crisp flat pixels.

## Screen-by-Screen UX Guide

1. **Title Screen (`/`)**:
   - Centered chunky pixel logo (`POKE-BLOCKS` / custom game title) with subtle floating pixel stars.
   - RPG dialog menu box with `▶` cursor options:
     - `PLAY` (starts game if logged in, or prompts/allows guest play)
     - `TRAINER LOGIN`
     - `NEW TRAINER` (Sign Up)
     - `HALL OF FAME` (Leaderboard)
   - Bottom status strip showing theme toggle (`GBA / DMG`) and SFX toggle (`ON / OFF`).

2. **Login (`/login`) & Sign Up (`/signup`) Pages**:
   - Styled like a **Trainer Registration Card / Lab Terminal** dialog box.
   - Clear uppercase pixel labels above flat cream-to-white bordered inputs with dark focus ring.
   - Friendly RPG-style error messages inside a red-accented dialog strip (e.g., `"Invalid Trainer credentials!"`, `"Email is already registered!"`).
   - Primary red `START` / `REGISTER` pixel button + secondary link to switch between Login and Sign Up.

3. **Main Game Screen (`/play`)**:
   - **Desktop 3-column battle layout**:
     - Left column: `HOLD` box + compact controls legend (`← →`, `↑ / Z / X`, `↓`, `SPACE`, `C`, `P`).
     - Center column: Framed 10x20 Tetris canvas inside a heavy RPG border (flashes briefly on Tetris / level up).
     - Right column: `NEXT` queue (3–5 pieces), `SCORE`, `HIGH SCORE`, `LEVEL` with EXP bar, `LINES`, and `COMBO` badge.
   - **Top compact Trainer bar**: Trainer name, personal best, sound toggle, pause button, and logout/home link.
   - **Pause Overlay**: Classic RPG menu box (`RESUME`, `RESTART`, `SETTINGS`, `QUIT`).
   - **Game Over Overlay**: Shows final Score, Level, Lines, `"NEW RECORD!"` gold badge if beaten, `PLAY AGAIN`, and `HALL OF FAME` buttons.

4. **Hall of Fame Leaderboard (`/leaderboard`)**:
   - Styled like the Pokémon League Hall of Fame table inside a large cream dialog box.
   - Columns: `RANK`, `TRAINER`, `SCORE`, `LVL`, `LINES`.
   - Highlight the current logged-in player's row with `--accent-yellow` tint and award pixel crown/medal colors for Top 3.

5. **Mobile / Touch Controls**:
   - Show an unobtrusive retro handheld controller below the board on narrow screens (`max-width: 768px`):
     - Left side: D-pad (`←`, `↓`, `→`)
     - Right side: Round A/B-style buttons (`ROT`, `DROP`, `HOLD`)
   - Ensure `touch-action: manipulation` on buttons to prevent double-tap zoom.

## UI Checklist

- [ ] `Press Start 2P` loads cleanly with readable line-height and contrast.
- [ ] Both `GBA` and `DMG` themes work via a single `data-theme` attribute.
- [ ] All buttons have visible `:hover`, `:focus-visible`, and `:active` pixel press states.
- [ ] No scrolling required to play the main game on standard 1280×720+ desktops.
- [ ] Dialog boxes, menus, auth forms, and leaderboard share one cohesive visual language.
