import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { retroAudio } from '../game/audio';
import { DialogBox } from './DialogBox';
import { PixelButton } from './PixelButton';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { profile, updateSettings, logOut } = useAuth();

  const sound = profile?.settings?.sound ?? true;
  const vibration = profile?.settings?.vibration ?? true;
  const savedVolume =
    typeof profile?.settings?.volume === 'number'
      ? profile.settings.volume
      : 0.7;

  const [volumeDraft, setVolumeDraft] = useState(savedVolume);

  useEffect(() => {
    setVolumeDraft(savedVolume);
  }, [savedVolume, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const vibrateDevice = (enabled: boolean) => {
    if (enabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(40);
    }
  };

  const handleToggleSound = () => {
    void updateSettings({
      sound: !sound,
      volume: volumeDraft,
      vibration,
    });
  };

  const handleCommitVolume = (nextValue: number) => {
    setVolumeDraft(nextValue);
    void updateSettings({
      sound: nextValue > 0 ? sound : false,
      volume: nextValue,
      vibration,
    });
  };

  const handleToggleVibration = () => {
    const next = !vibration;
    vibrateDevice(next);
    void updateSettings({
      sound,
      volume: volumeDraft,
      vibration: next,
    });
  };

  const handleSignOut = async () => {
    onClose();
    await logOut();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <DialogBox className="modal-dialog">
        <div className="modal-header">
          <h2 id="settings-modal-title" className="panel-title">
            ⚙ SETTINGS
          </h2>
          <button
            type="button"
            className="chip-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            ✕
          </button>
        </div>

        <div className="settings-stack">
          <button
            type="button"
            className="toggle-tile"
            onClick={handleToggleSound}
            aria-pressed={sound}
          >
            <span>SOUND SFX</span>
            <span className={`toggle-pill ${sound ? 'on' : 'off'}`}>
              {sound ? 'ON' : 'OFF'}
            </span>
          </button>

          <div className="volume-card">
            <div className="field-label">
              <label htmlFor="settings-volume">VOLUME</label>
              <span className="volume-readout">
                {Math.round(volumeDraft * 100)}%
              </span>
            </div>
            <input
              id="settings-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volumeDraft}
              className="pixel-range"
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                setVolumeDraft(next);
                retroAudio.updateSettings({ volume: next });
              }}
              onMouseUp={() => handleCommitVolume(volumeDraft)}
              onTouchEnd={() => handleCommitVolume(volumeDraft)}
              onKeyUp={() => handleCommitVolume(volumeDraft)}
              aria-label="Master sound volume"
            />
          </div>

          <button
            type="button"
            className="toggle-tile"
            onClick={handleToggleVibration}
            aria-pressed={vibration}
          >
            <span>VIBRATION</span>
            <span className={`toggle-pill ${vibration ? 'on' : 'off'}`}>
              {vibration ? 'ON' : 'OFF'}
            </span>
          </button>
          <p className="persistence-note settings-hint">
            Uses mobile haptic feedback (`navigator.vibrate`) when supported.
          </p>
        </div>

        <div className="modal-actions">
          <PixelButton type="button" variant="secondary" onClick={onClose}>
            DONE
          </PixelButton>
          <PixelButton
            type="button"
            variant="primary"
            onClick={() => void handleSignOut()}
          >
            SIGN OUT
          </PixelButton>
        </div>
      </DialogBox>
    </div>
  );
}
