import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchTopLeaderboard } from '../services/userService';
import type { LeaderboardEntry } from '../types/user';
import { DialogBox } from './DialogBox';
import { PixelButton } from './PixelButton';
import { SettingsModal } from './SettingsModal';

export type GameLaunchMode = 'new' | 'continue';

interface GameHubProps {
  onLaunchGame: (mode: GameLaunchMode) => void;
}

export function GameHub({ onLaunchGame }: GameHubProps) {
  const { user, profile, clearSavedGame, error } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [startingNew, setStartingNew] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    setBoardLoading(true);
    setBoardError(null);
    try {
      const entries = await fetchTopLeaderboard(10);
      setLeaderboard(entries);
    } catch (err) {
      console.warn('[Leaderboard] Fetch failed:', err);
      setBoardError('Could not load Hall of Fame. Check Firestore rules.');
    } finally {
      setBoardLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  if (!user) return null;

  const hasSavedGame = Boolean(profile?.savedGameState);
  const displayName = profile?.username ?? user.displayName ?? 'Trainer';
  const highScore = profile?.highScore ?? 0;

  const handleNewGame = async () => {
    setStartingNew(true);
    try {
      if (hasSavedGame) {
        await clearSavedGame();
      }
      onLaunchGame('new');
    } finally {
      setStartingNew(false);
    }
  };

  const handleContinueGame = () => {
    if (!hasSavedGame) return;
    onLaunchGame('continue');
  };

  return (
    <>
      <div className="hub-grid">
        {/* Left column: Trainer Summary & Primary Menu Actions */}
        <DialogBox showArrow className="hub-panel">
          {error && (
            <div className="status-banner error" role="alert">
              ! {error}
            </div>
          )}

          <div className="trainer-header hub-header">
            <div className="trainer-badge">
              <span className="trainer-label">★ TRAINER HUB</span>
              <h2 className="trainer-name">{displayName}</h2>
              <p className="trainer-email">{user.email}</p>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setSettingsOpen(true)}
            >
              ⚙ SETTINGS
            </button>
          </div>

          <div className="stats-grid" aria-label="Personal stats">
            <div className="stat-tile">
              <span className="stat-label">HIGH SCORE</span>
              <span className="stat-value">{highScore.toLocaleString()}</span>
            </div>
            <div className="stat-tile">
              <span className="stat-label">BEST LVL</span>
              <span className="stat-value">{profile?.bestLevel ?? 1}</span>
            </div>
            <div className="stat-tile">
              <span className="stat-label">LINES</span>
              <span className="stat-value">{profile?.totalLines ?? 0}</span>
            </div>
          </div>

          <div className="hub-actions">
            <PixelButton
              type="button"
              variant="primary"
              disabled={startingNew}
              onClick={() => void handleNewGame()}
            >
              {startingNew ? 'CLEARING SAVE...' : '▶ NEW GAME'}
            </PixelButton>

            <PixelButton
              type="button"
              variant="accent"
              disabled={!hasSavedGame || startingNew}
              onClick={handleContinueGame}
            >
              {hasSavedGame ? '▶ CONTINUE GAME' : 'CONTINUE (NO SAVE)'}
            </PixelButton>

            <PixelButton
              type="button"
              variant="secondary"
              onClick={() => setSettingsOpen(true)}
            >
              ⚙ SETTINGS & SIGN OUT
            </PixelButton>
          </div>

          {hasSavedGame && profile?.savedGameState && (
            <p className="persistence-note hub-save-hint">
              Saved run: Score {profile.savedGameState.score.toLocaleString()} ·
              LVL {profile.savedGameState.level} · Lines{' '}
              {profile.savedGameState.lines}
            </p>
          )}
        </DialogBox>

        {/* Right column: Global Top 10 Leaderboard */}
        <DialogBox className="hub-panel">
          <div className="leaderboard-header">
            <div>
              <span className="trainer-label">🏆 HALL OF FAME</span>
              <h2 className="panel-title">TOP 10 GLOBAL</h2>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => void loadLeaderboard()}
              disabled={boardLoading}
            >
              {boardLoading ? '...' : '↻ REFRESH'}
            </button>
          </div>

          {boardError && (
            <div className="status-banner error" role="alert">
              ! {boardError}
            </div>
          )}

          {boardLoading ? (
            <div className="loading-screen" style={{ padding: '20px 8px' }}>
              <p className="loading-dots" style={{ margin: 0, fontSize: 10 }}>
                LOADING RANKS
              </p>
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="status-banner info" style={{ marginBottom: 0 }}>
              No records yet. Start a New Game to claim Rank #1!
            </div>
          ) : (
            <div className="table-scroll">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>TRAINER</th>
                    <th>SCORE</th>
                    <th>LVL</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    const isSelf = entry.uid === user.uid;
                    const rankClass =
                      rank === 1
                        ? 'rank-gold'
                        : rank === 2
                        ? 'rank-silver'
                        : rank === 3
                        ? 'rank-bronze'
                        : '';
                    return (
                      <tr
                        key={entry.uid}
                        className={isSelf ? 'is-self' : undefined}
                      >
                        <td className={rankClass}>{rank}</td>
                        <td className="trainer-cell">
                          {entry.username}
                          {isSelf && <span className="you-tag">YOU</span>}
                        </td>
                        <td className="score-cell">
                          {entry.highScore.toLocaleString()}
                        </td>
                        <td>{entry.bestLevel}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </DialogBox>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
