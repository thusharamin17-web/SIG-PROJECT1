import { useAuth } from '../contexts/AuthContext';
import { DialogBox } from './DialogBox';
import { PixelButton } from './PixelButton';

export function TrainerCard() {
  const { user, profile, logOut, updateSettings, error } = useAuth();

  if (!user) return null;

  const settings = profile?.settings ?? { sound: true, vibration: true };

  const toggleSound = () => {
    void updateSettings({ ...settings, sound: !settings.sound });
  };

  const toggleVibration = () => {
    void updateSettings({ ...settings, vibration: !settings.vibration });
  };

  return (
    <DialogBox showArrow>
      {error && (
        <div className="status-banner error" role="alert">
          ! {error}
        </div>
      )}

      <div className="trainer-header">
        <div className="trainer-badge">
          <span className="trainer-label">★ TRAINER CARD</span>
          <h2 className="trainer-name">
            {profile?.username ?? user.displayName ?? 'Trainer'}
          </h2>
          <p className="trainer-email">{user.email}</p>
        </div>
      </div>

      <div className="stats-grid" aria-label="Trainer statistics">
        <div className="stat-tile">
          <span className="stat-label">HIGH SCORE</span>
          <span className="stat-value">
            {(profile?.highScore ?? 0).toLocaleString()}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">BEST LVL</span>
          <span className="stat-value">{profile?.bestLevel ?? 1}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">TOTAL LINES</span>
          <span className="stat-value">{profile?.totalLines ?? 0}</span>
        </div>
      </div>

      <div className="settings-row" aria-label="Synced preferences">
        <button
          type="button"
          className="toggle-tile"
          onClick={toggleSound}
          aria-pressed={settings.sound}
        >
          <span>SFX</span>
          <span className={`toggle-pill ${settings.sound ? 'on' : 'off'}`}>
            {settings.sound ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          className="toggle-tile"
          onClick={toggleVibration}
          aria-pressed={settings.vibration}
        >
          <span>VIBRATE</span>
          <span className={`toggle-pill ${settings.vibration ? 'on' : 'off'}`}>
            {settings.vibration ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      <div className="status-banner info" style={{ marginBottom: 18 }}>
        {profile?.savedGameState
          ? 'Saved game detected — ready to resume!'
          : 'Auth & Firestore synced. Ready for Tetris Arena!'}
      </div>

      <div className="trainer-actions">
        <PixelButton type="button" variant="accent" disabled>
          ▶ ARENA (NEXT)
        </PixelButton>
        <PixelButton type="button" variant="secondary" onClick={() => void logOut()}>
          SIGN OUT
        </PixelButton>
      </div>
    </DialogBox>
  );
}
