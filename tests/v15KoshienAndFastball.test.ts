import { describe, expect, it, vi } from 'vitest';
import {
  PRACTICE_RIVAL_COUNT,
  RIVAL_SCHOOLS,
  generateRecruitCandidatesForRival,
} from '../src/data/rivals';
import {
  MAX_ROSTER_SIZE,
  advanceKoshienBracket,
  advanceOneMonth,
  createNewGameState,
  getCurrentKoshienRival,
  getScheduledMatchesForMonth,
  recruitPlayerFromRival,
  schedulePracticeMatch,
} from '../src/engine/seasonEngine';
import {
  applyMatchRewards,
  createMatchState,
  stepMatchPlateAppearance,
} from '../src/engine/matchEngine';
import { generateTeammate } from '../src/engine/protagonist';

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

describe('v1.5.0 Koshien 3-Round, Multi-Period Schedule, 60-School Recruit & Fastball Cut-in', () => {
  it('provides 48 practice + 12 official = 60 globally unique schools and ace names', () => {
    expect(PRACTICE_RIVAL_COUNT).toBe(48);
    expect(RIVAL_SCHOOLS.length).toBe(60);

    const ids = new Set(RIVAL_SCHOOLS.map((r) => r.id));
    const names = new Set(RIVAL_SCHOOLS.map((r) => r.name));
    const aces = new Set(RIVAL_SCHOOLS.map((r) => r.aceName));
    expect(ids.size).toBe(60);
    expect(names.size).toBe(60);
    expect(aces.size).toBe(60);
  });

  it('supports booking up to 3 practice matches per normal month across early/mid/late without duplicates', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    const practice = RIVAL_SCHOOLS.filter((r) => r.tier === 'practice');

    // Book 3 distinct rivals in June (early, mid, late)
    expect(schedulePracticeMatch(state, 1, 6, 'early', practice[0].id).ok).toBe(true);
    expect(schedulePracticeMatch(state, 1, 6, 'mid', practice[1].id).ok).toBe(true);
    expect(schedulePracticeMatch(state, 1, 6, 'late', practice[2].id).ok).toBe(true);
    expect(getScheduledMatchesForMonth(state, 1, 6).length).toBe(3);

    // Reject duplicate rival in another unplayed slot
    expect(schedulePracticeMatch(state, 1, 7, 'early', practice[0].id).ok).toBe(false);

    // Reject Koshien months (May / Aug)
    expect(schedulePracticeMatch(state, 1, 5, 'early', practice[3].id).ok).toBe(false);
    expect(schedulePracticeMatch(state, 1, 8, 'mid', practice[3].id).ok).toBe(false);

    // Allow October early & late while blocking October mid (National Day)
    expect(schedulePracticeMatch(state, 1, 10, 'mid', practice[3].id).ok).toBe(false);
    expect(schedulePracticeMatch(state, 1, 10, 'early', practice[3].id).ok).toBe(true);
    expect(schedulePracticeMatch(state, 1, 10, 'late', practice[4].id).ok).toBe(true);
  });

  it('runs a 3-round Koshien bracket in May with inter-round fatigue recovery and championship trophy', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    expect(state.month).toBe(4);
    advanceOneMonth(state); // -> May (Spring Koshien)

    expect(state.month).toBe(5);
    expect(state.activeBracket).not.toBeNull();
    expect(state.activeBracket?.nodes.length).toBe(7);
    expect(getCurrentKoshienRival(state.activeBracket!)?.rival).toBeTruthy();

    // Give roster fatigue to verify inter-round recovery
    state.roster[0].fatigue = 40;
    const r1 = advanceKoshienBracket(state, true, 5, 2);
    expect(r1.finished).toBe(false);
    expect(r1.fatigueRecovered).toBeGreaterThanOrEqual(12);
    expect(state.roster[0].fatigue).toBeLessThan(40);
    expect(state.activeBracket?.currentRound).toBe(2);

    const r2 = advanceKoshienBracket(state, true, 4, 1);
    expect(r2.finished).toBe(false);
    expect(state.activeBracket?.currentRound).toBe(3);

    const trophiesBefore = state.trophies.length;
    const r3 = advanceKoshienBracket(state, true, 6, 3);
    expect(r3.finished).toBe(true);
    expect(r3.champion).toBe(true);
    expect(state.activeBracket?.status).toBe('champion');
    expect(state.trophies.length).toBe(trophiesBefore + 1);
    expect(state.matchThisMonthDone).toBe(true);
  });

  it('eliminates player immediately on a Koshien loss', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    advanceOneMonth(state); // -> May
    const loss = advanceKoshienBracket(state, false, 1, 4);
    expect(loss.finished).toBe(true);
    expect(loss.champion).toBe(false);
    expect(state.activeBracket?.status).toBe('eliminated');
    expect(state.activeBracket?.eliminatedAtRound).toBe(1);
    expect(state.matchThisMonthDone).toBe(true);
  });

  it('marks defeated practice rival as conquered, generates 3 distinct recruits, and enforces 24-player cap with replacement', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    const rival = RIVAL_SCHOOLS.find((r) => r.tier === 'practice')!;
    const match = createMatchState(state, rival, 'practice', `练习赛 · ${rival.name}`);
    match.finished = true;
    match.playerWon = true;
    match.playerScore = 5;
    match.rivalScore = 1;

    const reward = applyMatchRewards(state, match, 'mid');
    expect(reward.newlyDefeatedPracticeRival).toBe(true);
    expect(state.defeatedPracticeRivalIds).toContain(rival.id);
    // Cannot re-schedule a conquered rival
    expect(schedulePracticeMatch(state, 1, 6, 'early', rival.id).ok).toBe(false);

    // 3 distinct star candidates
    const candidates = generateRecruitCandidatesForRival(rival, 'classic_stripe');
    expect(candidates.length).toBe(3);
    expect(new Set(candidates.map((c) => c.name)).size).toBe(3);
    expect(new Set(candidates.map((c) => c.position)).size).toBe(3);

    // Recruit below cap
    const rec1 = recruitPlayerFromRival(state, candidates[0]);
    expect(rec1.ok).toBe(true);
    expect(state.roster.some((p) => p.name === candidates[0].name)).toBe(true);

    // Fill roster to MAX_ROSTER_SIZE (24) and verify replacement requirement
    while (state.roster.length < MAX_ROSTER_SIZE) {
      state.roster.push(
        generateTeammate(`fill_${state.roster.length}`, 'LF', 1, 20, 'classic_stripe')
      );
    }
    expect(state.roster.length).toBe(24);
    expect(recruitPlayerFromRival(state, candidates[1]).ok).toBe(false);

    const benchVictim = state.roster.find((p) => !p.isProtagonist && !p.isStartingPitcher)!;
    const rec2 = recruitPlayerFromRival(state, candidates[1], benchVictim.id);
    expect(rec2.ok).toBe(true);
    expect(state.roster.length).toBe(24);
    expect(state.roster.some((p) => p.id === benchVictim.id)).toBe(false);
    expect(state.roster.some((p) => p.name === candidates[1].name)).toBe(true);
  });

  it('triggers >=150km/h fastball cut-in with 3-per-match cap and >=160km/h sonic ace upgrade', () => {
    const state = createNewGameState('青空棒球学院', baseConfig);
    const rival = RIVAL_SCHOOLS.find((r) => r.tier === 'practice')!;
    const pitcher = state.roster.find((p) => p.isStartingPitcher)!;

    const match = createMatchState(state, rival, 'practice', '测速测试');
    match.isTop = true;

    // 1. Slow pitcher (142km/h) -> never triggers power fastball
    pitcher.stats.velocity = 142;
    const randHighOut = vi.spyOn(Math, 'random').mockImplementation(() => 0.9);
    try {
      // Force out (0.9 >= rivalHitProb) and strikeout via pitch_challenge
      const mSlow = stepMatchPlateAppearance(match, state, 'pitch_challenge', true);
      expect(mSlow.lastPlayAnim.isPowerFastball).toBe(false);

      // 2. 154km/h fastball -> triggers up to 3 times
      pitcher.stats.velocity = 154;
      for (let i = 0; i < 3; i++) {
        match.isTop = true;
        match.outs = 0;
        const mFast = stepMatchPlateAppearance(match, state, 'pitch_challenge', true);
        expect(mFast.lastPlayAnim.isPowerFastball).toBe(true);
        expect(mFast.lastPlayAnim.isSonicAce).toBe(false);
        expect(mFast.lastPlayAnim.pitchVelocity).toBe(156); // 154 + 2 from pitch_challenge
      }
      expect(match.fastballCutinCount).toBe(3);

      // 4th ordinary 154km/h fastball is capped (no spam)
      match.isTop = true;
      match.outs = 0;
      const mCapped = stepMatchPlateAppearance(match, state, 'pitch_challenge', true);
      expect(mCapped.lastPlayAnim.isPowerFastball).toBe(false);

      // 3. First >=160km/h sonic ace still triggers once even after 3 ordinary cut-ins
      pitcher.stats.velocity = 160;
      match.isTop = true;
      match.outs = 0;
      const mSonic = stepMatchPlateAppearance(match, state, 'pitch_challenge', true);
      expect(mSonic.lastPlayAnim.isPowerFastball).toBe(true);
      expect(mSonic.lastPlayAnim.isSonicAce).toBe(true);
      expect(mSonic.lastPlayAnim.pitchVelocity).toBe(162);
    } finally {
      randHighOut.mockRestore();
    }
  });
});
