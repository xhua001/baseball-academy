import { GameSettings } from './types';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmMode: 'campus' | 'match' | 'none' = 'none';
  private desiredBgmMode: 'campus' | 'match' | null = null;
  private unlockListenersAttached = false;
  private stepIdx = 0;
  private settings: GameSettings = {
    fpsCap: 60,
    bgmEnabled: true,
    sfxEnabled: true,
    bgmVolume: 0.35,
    sfxVolume: 0.65,
  };

  private attachUnlockListeners(): void {
    if (this.unlockListenersAttached || typeof window === 'undefined') return;
    this.unlockListenersAttached = true;
    const unlock = () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.unlockListenersAttached = false;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.attachUnlockListeners();
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private clearBgmTimer(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmMode = 'none';
  }

  public updateSettings(s: GameSettings): void {
    const wasBgmEnabled = this.settings.bgmEnabled;
    this.settings = { ...s };
    if (!s.bgmEnabled) {
      this.clearBgmTimer();
    } else if (!wasBgmEnabled && this.desiredBgmMode) {
      this.startBgm(this.desiredBgmMode);
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.12,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainVal), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
      } catch {
        // ignore disconnect errors
      }
      try {
        gain.disconnect();
      } catch {
        // ignore disconnect errors
      }
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public startBgm(mode: 'campus' | 'match'): void {
    this.desiredBgmMode = mode;
    if (!this.settings.bgmEnabled) return;
    if (this.bgmMode === mode && this.bgmTimer !== null) return;
    this.clearBgmTimer();
    this.bgmMode = mode;
    this.stepIdx = 0;

    // Bright Japanese school melody (C major pentatonic / brass march)
    const campusNotes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0];
    const matchNotes = [523.25, 523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 1046.5];
    const intervalMs = mode === 'match' ? 280 : 420;

    this.bgmTimer = window.setInterval(() => {
      if (!this.settings.bgmEnabled) return;
      const notes = mode === 'match' ? matchNotes : campusNotes;
      const f = notes[this.stepIdx % notes.length];
      this.playTone(
        f,
        mode === 'match' ? 0.2 : 0.3,
        mode === 'match' ? 'square' : 'triangle',
        0.045 * this.settings.bgmVolume
      );
      this.stepIdx += 1;
    }, intervalMs);
  }

  public stopBgm(): void {
    this.clearBgmTimer();
    this.desiredBgmMode = null;
  }

  public playSfx(
    kind: 'click' | 'build' | 'bat' | 'hr' | 'mitt' | 'levelup' | 'easter_egg' | 'heart'
  ): void {
    if (!this.settings.sfxEnabled) return;
    const v = 0.16 * this.settings.sfxVolume;
    if (kind === 'click') {
      this.playTone(660, 0.06, 'sine', v * 0.7);
    } else if (kind === 'build') {
      this.playTone(220, 0.09, 'triangle', v);
      this.playTone(330, 0.11, 'triangle', v, 0.07);
    } else if (kind === 'bat') {
      // Crisp metal bat "PING!"
      this.playTone(1480, 0.08, 'sine', v * 1.2);
      this.playTone(2210, 0.14, 'triangle', v * 0.8, 0.01);
    } else if (kind === 'hr') {
      this.playTone(1560, 0.1, 'sine', v * 1.3);
      this.playTone(523.25, 0.12, 'square', v * 0.7, 0.08);
      this.playTone(659.25, 0.12, 'square', v * 0.7, 0.18);
      this.playTone(783.99, 0.14, 'square', v * 0.8, 0.28);
      this.playTone(1046.5, 0.35, 'square', v * 0.9, 0.4);
    } else if (kind === 'mitt') {
      // Catcher's mitt "POP!"
      this.playTone(140, 0.07, 'sawtooth', v * 1.1);
    } else if (kind === 'levelup') {
      this.playTone(587.33, 0.09, 'triangle', v);
      this.playTone(783.99, 0.09, 'triangle', v, 0.08);
      this.playTone(1174.66, 0.22, 'triangle', v, 0.16);
    } else if (kind === 'heart') {
      this.playTone(783.99, 0.1, 'sine', v * 0.8);
      this.playTone(1046.5, 0.18, 'sine', v * 0.9, 0.09);
    } else if (kind === 'easter_egg') {
      // Golden SSR fanfare!
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.playTone(f, 0.22, 'triangle', v * 1.1, i * 0.08);
      });
    }
  }
}

export const audioEngine = new AudioEngine();
