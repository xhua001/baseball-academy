import { describe, expect, it } from 'vitest';
import {
  advanceKoshienBracket,
  advanceOneMonth,
  createKoshienBracket,
  createNewGameState,
  getCurrentKoshienRival,
  getTournamentForMonth,
} from '../src/engine/seasonEngine';
import { applyMatchRewards, createMatchState } from '../src/engine/matchEngine';
import {
  acquireOrUpgradeEquipmentStar,
  applyLineupPreset,
  autoFillOptimalLineup,
  claimBreakthroughReward,
  computeActiveChemistry,
  createExtractionCampSession,
  finishExtractionCamp,
  forgeUpgradeEquipment,
  getEquipmentStars,
  getPlayerAptitudeForPosition,
  getTraitStars,
  learnOrUpgradePitch,
  learnOrUpgradeTraitStar,
  moveCampCell,
  saveCurrentToLineupPreset,
} from '../src/engine/depthProgressionEngine';
import { getStatCapsForPlayer } from '../src/engine/progressionEngine';
import { RIVAL_MAP } from '../src/data/rivals';

function makeState() {
  return createNewGameState('青空学院', {
    name: '青空翼',
    gender: 'male',
    position: 'P',
    appearance: {
      hairStyle: 0,
      hairColor: '#1f2937',
      eyeStyle: 0,
      accessory: 0,
      uniformId: 'classic_stripe',
    },
  });
}

describe('v1.9 Expansion: Sept Calendar, 32-Team 4 Majors, 5-Star Stacking, Extraction Camp & 3 Presets', () => {
  it('starts academic year in September (month 9) and rolls over Year 1 -> Year 2 after August', () => {
    const st = makeState();
    expect(st.year).toBe(1);
    expect(st.month).toBe(9);
    expect(st.lineupPresets?.length).toBe(3);

    // Advance 12 months (Sep -> Aug -> Sep Year 2)
    for (let i = 0; i < 12; i++) {
      advanceOneMonth(st);
    }
    expect(st.year).toBe(2);
    expect(st.month).toBe(9);
  });

  it('runs all 4 major tournaments (Oct/Jan/May/Aug) as 32-team 5-round brackets with R03 in SF & R01 in Finals', () => {
    const st = makeState();
    expect(getTournamentForMonth(10, 1)?.type).toBe('national_day');
    expect(getTournamentForMonth(1, 1)?.type).toBe('new_year');
    expect(getTournamentForMonth(5, 1)?.type).toBe('spring');
    expect(getTournamentForMonth(8, 1)?.type).toBe('summer');

    const bracket = createKoshienBracket(st, 'summer');
    st.activeBracket = bracket;
    expect(bracket.bracketSize).toBe(32);
    expect(bracket.nodes.length).toBe(31); // 16 + 8 + 4 + 2 + 1

    // Win R1 (32强), R2 (16强), R3 (8强)
    advanceKoshienBracket(st, true, 5, 1);
    expect(bracket.currentRound).toBe(2);
    advanceKoshienBracket(st, true, 6, 2);
    expect(bracket.currentRound).toBe(3);
    advanceKoshienBracket(st, true, 4, 2);
    expect(bracket.currentRound).toBe(4);

    // Round 4 Semifinals opponent must be summer_dragon (R03 黑泽 焰)
    expect(getCurrentKoshienRival(bracket)?.rival.id).toBe('summer_dragon');
    advanceKoshienBracket(st, true, 7, 5);
    expect(bracket.currentRound).toBe(5);

    // Round 5 Finals opponent must be summer_emperor (R01 天城 凛)
    expect(getCurrentKoshienRival(bracket)?.rival.id).toBe('summer_emperor');
    const champ = advanceKoshienBracket(st, true, 3, 2);
    expect(champ.champion).toBe(true);
    expect(bracket.status).toBe('champion');
  });

  it('restricts opponent player recruitment strictly to major tournament wins (never practice matches)', () => {
    const st = makeState();
    const pracMatch = createMatchState(st, RIVAL_MAP['river_side'], 'practice', '练习赛');
    pracMatch.finished = true;
    pracMatch.playerWon = true;
    const pracReward = applyMatchRewards(st, pracMatch, 'early');
    expect(pracReward.canRecruitFromTournament).toBe(false);
    expect(pracReward.forgeMaterialsGain).toBeGreaterThanOrEqual(1);

    const nyMatch = createMatchState(st, RIVAL_MAP['ny_snow_pine'], 'new_year', '新年杯');
    nyMatch.finished = true;
    nyMatch.playerWon = true;
    const nyReward = applyMatchRewards(st, nyMatch);
    expect(nyReward.canRecruitFromTournament).toBe(true);
  });

  it('supports ★1->★5 stacking for both traits and equipment plus forge upgrades', () => {
    const st = makeState();
    const p = st.roster[0];

    for (let target = 1; target <= 5; target++) {
      const res = learnOrUpgradeTraitStar(p, 'power_hitter');
      expect(res.stars).toBe(target);
      expect(getTraitStars(p, 'power_hitter')).toBe(target);
    }
    const overflow = learnOrUpgradeTraitStar(p, 'power_hitter');
    expect(overflow.action).toBe('overflow');

    for (let target = 1; target <= 5; target++) {
      const res = acquireOrUpgradeEquipmentStar(st, 'eq_carbon_bat');
      expect(res.stars).toBe(target);
      expect(getEquipmentStars(st, 'eq_carbon_bat')).toBe(target);
    }

    // Forge upgrade path
    acquireOrUpgradeEquipmentStar(st, 'eq_pro_glove');
    st.forgeMaterials = 5;
    st.funds = 2000;
    const forgeRes = forgeUpgradeEquipment(st, 'eq_pro_glove');
    expect(forgeRes.ok).toBe(true);
    expect(getEquipmentStars(st, 'eq_pro_glove')).toBe(2);
  });

  it('supports position aptitudes, 3 lineup presets, pitch arsenal, breakthroughs, and Extraction Camp minigame', () => {
    const st = makeState();
    const protag = st.roster.find((p) => p.isProtagonist)!;
    expect(getPlayerAptitudeForPosition(protag, 'P')).toBe('S');

    // 3 lineup presets switch & auto-fill
    autoFillOptimalLineup(st, 'defense');
    saveCurrentToLineupPreset(st, 1);
    expect(applyLineupPreset(st, 0)).toBe(true);
    expect(applyLineupPreset(st, 1)).toBe(true);
    expect(computeActiveChemistry(st).battery).not.toBeNull();

    // Pitch arsenal & Tier 3 breakthrough (+5 permanent cap)
    st.points.pitching = 300;
    st.funds = 5000;
    expect(learnOrUpgradePitch(st, protag.id, 'slider').ok).toBe(true); // Lv.2
    expect(learnOrUpgradePitch(st, protag.id, 'slider').ok).toBe(true); // Lv.3
    const baseCap = getStatCapsForPlayer(protag).statCap;
    const btRes = claimBreakthroughReward(st, protag.id, 'bt_p_3');
    expect(btRes.ok).toBe(true);
    expect(getStatCapsForPlayer(protag).statCap).toBe(baseCap + 5);

    // Extraction camp: move to safe loot & extract safely
    let camp = createExtractionCampSession(1, 'summer');
    expect(camp.ap).toBe(12);
    camp = moveCampCell(camp, 0, 1); // adjacent loot cell
    expect(camp.ap).toBe(11);
    expect(camp.bag.length).toBeGreaterThanOrEqual(1);
    camp = moveCampCell(camp, 0, 0); // extract bus!
    const done = finishExtractionCamp(st, camp, true);
    expect(done.lostCount).toBe(0);
    expect(st.completedCampKeys).toContain('Y1_summer');
  });
});
