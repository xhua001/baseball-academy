import { beforeEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, LIMITED_UNIFORM_RULES } from '../src/data/achievements';
import { UNIFORMS } from '../src/data/traits';
import {
  ACHIEVEMENTS_STORAGE_KEY,
  claimAllAchievementRewards,
  evaluateAchievements,
  isUniformUnlocked,
  recordMatchAchievementStats,
} from '../src/engine/achievementEngine';
import { createNewGameState } from '../src/engine/seasonEngine';
import { exportSaveJson, importSaveJson } from '../src/engine/saveManager';
import {
  applyAsyncChallengeRewards,
  CHALLENGE_BOOK_STORAGE_KEY,
  exportTeamShareCode,
  getAsyncRewardsRemainingThisMonth,
  loadSavedChallengeBook,
  MAX_ASYNC_REWARDS_PER_MONTH,
  parseTeamShareCode,
  PRESET_CHALLENGE_ENTRIES,
  removeChallengeFromBook,
  saveChallengeToBook,
} from '../src/engine/teamShareCodeEngine';
import { createMatchState } from '../src/engine/matchEngine';
import { RIVAL_SCHOOLS } from '../src/data/rivals';

function makeLocalStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
}

function makeFreshState(name = '陆明轩') {
  return createNewGameState('上海申江中学', {
    name,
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

describe('v5.1 Team Share Code (Async PvP), 30 Achievements & Cross-Device Save Backup', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage: ReturnType<typeof makeLocalStorage> }).localStorage =
      makeLocalStorage();
  });

  it('defines 30 unique achievements and 4 limited uniforms aligned with UNIFORMS', () => {
    expect(ACHIEVEMENTS.length).toBe(30);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(30);
    expect(LIMITED_UNIFORM_RULES.length).toBe(4);
    for (const rule of LIMITED_UNIFORM_RULES) {
      expect(UNIFORMS.some((u) => u.id === rule.uniformId)).toBe(true);
    }
    expect(UNIFORMS.length).toBe(10);
  });

  it('round-trips Team Share Code with BA51 checksum and rejects tampered codes', () => {
    const state = makeFreshState('华堂堂');
    state.year = 3;
    const code = exportTeamShareCode(state, false);
    expect(code.startsWith('BA51-')).toBe(true);

    const parsed = parseTeamShareCode(code);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.snapshot.schoolName).toBe('上海申江中学');
    expect(parsed.snapshot.year).toBe(3);
    expect(parsed.snapshot.stars.length).toBe(3);
    expect(parsed.rival.asyncChallengeCode).toBe(parsed.code);

    // Tamper checksum
    const bad = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    expect(parseTeamShareCode(bad).ok).toBe(false);
    expect(parseTeamShareCode('NOT_A_CODE').ok).toBe(false);
  });

  it('validates all 4 built-in preset challenge codes and friend book CRUD', () => {
    expect(PRESET_CHALLENGE_ENTRIES.length).toBe(4);
    for (const entry of PRESET_CHALLENGE_ENTRIES) {
      const parsed = parseTeamShareCode(entry.code);
      expect(parsed.ok).toBe(true);
    }

    const sampleCode = PRESET_CHALLENGE_ENTRIES[0].code;
    const saved = saveChallengeToBook(sampleCode);
    expect(saved.ok).toBe(true);
    expect(loadSavedChallengeBook().length).toBe(1);
    expect(localStorage.getItem(CHALLENGE_BOOK_STORAGE_KEY)).toBeTruthy();

    const afterRemove = removeChallengeFromBook(sampleCode);
    expect(afterRemove.length).toBe(0);
  });

  it('caps async challenge win rewards to 3 per month while tracking total wins for achievements', () => {
    const state = makeFreshState();
    const snap = PRESET_CHALLENGE_ENTRIES[1].snapshot;
    expect(getAsyncRewardsRemainingThisMonth(state)).toBe(MAX_ASYNC_REWARDS_PER_MONTH);

    for (let i = 0; i < 3; i++) {
      const res = applyAsyncChallengeRewards(state, snap, true);
      expect(res.rewarded).toBe(true);
    }
    expect(getAsyncRewardsRemainingThisMonth(state)).toBe(0);
    const fourth = applyAsyncChallengeRewards(state, snap, true);
    expect(fourth.rewarded).toBe(false);
    expect(state.asyncChallengeWins).toBe(4);

    // 5th win unlocks both 1-win and 5-win achievements
    applyAsyncChallengeRewards(state, snap, true);
    const evalRes = evaluateAchievements(state);
    expect(evalRes.store.unlockedIds).toContain('ach_async_win_1');
    expect(evalRes.store.unlockedIds).toContain('ach_async_win_5');
  });

  it('evaluates match/campus/dynasty achievements, claims rewards once, and unlocks limited uniforms', () => {
    const state = makeFreshState('华堂堂');
    // Simulate a shutout 12-0 win
    const match = createMatchState(state, RIVAL_SCHOOLS[0], 'practice', '练习赛');
    match.playerWon = true;
    match.playerScore = 12;
    match.rivalScore = 0;
    recordMatchAchievementStats(match);

    state.championshipsCount = 4;
    state.u18WorldCupWon = true;
    state.discoveredComboIds = ['c1', 'c2', 'c3', 'c4', 'c5'];
    state.dynasty.enabled = true;
    state.year = 4;

    const firstEval = evaluateAchievements(state);
    expect(firstEval.store.unlockedIds.length).toBeGreaterThanOrEqual(6);
    expect(firstEval.store.unlockedIds).toContain('ach_shutout');
    expect(firstEval.store.unlockedIds).toContain('ach_blowout_10');
    expect(firstEval.store.unlockedIds).toContain('ach_u18_champ');
    expect(firstEval.store.unlockedIds).toContain('ach_dynasty_y4');
    expect(localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY)).toBeTruthy();

    // Limited uniforms: >=6 unlocks golden_dynasty, U18 unlocks china_red
    expect(isUniformUnlocked('classic_stripe', state)).toBe(true);
    expect(isUniformUnlocked('golden_dynasty', state)).toBe(true);
    expect(isUniformUnlocked('china_red', state)).toBe(true);
    expect(isUniformUnlocked('cyber_neon', state)).toBe(false);

    const fundsBefore = state.funds;
    const claim1 = claimAllAchievementRewards(state);
    expect(claim1.claimedCount).toBe(firstEval.store.unlockedIds.length);
    expect(state.funds).toBe(fundsBefore + claim1.funds);

    // Second claim is idempotent (0 double-claim)
    const claim2 = claimAllAchievementRewards(state);
    expect(claim2.claimedCount).toBe(0);
  });

  it('exports and imports cross-device JSON save backups cleanly and rejects invalid JSON', () => {
    const state = makeFreshState('华堂堂');
    state.funds = 9876;
    state.year = 2;
    state.month = 11;
    state.asyncChallengeWins = 3;

    const exported = exportSaveJson(state);
    const imported = importSaveJson(exported);
    expect(imported).not.toBeNull();
    expect(imported?.schoolName).toBe('上海申江中学');
    expect(imported?.funds).toBe(9876);
    expect(imported?.year).toBe(2);
    expect(imported?.asyncChallengeWins).toBe(3);

    expect(importSaveJson('not json')).toBeNull();
    expect(importSaveJson(JSON.stringify({ state: { roster: [] } }))).toBeNull();
  });
});
