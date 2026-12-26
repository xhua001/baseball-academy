import { afterEach, describe, expect, it, vi } from 'vitest';
import { RIVAL_MAP } from '../src/data/rivals';
import { VOICE_CLIPS } from '../src/data/voiceManifest';
import { audioEngine } from '../src/engine/audioEngine';
import {
  computeDuelWindows, duelAccuracy, pitchChoices, resolveClutchBattingResult,
  resolveClutchPitchingResult, shouldTriggerClutchDuel,
} from '../src/engine/clutchDuelEngine';
import { applyMatchRewards, createMatchState, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { loadSettings } from '../src/engine/saveManager';
import { createNewGameState } from '../src/engine/seasonEngine';
import { makeSignature } from '../src/engine/zoneAndSignatureEngine';

function fixture() {
  const state = createNewGameState('申江', {
    name: '小林', position: 'P', gender: 'male',
    appearance: { hairStyle: 1, hairColor: '#333', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
  const player = state.roster[0];
  Object.assign(player, { battingOrder: 1, isStartingPitcher: true, traits: [], equipmentIds: [], pitches: [] });
  Object.assign(player.stats, { contact: 45, power: 45, control: 45, velocity: 135 });
  state.roster = [player];
  const match = createMatchState(state, RIVAL_MAP.river_side, 'practice', '练习赛');
  return { state, player, match };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Clutch duel eligibility and timing', () => {
  it('distinguishes close late innings from early pressure on the bases', () => {
    const { match, state } = fixture();
    const eligible = () => shouldTriggerClutchDuel(match, state, !match.isTop);
    match.inning = 6;
    expect(eligible()).toBe(false);
    match.inning = 7;
    match.playerScore = 2;
    expect(eligible()).toBe(true);
    match.playerScore = 3;
    expect(eligible()).toBe(false);
    match.inning = 1;
    match.isTop = false;
    match.bases = [true, true, true];
    expect(eligible()).toBe(true);
    match.bases = [false, true, false];
    match.outs = 1;
    expect(eligible()).toBe(false);
    match.outs = 2;
    expect(eligible()).toBe(true);
    match.bases = [true, false, false];
    expect(eligible()).toBe(false);
    match.rival = RIVAL_MAP.summer_emperor;
    expect(eligible()).toBe(true);
    match.rival = { ...RIVAL_MAP.river_side, proWorldAce: true };
    expect(eligible()).toBe(true);
    match.rival = RIVAL_MAP.summer_dragon;
    match.isTop = true;
    expect(eligible()).toBe(false);
    match.boxScore.rivalBatterIdx = 3;
    expect(eligible()).toBe(true);
  });

  it('honors the third and final opportunity, global preferences and game end', () => {
    const { match, state } = fixture();
    match.inning = 9;
    const eligible = (clutchManualEnabled = true, reducedMotion = false) =>
      shouldTriggerClutchDuel(match, { ...state, settings: { clutchManualEnabled, reducedMotion } }, false);
    match.clutchDuelCount = 2;
    expect(eligible()).toBe(true);
    expect(eligible(false)).toBe(false);
    expect(eligible(true, true)).toBe(false);
    match.clutchDuelCount++;
    expect(eligible()).toBe(false);
    match.clutchDuelCount = 0;
    match.finished = true;
    expect(eligible()).toBe(false);
  });

  it('widens both rings and slows the swing as contact, power and Zone improve', () => {
    const { match, state, player } = fixture();
    const window = () => computeDuelWindows(player, { ...state, zone: match.zone }, 'batting', 4);
    const base = window();
    player.stats.contact += 20;
    const contact = window();
    expect(contact.perfectRadius).toBeGreaterThan(base.perfectRadius);
    player.stats.power += 20;
    const power = window();
    expect(power.goodRadius).toBeGreaterThan(contact.goodRadius);
    match.zone.activePlayerIds = [player.id];
    match.zone.turnsRemaining[player.id] = 2;
    const zone = window();
    expect(zone.perfectRadius).toBeGreaterThan(power.perfectRadius);
    expect(zone.goodRadius).toBeGreaterThan(zone.perfectRadius);
    expect(zone.speedFactor).toBeLessThan(base.speedFactor);
    expect(match.zone.turnsRemaining[player.id]).toBe(2);
  });

  it('applies the matching signature, notebook, and coach bonus independently', () => {
    const { state, player } = fixture();
    const window = (talentSweetSpotBonus = 0) =>
      computeDuelWindows(player, { ...state, talentSweetSpotBonus }, 'batting', 4);
    const base = window().perfectRadius;
    expect(window(0.25).perfectRadius).toBeGreaterThan(base);
    player.equipmentIds = ['heirloom_zhiqiu'];
    expect(window().perfectRadius).toBeGreaterThan(base);
    player.equipmentIds = [];
    state.v4Gameplay.signatures[player.id] = makeSignature(player.id, {
      name: '长虹', kind: 'batting', styleTag: '强拉长打',
    })!;
    expect(window().perfectRadius).toBeGreaterThan(base);
  });

  it('gives precise pitchers a wider gauge and speeds up all four corners', () => {
    const { state, player } = fixture();
    const base = computeDuelWindows(player, state, 'pitching', 4);
    player.stats.control += 30;
    const center = computeDuelWindows(player, state, 'pitching', 4);
    expect(center.goodRadius).toBeGreaterThan(base.goodRadius);
    for (const corner of [0, 2, 6, 8]) {
      expect(computeDuelWindows(player, state, 'pitching', corner).speedFactor).toBeGreaterThan(center.speedFactor);
    }
  });

  it('keeps the visible band edges in sync with contact, prediction and control grades', () => {
    const { state, player } = fixture();
    const window = computeDuelWindows(player, state, 'batting', 4);
    const gold = duelAccuracy(window.perfectRadius, window);
    const green = duelAccuracy(window.goodRadius, window);
    const outside = duelAccuracy(window.goodRadius + 0.01, window);
    expect(resolveClutchBattingResult(gold, true)).toBe('perfect');
    expect(resolveClutchBattingResult(gold, false)).toBe('good');
    expect(resolveClutchBattingResult(green, true)).toBe('good');
    expect(resolveClutchBattingResult(outside, true)).toBe('miss');
    expect(resolveClutchPitchingResult(gold, 'slider', true)).toBe('perfect');
    expect(resolveClutchPitchingResult(green, 'fastball', false)).toBe('good');
    expect(resolveClutchPitchingResult(outside, 'slider', true)).toBe('miss');
  });

  it('offers only the fastball, mastered pitches and the pitcher’s own signature', () => {
    const { state, player } = fixture();
    player.pitches = [{ pitchId: 'slider', level: 2 }];
    const move = makeSignature(player.id, { name: '风暴', styleTag: '横扫滑球', kind: 'pitch' })!;
    state.v4Gameplay.signatures[player.id] = move;
    expect(pitchChoices(player, state).map(p => p.id)).toEqual(['fastball', 'slider', move.id]);
  });

  it('pauses only once before an actual PA and auto-resolves it like the ordinary simulation', () => {
    const { state, match } = fixture();
    match.inning = 7;
    const ordinary = structuredClone(match);
    const settings = { clutchManualEnabled: true, reducedMotion: false };
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    stepMatchPlateAppearance(match, state, null, false, false, undefined, settings);
    expect(match.clutchDuel?.mode).toBe('pitching');
    expect(match.clutchDuelCount).toBe(1);
    expect(match.boxScore.strikeZoneGrid.every(c => c.total === 0)).toBe(true);
    expect(match.pitcherStaminaLeft).toBe(ordinary.pitcherStaminaLeft);
    stepMatchPlateAppearance(match, state, null, false, false, undefined, settings);
    expect(match.clutchDuelCount).toBe(1);
    stepMatchPlateAppearance(match, state, null, true);
    stepMatchPlateAppearance(ordinary, state, null, true);
    expect(match.clutchDuel).toBeFalsy();
    expect(match.clutchDuelCount).toBe(1);
    expect(match.pitcherStaminaLeft).toBe(ordinary.pitcherStaminaLeft);
    expect(match.rivalHits).toBe(ordinary.rivalHits);
    expect(match.outs).toBe(ordinary.outs);
    expect(match.boxScore).toEqual(ordinary.boxScore);
    expect(match.boxScore.strikeZoneGrid.reduce((n, cell) => n + cell.total, 0)).toBe(1);
  });

  it('defers a chosen tactic and its cost through the duel until the swing', () => {
    const { state, match } = fixture();
    const settings = { clutchManualEnabled: true };
    match.isTop = false;
    match.bases = [true, true, true];
    match.spiritGauge = 100;
    stepMatchPlateAppearance(match, state, null, false, false, undefined, settings);
    expect(match.pausedForClutch).toBeTruthy();
    expect(match.clutchDuelCount).toBe(0);
    stepMatchPlateAppearance(match, state, 'youth_spirit', true, false, undefined, settings);
    expect(match.clutchDuel?.mode).toBe('batting');
    expect(match.spiritGauge).toBe(100);
    expect(match.playerBatterIdx).toBe(0);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    stepMatchPlateAppearance(match, state, null, true, false,
      { grade: 'perfect', targetZone: match.clutchDuel!.targetZone }, settings);
    expect(match.spiritGauge).toBe(58);
    expect(match.playerBatterIdx).toBe(1);
    expect(match.lastVoiceCue).toBe('grand_slam');
    expect(match.boxScore.inningRunsPlayer[0]).toBe(4);
  });

  it('resolves a perfect swing even on a would-be out and records its zone', () => {
    const { state, match, player } = fixture();
    match.isTop = false;
    match.inning = 7;
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    stepMatchPlateAppearance(match, state, null, true, false, { grade: 'perfect', targetZone: 6 });
    expect(match.boxScore.batters[player.id]).toMatchObject({ ab: 1, hits: 1, doubles: 1, strikeouts: 0 });
    expect(match.boxScore.battingGrid[6]).toMatchObject({ hits: 1, total: 1 });
    expect(match.outs).toBe(0);
  });

  it('turns a perfect corner into a K and a missed corner into a hittable center pitch', () => {
    const { state, match, player } = fixture();
    const miss = structuredClone(match);
    const pitch = { pitchId: 'fastball', targetZone: 0 };
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValueOnce(0.72).mockReturnValue(0.1);
    stepMatchPlateAppearance(match, state, null, true, false, { ...pitch, grade: 'perfect' });
    stepMatchPlateAppearance(miss, state, null, true, false, { ...pitch, grade: 'miss' });
    expect(match.boxScore.pitchingGrid[0]).toMatchObject({ strikeouts: 1, total: 1 });
    expect(match.boxScore.pitchers[player.id].strikeouts).toBe(1);
    expect(miss.boxScore.pitchingGrid[4]).toMatchObject({ hits: 1, total: 1 });
    expect(miss.lastVoiceCue).toBe('home_run');
  });
});

describe('Buffered box score', () => {
  it('credits both sides of a two-way game once, preserving existing totals and the roster until settlement', () => {
    const { match, state, player } = fixture();
    player.seasonStats = { hr: 2, hits: 7, strikeouts: 9, gamesPlayed: 4, wins: 3 };
    Object.assign(player, { careerHR: 10, careerHits: 32, careerStrikeouts: 47 });
    const before = structuredClone(state.roster);
    const box = match.boxScore;
    expect(box.strikeZoneGrid).toHaveLength(9);
    expect(box.strikeZoneGrid.every(c => c.total === 0)).toBe(true);
    match.inning = 9;
    match.outs = 2;
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.95).mockReturnValue(0);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.isTop).toBe(false);
    expect(box.pitchers[player.id]).toMatchObject({ outs: 1, strikeouts: 1, hits: 0, er: 0 });
    expect(box.pitchers[player.id].pitches).toBeGreaterThanOrEqual(3);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.finished).toBe(true);
    expect(box.batters[player.id]).toMatchObject({ ab: 1, hits: 1, hr: 1, rbi: 1, strikeouts: 0 });
    expect(box.playerHits).toBe(1);
    expect(box.inningRunsPlayer[8]).toBe(1);
    expect(box.strikeZoneGrid.reduce((n, c) => n + c.total, 0)).toBe(2);
    expect(box.battingGrid.reduce((n, c) => n + c.hits, 0)).toBe(1);
    expect(box.pitchingGrid.reduce((n, c) => n + c.strikeouts, 0)).toBe(1);
    expect(state.roster).toEqual(before);
    applyMatchRewards(state, match);
    expect(player.seasonStats).toMatchObject({ hr: 3, hits: 8, strikeouts: 10, gamesPlayed: 5, wins: 4 });
    expect(player).toMatchObject({ careerHR: 11, careerHits: 33, careerStrikeouts: 48 });
    const settled = structuredClone(player);
    applyMatchRewards(state, match);
    expect(player).toEqual(settled);
  });

  it('charges an inherited runner to the original pitcher after a relief home run', () => {
    const { state, player, match } = fixture();
    const relief = { ...structuredClone(player), id: 'relief', isStartingPitcher: false, battingOrder: null };
    state.roster.push(relief);
    stepMatchPlateAppearance(match, state, 'intentional_walk', true);
    expect(match.boxScore.pitchers[player.id]).toMatchObject({ bb: 1, er: 0, pitches: 0, hits: 0 });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    stepMatchPlateAppearance(match, state, 'change_pitcher', true);
    const box = match.boxScore;
    expect(box.pitchers[player.id]).toMatchObject({ bb: 1, er: 1, hits: 0 });
    expect(box.pitchers[relief.id]).toMatchObject({ bb: 0, er: 1, hits: 1 });
    expect(box.inningRunsRival[0]).toBe(2);
    expect(box.rivalHits).toBe(1);
    expect(match.rivalScore).toBe(2);
  });

  it('counts two pitcher outs but one plate appearance when a double play ends the inning', () => {
    const { match, state, player } = fixture();
    player.equipmentIds = ['canvas_glove'];
    state.equipmentStars = { canvas_glove: 5 };
    match.outs = 1;
    match.bases = [true, false, false];
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.9).mockReturnValueOnce(0.99).mockReturnValue(0);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.lastVoiceCue).toBe('double_play');
    expect(match.isTop).toBe(false);
    expect(match.boxScore.pitchers[player.id].outs).toBe(2);
    expect(match.boxScore.pitchingGrid.reduce((n, cell) => n + cell.total, 0)).toBe(1);
  });

  it('counts a sacrifice RBI without recording an at-bat, hit or strikeout', () => {
    const { state, player, match } = fixture();
    match.isTop = false;
    match.bases = [false, false, true];
    stepMatchPlateAppearance(match, state, 'bunt', true);
    expect(match.boxScore.batters[player.id]).toMatchObject({ ab: 0, hits: 0, rbi: 1, strikeouts: 0 });
    expect(match.boxScore.inningRunsPlayer[0]).toBe(1);
    expect(match.playerBatterIdx).toBe(1);
    expect(match.outs).toBe(1);
  });

  it('does not charge a plate appearance on a caught steal', () => {
    const { state, player, match } = fixture();
    match.isTop = false;
    match.bases = [true, false, false];
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    stepMatchPlateAppearance(match, state, 'steal', true);
    expect(match.boxScore.batters[player.id]?.ab ?? 0).toBe(0);
    expect(match.boxScore.strikeZoneGrid.every(c => c.total === 0)).toBe(true);
    expect(match.playerBatterIdx).toBe(0);
    expect(match.outs).toBe(1);
  });
});

describe('Offline voices and settings', () => {
  it('has five complete heroine packs, distinct voice IDs and all twelve calls', () => {
    const heroines = ['xiaoxia', 'zhiqiu', 'shuyao', 'wen_zhixia', 'lu_zhaoning'];
    const cues = ['greet', 'encourage', 'date', 'act3', 'cheer', 'confess'];
    const calls = ['play_ball', 'strike_out', 'home_run', 'grand_slam', 'double_play', 'diving_catch',
      'zone_awake', 'rival_duel', 'clutch_time', 'victory', 'champion', 'award_ceremony'];
    expect(VOICE_CLIPS).toHaveLength(42);
    const girls = VOICE_CLIPS.filter(c => c.kind === 'heroine');
    expect(new Set(girls.map(c => c.voice)).size).toBe(5);
    expect(girls.map(c => c.id).sort()).toEqual(heroines.flatMap(h => cues.map(cue => h + '_' + cue)).sort());
    expect(VOICE_CLIPS.filter(c => c.kind === 'announcer').map(c => c.id).sort()).toEqual(calls.sort());
    for (const c of VOICE_CLIPS) {
      expect(c.text).toMatch(/[\u4e00-\u9fff]/);
      expect(c.path).toBe('./assets/voice/' + c.id + '.mp3');
    }
  });

  it('migrates partial settings, rejects malformed values and preserves mute and auto', () => {
    const getItem = vi.fn((): string | null => null);
    vi.stubGlobal('localStorage', { getItem });
    const defaults = { voiceVolume: 0.9, voiceEnabled: true, clutchManualEnabled: true };
    expect(loadSettings()).toMatchObject(defaults);
    getItem.mockReturnValue('{"bgmVolume":0.2,"voiceVolume":"0","voiceEnabled":null,"clutchManualEnabled":0}');
    expect(loadSettings()).toMatchObject({ ...defaults, bgmVolume: 0.2 });
    const muted = { voiceVolume: 0, voiceEnabled: false, clutchManualEnabled: false };
    getItem.mockReturnValue(JSON.stringify(muted));
    expect(loadSettings()).toMatchObject(muted);
  });

  it('handles missing clips, ducks only during playback, caches audio and stops on hide', async () => {
    const ramp = vi.fn();
    const start = vi.fn();
    const stop = vi.fn();
    class Context {
      state = 'running';
      currentTime = 2;
      async decodeAudioData() { return { duration: 6 }; }
      createBufferSource() { return { connect: vi.fn(), disconnect: vi.fn(), start, stop }; }
      createGain() {
        return {
          connect: vi.fn(), disconnect: vi.fn(),
          gain: { cancelAndHoldAtTime: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: ramp },
        };
      }
    }
    const request = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    vi.stubGlobal('window', { AudioContext: Context });
    vi.stubGlobal('fetch', request);
    const settings = loadSettings();
    try {
      audioEngine.updateSettings({ ...settings, voiceEnabled: false });
      await expect(audioEngine.playVoice('play_ball')).resolves.toBe(false);
      expect(request).not.toHaveBeenCalled();
      audioEngine.updateSettings(settings);
      request.mockRejectedValueOnce(new Error('offline'));
      await expect(audioEngine.playVoice('play_ball')).resolves.toBe(false);
      expect(start).not.toHaveBeenCalled();
      audioEngine.startBgm('match');
      await vi.waitFor(() => expect(start).toHaveBeenCalledOnce());
      await expect(audioEngine.playVoice('home_run')).resolves.toBe(true);
      expect(ramp).toHaveBeenLastCalledWith(0.4, expect.any(Number));
      audioEngine.stopVoice();
      expect(ramp).toHaveBeenLastCalledWith(1, 2.3);
      request.mockClear();
      await expect(audioEngine.playVoice('home_run')).resolves.toBe(true);
      expect(request).not.toHaveBeenCalled();
      audioEngine.setHidden(true);
      expect(stop).toHaveBeenCalledTimes(3); // both voice instances and the soundtrack
      await expect(audioEngine.playVoice('home_run')).resolves.toBe(false);
    } finally {
      audioEngine.stopVoice();
      audioEngine.stopBgm();
      audioEngine.setHidden(false);
      audioEngine.updateSettings(settings);
    }
  });
});
