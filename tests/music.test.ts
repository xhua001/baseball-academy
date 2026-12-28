import { afterEach, describe, expect, it, vi } from 'vitest';
import { audioEngine } from '../src/engine/audioEngine';
import { prepareBgm, resumeBgmOffset } from '../src/engine/bgmPlayback';
import { matchMusic } from '../src/engine/matchMusic';
import type { MatchState } from '../src/engine/types';

const game = { inning: 5, playerWon: false, finished: false, tournament: 'summer' as const,
  playerScore: 3, rivalScore: 2, pausedForClutch: null };
const settings = { bgmEnabled: true, sfxEnabled: true, bgmVolume: .4, sfxVolume: .6, fpsCap: 60 as const };

describe('配乐循环与响度', () => {
  it.each([44100, 48000])('保留首播、双声道平滑衔接，跨多次循环后可续播 (%i Hz)', rate => {
    const length = Math.round(74.92 * rate);
    const channels = [new Float32Array(length).fill(0.5), new Float32Array(length).fill(-0.5)];
    const period = Math.round(74.62 * rate);
    for (const samples of channels) samples.fill(0, period);
    const buffer = { length, sampleRate: rate, duration: length / rate, numberOfChannels: 2,
      getChannelData: (ch: number) => channels[ch] } as AudioBuffer;
    const track = prepareBgm('match', 1765497, buffer);
    expect(track.trim).toBeCloseTo(10 ** (-3.2 / 20));
    expect(track.loopStart).toBeCloseTo(.22);
    expect(track.loopEnd).toBeCloseTo(74.84);
    for (const [i, samples] of channels.entries()) {
      const head = i ? -.5 : .5;
      expect(samples[0]).toBe(head);
      expect(samples[period]).toBe(0);
      expect(samples[period + Math.round(rate * .11)]).toBeCloseTo(head / 2);
      expect(samples[Math.round(track.loopEnd * rate) - 1]).toBe(head);
    }
    expect(resumeBgmOffset(track, .05)).toBeCloseTo(.05);
    expect(resumeBgmOffset(track, track.loopEnd)).toBeCloseTo(track.loopStart);
    expect(resumeBgmOffset(track, track.loopEnd + 74.62 * 3 + .7)).toBeCloseTo(.92);
  });

  it('凯旋 A 仅在播放增益应用 -2.3 dB，循环在尾部静音前回接', () => {
    const sampleRate = 48000;
    const pcm = new Float32Array(Math.round(65.0135 * sampleRate));
    pcm.fill(.5, 0, sampleRate);
    const buffer: AudioBuffer = { sampleRate, length: pcm.length, duration: pcm.length / sampleRate,
      numberOfChannels: 1, getChannelData: () => pcm, copyFromChannel: vi.fn(), copyToChannel: vi.fn() };
    const track = prepareBgm('victory', 1561785, buffer);
    expect(20 * Math.log10(track.trim)).toBeCloseTo(-2.3, 5);
    expect(pcm[0]).toBe(.5);
    expect(track.loopStart).toBeCloseTo(.29);
    expect(track.loopEnd).toBeCloseTo(64.73);
    expect(pcm[Math.round(track.loopEnd * sampleRate) - 1]).toBe(.5);
    expect(resumeBgmOffset(track, 64.74)).toBeCloseTo(.30);
  });

  it('旧胜利曲、其他版本及不匹配的解码时长保持原音量和整曲循环', () => {
    const buffer = { duration: 74.92 } as AudioBuffer;
    for (const track of [
      prepareBgm('victory', 1563335, { duration: 97.627 } as AudioBuffer),
      prepareBgm('victory', 2141817, { duration: 89.174 } as AudioBuffer),
      prepareBgm('victory', 1561785, { duration: 60 } as AudioBuffer),
      prepareBgm('match', 1661834, buffer),
      prepareBgm('match', 1765497, { duration: 70 } as AudioBuffer),
    ]) {
      expect(track.trim).toBe(1);
      expect(track.loopStart).toBe(0);
      expect(track.loopEnd).toBe(track.buffer.duration);
      expect(resumeBgmOffset(track, track.loopEnd + .2)).toBeCloseTo(.2);
    }
  });
});

describe('音乐场景', () => {
  it('比分接近的末局和关键指令优先于宿敌，普通局不抢曲', () => {
    expect(matchMusic(game, true)).toBe('rival');
    expect(matchMusic({ ...game, inning: 8 }, true)).toBe('clutch');
    expect(matchMusic({ ...game, inning: 11 }, false)).toBe('clutch');
    expect(matchMusic({ ...game, inning: 9, playerScore: 8 }, false)).toBe('match');
    expect(matchMusic({ ...game, pausedForClutch: {} as MatchState['pausedForClutch'] }, false)).toBe('clutch');
  });
  it('只有正式单场冠军和赛会决赛获胜响起夺冠曲', () => {
    const win = { ...game, finished: true, playerWon: true };
    expect(matchMusic(win, true)).toBe('victory');
    expect(matchMusic(win, false, 5)).toBe('victory');
    expect(matchMusic(win, true, 4)).toBe('rival');
    expect(matchMusic({ ...win, tournament: 'practice' }, false)).toBe('match');
    expect(matchMusic({ ...win, playerWon: false }, false, 5)).toBe('match');
  });
  afterEach(() => {
    audioEngine.stopBgm();
    audioEngine.setHidden(false);
    audioEngine.updateSettings(settings);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('静音及隐藏时仅保存最新场景', () => {
    audioEngine.startBgm('title');
    audioEngine.setHidden(true);
    audioEngine.startBgm('camp');
    audioEngine.updateSettings({ ...settings, bgmEnabled: false });
    audioEngine.setHidden(false);
    expect(audioEngine.getCurrentBgmMode()).toBe('none');
    audioEngine.startBgm('graduation');
    audioEngine.updateSettings(settings);
    expect(audioEngine.getCurrentBgmMode()).toBe('graduation');
  });
  it('慢解码不能覆盖更新的场景，重复打开同一场景不重播', async () => {
    const start = vi.fn();
    const stop = vi.fn();
    const fade = vi.fn();
    const pending: Array<(buffer: {duration: number}) => void> = [];
    class Context {
      state = 'running';
      currentTime = 7;
      decodeAudioData() { return new Promise(resolve => pending.push(resolve)); }
      createBufferSource() { return { start, stop, connect: vi.fn() }; }
      createGain() {
        return { connect: vi.fn(), gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(), setTargetAtTime: fade } };
      }
    }
    vi.stubGlobal('window', { AudioContext: Context });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));
    audioEngine.startBgm('campus');
    await vi.waitFor(() => expect(pending.length).toBe(1));
    audioEngine.startBgm('date');
    await vi.waitFor(() => expect(pending.length).toBe(2));
    pending[1]({ duration: 92 });
    await Promise.resolve();
    pending[0]({ duration: 98 });
    await Promise.resolve();
    audioEngine.startBgm('date', true);
    expect(start).toHaveBeenCalledTimes(1);
    expect(fade.mock.calls.at(-1)?.[0]).toBeCloseTo(.4 * .42);
    expect(audioEngine.getCurrentBgmMode()).toBe('date');
    audioEngine.startBgm('date');
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
    audioEngine.startBgm('story', true);
    expect(fade.mock.calls.at(-1)?.[0]).toBeCloseTo(.4 * .42);
    await vi.waitFor(() => expect(warning).toHaveBeenCalledOnce());
    expect(audioEngine.getCurrentBgmMode()).toBe('date');
    expect(audioEngine.getDesiredBgmMode()).toBe('story');
    audioEngine.setHidden(true);
    expect(stop).toHaveBeenCalled();
  });
});
