import { afterEach, describe, expect, it, vi } from 'vitest';
import { RIVAL_SCHOOLS } from '../../data/rivals';
import {
  evaluateMatchCutin, getCampusFestivalMode, getCampusTimeOfDay, getStadiumVisualTier, type CutinContext,
} from '../animationV4';
import { createMatchState, stepMatchPlateAppearance } from '../matchEngine';
import { createNewGameState } from '../seasonEngine';

const routine: CutinContext = { play: 'out', inning: 1, outs: 0, bases: [false, false, false] };
const strikeout: CutinContext = { ...routine, play: 'strikeout' };
const crisis: CutinContext = { ...routine, play: 'crisis', heroineId: 'xiaoxia', bondLevel: 3 };

describe('key moments', () => {
  it('reserves magic pitches for high-leverage strikeouts', () => {
    expect(evaluateMatchCutin(strikeout)).toBeNull();
    expect(evaluateMatchCutin({ ...strikeout, inning: 6, outs: 2 })).toBeNull();
    expect(evaluateMatchCutin({ ...routine, inning: 9, outs: 2, rivalDuel: true })).toBeNull();
    for (const situation of [
      { inning: 7, outs: 2 }, { inning: 9 }, { inning: 11 }, { rivalDuel: true },
      { bases: [true, true, true] as CutinContext['bases'] }, { youthSpirit: true },
    ]) {
      expect(evaluateMatchCutin({ ...strikeout, ...situation })?.kind).toBe('magic_pitch');
    }
  });

  it('bounds exit speed and carry without consuming randomness', () => {
    const hr: CutinContext = { ...routine, play: 'hr', name: '阿海', runs: 4 };
    const random = vi.spyOn(Math, 'random');
    try {
      expect(evaluateMatchCutin({ ...hr, power: NaN })).toEqual(evaluateMatchCutin(hr));
      expect(random).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
    }
    expect(evaluateMatchCutin({ ...hr, power: -50 })).toMatchObject({
      kind: 'homerun_arc', exitVelocityKmh: 144, distanceMeters: 102, pitcherOrBatterName: '阿海',
    });
    expect(evaluateMatchCutin({ ...hr, power: 500 })).toMatchObject({
      exitVelocityKmh: 192, distanceMeters: 144, title: '满贯全垒打',
    });
  });

  it('distinguishes two defensive highlights and gates cheers by presence, crisis and bond', () => {
    expect(evaluateMatchCutin({ ...routine, play: 'great_catch' })?.kind).toBe('diving_catch');
    expect(evaluateMatchCutin({ ...routine, play: 'double_play' })?.title).toBe('双杀连线');
    expect(evaluateMatchCutin({ ...crisis, bondLevel: 2 })).toBeNull();
    expect(evaluateMatchCutin({ ...crisis, heroineId: undefined })).toBeNull();
    expect(evaluateMatchCutin({ ...crisis, play: 'out' })).toBeNull();
    expect(evaluateMatchCutin(crisis)).toMatchObject({ kind: 'heroine_cheer', heroineId: 'xiaoxia' });
  });

  it('suppresses every kind under reduced motion', () => {
    for (const play of ['strikeout', 'hr', 'great_catch', 'crisis'] as const) {
      expect(evaluateMatchCutin({ ...crisis, play, inning: 9, reducedMotion: true })).toBeNull();
    }
  });
});

function fixture() {
  const state = createNewGameState('', {
    name: '', gender: 'male', position: 'P',
    appearance: { hairStyle: 0, hairColor: '#1e293b', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
  const rival = RIVAL_SCHOOLS.find(r => r.tier === 'practice')!;
  const match = createMatchState(state, rival, 'practice', '练习赛');
  return { match, state };
}

describe('plate appearance integration', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('ignores a high bond with an off-duty manager', () => {
    const { match, state } = fixture();
    state.romance.zhiqiu.bondLevel = 5;
    state.romance.xiaoxia.bondLevel = 2;
    match.bases = [true, true, true];
    const before = match.spiritGauge;
    stepMatchPlateAppearance(match, state);
    expect(match.pausedForClutch).toBeTruthy();
    expect(match.lastCutin).toBeNull();
    expect(match.spiritGauge).toBe(before);
  });

  it.each([true, false])('grants one passive boost before tactics, reducedMotion=%s', reduced => {
    const { match, state } = fixture();
    state.romance.xiaoxia.bondLevel = 3;
    match.bases = [true, true, true];
    stepMatchPlateAppearance(match, state, null, false, reduced);
    expect(match.lastCutin?.kind).toBe(reduced ? undefined : 'heroine_cheer');
    expect(match.spiritGauge).toBe(100);
    expect(match.managerCheerUsed).toBe(false);
    expect(match.pausedForClutch?.availableTactics).toContain('youth_spirit');
    match.spiritGauge = 20;
    stepMatchPlateAppearance(match, state, 'intentional_walk', true, reduced);
    stepMatchPlateAppearance(match, state, null, false, reduced);
    expect(match.spiritGauge).toBe(20);
    expect(match.lastCutin).toBeNull();
  });

  it('preserves the pre-out situation when the half inning changes and clears stale events', () => {
    const { match, state } = fixture();
    match.inning = 7;
    match.outs = 2;
    vi.spyOn(Math, 'random').mockReturnValueOnce(.85).mockReturnValue(0);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.isTop).toBe(false);
    expect(match.lastCutin?.kind).toBe('magic_pitch');
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.lastCutin?.kind).toBe('homerun_arc');
    expect(match.lastPlayAnim.type).toBe('hr');
    stepMatchPlateAppearance(match, state, null, true, true);
    expect(match.lastCutin).toBeNull();
    expect(match.lastPlayAnim.type).toBe('hr');
  });

  it('does not manufacture an extra out or repeat a dive every play', () => {
    const { match, state } = fixture();
    match.bases = [false, true, false];
    vi.spyOn(Math, 'random').mockReturnValue(.999);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.lastCutin?.kind).toBe('diving_catch');
    expect(match.outs).toBe(1);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.lastCutin).toBeNull();
    expect(match.outs).toBe(2);
  });
});

describe('Shanghai campus', () => {
  it('cycles through four light states with earlier winter dusk', () => {
    expect([1,2,3,4].map(week => getCampusTimeOfDay(week, 5)))
      .toEqual(['morning','afternoon','sunset','night']);
    expect(getCampusTimeOfDay(2, 1, .9)).toBe('sunset');
    expect(getCampusTimeOfDay(2, 8, .9)).toBe('afternoon');
    expect(getCampusTimeOfDay(4, 8)).toBe('night');
  });

  it('evolves from the practice lot to clay and professional turf', () => {
    const field = { defId: 'infield_ground', level: 3 };
    expect(getStadiumVisualTier([], 10)).toBe(1);
    expect(getStadiumVisualTier([{ ...field, level: 1 }], 10)).toBe(2);
    expect(getStadiumVisualTier([field], 119)).toBe(2);
    expect(getStadiumVisualTier([field], 120)).toBe(3);
    expect(getStadiumVisualTier([{ defId: 'pro_stadium', level: 1 }], 0)).toBe(3);
  });

  it('maps only festival months', () => {
    expect([10,1,5,8,9].map(getCampusFestivalMode)).toEqual([
      'national_day','winter_snow','spring_wutong','summer_fireworks','none',
    ]);
  });
});
