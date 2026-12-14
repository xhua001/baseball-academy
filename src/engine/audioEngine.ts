import { GameSettings } from './types';

export type BgmMode = 'campus' | 'match' | 'rival' | 'story';
export type SfxKind =
  | 'click'
  | 'build'
  | 'bat'
  | 'hr'
  | 'mitt'
  | 'levelup'
  | 'easter_egg'
  | 'heart'
  | 'fastball'
  | 'cheer'
  | 'rival_sting';

// Note frequency table (Hz), 0 = rest
const N: Record<string, number> = {
  _: 0,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
  B5: 987.77,
  C6: 1046.5,
};

interface TrackPattern {
  stepMs: number;
  leadType: OscillatorType;
  harmonyType: OscillatorType;
  bassType: OscillatorType;
  leadGain: number;
  harmonyGain: number;
  bassGain: number;
  drumGain: number;
  lead: string[];
  harmony: string[];
  bass: string[];
  /** 'K' kick, 'S' snare, 'H' hihat, 'B' kick+hat, '.' rest */
  drums: string[];
}

const PATTERNS: Record<BgmMode, TrackPattern> = {
  // 1. Bright sunny Kairosoft campus groove (C major -> F -> G7 -> Am -> Dm -> G7, 32 steps)
  campus: {
    stepMs: 240,
    leadType: 'triangle',
    harmonyType: 'sine',
    bassType: 'triangle',
    leadGain: 0.058,
    harmonyGain: 0.024,
    bassGain: 0.052,
    drumGain: 0.028,
    lead: [
      'E5', '_', 'G5', 'A5', 'G5', 'E5', 'C5', 'D5',
      'E5', '_', 'D5', 'C5', 'D5', '_', '_', '_',
      'F5', '_', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5',
      'D5', 'E5', 'G5', 'E5', 'C5', '_', '_', '_',
    ],
    harmony: [
      'C4', 'G4', 'E4', 'G4', 'C4', 'G4', 'E4', 'G4',
      'A3', 'E4', 'C4', 'E4', 'G3', 'D4', 'B3', 'D4',
      'F3', 'C4', 'A3', 'C4', 'C4', 'G4', 'E4', 'G4',
      'D4', 'A4', 'G3', 'D4', 'C4', 'E4', 'G4', '_',
    ],
    bass: [
      'C3', '_', 'G2', '_', 'C3', '_', 'E3', '_',
      'A2', '_', 'E3', '_', 'G2', '_', 'B2', '_',
      'F3', '_', 'C3', '_', 'E3', '_', 'C3', '_',
      'D3', '_', 'G2', '_', 'C3', '_', 'G2', '_',
    ],
    drums: [
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H',
      'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
      'K', 'H', 'S', 'H', 'K', 'S', 'K', 'H',
    ],
  },

  // 2. Koshien Brass Band March (F major / Bb triumphant high-school cheer march, 32 steps)
  match: {
    stepMs: 200,
    leadType: 'square',
    harmonyType: 'triangle',
    bassType: 'triangle',
    leadGain: 0.04,
    harmonyGain: 0.032,
    bassGain: 0.058,
    drumGain: 0.042,
    lead: [
      'F5', 'F5', 'G5', 'A5', 'C6', '_', 'A5', 'G5',
      'Bb5', '_', 'A5', 'G5', 'A5', '_', 'F5', '_',
      'G5', 'G5', 'A5', 'Bb5', 'C6', 'Bb5', 'A5', 'G5',
      'A5', 'C6', 'Bb5', 'G5', 'F5', '_', 'C5', '_',
    ],
    harmony: [
      'A4', '_', 'C5', '_', 'F5', '_', 'C5', '_',
      'D5', '_', 'F5', '_', 'C5', '_', 'A4', '_',
      'Bb4', '_', 'D5', '_', 'E5', '_', 'C5', '_',
      'C5', '_', 'E5', '_', 'A4', '_', 'A4', '_',
    ],
    bass: [
      'F3', '_', 'C3', '_', 'F3', '_', 'A3', '_',
      'Bb2', '_', 'F3', '_', 'F3', '_', 'C3', '_',
      'G3', '_', 'D3', '_', 'C3', '_', 'G3', '_',
      'F3', '_', 'C3', '_', 'F3', 'C3', 'F3', '_',
    ],
    drums: [
      'B', 'H', 'S', 'H', 'B', 'K', 'S', 'H',
      'B', 'H', 'S', 'H', 'K', 'S', 'S', 'H',
      'B', 'H', 'S', 'H', 'B', 'K', 'S', 'H',
      'B', 'S', 'K', 'S', 'B', 'H', 'S', 'S',
    ],
  },

  // 3. Lifelong Rival Showdown (D minor high-tension driving anime duel, 32 steps)
  rival: {
    stepMs: 185,
    leadType: 'sawtooth',
    harmonyType: 'square',
    bassType: 'sawtooth',
    leadGain: 0.034,
    harmonyGain: 0.022,
    bassGain: 0.04,
    drumGain: 0.048,
    lead: [
      'D5', '_', 'F5', 'E5', 'D5', 'A4', 'C5', 'D5',
      'F5', '_', 'G5', 'F5', 'E5', '_', 'A4', '_',
      'Bb5', '_', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5',
      'D5', 'E5', 'F5', 'G5', 'A5', '_', 'A4', '_',
    ],
    harmony: [
      'F4', 'A4', 'F4', 'A4', 'F4', 'A4', 'E4', 'A4',
      'A4', 'D5', 'Bb4', 'D5', 'A4', 'Cs5', 'A4', '_',
      'D5', 'F5', 'C5', 'E5', 'Bb4', 'D5', 'A4', 'C5',
      'G4', 'Bb4', 'A4', 'Cs5', 'D5', '_', 'Cs5', '_',
    ],
    bass: [
      'D3', 'D3', 'A2', 'D3', 'D3', 'D3', 'C3', 'D3',
      'Bb2', 'Bb2', 'F3', 'Bb2', 'A2', 'A2', 'E3', 'A2',
      'Bb2', 'Bb2', 'C3', 'C3', 'D3', 'D3', 'C3', 'C3',
      'G2', 'G2', 'A2', 'A2', 'D3', 'A2', 'D3', '_',
    ],
    drums: [
      'B', 'H', 'S', 'K', 'B', 'K', 'S', 'H',
      'B', 'H', 'S', 'K', 'K', 'S', 'S', 'H',
      'B', 'K', 'S', 'K', 'B', 'K', 'S', 'H',
      'B', 'S', 'K', 'S', 'B', 'S', 'S', 'K',
    ],
  },

  // 4. Youth Story & Sunset Graduation Ballad (G major / E minor nostalgic music-box, 32 steps)
  story: {
    stepMs: 310,
    leadType: 'sine',
    harmonyType: 'triangle',
    bassType: 'sine',
    leadGain: 0.056,
    harmonyGain: 0.026,
    bassGain: 0.044,
    drumGain: 0,
    lead: [
      'B4', '_', 'D5', 'G5', 'Fs5', '_', 'D5', '_',
      'E5', '_', 'D5', 'B4', 'A4', '_', '_', '_',
      'C5', '_', 'B4', 'A4', 'B4', '_', 'D5', 'G5',
      'A5', '_', 'Fs5', 'D5', 'G5', '_', '_', '_',
    ],
    harmony: [
      'G4', 'B4', 'D5', 'B4', 'Fs4', 'A4', 'D5', 'A4',
      'E4', 'G4', 'B4', 'G4', 'D4', 'Fs4', 'A4', 'Fs4',
      'C4', 'E4', 'G4', 'E4', 'G4', 'B4', 'D5', 'B4',
      'A4', 'C5', 'D4', 'Fs4', 'G4', 'B4', 'D5', '_',
    ],
    bass: [
      'G2', '_', '_', '_', 'D3', '_', '_', '_',
      'E3', '_', '_', '_', 'B2', '_', '_', '_',
      'C3', '_', '_', '_', 'G2', '_', '_', '_',
      'A2', '_', 'D3', '_', 'G2', '_', '_', '_',
    ],
    drums: new Array(32).fill('.'),
  },
};

class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: number | null = null;
  private bgmMode: BgmMode | 'none' = 'none';
  private desiredBgmMode: BgmMode | null = null;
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
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'touchend', 'click', 'keydown'];
    const detach = () => {
      for (const ev of events) window.removeEventListener(ev, unlock);
      this.unlockListenersAttached = false;
    };
    const unlock = () => {
      if (!this.ctx) {
        detach();
        return;
      }
      if (this.ctx.state === 'running') {
        detach();
        return;
      }
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx && this.ctx.state === 'running') {
            detach();
          }
        })
        .catch(() => {});
    };
    for (const ev of events) window.addEventListener(ev, unlock, { passive: true });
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

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    try {
      const length = Math.floor(ctx.sampleRate * 0.5);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private clearBgmTimer(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmMode = 'none';
  }

  public getCurrentBgmMode(): BgmMode | 'none' {
    return this.bgmMode;
  }

  public getDesiredBgmMode(): BgmMode | null {
    return this.desiredBgmMode;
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
    delay = 0,
    endFreq?: number
  ): void {
    if (freq <= 0 || gainVal <= 0.0001) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, gainVal), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
      } catch {
        // ignore
      }
      try {
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    gainVal: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
    endFilterFreq?: number
  ): void {
    if (gainVal <= 0.0001) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const buf = this.ensureNoiseBuffer(ctx);
    if (!buf) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    if (endFilterFreq && endFilterFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(endFilterFreq, now + duration);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, gainVal), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playDrumHit(code: string, vol: number): void {
    if (vol <= 0 || code === '.') return;
    if (code === 'K' || code === 'B') {
      // Punchy kick drum (pitch drop sine)
      this.playTone(135, 0.09, 'sine', vol * 1.45, 0, 42);
    }
    if (code === 'S') {
      // Crisp march snare (bandpass noise + body thump)
      this.playNoise(0.085, vol * 0.95, 1900, 'highpass');
      this.playTone(190, 0.055, 'triangle', vol * 0.7, 0, 95);
    }
    if (code === 'H' || code === 'B') {
      // Light hi-hat tick
      this.playNoise(0.035, vol * 0.42, 6500, 'highpass');
    }
  }

  public startBgm(mode: BgmMode): void {
    this.desiredBgmMode = mode;
    if (!this.settings.bgmEnabled) return;
    if (this.bgmMode === mode && this.bgmTimer !== null) return;
    this.clearBgmTimer();
    this.bgmMode = mode;
    this.stepIdx = 0;

    const pattern = PATTERNS[mode];
    const stepSec = pattern.stepMs / 1000;

    const tick = () => {
      if (!this.settings.bgmEnabled) return;
      const vol = this.settings.bgmVolume;
      if (vol <= 0.001) {
        this.stepIdx += 1;
        return;
      }
      const idx = this.stepIdx % pattern.lead.length;

      const leadFreq = N[pattern.lead[idx]] ?? 0;
      const harmFreq = N[pattern.harmony[idx]] ?? 0;
      const bassFreq = N[pattern.bass[idx]] ?? 0;
      const drumCode = pattern.drums[idx] ?? '.';

      if (leadFreq > 0) {
        this.playTone(
          leadFreq,
          stepSec * 0.92,
          pattern.leadType,
          pattern.leadGain * vol
        );
      }
      if (harmFreq > 0) {
        this.playTone(
          harmFreq,
          stepSec * 0.82,
          pattern.harmonyType,
          pattern.harmonyGain * vol
        );
      }
      if (bassFreq > 0) {
        this.playTone(
          bassFreq,
          stepSec * 0.95,
          pattern.bassType,
          pattern.bassGain * vol
        );
      }
      if (pattern.drumGain > 0 && drumCode !== '.') {
        this.playDrumHit(drumCode, pattern.drumGain * vol);
      }

      this.stepIdx += 1;
    };

    if (typeof window !== 'undefined') {
      this.bgmTimer = window.setInterval(tick, pattern.stepMs);
    }
  }

  public stopBgm(): void {
    this.clearBgmTimer();
    this.desiredBgmMode = null;
  }

  public playSfx(kind: SfxKind): void {
    if (!this.settings.sfxEnabled) return;
    const v = 0.16 * this.settings.sfxVolume;
    if (kind === 'click') {
      this.playTone(660, 0.055, 'sine', v * 0.65);
    } else if (kind === 'build') {
      this.playTone(220, 0.08, 'triangle', v);
      this.playTone(330, 0.09, 'triangle', v, 0.06);
      this.playTone(440, 0.12, 'triangle', v * 0.9, 0.12);
    } else if (kind === 'bat') {
      // Crisp metal bat "PING!"
      this.playTone(1480, 0.08, 'sine', v * 1.15);
      this.playTone(2210, 0.14, 'triangle', v * 0.75, 0.01);
    } else if (kind === 'hr') {
      this.playTone(1560, 0.1, 'sine', v * 1.25);
      this.playTone(523.25, 0.12, 'square', v * 0.65, 0.08);
      this.playTone(659.25, 0.12, 'square', v * 0.65, 0.18);
      this.playTone(783.99, 0.14, 'square', v * 0.75, 0.28);
      this.playTone(1046.5, 0.36, 'square', v * 0.85, 0.4);
      // Warm stadium crowd cheer swell
      this.playNoise(0.45, v * 0.5, 950, 'bandpass', 0.15, 1800);
    } else if (kind === 'mitt') {
      // Catcher's mitt "POP!"
      this.playTone(145, 0.07, 'sawtooth', v * 1.05, 0, 70);
    } else if (kind === 'levelup') {
      this.playTone(587.33, 0.09, 'triangle', v);
      this.playTone(783.99, 0.09, 'triangle', v, 0.08);
      this.playTone(1174.66, 0.22, 'triangle', v, 0.16);
    } else if (kind === 'heart') {
      this.playTone(783.99, 0.1, 'sine', v * 0.8);
      this.playTone(1046.5, 0.18, 'sine', v * 0.9, 0.09);
    } else if (kind === 'easter_egg') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.playTone(f, 0.22, 'triangle', v * 1.05, i * 0.08);
      });
    } else if (kind === 'fastball') {
      // 150km/h+ supersonic air-rip swoosh + power impact
      this.playNoise(0.24, v * 0.95, 2800, 'bandpass', 0, 520);
      this.playTone(980, 0.18, 'sawtooth', v * 0.65, 0.02, 220);
      this.playTone(165, 0.1, 'triangle', v * 1.1, 0.19, 65);
    } else if (kind === 'cheer') {
      // Stadium cheer + brass triad
      this.playNoise(0.42, v * 0.55, 1100, 'bandpass', 0, 1750);
      this.playTone(523.25, 0.2, 'triangle', v * 0.7, 0.04);
      this.playTone(659.25, 0.2, 'triangle', v * 0.7, 0.1);
      this.playTone(783.99, 0.28, 'triangle', v * 0.8, 0.16);
    } else if (kind === 'rival_sting') {
      // Dramatic lifelong rival entrance sting
      this.playTone(146.83, 0.32, 'sawtooth', v * 0.95, 0, 110);
      this.playTone(220.0, 0.28, 'square', v * 0.55, 0.05);
      this.playTone(329.63, 0.34, 'square', v * 0.5, 0.1);
    }
  }
}

export const audioEngine = new AudioEngine();
