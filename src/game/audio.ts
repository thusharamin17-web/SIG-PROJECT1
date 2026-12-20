import type { SfxEvent } from './types';

interface AudioSettings {
  sound: boolean;
  volume: number; // 0..1
  vibration: boolean;
}

class RetroAudioController {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = {
    sound: true,
    volume: 0.7,
    vibration: true,
  };

  updateSettings(next: Partial<AudioSettings>): void {
    this.settings = {
      sound: next.sound ?? this.settings.sound,
      volume:
        typeof next.volume === 'number' && Number.isFinite(next.volume)
          ? Math.min(1, Math.max(0, next.volume))
          : this.settings.volume,
      vibration: next.vibration ?? this.settings.vibration,
    };
  }

  /**
   * Must be called inside a user gesture handler to unlock Web Audio.
   */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  play(event: SfxEvent): void {
    this.triggerHaptic(event);

    if (!this.settings.sound || this.settings.volume <= 0.01) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const vol = this.settings.volume * 0.16;

    switch (event) {
      case 'move':
        this.tone(220, 200, 0.035, 'square', vol * 0.55);
        break;
      case 'rotate':
        this.tone(330, 495, 0.055, 'square', vol * 0.7);
        break;
      case 'softDrop':
        this.tone(160, 110, 0.03, 'triangle', vol * 0.5);
        break;
      case 'hardDrop':
        this.tone(175, 58, 0.095, 'triangle', vol * 1.15);
        break;
      case 'lock':
        this.tone(130, 95, 0.045, 'square', vol * 0.5);
        break;
      case 'hold':
        this.tone(262, 392, 0.06, 'triangle', vol * 0.8);
        break;
      case 'lineClear':
        this.sequence(
          [
            { freq: 523.25, dur: 0.065, type: 'square' },
            { freq: 659.25, dur: 0.065, type: 'square' },
            { freq: 783.99, dur: 0.1, type: 'square' },
          ],
          vol * 0.85
        );
        break;
      case 'tetris':
        // Classic 4-note victorious retro fanfare
        this.sequence(
          [
            { freq: 523.25, dur: 0.075, type: 'square' },
            { freq: 659.25, dur: 0.075, type: 'square' },
            { freq: 783.99, dur: 0.075, type: 'square' },
            { freq: 1046.5, dur: 0.22, type: 'square' },
          ],
          vol
        );
        break;
      case 'levelUp':
        this.sequence(
          [
            { freq: 440, dur: 0.06, type: 'triangle' },
            { freq: 554.37, dur: 0.06, type: 'triangle' },
            { freq: 659.25, dur: 0.06, type: 'triangle' },
            { freq: 880, dur: 0.18, type: 'square' },
          ],
          vol * 0.9
        );
        break;
      case 'gameOver':
        this.sequence(
          [
            { freq: 392, dur: 0.12, type: 'square' },
            { freq: 369.99, dur: 0.12, type: 'square' },
            { freq: 349.23, dur: 0.12, type: 'square' },
            { freq: 261.63, dur: 0.3, type: 'triangle' },
          ],
          vol * 0.9
        );
        break;
    }
  }

  private triggerHaptic(event: SfxEvent): void {
    if (
      !this.settings.vibration ||
      typeof navigator === 'undefined' ||
      !('vibrate' in navigator)
    ) {
      return;
    }

    switch (event) {
      case 'hardDrop':
        navigator.vibrate(25);
        break;
      case 'lineClear':
        navigator.vibrate([25, 25, 35]);
        break;
      case 'tetris':
        navigator.vibrate([40, 30, 40, 30, 60]);
        break;
      case 'levelUp':
        navigator.vibrate([30, 20, 50]);
        break;
      case 'gameOver':
        navigator.vibrate([80, 40, 120]);
        break;
      default:
        break;
    }
  }

  private tone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    gainLevel: number,
    startOffsetSec = 0
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + startOffsetSec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + durationSec
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  private sequence(
    notes: ReadonlyArray<{ freq: number; dur: number; type: OscillatorType }>,
    gainLevel: number
  ): void {
    let offset = 0;
    for (const note of notes) {
      this.tone(note.freq, note.freq, note.dur, note.type, gainLevel, offset);
      offset += note.dur + 0.012;
    }
  }
}

export const retroAudio = new RetroAudioController();
