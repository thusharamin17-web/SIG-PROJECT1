import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { retroAudio } from '../game/audio';
import { TetrisEngine } from '../game/engine';
import { renderBoard, renderMiniPiece, type RenderTheme } from '../game/renderer';
import type { HudSnapshot, PieceType } from '../game/types';
import { DialogBox } from './DialogBox';
import { PixelButton } from './PixelButton';

interface MiniPreviewProps {
  piece: PieceType | null;
  theme: RenderTheme;
  dimmed?: boolean;
  width?: number;
  height?: number;
}

function MiniPreview({
  piece,
  theme,
  dimmed = false,
  width = 88,
  height = 48,
}: MiniPreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (ref.current) {
      renderMiniPiece(ref.current, piece, theme, dimmed);
    }
  }, [piece, theme, dimmed]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className="mini-canvas"
      aria-label={piece ? `${piece} piece` : 'Empty'}
    />
  );
}

interface GameArenaProps {
  mode: 'new' | 'continue';
  theme: RenderTheme;
  onExitToHub: () => void;
}

const DAS_MS = 167;
const ARR_MS = 33;

export function GameArena({ mode, theme, onExitToHub }: GameArenaProps) {
  const { profile, updateSettings, persistGameState, submitGameResult } =
    useAuth();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TetrisEngine | null>(null);
  const themeRef = useRef<RenderTheme>(theme);
  themeRef.current = theme;

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'PLAYING',
    score: 0,
    level: 1,
    lines: 0,
    combo: 0,
    backToBack: false,
    holdPiece: null,
    canHold: true,
    nextPieces: [],
    danger: false,
    lastEvent: null,
    linesToNextLevel: 10,
    progressPct: 0,
  });

  const [shake, setShake] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const skipUnmountSaveRef = useRef(false);
  const soundEnabled = profile?.settings?.sound ?? true;

  const settingsRef = useRef({
    sound: profile?.settings?.sound ?? true,
    volume: profile?.settings?.volume ?? 0.7,
    vibration: profile?.settings?.vibration ?? true,
  });

  // Sync Firestore settings -> Web Audio & haptics controller
  useEffect(() => {
    const next = {
      sound: profile?.settings?.sound ?? true,
      volume:
        typeof profile?.settings?.volume === 'number'
          ? profile.settings.volume
          : 0.7,
      vibration: profile?.settings?.vibration ?? true,
    };
    settingsRef.current = next;
    retroAudio.updateSettings(next);
  }, [profile?.settings]);

  const showBanner = useCallback((label: string) => {
    setEventBanner(label);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setEventBanner(null);
    }, 1100);
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    window.setTimeout(() => setShake(false), 160);
  }, []);

  const saveCurrentState = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const snapshot = engine.serializeState();
    if (!snapshot) return;
    await persistGameState(snapshot);
  }, [persistGameState]);

  // Keep latest callbacks accessible to engine without recreating it
  const submitGameResultRef = useRef(submitGameResult);
  submitGameResultRef.current = submitGameResult;

  // Initialize TetrisEngine once on mount
  useEffect(() => {
    const engine = new TetrisEngine({
      onHudChange: (snapshot) => {
        setHud(snapshot);
        if (snapshot.lastEvent === 'TETRIS') showBanner('TETRIS! x4');
        else if (snapshot.lastEvent === 'LEVEL_UP') {
          showBanner(`LEVEL ${snapshot.level}!`);
        } else if (snapshot.lastEvent === 'TRIPLE') showBanner('TRIPLE!');
        else if (snapshot.lastEvent === 'DOUBLE') showBanner('DOUBLE!');
      },
      onSfx: (sfx) => {
        retroAudio.play(sfx);
      },
      onVisualEffect: (effect) => {
        if (effect === 'hardDrop' || effect === 'tetris') {
          triggerShake();
        }
      },
      onGameOver: (summary) => {
        void submitGameResultRef.current(summary).then((res) => {
          if (res?.isNewHighScore) {
            setIsNewRecord(true);
          }
        });
      },
    });

    engineRef.current = engine;

    if (mode === 'continue' && profile?.savedGameState) {
      engine.loadState(profile.savedGameState, false);
    } else {
      engine.startNewGame();
    }

    let rafId = 0;
    let lastTime = performance.now();
    let flashTick = 0;

    const frame = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;
      flashTick += 1;

      engine.tick(dt);
      if (canvasRef.current) {
        renderBoard(canvasRef.current, engine, themeRef.current, flashTick);
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      // Avoid duplicate writes when user already clicked Save & Exit or restarted
      if (skipUnmountSaveRef.current) return;
      // Avoid spurious Firestore writes during React StrictMode remounts on fresh games
      const hasProgress =
        engine.score > 0 ||
        engine.lines > 0 ||
        engine.board.some((row) => row.some((cell) => cell !== 0));
      if (!hasProgress) return;
      const snap = engine.serializeState();
      if (snap) {
        void persistGameState(snap);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save on tab hide / page close
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && engineRef.current?.phase === 'PLAYING') {
        engineRef.current.pause();
        void saveCurrentState();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [saveCurrentState]);

  // Desktop keyboard controls with DAS/ARR horizontal repeat
  useEffect(() => {
    let dasTimer: number | null = null;
    let arrTimer: number | null = null;
    let activeDir: 'left' | 'right' | null = null;

    const clearHorizontalTimers = () => {
      if (dasTimer) {
        window.clearTimeout(dasTimer);
        dasTimer = null;
      }
      if (arrTimer) {
        window.clearInterval(arrTimer);
        arrTimer = null;
      }
      activeDir = null;
    };

    const startHorizontalRepeat = (dir: 'left' | 'right') => {
      if (activeDir === dir) return;
      clearHorizontalTimers();
      activeDir = dir;
      const moveFn = () => {
        if (dir === 'left') engineRef.current?.moveLeft();
        else engineRef.current?.moveRight();
      };
      moveFn();
      dasTimer = window.setTimeout(() => {
        arrTimer = window.setInterval(moveFn, ARR_MS);
      }, DAS_MS);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      retroAudio.unlock();

      const key = e.key.toLowerCase();
      if (
        ['arrowleft', 'arrowright', 'arrowdown', 'arrowup'].includes(key) ||
        (engine.phase === 'PLAYING' && (key === ' ' || key === 'spacebar'))
      ) {
        e.preventDefault();
      }

      if (key === 'p' || key === 'escape') {
        const wasPlaying = engine.phase === 'PLAYING';
        engine.togglePause();
        if (wasPlaying) {
          void saveCurrentState();
        }
        return;
      }

      if (engine.phase !== 'PLAYING') return;

      if (e.repeat && (key === 'arrowleft' || key === 'a' || key === 'arrowright' || key === 'd')) {
        return;
      }

      switch (key) {
        case 'arrowleft':
        case 'a':
          startHorizontalRepeat('left');
          break;
        case 'arrowright':
        case 'd':
          startHorizontalRepeat('right');
          break;
        case 'arrowdown':
        case 's':
          engine.softDrop();
          break;
        case ' ':
          if (!e.repeat) engine.hardDrop();
          break;
        case 'arrowup':
        case 'w':
        case 'x':
          if (!e.repeat) engine.rotateCW();
          break;
        case 'z':
          if (!e.repeat) engine.rotateCCW();
          break;
        case 'c':
        case 'shift':
          if (!e.repeat) engine.hold();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((key === 'arrowleft' || key === 'a') && activeDir === 'left') {
        clearHorizontalTimers();
      }
      if ((key === 'arrowright' || key === 'd') && activeDir === 'right') {
        clearHorizontalTimers();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHorizontalTimers);

    return () => {
      clearHorizontalTimers();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHorizontalTimers);
    };
  }, [saveCurrentState]);

  const handleTogglePause = () => {
    retroAudio.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    const wasPlaying = engine.phase === 'PLAYING';
    engine.togglePause();
    if (wasPlaying) {
      void saveCurrentState();
    }
  };

  const handleSaveAndExit = async () => {
    skipUnmountSaveRef.current = true;
    setSaving(true);
    try {
      await saveCurrentState();
    } finally {
      setSaving(false);
      onExitToHub();
    }
  };

  const handleRestart = async () => {
    retroAudio.unlock();
    setIsNewRecord(false);
    setEventBanner(null);
    await persistGameState(null);
    engineRef.current?.startNewGame();
  };

  const handleToggleSound = () => {
    retroAudio.unlock();
    void updateSettings({
      sound: !settingsRef.current.sound,
      volume: settingsRef.current.volume,
      vibration: settingsRef.current.vibration,
    });
  };

  const touchAction = (action: () => void) => (e: React.PointerEvent) => {
    e.preventDefault();
    retroAudio.unlock();
    action();
  };

  const displayHighScore = Math.max(profile?.highScore ?? 0, hud.score);
  const expBarColor =
    hud.danger
      ? 'danger'
      : hud.progressPct >= 50
      ? 'healthy'
      : 'mid';

  return (
    <div className="arena-wrapper">
      {/* Compact Arena Header */}
      <div className="arena-topbar">
        <button
          type="button"
          className="chip-btn"
          onClick={() => void handleSaveAndExit()}
          disabled={saving}
        >
          {saving ? 'SAVING...' : '← HUB'}
        </button>

        <span className="arena-trainer-tag">
          {profile?.username ?? 'TRAINER'}
        </span>

        <div className="utility-chips">
          <button
            type="button"
            className="chip-btn"
            onClick={handleToggleSound}
          >
            SFX: {soundEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={handleTogglePause}
            disabled={hud.phase === 'GAMEOVER'}
          >
            {hud.phase === 'PAUSED' ? '▶' : '❚❚'}
          </button>
        </div>
      </div>

      {/* 3-Column Retro Battle Layout */}
      <div className="arena-grid">
        {/* Left Panel: Hold + Controls */}
        <aside className="arena-side arena-left">
          <DialogBox className="arena-box">
            <span className="arena-label">HOLD</span>
            <div className="preview-well">
              <MiniPreview
                piece={hud.holdPiece}
                theme={theme}
                dimmed={!hud.canHold}
              />
            </div>
          </DialogBox>

          <DialogBox className="arena-box controls-legend">
            <span className="arena-label">KEYS</span>
            <ul className="legend-list">
              <li><span>← → / A D</span><span>MOVE</span></li>
              <li><span>↑ / W / X</span><span>ROT CW</span></li>
              <li><span>Z</span><span>ROT CCW</span></li>
              <li><span>↓ / S</span><span>SOFT</span></li>
              <li><span>SPACE</span><span>DROP</span></li>
              <li><span>C</span><span>HOLD</span></li>
              <li><span>P</span><span>PAUSE</span></li>
            </ul>
          </DialogBox>
        </aside>

        {/* Center Board */}
        <div
          className={`board-frame ${hud.danger ? 'danger' : ''} ${
            shake ? 'shake' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            className="board-canvas"
            aria-label="Tetris playfield"
          />

          {eventBanner && hud.phase === 'PLAYING' && (
            <div className="event-toast" role="status">
              {eventBanner}
            </div>
          )}

          {/* Pause Overlay */}
          {hud.phase === 'PAUSED' && (
            <div className="board-overlay">
              <DialogBox className="overlay-box">
                <h2 className="panel-title" style={{ textAlign: 'center' }}>
                  PAUSED
                </h2>
                <p className="persistence-note" style={{ textAlign: 'center' }}>
                  Progress auto-saved to cloud
                </p>
                <div className="overlay-actions">
                  <PixelButton
                    type="button"
                    variant="accent"
                    onClick={handleTogglePause}
                  >
                    ▶ RESUME
                  </PixelButton>
                  <PixelButton
                    type="button"
                    variant="secondary"
                    onClick={() => void handleRestart()}
                  >
                    ↻ RESTART
                  </PixelButton>
                  <PixelButton
                    type="button"
                    variant="primary"
                    onClick={() => void handleSaveAndExit()}
                    disabled={saving}
                  >
                    {saving ? 'SAVING...' : '← SAVE & HUB'}
                  </PixelButton>
                </div>
              </DialogBox>
            </div>
          )}

          {/* Game Over Overlay */}
          {hud.phase === 'GAMEOVER' && (
            <div className="board-overlay">
              <DialogBox className="overlay-box">
                <h2 className="panel-title" style={{ textAlign: 'center' }}>
                  GAME OVER
                </h2>
                {isNewRecord && (
                  <p className="new-record-badge">★ NEW RECORD! ★</p>
                )}
                <div className="overlay-stats">
                  <div>
                    <span className="stat-label">SCORE</span>
                    <span className="stat-value">
                      {hud.score.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="stat-label">LVL</span>
                    <span className="stat-value">{hud.level}</span>
                  </div>
                  <div>
                    <span className="stat-label">LINES</span>
                    <span className="stat-value">{hud.lines}</span>
                  </div>
                </div>
                <div className="overlay-actions">
                  <PixelButton
                    type="button"
                    variant="primary"
                    onClick={() => void handleRestart()}
                  >
                    ▶ PLAY AGAIN
                  </PixelButton>
                  <PixelButton
                    type="button"
                    variant="secondary"
                    onClick={onExitToHub}
                  >
                    ← BACK TO HUB
                  </PixelButton>
                </div>
              </DialogBox>
            </div>
          )}
        </div>

        {/* Right Panel: Stats + Next Queue */}
        <aside className="arena-side arena-right">
          <DialogBox className="arena-box stats-box">
            <div className="hud-stat-row">
              <span className="arena-label">SCORE</span>
              <span className="hud-num">{hud.score.toLocaleString()}</span>
            </div>
            <div className="hud-stat-row">
              <span className="arena-label">BEST</span>
              <span className="hud-num muted">
                {displayHighScore.toLocaleString()}
              </span>
            </div>
            <div className="hud-stat-row">
              <span className="arena-label">LVL {hud.level}</span>
              <span className="hud-num small">{hud.lines} LINES</span>
            </div>
            <div className="exp-bar-track" aria-label="Level progress">
              <div
                className={`exp-bar-fill ${expBarColor}`}
                style={{ width: `${Math.max(4, hud.progressPct)}%` }}
              />
            </div>
            {hud.combo > 0 && (
              <div className="combo-badge">COMBO x{hud.combo}</div>
            )}
          </DialogBox>

          <DialogBox className="arena-box next-box">
            <span className="arena-label">NEXT</span>
            <div className="next-list">
              {hud.nextPieces.slice(0, 4).map((piece, idx) => (
                <div className="preview-well small" key={`${piece}-${idx}`}>
                  <MiniPreview
                    piece={piece}
                    theme={theme}
                    width={76}
                    height={36}
                  />
                </div>
              ))}
            </div>
          </DialogBox>
        </aside>
      </div>

      {/* Mobile / Tablet Retro Handheld Touch Controls */}
      <div className="touch-controls" aria-label="Touch controls">
        <div className="touch-dpad">
          <button
            type="button"
            className="touch-btn"
            aria-label="Move Left"
            onPointerDown={touchAction(() => engineRef.current?.moveLeft())}
          >
            ◀
          </button>
          <button
            type="button"
            className="touch-btn"
            aria-label="Soft Drop"
            onPointerDown={touchAction(() => engineRef.current?.softDrop())}
          >
            ▼
          </button>
          <button
            type="button"
            className="touch-btn"
            aria-label="Move Right"
            onPointerDown={touchAction(() => engineRef.current?.moveRight())}
          >
            ▶
          </button>
        </div>

        <div className="touch-actions">
          <button
            type="button"
            className="touch-btn round hold"
            aria-label="Hold Piece"
            onPointerDown={touchAction(() => engineRef.current?.hold())}
          >
            HOLD
          </button>
          <button
            type="button"
            className="touch-btn round rot"
            aria-label="Rotate Piece"
            onPointerDown={touchAction(() => engineRef.current?.rotateCW())}
          >
            ROT
          </button>
          <button
            type="button"
            className="touch-btn round drop"
            aria-label="Hard Drop"
            onPointerDown={touchAction(() => engineRef.current?.hardDrop())}
          >
            DROP
          </button>
        </div>
      </div>
    </div>
  );
}
