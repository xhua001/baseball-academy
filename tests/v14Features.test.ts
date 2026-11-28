import { describe, expect, it, vi } from 'vitest';
import {
  cancelScheduledMatch,
  createNewGameState,
  estimateMonthlyPoints,
  getScheduledMatchForMonth,
  markScheduledMatchStatus,
  schedulePracticeMatch,
} from '../src/engine/seasonEngine';
import { placeFacilityOnCampus } from '../src/engine/campusEngine';
import { createMatchState, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { loadGameFromSlot, saveGameToSlot } from '../src/engine/saveManager';
import { RIVAL_SCHOOLS } from '../src/data/rivals';

const baseConfig = {
  name: '青空翼',
  gender: 'male' as const,
  position: 'SS' as const,
  appearance: {
    hairStyle: 1,
    hairColor: '#1f2947',
    eyeStyle: 0,
    accessory: 0,
    uniformId: 'classic_stripe',
  },
};

describe('v1.4 Features: Points Transparency, Schedule Booking & HR Metadata', () => {
  it('estimates monthly training points accurately and reflects newly built facilities', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    state.funds = 5000;
    const before = estimateMonthlyPoints(state);
    expect(before.batting).toBeGreaterThan(0);
    expect(before.tactics).toBeGreaterThan(0);

    // Place a bullpen (pitching facility) on an open tile
    const placed = placeFacilityOnCampus(state, 'bullpen', 1, 1);
    expect(placed.ok).toBe(true);
    const after = estimateMonthlyPoints(state);
    expect(after.pitching).toBeGreaterThan(before.pitching);
  });

  it('supports booking, updating, completing, and cancelling scheduled practice matches', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    const practiceRival = RIVAL_SCHOOLS.find((r) => r.tier === 'practice')!;
    const practiceRival2 = RIVAL_SCHOOLS.filter((r) => r.tier === 'practice')[1]!;

    // Reject official tournament month (May = Spring Tournament)
    const blocked = schedulePracticeMatch(state, 1, 5, 'mid', practiceRival.id);
    expect(blocked.ok).toBe(false);

    // Book June mid-month
    const booked = schedulePracticeMatch(state, 1, 6, 'mid', practiceRival.id);
    expect(booked.ok).toBe(true);
    expect(getScheduledMatchForMonth(state, 1, 6)?.rivalId).toBe(practiceRival.id);
    expect(getScheduledMatchForMonth(state, 1, 6)?.period).toBe('mid');

    // Update existing June mid-month booking to a different rival
    const updated = schedulePracticeMatch(state, 1, 6, 'mid', practiceRival2.id);
    expect(updated.ok).toBe(true);
    expect(getScheduledMatchForMonth(state, 1, 6)?.rivalId).toBe(practiceRival2.id);
    expect(getScheduledMatchForMonth(state, 1, 6)?.period).toBe('mid');

    // Cancel booking
    expect(cancelScheduledMatch(state, 1, 6)).toBe(true);
    expect(getScheduledMatchForMonth(state, 1, 6)).toBeUndefined();

    // Re-book and mark completed
    schedulePracticeMatch(state, 1, 6, 'early', practiceRival.id);
    markScheduledMatchStatus(state, 1, 6, 'completed', 'early');
    expect(getScheduledMatchForMonth(state, 1, 6)?.status).toBe('completed');
  });

  it('migrates legacy saves without scheduledMatches safely', () => {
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

    const state = createNewGameState('旧档学院', baseConfig);
    // Simulate legacy save missing scheduledMatches
    const legacyState = { ...state } as Record<string, unknown>;
    delete legacyState.scheduledMatches;
    saveGameToSlot('slot1', legacyState as unknown as typeof state);

    const loaded = loadGameFromSlot('slot1');
    expect(loaded).not.toBeNull();
    expect(Array.isArray(loaded?.scheduledMatches)).toBe(true);
    expect(loaded?.scheduledMatches).toEqual([]);

    vi.unstubAllGlobals();
  });

  it('populates full Home Run animation metadata when player hits a home run', () => {
    const state = createNewGameState('青空棒球学院', {
      ...baseConfig,
      name: '华堂堂',
    });
    const rival = RIVAL_SCHOOLS.find((r) => r.tier === 'practice')!;
    const match = createMatchState(state, rival, 'practice', '测试练习赛');
    // Set to bottom of 1st (player batting) with runners on 1st and 2nd
    match.isTop = false;
    match.bases = [true, true, false];

    const randSpy = vi.spyOn(Math, 'random').mockReturnValue(0.001);
    try {
      const next = stepMatchPlateAppearance(match, state, 'power_swing', true);
      expect(next.lastPlayAnim.type).toBe('hr');
      expect(next.lastPlayAnim.isPlayerHit).toBe(true);
      expect(next.lastPlayAnim.batterId).toBeTruthy();
      expect(next.lastPlayAnim.batterName).toBeTruthy();
      expect(next.lastPlayAnim.runsScored).toBe(3);
      expect(next.lastPlayAnim.isGrandSlam).toBe(false);
    } finally {
      randSpy.mockRestore();
    }
  });
});
