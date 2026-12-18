import { GameSettings } from './types';

export type BgmMode = 'title' | 'campus' | 'camp' | 'match' | 'rival' | 'clutch'
  | 'date' | 'story' | 'victory' | 'graduation';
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

class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgm: { mode: BgmMode; node: AudioBufferSourceNode; gain: GainNode; started: number } | null = null;
  private outgoing: AudioBufferSourceNode | null = null;
  private loading: AbortController | null = null;
  private desiredBgmMode: BgmMode | null = null;
  private offsets = new Map<BgmMode, number>();
  private dialogue = false;
  private hidden = typeof document !== 'undefined' && document.hidden;
  private unlockListenersAttached = false;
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

  public getCurrentBgmMode(): BgmMode | 'none' {
    if (!this.settings.bgmEnabled || this.hidden) return 'none';
    return this.bgm?.mode ?? (typeof window === 'undefined' ? this.desiredBgmMode : null) ?? 'none';
  }

  public getDesiredBgmMode(): BgmMode | null {
    return this.desiredBgmMode;
  }

  public updateSettings(s: GameSettings): void {
    this.settings = { ...s };
    this.syncMusic();
  }

  public setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.syncMusic();
  }

  public startBgm(mode: BgmMode, dialogue = false): void {
    if (mode !== this.desiredBgmMode) this.cancelLoad();
    if (mode === 'title') this.offsets.clear();
    this.desiredBgmMode = mode;
    this.dialogue = dialogue;
    this.syncMusic();
  }

  public stopBgm(): void {
    this.desiredBgmMode = null;
    this.offsets.clear();
    this.syncMusic();
  }

  private cancelLoad(): void {
    this.loading?.abort();
    this.loading = null;
  }

  private volume(): number {
    return Math.min(1, Math.max(0, this.settings.bgmVolume)) * (this.dialogue ? 0.42 : 1);
  }

  private hold(level: AudioParam, now: number): void {
    if (typeof level.cancelAndHoldAtTime === 'function') {
      level.cancelAndHoldAtTime(now);
    } else {
      const current = level.value;
      level.cancelScheduledValues(now);
      level.setValueAtTime(current, now);
    }
  }

  private retire(fade: number): void {
    // Bound memory even if the player opens several panels during a crossfade.
    this.outgoing?.stop();
    this.outgoing = null;
    const current = this.bgm;
    if (!current || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { mode, node, gain, started } = current;
    if (this.desiredBgmMode === mode || (this.desiredBgmMode && this.desiredBgmMode !== 'title' && mode === 'campus')) {
      this.offsets.set(mode, now - started);
    } else {
      this.offsets.delete(mode);
    }
    this.bgm = null;
    this.hold(gain.gain, now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    this.outgoing = node;
    node.stop(now + fade);
  }

  private syncMusic(): void {
    const mode = this.desiredBgmMode;
    if (!mode || !this.settings.bgmEnabled || this.hidden || this.settings.bgmVolume <= 0) {
      this.cancelLoad();
      this.retire(0);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Duck the previous cue immediately, including time spent decoding the new cue.
    if (this.bgm) {
      const level = this.bgm.gain.gain;
      const now = ctx.currentTime;
      this.hold(level, now);
      level.setTargetAtTime(this.volume(), now, 0.075);
      if (this.bgm.mode === mode) return;
    }
    if (this.loading) return;
    this.loading = new AbortController();
    void this.loadMusic(ctx, mode, this.loading);
  }

  private async loadMusic(ctx: AudioContext, mode: BgmMode, request: AbortController): Promise<void> {
    try {
      const response = await fetch(`./assets/music/${mode}.mp3`, { signal: request.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.arrayBuffer();
      if (request.signal.aborted) return;
      const buffer = await ctx.decodeAudioData(data);
      // decodeAudioData cannot itself be aborted. An older decode must never win.
      if (request.signal.aborted) return;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.loop = true;
      const gain = ctx.createGain();
      node.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      const offset = (this.offsets.get(mode) ?? 0) % buffer.duration;
      const fade = this.bgm ? 0.85 : 0.32;
      this.retire(fade);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(this.volume(), now + fade);
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
        if (this.outgoing === node) this.outgoing = null;
      };
      node.start(now, offset);
      this.bgm = { mode, node, gain, started: now - offset };
    } catch (error) {
      if (!request.signal.aborted) {
        // Keep playing the existing cue. Another request can retry without a reload.
        console.warn('配乐未能加载', mode, error);
      }
    } finally {
      if (this.loading === request) this.loading = null;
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

  public playSfx(kind: SfxKind): void {
    if (this.hidden || !this.settings.sfxEnabled) return;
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
