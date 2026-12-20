import {
  BUFFER_ROWS,
  COLS,
  ID_TO_PIECE,
  PIECE_COLORS_DMG,
  PIECE_COLORS_GBA,
  PIECE_SHAPES,
  VISIBLE_ROWS,
} from './constants';
import type { TetrisEngine } from './engine';
import type { PieceType } from './types';

export type RenderTheme = 'gba' | 'dmg';

function getPalette(theme: RenderTheme) {
  return theme === 'dmg' ? PIECE_COLORS_DMG : PIECE_COLORS_GBA;
}

/**
 * Draws a single beveled retro pixel tile on a 2D canvas context.
 */
function drawTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  type: PieceType,
  theme: RenderTheme,
  alpha = 1
): void {
  const color = getPalette(theme)[type];
  const bevel = Math.max(2, Math.floor(size * 0.14));

  ctx.save();
  ctx.globalAlpha = alpha;

  // Base fill
  ctx.fillStyle = color.fill;
  ctx.fillRect(x, y, size, size);

  // Top & Left bright highlight
  ctx.fillStyle = color.light;
  ctx.fillRect(x, y, size, bevel);
  ctx.fillRect(x, y, bevel, size);

  // Bottom & Right dark shade
  ctx.fillStyle = color.dark;
  ctx.fillRect(x, y + size - bevel, size, bevel);
  ctx.fillRect(x + size - bevel, y, bevel, size);

  // Subtle inner pixel sparkle dot (Pokémon handheld block feel)
  ctx.fillStyle = color.light;
  ctx.fillRect(x + bevel + 1, y + bevel + 1, Math.max(2, Math.floor(bevel * 0.9)), Math.max(2, Math.floor(bevel * 0.9)));

  // Crisp outer pixel border
  ctx.strokeStyle = theme === 'dmg' ? '#071e07' : '#060913';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

  ctx.restore();
}

/**
 * Draws the ghost landing preview as a clean dashed pixel outline.
 */
function drawGhostTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  type: PieceType,
  theme: RenderTheme
): void {
  const color = getPalette(theme)[type];
  ctx.save();
  ctx.globalAlpha = theme === 'dmg' ? 0.5 : 0.45;
  ctx.strokeStyle = color.light;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
  ctx.restore();
}

/**
 * Renders the full 10x20 visible playfield onto the main game canvas.
 */
export function renderBoard(
  canvas: HTMLCanvasElement,
  engine: TetrisEngine,
  theme: RenderTheme,
  flashTick: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(200, Math.round(rect.width));
  const height = Math.max(400, Math.round(rect.height));

  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cellW = width / COLS;
  const cellH = height / VISIBLE_ROWS;
  const cellSize = Math.min(cellW, cellH);
  const offsetX = (width - cellSize * COLS) / 2;
  const offsetY = (height - cellSize * VISIBLE_ROWS) / 2;

  // Background fill
  ctx.fillStyle = theme === 'dmg' ? '#9bbc0f' : '#0b1020';
  ctx.fillRect(0, 0, width, height);

  // Subtle alternating grid background for effortless alignment
  for (let r = 0; r < VISIBLE_ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const px = offsetX + c * cellSize;
      const py = offsetY + r * cellSize;
      if ((r + c) % 2 === 0) {
        ctx.fillStyle =
          theme === 'dmg'
            ? 'rgba(15, 56, 15, 0.05)'
            : 'rgba(255, 255, 255, 0.025)';
        ctx.fillRect(px, py, cellSize, cellSize);
      }
      ctx.fillStyle =
        theme === 'dmg'
          ? 'rgba(15, 56, 15, 0.16)'
          : 'rgba(158, 176, 216, 0.14)';
      ctx.fillRect(px + cellSize / 2 - 1, py + cellSize / 2 - 1, 2, 2);
    }
  }

  // Danger zone top divider line (top 4 visible rows)
  ctx.save();
  ctx.strokeStyle =
    theme === 'dmg' ? 'rgba(15, 56, 15, 0.25)' : 'rgba(229, 66, 47, 0.3)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  const dangerY = offsetY + 4 * cellSize;
  ctx.beginPath();
  ctx.moveTo(offsetX, dangerY);
  ctx.lineTo(offsetX + COLS * cellSize, dangerY);
  ctx.stroke();
  ctx.restore();

  // Locked blocks
  const clearingSet = new Set(engine.clearingRows);
  for (let r = BUFFER_ROWS; r < BUFFER_ROWS + VISIBLE_ROWS; r++) {
    const visibleRow = r - BUFFER_ROWS;
    const isClearing = clearingSet.has(r);

    for (let c = 0; c < COLS; c++) {
      const cellId = engine.board[r][c];
      if (!cellId) continue;

      const px = offsetX + c * cellSize;
      const py = offsetY + visibleRow * cellSize;

      if (isClearing) {
        ctx.fillStyle =
          Math.floor(flashTick / 2) % 2 === 0
            ? theme === 'dmg'
              ? '#0f380f'
              : '#f8f6ea'
            : '#f8d030';
        ctx.fillRect(px, py, cellSize, cellSize);
      } else {
        const pieceType = ID_TO_PIECE[cellId];
        if (pieceType) {
          drawTile(ctx, px, py, cellSize, pieceType, theme);
        }
      }
    }
  }

  // Ghost piece
  const ghost = engine.getGhostPiece();
  if (ghost && engine.clearingRows.length === 0) {
    const matrix = engine.getMatrix(ghost);
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const visRow = ghost.y + r - BUFFER_ROWS;
        if (visRow < 0 || visRow >= VISIBLE_ROWS) continue;
        drawGhostTile(
          ctx,
          offsetX + (ghost.x + c) * cellSize,
          offsetY + visRow * cellSize,
          cellSize,
          ghost.type,
          theme
        );
      }
    }
  }

  // Active falling piece
  if (engine.activePiece && engine.clearingRows.length === 0) {
    const matrix = engine.getMatrix(engine.activePiece);
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const visRow = engine.activePiece.y + r - BUFFER_ROWS;
        if (visRow < 0 || visRow >= VISIBLE_ROWS) continue;
        drawTile(
          ctx,
          offsetX + (engine.activePiece.x + c) * cellSize,
          offsetY + visRow * cellSize,
          cellSize,
          engine.activePiece.type,
          theme
        );
      }
    }
  }
}

/**
 * Renders a centered mini tetromino preview (used by HOLD & NEXT boxes).
 */
export function renderMiniPiece(
  canvas: HTMLCanvasElement,
  pieceType: PieceType | null,
  theme: RenderTheme,
  dimmed = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  if (!pieceType) return;

  const matrix = PIECE_SHAPES[pieceType][0];
  let minR = matrix.length;
  let maxR = -1;
  let minC = matrix[0].length;
  let maxC = -1;

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c]) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }

  const shapeCols = maxC - minC + 1;
  const shapeRows = maxR - minR + 1;
  const cellSize = Math.floor(
    Math.min((width - 8) / 4, (height - 8) / 2.2)
  );
  const startX = Math.floor((width - shapeCols * cellSize) / 2);
  const startY = Math.floor((height - shapeRows * cellSize) / 2);

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (!matrix[r][c]) continue;
      drawTile(
        ctx,
        startX + (c - minC) * cellSize,
        startY + (r - minR) * cellSize,
        cellSize,
        pieceType,
        theme,
        dimmed ? 0.45 : 1
      );
    }
  }
}
