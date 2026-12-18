import { afterEach, describe, expect, it, vi } from 'vitest';
import { audioEngine } from '../src/engine/audioEngine';
import { matchMusic } from '../src/engine/matchMusic';
import type { MatchState } from '../src/engine/types';

const game = { inning: 5, playerWon: false, finished: false, tournament: 'summer' as const,
  playerScore: 3, rivalScore: 2, pausedForClutch: null };
const settings = { bgmEnabled: true, sfxEnabled: true, bgmVolume: .4, sfxVolume: .6, fpsCap: 60 as const };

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
