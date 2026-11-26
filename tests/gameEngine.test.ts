import { describe, expect, it } from 'vitest';
import { createProtagonist, isEasterEggName } from '../src/engine/protagonist';
import {
  advanceOneMonth,
  computeGraduationReport,
  createNewGameState,
  getTournamentForMonth,
} from '../src/engine/seasonEngine';
import {
  placeFacilityOnCampus,
  relocateFacility,
} from '../src/engine/campusEngine';
import {
  addManagerAffection,
  getManagerPassiveBonuses,
  giveGiftToManager,
} from '../src/engine/managerEngine';
import {
  applyMatchRewards,
  createMatchState,
  stepMatchPlateAppearance,
} from '../src/engine/matchEngine';
import { RIVAL_SCHOOLS } from '../src/data/rivals';

const baseAppearance = {
  hairStyle: 1,
  hairColor: '#1f2937',
  eyeStyle: 0,
  accessory: 0,
  uniformId: 'classic_stripe',
};

describe('Protagonist & Hua Tangtang SSR Easter Egg', () => {
  it('creates normal SR protagonist for ordinary names', () => {
    expect(isEasterEggName('青空翼')).toBe(false);
    const p = createProtagonist({
      name: '青空翼',
      gender: 'female',
      appearance: baseAppearance,
      position: 'SS',
    });
    expect(p.rarity).toBe('SR');
    expect(p.isEasterEggSSR).toBe(false);
    expect(p.isTwoWay).toBe(false);
    expect(p.gender).toBe('male');
    expect(p.position).toBe('SS');
  });

  it('triggers hidden SSR legendary Ace Pitcher + Two-Way Slugger for 华堂堂', () => {
    expect(isEasterEggName('华堂堂')).toBe(true);
    const p = createProtagonist({
      name: '华堂堂',
      gender: 'male',
      appearance: baseAppearance,
      position: 'CF',
    });
    expect(p.rarity).toBe('SSR');
    expect(p.isEasterEggSSR).toBe(true);
    expect(p.isTwoWay).toBe(true);
    expect(p.position).toBe('P');
    expect(p.isStartingPitcher).toBe(true);
    expect(p.stats.velocity).toBeGreaterThanOrEqual(155);
    expect(p.stats.power).toBeGreaterThanOrEqual(90);
    expect(p.traits).toContain('dual_legend');
    expect(p.traits).toContain('absolute_ace');
  });
});

describe('Campus Building, 3x3 Combos & Blueprint Relocation', () => {
  it('detects 3x3 combo when shower_room is placed near starter batting_cage & vending_machine', () => {
    const state = createNewGameState('测试棒球学院', {
      name: '华堂堂',
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });
    // Starter has batting_cage at (3,3) and vending_machine at (5,4)
    const res = placeFacilityOnCampus(state, 'shower_room', 4, 4);
    expect(res.ok).toBe(true);
    expect(res.newlyDiscoveredCombos).toContain('sweat_youth_corner');
    expect(state.activeCombos.some((c) => c.comboId === 'sweat_youth_corner')).toBe(true);

    // Relocate shower_room far away -> combo should deactivate
    const shower = state.facilities.find((f) => f.defId === 'shower_room')!;
    const moveRes = relocateFacility(state, shower.uid, 14, 10);
    expect(moveRes.ok).toBe(true);
    expect(state.activeCombos.some((c) => c.comboId === 'sweat_youth_corner')).toBe(false);
  });
});

describe('Manager Affection System', () => {
  it('levels up manager with gifts and unlocks passive + active skill at Lv.4', () => {
    const state = createNewGameState('羁绊学院', {
      name: '青空翼',
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });
    const giftRes = giveGiftToManager(state, 'xiaoxia', 'lemon_soda');
    expect(giftRes.ok).toBe(true);
    expect(giftRes.gain).toBe(16);
    expect(state.managers['xiaoxia'].level).toBe(2);

    // Boost to Lv.4
    addManagerAffection(state, 'xiaoxia', 50);
    expect(state.managers['xiaoxia'].level).toBe(4);
    const bonuses = getManagerPassiveBonuses(state);
    expect(bonuses.fatigueRecoveryMult).toBeGreaterThan(1);
    expect(bonuses.canUseActiveSkill).toBe(true);
  });
});

describe('9-Inning Match Simulation & Clutch Micro-Control', () => {
  it('completes a full 9+ inning match and grants rewards', () => {
    const state = createNewGameState('冠军学院', {
      name: '华堂堂',
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });
    const rival = RIVAL_SCHOOLS[0];
    let match = createMatchState(state, rival, 'national_day', '高1年 10月国庆赛会');
    let steps = 0;
    let sawClutch = false;

    while (!match.finished && steps < 250) {
      if (match.pausedForClutch) {
        sawClutch = true;
        match = stepMatchPlateAppearance(
          match,
          state,
          match.pausedForClutch.recommendedTactic,
          true
        );
      } else {
        match = stepMatchPlateAppearance(match, state);
      }
      steps++;
    }

    expect(match.finished).toBe(true);
    expect(steps).toBeLessThan(250);
    const rewards = applyMatchRewards(state, match);
    expect(rewards.fundsGain).toBeGreaterThan(0);
    expect(sawClutch || match.logs.length > 10).toBe(true);
  });
});

describe('3-Year (36-Month) High School Season Loop & 4 Annual Events', () => {
  it('schedules Spring (5月), Summer (8月), and National Day (10月) tournaments and graduates at Month 36', () => {
    expect(getTournamentForMonth(5, 1)?.type).toBe('spring');
    expect(getTournamentForMonth(8, 2)?.type).toBe('summer');
    expect(getTournamentForMonth(10, 3)?.type).toBe('national_day');

    const state = createNewGameState('青春三年学院', {
      name: '华堂堂',
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });

    let sawSportsMeet = false;
    let sawExam = false;
    let sawNationalDayInvite = false;
    let reachedGrad = false;

    for (let m = 0; m < 36; m++) {
      const { events, reachedGraduation } = advanceOneMonth(state);
      for (const ev of events) {
        if (ev.type === 'sports_meet') sawSportsMeet = true;
        if (ev.type === 'exam') sawExam = true;
        if (ev.type === 'tournament_invite' && ev.title.includes('国庆赛会')) {
          sawNationalDayInvite = true;
        }
      }
      if (reachedGraduation) {
        reachedGrad = true;
        break;
      }
    }

    expect(sawSportsMeet).toBe(true);
    expect(sawExam).toBe(true);
    expect(sawNationalDayInvite).toBe(true);
    expect(reachedGrad).toBe(true);
    expect(state.graduated).toBe(true);
    expect(state.totalMonthsElapsed).toBe(36);

    const report = computeGraduationReport(state);
    expect(['S', 'A', 'B', 'C']).toContain(report.finalRank);
    expect(report.protagonistDestination).toContain('双刀流');
  });
});
