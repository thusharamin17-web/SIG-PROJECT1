import {
  BUFFER_ROWS,
  COLS,
  LINE_CLEAR_FLASH_MS,
  LINE_CLEAR_POINTS,
  LOCK_DELAY_MS,
  MAX_LOCK_RESETS,
  NEXT_PREVIEW_COUNT,
  PIECE_SHAPES,
  PIECE_TO_ID,
  PIECE_TYPES,
  SRS_KICKS_I,
  SRS_KICKS_JLSTZ,
  TOTAL_ROWS,
  getDropIntervalMs,
} from './constants';
import type {
  ActivePiece,
  EngineCallbacks,
  GameEventType,
  GamePhase,
  HudSnapshot,
  PieceType,
  SerializableGameState,
} from './types';

function createEmptyBoard(): number[][] {
  return Array.from({ length: TOTAL_ROWS }, () => Array<number>(COLS).fill(0));
}

function shuffleBag(): PieceType[] {
  const bag = [...PIECE_TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function isPieceType(value: unknown): value is PieceType {
  return (
    typeof value === 'string' &&
    PIECE_TYPES.includes(value as PieceType)
  );
}

/**
 * Pure headless Tetris engine with 7-bag randomizer, SRS wall kicks,
 * ghost piece, hold slot, lock delay, combos, back-to-back Tetris bonus,
 * and full Firestore state serialization.
 */
export class TetrisEngine {
  board: number[][] = createEmptyBoard();
  activePiece: ActivePiece | null = null;
  holdPiece: PieceType | null = null;
  canHold = true;
  queue: PieceType[] = [];

  phase: GamePhase = 'IDLE';
  score = 0;
  level = 1;
  lines = 0;
  combo = -1;
  backToBack = false;
  lastEvent: GameEventType = null;

  clearingRows: number[] = [];
  private clearTimerMs = 0;
  private gravityTimerMs = 0;
  private lockTimerMs = 0;
  private lockResets = 0;
  private callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks = {}) {
    this.callbacks = callbacks;
    this.ensureQueue();
  }

  /**
   * Starts a brand new game from scratch.
   */
  startNewGame(): void {
    this.board = createEmptyBoard();
    this.holdPiece = null;
    this.canHold = true;
    this.queue = [];
    this.ensureQueue();
    this.score = 0;
    this.level = 1;
    this.lines = 0;
    this.combo = -1;
    this.backToBack = false;
    this.lastEvent = null;
    this.clearingRows = [];
    this.clearTimerMs = 0;
    this.gravityTimerMs = 0;
    this.lockTimerMs = 0;
    this.lockResets = 0;
    this.phase = 'PLAYING';
    this.spawnNextPiece();
    this.emitHud();
  }

  /**
   * Restores a previously saved game state snapshot from Firestore.
   */
  loadState(saved: SerializableGameState, startPaused = false): void {
    const restoredBoard = createEmptyBoard();
    if (Array.isArray(saved.board)) {
      for (let r = 0; r < Math.min(TOTAL_ROWS, saved.board.length); r++) {
        const row = saved.board[r];
        if (!Array.isArray(row)) continue;
        for (let c = 0; c < Math.min(COLS, row.length); c++) {
          const cell = row[c];
          restoredBoard[r][c] =
            typeof cell === 'number' && cell >= 0 && cell <= 7 ? cell : 0;
        }
      }
    }

    this.board = restoredBoard;
    this.score = Math.max(0, Math.floor(saved.score || 0));
    this.level = Math.max(1, Math.floor(saved.level || 1));
    this.lines = Math.max(0, Math.floor(saved.lines || 0));
    this.combo = typeof saved.combo === 'number' ? saved.combo : -1;
    this.backToBack = false;
    this.holdPiece = isPieceType(saved.holdPiece) ? saved.holdPiece : null;
    this.canHold = true;
    this.queue = Array.isArray(saved.nextPieces)
      ? saved.nextPieces.filter(isPieceType)
      : [];
    this.ensureQueue();

    this.clearingRows = [];
    this.clearTimerMs = 0;
    this.gravityTimerMs = 0;
    this.lockTimerMs = 0;
    this.lockResets = 0;
    this.lastEvent = null;

    if (
      saved.activePiece &&
      isPieceType(saved.activePiece.type) &&
      typeof saved.activePiece.x === 'number' &&
      typeof saved.activePiece.y === 'number' &&
      typeof saved.activePiece.rotation === 'number'
    ) {
      const candidate: ActivePiece = {
        type: saved.activePiece.type,
        x: Math.floor(saved.activePiece.x),
        y: Math.floor(saved.activePiece.y),
        rotation: ((Math.floor(saved.activePiece.rotation) % 4) + 4) % 4,
      };
      this.activePiece = this.isValidPosition(candidate) ? candidate : null;
    } else {
      this.activePiece = null;
    }

    this.phase = startPaused ? 'PAUSED' : 'PLAYING';
    if (!this.activePiece) {
      this.spawnNextPiece();
    }
    this.emitHud();
  }

  /**
   * Produces a compact JSON-safe snapshot matching `SavedGameState` for Firestore.
   */
  serializeState(): SerializableGameState | null {
    if (this.phase === 'GAMEOVER' || this.phase === 'IDLE') return null;
    return {
      board: this.board.map((row) => [...row]),
      score: this.score,
      level: this.level,
      lines: this.lines,
      combo: this.combo,
      holdPiece: this.holdPiece,
      nextPieces: this.queue.slice(0, NEXT_PREVIEW_COUNT),
      activePiece: this.activePiece ? { ...this.activePiece } : null,
    };
  }

  pause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    }
  }

  resume(): void {
    if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  togglePause(): void {
    if (this.phase === 'PLAYING') this.pause();
    else if (this.phase === 'PAUSED') this.resume();
  }

  /**
   * Advances simulation timers by `dtMs` milliseconds.
   */
  tick(dtMs: number): void {
    if (this.phase !== 'PLAYING') return;
    const dt = Math.min(Math.max(0, dtMs), 100);

    // Pause gravity while flashing cleared lines
    if (this.clearingRows.length > 0) {
      this.clearTimerMs += dt;
      if (this.clearTimerMs >= LINE_CLEAR_FLASH_MS) {
        this.finalizeLineClear();
      }
      return;
    }

    if (!this.activePiece) return;

    const interval = getDropIntervalMs(this.level);
    this.gravityTimerMs += dt;
    while (this.gravityTimerMs >= interval) {
      this.gravityTimerMs -= interval;
      if (this.canMove(this.activePiece, 0, 1)) {
        this.activePiece.y += 1;
        this.lockTimerMs = 0;
      } else {
        this.gravityTimerMs = 0;
        break;
      }
    }

    // Lock delay when resting on surface
    if (this.isGrounded()) {
      this.lockTimerMs += dt;
      if (this.lockTimerMs >= LOCK_DELAY_MS) {
        this.lockActivePiece();
      }
    } else {
      this.lockTimerMs = 0;
    }
  }

  moveLeft(): boolean {
    return this.moveHorizontal(-1);
  }

  moveRight(): boolean {
    return this.moveHorizontal(1);
  }

  private moveHorizontal(dx: number): boolean {
    if (
      this.phase !== 'PLAYING' ||
      !this.activePiece ||
      this.clearingRows.length > 0
    ) {
      return false;
    }
    if (!this.canMove(this.activePiece, dx, 0)) return false;

    this.activePiece.x += dx;
    this.resetLockDelayIfGrounded();
    this.callbacks.onSfx?.('move');
    return true;
  }

  softDrop(): boolean {
    if (
      this.phase !== 'PLAYING' ||
      !this.activePiece ||
      this.clearingRows.length > 0
    ) {
      return false;
    }
    if (!this.canMove(this.activePiece, 0, 1)) {
      return false;
    }
    this.activePiece.y += 1;
    this.score += 1;
    this.gravityTimerMs = 0;
    this.lockTimerMs = 0;
    this.callbacks.onSfx?.('softDrop');
    this.emitHud();
    return true;
  }

  hardDrop(): number {
    if (
      this.phase !== 'PLAYING' ||
      !this.activePiece ||
      this.clearingRows.length > 0
    ) {
      return 0;
    }
    let distance = 0;
    while (this.canMove(this.activePiece, 0, 1)) {
      this.activePiece.y += 1;
      distance += 1;
    }
    this.score += distance * 2;
    this.callbacks.onSfx?.('hardDrop');
    this.callbacks.onVisualEffect?.('hardDrop');
    this.lockActivePiece();
    return distance;
  }

  rotateCW(): boolean {
    return this.rotate(1);
  }

  rotateCCW(): boolean {
    return this.rotate(-1);
  }

  private rotate(dir: 1 | -1): boolean {
    if (
      this.phase !== 'PLAYING' ||
      !this.activePiece ||
      this.clearingRows.length > 0
    ) {
      return false;
    }
    if (this.activePiece.type === 'O') return false;

    const from = this.activePiece.rotation;
    const to = (from + dir + 4) % 4;
    const kickTable =
      this.activePiece.type === 'I' ? SRS_KICKS_I : SRS_KICKS_JLSTZ;
    const kicks = kickTable[`${from}->${to}`] ?? [[0, 0]];

    for (const [dx, dy] of kicks) {
      const candidate: ActivePiece = {
        ...this.activePiece,
        rotation: to,
        x: this.activePiece.x + dx,
        y: this.activePiece.y + dy,
      };
      if (this.isValidPosition(candidate)) {
        this.activePiece = candidate;
        this.resetLockDelayIfGrounded();
        this.callbacks.onSfx?.('rotate');
        return true;
      }
    }
    return false;
  }

  hold(): boolean {
    if (
      this.phase !== 'PLAYING' ||
      !this.activePiece ||
      !this.canHold ||
      this.clearingRows.length > 0
    ) {
      return false;
    }

    const currentType = this.activePiece.type;
    if (this.holdPiece === null) {
      this.holdPiece = currentType;
      this.spawnNextPiece();
    } else {
      const swapType = this.holdPiece;
      this.holdPiece = currentType;
      this.spawnPiece(swapType);
    }

    this.canHold = false;
    this.lockTimerMs = 0;
    this.lockResets = 0;
    this.gravityTimerMs = 0;
    this.callbacks.onSfx?.('hold');
    this.emitHud();
    return true;
  }

  getGhostPiece(): ActivePiece | null {
    if (!this.activePiece) return null;
    const ghost: ActivePiece = { ...this.activePiece };
    while (this.canMove(ghost, 0, 1)) {
      ghost.y += 1;
    }
    return ghost;
  }

  getMatrix(piece: ActivePiece): number[][] {
    return PIECE_SHAPES[piece.type][piece.rotation];
  }

  isValidPosition(piece: ActivePiece): boolean {
    const matrix = this.getMatrix(piece);
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const boardX = piece.x + c;
        const boardY = piece.y + r;

        if (boardX < 0 || boardX >= COLS) return false;
        if (boardY >= TOTAL_ROWS) return false;
        if (boardY >= 0 && this.board[boardY][boardX] !== 0) return false;
      }
    }
    return true;
  }

  private canMove(piece: ActivePiece, dx: number, dy: number): boolean {
    return this.isValidPosition({
      ...piece,
      x: piece.x + dx,
      y: piece.y + dy,
    });
  }

  private isGrounded(): boolean {
    return this.activePiece !== null && !this.canMove(this.activePiece, 0, 1);
  }

  private resetLockDelayIfGrounded(): void {
    if (this.isGrounded() && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimerMs = 0;
      this.lockResets += 1;
    }
  }

  private ensureQueue(): void {
    while (this.queue.length < NEXT_PREVIEW_COUNT + 7) {
      this.queue.push(...shuffleBag());
    }
  }

  private spawnNextPiece(): void {
    this.ensureQueue();
    const nextType = this.queue.shift()!;
    this.ensureQueue();
    this.spawnPiece(nextType);
  }

  private spawnPiece(type: PieceType): void {
    const width = PIECE_SHAPES[type][0][0].length;
    const spawnX = Math.floor((COLS - width) / 2);
    const spawnY = type === 'I' ? 0 : BUFFER_ROWS - 1;

    const spawned: ActivePiece = {
      type,
      x: spawnX,
      y: spawnY,
      rotation: 0,
    };

    if (!this.isValidPosition(spawned)) {
      this.activePiece = null;
      this.phase = 'GAMEOVER';
      this.callbacks.onSfx?.('gameOver');
      this.callbacks.onGameOver?.({
        score: this.score,
        level: this.level,
        lines: this.lines,
      });
      this.emitHud();
      return;
    }

    this.activePiece = spawned;
    this.gravityTimerMs = 0;
    this.lockTimerMs = 0;
    this.lockResets = 0;
  }

  private lockActivePiece(): void {
    if (!this.activePiece) return;

    const matrix = this.getMatrix(this.activePiece);
    const id = PIECE_TO_ID[this.activePiece.type];

    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const boardX = this.activePiece.x + c;
        const boardY = this.activePiece.y + r;
        if (boardY >= 0 && boardY < TOTAL_ROWS && boardX >= 0 && boardX < COLS) {
          this.board[boardY][boardX] = id;
        }
      }
    }

    this.activePiece = null;
    this.canHold = true;
    this.lockTimerMs = 0;
    this.lockResets = 0;

    // Detect full lines
    const fullRows: number[] = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      if (this.board[r].every((cell) => cell !== 0)) {
        fullRows.push(r);
      }
    }

    if (fullRows.length > 0) {
      this.clearingRows = fullRows;
      this.clearTimerMs = 0;
      if (fullRows.length === 4) {
        this.callbacks.onSfx?.('tetris');
        this.callbacks.onVisualEffect?.('tetris');
      } else {
        this.callbacks.onSfx?.('lineClear');
        this.callbacks.onVisualEffect?.('lineClear');
      }
    } else {
      this.combo = -1;
      this.callbacks.onSfx?.('lock');
      this.spawnNextPiece();
    }

    this.emitHud();
  }

  private finalizeLineClear(): void {
    const clearedCount = this.clearingRows.length;
    const clearedSet = new Set(this.clearingRows);

    // Filter out cleared rows and prepend fresh empty rows at top
    const remaining = this.board.filter((_, idx) => !clearedSet.has(idx));
    const emptyRows = Array.from({ length: clearedCount }, () =>
      Array<number>(COLS).fill(0)
    );
    this.board = [...emptyRows, ...remaining];

    this.clearingRows = [];
    this.clearTimerMs = 0;

    // Scoring
    this.combo += 1;
    const basePoints = LINE_CLEAR_POINTS[clearedCount] ?? 0;
    const isTetris = clearedCount === 4;
    const b2bMultiplier = isTetris && this.backToBack ? 1.5 : 1;
    this.backToBack = isTetris;

    const lineScore = Math.round(basePoints * b2bMultiplier * this.level);
    const comboScore = this.combo > 0 ? 50 * this.combo * this.level : 0;
    this.score += lineScore + comboScore;

    const prevLevel = this.level;
    this.lines += clearedCount;
    this.level = Math.floor(this.lines / 10) + 1;

    if (this.level > prevLevel) {
      this.lastEvent = 'LEVEL_UP';
      this.callbacks.onSfx?.('levelUp');
      this.callbacks.onVisualEffect?.('levelUp');
    } else {
      this.lastEvent =
        clearedCount === 4
          ? 'TETRIS'
          : clearedCount === 3
          ? 'TRIPLE'
          : clearedCount === 2
          ? 'DOUBLE'
          : 'SINGLE';
    }

    this.spawnNextPiece();
    this.emitHud();
  }

  private isDanger(): boolean {
    for (let r = 0; r < BUFFER_ROWS + 4; r++) {
      if (this.board[r].some((cell) => cell !== 0)) return true;
    }
    return false;
  }

  getHudSnapshot(): HudSnapshot {
    const linesIntoLevel = this.lines % 10;
    return {
      phase: this.phase,
      score: this.score,
      level: this.level,
      lines: this.lines,
      combo: Math.max(0, this.combo),
      backToBack: this.backToBack,
      holdPiece: this.holdPiece,
      canHold: this.canHold,
      nextPieces: this.queue.slice(0, NEXT_PREVIEW_COUNT),
      danger: this.isDanger(),
      lastEvent: this.lastEvent,
      linesToNextLevel: 10 - linesIntoLevel,
      progressPct: linesIntoLevel * 10,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudChange?.(this.getHudSnapshot());
  }
}
