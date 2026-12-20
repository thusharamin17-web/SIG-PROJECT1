---
name: tetris-game-engine
description: Implements the core Tetris game engine, 7-bag randomizer, SRS rotation with wall kicks, ghost piece, hold queue, scoring and level progression, HTML5 canvas pixel renderer, and Web Audio API 8-bit chiptune sound effects. Use when building or debugging game mechanics, controls, physics, rendering, or retro audio.
---

# Tetris Game Engine & Chiptune Audio

Keep the game engine pure TypeScript inside `src/game/` with zero React dependencies so gameplay stays crisp, testable, and locked at a smooth framerate.

## Board & Rules Specification

- **Dimensions**: `10` columns × `20` visible rows (`+ 2` hidden spawn buffer rows above row `0`, total `22` rows).
- **7-Bag Randomizer**: Shuffle `[I, O, T, S, Z, J, L]` using Fisher-Yates whenever the queue runs low; guarantee at least `5` preview pieces.
- **Rotation (SRS)**: Implement Super Rotation System clockwise (`↑` / `X`), counter-clockwise (`Z`), and standard wall-kick offset tables (`JLSTZ` table and `I` piece table). `O` does not rotate.
- **Ghost Piece**: Project the active piece straight down to the lowest valid row and render as a subtle pixel outline.
- **Hold Piece (`C` / `Shift`)**: Swap active piece with hold slot; allow only **one** hold per piece lock.
- **Lock Delay**: `500ms` ground grace period before locking, with up to `15` move/rotation resets per piece to prevent infinite stalling.
- **Top-Out / Game Over**: Trigger when a newly spawned piece immediately overlaps a locked block in the playfield.

## Controls & Input Feel

| Action | Keys |
|---|---|
| Move Left / Right | `ArrowLeft` / `ArrowRight` (or `A` / `D`) |
| Soft Drop | `ArrowDown` (or `S`) |
| Hard Drop | `Space` |
| Rotate CW | `ArrowUp` / `X` |
| Rotate CCW | `Z` |
| Hold Piece | `C` / `Shift` |
| Pause / Resume | `P` / `Escape` |

- Implement **DAS (Delayed Auto Shift)**: `~167ms` initial delay before repeating horizontal movement.
- Implement **ARR (Auto Repeat Rate)**: `~33ms` repeat interval while holding Left/Right.
- Call `event.preventDefault()` on Arrow keys and Space during active play so the page never scrolls.

## Scoring & Level Curve

| Event | Base Points (× `level`) |
|---|---|
| Single (1 line) | `100` |
| Double (2 lines) | `300` |
| Triple (3 lines) | `500` |
| Tetris (4 lines) | `800` |
| Soft Drop | `+1` per row |
| Hard Drop | `+2` per row |
| Combo | `+50 × comboCount × level` |
| Back-to-Back Tetris | `1.5×` base line-clear score |

- **Level up**: Every `10` cleared lines (`level = Math.floor(totalLines / 10) + 1`).
- **Gravity formula** (seconds per row, clamped):
  `interval = Math.max(0.05, Math.pow(0.8 - (level - 1) * 0.007, level - 1))`

## Game State Machine

```ts
export type GamePhase = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAMEOVER';

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  level: number;
  lines: number;
  combo: number;
  holdPiece: PieceType | null;
  nextPieces: PieceType[];
  danger: boolean; // True when any locked block reaches top 4 visible rows
  lastEvent: 'SINGLE' | 'DOUBLE' | 'TRIPLE' | 'TETRIS' | 'LEVEL_UP' | null;
}
```

Emit `onHudChange(snapshot)` only when a value changes — never on every animation frame.

## Canvas Pixel Renderer (`src/game/renderer.ts`)

- Scale the `<canvas>` using `window.devicePixelRatio` so grid lines and tiles stay razor sharp on HiDPI displays.
- Draw faint checkerboard or dot grid lines on the empty board for effortless column alignment.
- Render each tetromino tile with a crisp **Game Boy / GBA bevel**:
  1. Solid fill color
  2. `2px` bright highlight along top and left edges
  3. `2px` dark shade along bottom and right edges
  4. `1px` outer border matching `--border-outer`
- Add brief juice effects:
  - Line-clear flash (`120–180ms` white/cream blink before rows collapse)
  - Subtle `2–4px` board shake on Hard Drop or Tetris
  - Danger indicator when `danger === true` (subtle pulsing border alert)

## Web Audio 8-Bit Chiptune Synthesizer (`src/game/audio.ts`)

Synthesize lightweight retro SFX using Web Audio API oscillators (square/triangle waves, zero external MP3 dependencies):
- **Move**: short square blip (`~220Hz`, `35ms`)
- **Rotate**: rising chirp (`~330Hz → 440Hz`, `50ms`)
- **Soft/Hard Drop**: punchy triangle thud (`~150Hz → 65Hz`, `80ms`)
- **Line Clear**: bright arpeggio chime
- **Tetris (4 lines)**: classic 4-note victorious Pokémon-style fanfare
- **Level Up**: ascending major chord jingle
- **Game Over**: descending chromatic retro tones

Rules:
- Initialize/resume `AudioContext` only after the first user gesture (browser autoplay policy).
- Persist `muted` preference in `localStorage` and expose a quick toggle in the HUD.

## Engine Verification Checklist

- [ ] Piece cannot clip through left wall, right wall, floor, or locked tiles.
- [ ] All 4 rotations and wall kicks work near both walls and floor.
- [ ] Clearing 1, 2, 3, and 4 lines simultaneously removes exact rows and shifts upper rows down cleanly.
- [ ] Hold swap works once per piece lock and resets after lock.
- [ ] Pause completely freezes gravity, lock delay, and input timers.
- [ ] Restart resets board, bag, hold, score, level, lines, and combo cleanly.
