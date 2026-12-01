import { describe, expect, it, vi } from 'vitest';
import { CLUB_ACTIVITIES, SPONSORS } from '../src/data/sponsors';
import {
  MAX_ACTIVITIES_PER_MONTH,
  addSponsorSatisfaction,
  cancelSponsor,
  computeMonthlySponsorSummary,
  getMaxSponsorSlots,
  getPendingMatchesForCurrentMonth,
  runClubActivity,
  signSponsor,
} from '../src/engine/managementEngine';
import {
  advanceOneMonth,
  createNewGameState,
  estimateMonthlyPoints,
  schedulePracticeMatch,
} from '../src/engine/seasonEngine';
import { loadGameFromSlot, saveGameToSlot } from '../src/engine/saveManager';
import { RIVAL_SCHOOLS } from '../src/data/rivals';

const baseConfig = {
  name: '青空翼',
  gender: 'male' as const,
  position: 'P' as const,
  appearance: {
    hairStyle: 1,
    hairColor: '#1f2947',
    eyeStyle: 0,
    accessory: 0,
    uniformId: 'classic_stripe',
  },
};

describe('v1.6.0 Pace Guard, Sponsors & Club Activities', () => {
  it('enforces sponsor unlock rules, campus tier slot limits (2/3/4), level-up bonus, and monthly income', () => {
    expect(SPONSORS.length).toBe(12);
    const state = createNewGameState('青空棒球学院', baseConfig);
    expect(getMaxSponsorSlots(state)).toBe(2);

    // Unlock T1 sponsors (reputation 10 -> sp_ramen unlocked; sp_milk needs 15)
    expect(signSponsor(state, 'sp_ramen').ok).toBe(true);
    expect(signSponsor(state, 'sp_milk').ok).toBe(false);

    state.reputation = 45;
    expect(signSponsor(state, 'sp_milk').ok).toBe(true);
    // 3rd sponsor blocked at campusTier 1 (max 2 slots)
    expect(signSponsor(state, 'sp_bat_craft').ok).toBe(false);

    // Upgrade campusTier -> 3 slots, then 4 slots
    state.campusTier = 2;
    expect(getMaxSponsorSlots(state)).toBe(3);
    expect(signSponsor(state, 'sp_bat_craft').ok).toBe(true);
    state.campusTier = 3;
    expect(getMaxSponsorSlots(state)).toBe(4);

    // Monthly sponsor summary & points estimate reflect signed sponsors
    const est = estimateMonthlyPoints(state);
    const spSum = computeMonthlySponsorSummary(state);
    expect(spSum.monthlyFunds).toBe(140 + 160 + 320);
    expect(spSum.points.batting).toBe(8);
    expect(est.batting).toBeGreaterThanOrEqual(8);

    // Satisfaction level-up grants celebration bonus and increases monthly funds by 25%
    const fundsBefore = state.funds;
    const { leveledUp } = addSponsorSatisfaction(state, 90);
    expect(leveledUp.length).toBe(3);
    expect(state.sponsors['sp_ramen'].level).toBe(2);
    expect(state.funds).toBeGreaterThan(fundsBefore);

    // Cancel frees a slot while preserving sponsor level
    expect(cancelSponsor(state, 'sp_ramen').ok).toBe(true);
    expect(state.sponsors['sp_ramen'].signed).toBe(false);
    expect(state.sponsors['sp_ramen'].level).toBe(2);
  });

  it('runs club activities with monthly cap (2), cooldowns, fatigue recovery, and sponsor synergy', () => {
    expect(CLUB_ACTIVITIES.length).toBe(8);
    const state = createNewGameState('青空棒球学院', baseConfig);
    state.funds = 2000;
    state.roster[0].fatigue = 50;
    signSponsor(state, 'sp_ramen');

    // Activity 1: BBQ recovers fatigue -28%
    const bbq = runClubActivity(state, 'act_bbq');
    expect(bbq.ok).toBe(true);
    expect(state.roster[0].fatigue).toBe(22);

    // Activity 2: Parade boosts reputation and sponsor satisfaction
    const satBefore = state.sponsors['sp_ramen'].satisfaction;
    const parade = runClubActivity(state, 'act_parade');
    expect(parade.ok).toBe(true);
    expect(state.sponsors['sp_ramen'].satisfaction).toBe(satBefore + 18);

    // 3rd activity in same month is blocked by MAX_ACTIVITIES_PER_MONTH (2)
    expect(state.activitiesUsedThisMonth).toBe(MAX_ACTIVITIES_PER_MONTH);
    expect(runClubActivity(state, 'act_study_group').ok).toBe(false);

    // Advancing a month resets monthly activity count and ticks cooldowns
    advanceOneMonth(state);
    expect(state.activitiesUsedThisMonth).toBe(0);
    const camp = runClubActivity(state, 'act_beach_camp');
    expect(camp.ok).toBe(true);
    expect(state.activityCooldowns['act_beach_camp']).toBe(2);
    expect(runClubActivity(state, 'act_beach_camp').ok).toBe(false);
  });

  it('detects unfinished Koshien brackets and scheduled matches for the End-of-Month Guard', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    const rival = RIVAL_SCHOOLS.find((r) => r.tier === 'practice')!;

    expect(getPendingMatchesForCurrentMonth(state)).toEqual([]);
    schedulePracticeMatch(state, 1, 9, 'mid', rival.id);
    expect(getPendingMatchesForCurrentMonth(state).length).toBe(1);

    // Advance into October (National Day 32-team tournament)
    advanceOneMonth(state);
    const octPending = getPendingMatchesForCurrentMonth(state);
    expect(octPending.some((label) => label.includes('国庆全国赛会'))).toBe(true);
  });

  it('migrates legacy saves missing v1.6 sponsor and activity fields cleanly', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    });

    const state = createNewGameState('兼容测试学院', baseConfig);
    const legacy = { ...state } as Record<string, unknown>;
    delete legacy.sponsors;
    delete legacy.activitiesUsedThisMonth;
    delete legacy.activityCooldowns;
    saveGameToSlot('slot2', legacy as unknown as typeof state);

    const loaded = loadGameFromSlot('slot2');
    expect(loaded).not.toBeNull();
    expect(loaded?.sponsors).toEqual({});
    expect(loaded?.activitiesUsedThisMonth).toBe(0);
    expect(loaded?.activityCooldowns).toEqual({});

    vi.unstubAllGlobals();
  });
});
