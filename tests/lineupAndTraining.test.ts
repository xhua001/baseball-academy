import { describe, expect, it } from 'vitest';
import {
  FIELD_POSITIONS,
  assignFieldPositionPlayer,
  buildFieldDiamondSlots,
  createInitialRoster,
  createProtagonist,
  generateTeammate,
} from '../src/engine/protagonist';
import {
  getRecommendedTraits,
  getTrainingRecommendations,
} from '../src/engine/trainingAdvice';
import type { Player } from '../src/engine/types';

const baseAppearance = {
  hairStyle: 1,
  hairColor: '#1f2947',
  eyeStyle: 0,
  accessory: 0,
  uniformId: 'classic_stripe',
};

function buildSampleRoster(): Player[] {
  const pro = createProtagonist({
    name: '青空翼',
    gender: 'male',
    position: 'SS',
    appearance: baseAppearance,
  });
  const roster = createInitialRoster(pro);
  // Ensure there is also a spare eligible pitcher on the bench
  const sparePitcher = generateTeammate('bench_p', 'P', 1, 20, 'classic_stripe');
  sparePitcher.battingOrder = null;
  sparePitcher.isStartingPitcher = false;
  roster.push(sparePitcher);
  return roster;
}

describe('Baseball Field Diamond Lineup & Smart Training Advice', () => {
  it('maps all 9 diamond positions cleanly with a valid starting pitcher at P', () => {
    const roster = buildSampleRoster();
    const slots = buildFieldDiamondSlots(roster);

    const occupiedIds = new Set<string>();
    for (const pos of FIELD_POSITIONS) {
      const occupant = slots[pos];
      expect(occupant).not.toBeNull();
      expect(occupiedIds.has(occupant!.id)).toBe(false);
      occupiedIds.add(occupant!.id);
    }
    expect(slots.P?.isStartingPitcher).toBe(true);
  });

  it('replaces a fielder with a bench player while preserving unique 1..9 batting orders', () => {
    const roster = buildSampleRoster();
    const benchPlayer = roster.find((p) => p.battingOrder === null && p.position !== 'P')!;
    const slotsBefore = buildFieldDiamondSlots(roster);
    const oldLF = slotsBefore.LF!;
    const oldLFOrder = oldLF.battingOrder;

    assignFieldPositionPlayer(roster, 'LF', benchPlayer.id);

    const slotsAfter = buildFieldDiamondSlots(roster);
    expect(slotsAfter.LF?.id).toBe(benchPlayer.id);
    expect(benchPlayer.battingOrder).toBe(oldLFOrder);
    expect(oldLF.battingOrder).toBeNull();

    const orders = roster
      .map((p) => p.battingOrder)
      .filter((n): n is number => n !== null)
      .sort((a, b) => a - b);
    expect(orders).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('swaps two active fielders across diamond positions without disturbing batting orders', () => {
    const roster = buildSampleRoster();
    const before = buildFieldDiamondSlots(roster);
    const cfPlayer = before.CF!;
    const rfPlayer = before.RF!;
    const cfOrder = cfPlayer.battingOrder;
    const rfOrder = rfPlayer.battingOrder;

    assignFieldPositionPlayer(roster, 'CF', rfPlayer.id);

    const after = buildFieldDiamondSlots(roster);
    expect(after.CF?.id).toBe(rfPlayer.id);
    expect(after.RF?.id).toBe(cfPlayer.id);
    expect(rfPlayer.battingOrder).toBe(rfOrder);
    expect(cfPlayer.battingOrder).toBe(cfOrder);
  });

  it('switches the starting pitcher when assigning a player to mound P', () => {
    const roster = buildSampleRoster();
    const oldPitcher = buildFieldDiamondSlots(roster).P!;
    const benchPitcher = roster.find((p) => p.id === 'bench_p')!;

    assignFieldPositionPlayer(roster, 'P', benchPitcher.id);

    const after = buildFieldDiamondSlots(roster);
    expect(after.P?.id).toBe(benchPitcher.id);
    expect(benchPitcher.isStartingPitcher).toBe(true);
    expect(oldPitcher.isStartingPitcher).toBe(false);
  });

  it('highlights role-specific priority training cards and triggers study redline warning', () => {
    const pitcher = generateTeammate('p_test', 'P', 2, 30, 'classic_stripe');
    pitcher.stats.study = 75;
    const pitcherAdv = getTrainingRecommendations(pitcher);
    expect(pitcherAdv.pitching.priority).toBe('primary');
    expect(pitcherAdv.stamina.priority).toBe('secondary');

    const twoWayHero = createProtagonist({
      name: '华堂堂',
      gender: 'male',
      position: 'P',
      appearance: baseAppearance,
    });
    const twoWayAdv = getTrainingRecommendations(twoWayHero);
    expect(twoWayAdv.pitching.priority).toBe('primary');
    expect(twoWayAdv.batting.priority).toBe('primary');

    const catcher = generateTeammate('c_test', 'C', 2, 30, 'classic_stripe');
    catcher.stats.study = 75;
    const catcherAdv = getTrainingRecommendations(catcher);
    expect(catcherAdv.tactics.priority).toBe('primary');

    const outfielder = generateTeammate('cf_test', 'CF', 2, 30, 'classic_stripe');
    outfielder.stats.study = 75;
    const cfAdv = getTrainingRecommendations(outfielder);
    expect(cfAdv.batting.priority).toBe('primary');
    expect(cfAdv.stamina.priority).toBe('secondary');

    const lowStudyBatter = generateTeammate('low_study', '1B', 1, 20, 'classic_stripe');
    lowStudyBatter.stats.study = 40;
    const lowStudyAdv = getTrainingRecommendations(lowStudyBatter);
    expect(lowStudyAdv.tactics.priority).toBe('warning');
    expect(lowStudyAdv.tactics.badge).toBe('⚠️ 防挂科优先');
  });

  it('recommends fitting traits per position, power profile, and low academic score', () => {
    const pitcher = generateTeammate('trait_p', 'P', 2, 30, 'classic_stripe');
    pitcher.traits = [];
    const pitcherTraits = getRecommendedTraits(pitcher);
    expect(pitcherTraits.doctor_k).toBeTruthy();
    expect(pitcherTraits.iron_arm).toBeTruthy();

    const firstBaseman = generateTeammate('trait_1b', '1B', 2, 30, 'classic_stripe');
    firstBaseman.traits = [];
    firstBaseman.stats.study = 45;
    const fbTraits = getRecommendedTraits(firstBaseman);
    expect(fbTraits.power_hitter).toBeTruthy();
    expect(fbTraits.bases_loaded_king).toBeTruthy();
    expect(fbTraits.honor_student).toBeTruthy();
  });
});
