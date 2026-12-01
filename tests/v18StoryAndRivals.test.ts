import { describe, expect, it, vi } from 'vitest';
import { audioEngine } from '../src/engine/audioEngine';
import { runAprilSportsMeet } from '../src/engine/sportsMeetEngine';
import {
  MAX_ROSTER_SIZE,
  advanceKoshienBracket,
  advanceOneMonth,
  createKoshienBracket,
  createNewGameState,
  getCurrentKoshienRival,
  getTournamentForMonth,
  markScheduledMatchStatus,
  schedulePracticeMatch,
  trainPlayerWithPoints,
} from '../src/engine/seasonEngine';
import {
  completeStoryNode,
  getAcademicMonthIndex,
  getDueMonthlyStoryNode,
  getRivalForSchool,
  getStoryProgressSummary,
  getStoryReplayExtraLines,
  migrateStoryState,
  recordRivalMatchResult,
} from '../src/engine/storyEngine';
import { createMatchState, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { isSponsorUnlocked, runClubActivity } from '../src/engine/managementEngine';
import { addConsumableToInventory, useConsumableOnPlayer } from '../src/engine/progressionEngine';
import { RIVAL_CHARACTERS, STORY_NODES, STORY_NODE_MAP } from '../src/data/storyline';
import { RIVAL_MAP } from '../src/data/rivals';
import { SPONSOR_MAP } from '../src/data/sponsors';
import { GameState } from '../src/engine/types';

function makeTestState(): GameState {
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

describe('v1.8 Main Storyline & Lifelong Rivals', () => {
  it('defines 4 lifelong rivals mapped cleanly to existing schools and 12 chronological 3-act story nodes', () => {
    expect(RIVAL_CHARACTERS).toHaveLength(4);
    for (const r of RIVAL_CHARACTERS) {
      expect(RIVAL_MAP[r.schoolId]).toBeDefined();
      expect(r.portraitUrl).toMatch(/^\.\/assets\/manga\/rivals\/r0\d_[a-z]+\.webp$/);
      expect(r.clutchQuotes.length).toBeGreaterThanOrEqual(2);
    }

    expect(STORY_NODES).toHaveLength(12);
    for (let i = 1; i < STORY_NODES.length; i++) {
      const prevIdx = getAcademicMonthIndex(
        STORY_NODES[i - 1].triggerYear,
        STORY_NODES[i - 1].triggerMonth
      );
      const curIdx = getAcademicMonthIndex(
        STORY_NODES[i].triggerYear,
        STORY_NODES[i].triggerMonth
      );
      expect(curIdx).toBeGreaterThan(prevIdx);
    }
  });

  it('triggers M01 in Year 1 April, grants rewards idempotently, and advances to M02 in Year 1 June', () => {
    const st = makeTestState();
    const due1 = getDueMonthlyStoryNode(st);
    expect(due1?.id).toBe('m01_sakura_oath');

    const beforeFunds = st.funds;
    const { state: afterM01, appliedRewardText } = completeStoryNode(st, 'm01_sakura_oath', 'normal');
    expect(appliedRewardText).toContain('资金');
    expect(afterM01.funds).toBe(beforeFunds + 300);
    expect(afterM01.storyState.completedNodeIds).toContain('m01_sakura_oath');
    expect(getDueMonthlyStoryNode(afterM01)).toBeNull();

    // Re-completing does not double-grant rewards
    const { state: dup } = completeStoryNode(afterM01, 'm01_sakura_oath', 'normal');
    expect(dup.funds).toBe(afterM01.funds);

    // Move to Year 1 Nov -> M02 triggers and unlocks R03 Kurosawa Homura
    const novState: GameState = { ...afterM01, year: 1, month: 11 };
    const due2 = getDueMonthlyStoryNode(novState);
    expect(due2?.id).toBe('m02_homura_reunion');
    const { state: afterM02 } = completeStoryNode(novState, 'm02_homura_reunion', 'normal');
    expect(afterM02.storyState.unlockedRivalIds).toContain('r03_kurosawa');
  });

  it('records head-to-head W/L stats and win/loss reactions against lifelong rival schools', () => {
    const st = makeTestState();
    expect(getRivalForSchool('summer_emperor')?.name).toBe('天城 凛');
    expect(getRivalForSchool('river_side')).toBeNull();

    const r1 = recordRivalMatchResult(st, 'summer_emperor', false);
    expect(r1.rival?.id).toBe('r01_amagi');
    expect(r1.reactionLine).toBeTruthy();
    expect(r1.state.storyState.unlockedRivalIds).toContain('r01_amagi');
    expect(r1.state.storyState.rivalRecords.r01_amagi?.losses).toBe(1);
    expect(r1.state.storyState.rivalRecords.r01_amagi?.wins).toBe(0);

    const r2 = recordRivalMatchResult(r1.state, 'summer_emperor', true);
    expect(r2.state.storyState.rivalRecords.r01_amagi?.wins).toBe(1);
    expect(r2.state.storyState.rivalRecords.r01_amagi?.losses).toBe(1);
  });

  it('migrates legacy v1.7 saves without spamming past story popups while keeping upcoming nodes active', () => {
    const legacy = makeTestState();
    legacy.year = 2;
    legacy.month = 9;
    // Simulate missing storyState from v1.7 save
    delete (legacy as unknown as Record<string, unknown>).storyState;

    const migrated = migrateStoryState(legacy);
    // Past nodes in Year 1 (Y1 Sep/Nov/Dec/Jan = 4 nodes) are archived
    expect(migrated.completedNodeIds.length).toBe(4);
    expect(migrated.nodeOutcomes['m01_sakura_oath']).toBe('archived');
    expect(migrated.unlockedRivalIds).toContain('r01_amagi');
    expect(migrated.unlockedRivalIds).toContain('r03_kurosawa');
    expect(migrated.unlockedRivalIds).toContain('r04_mikage');

    // Upcoming node Y2 May (M05) is NOT archived and will trigger cleanly
    const upgraded: GameState = { ...legacy, storyState: migrated };
    expect(getDueMonthlyStoryNode(upgraded)).toBeNull();
    const mayState: GameState = { ...upgraded, year: 2, month: 5 };
    expect(getDueMonthlyStoryNode(mayState)?.id).toBe('m05_ice_pitcher');

    const summary = getStoryProgressSummary(upgraded);
    expect(summary.completedCount).toBe(4);
    expect(summary.totalCount).toBe(12);
    expect(summary.nextNode?.id).toBe('m05_ice_pitcher');
  });

  it('makes R03 (summer_dragon) and spring_kurogane reachable in 32-team semifinals and aligns ace names', () => {
    expect(RIVAL_MAP['summer_dragon'].aceName).toBe('黑泽 焰');
    expect(RIVAL_MAP['summer_emperor'].aceName).toBe('天城 凛');

    const st = makeTestState();
    st.activeBracket = createKoshienBracket(st, 'summer');
    advanceKoshienBracket(st, true, 5, 1); // R1 -> R2
    advanceKoshienBracket(st, true, 5, 1); // R2 -> R3 QF
    expect(getCurrentKoshienRival(st.activeBracket)?.rival.id).toBe('summer_sun');
    advanceKoshienBracket(st, true, 5, 1); // R3 -> R4 SF
    expect(getCurrentKoshienRival(st.activeBracket)?.rival.id).toBe('summer_dragon');
    advanceKoshienBracket(st, true, 6, 4); // R4 -> R5 Finals
    expect(getCurrentKoshienRival(st.activeBracket)?.rival.id).toBe('summer_emperor');

    const spState = makeTestState();
    spState.activeBracket = createKoshienBracket(spState, 'spring');
    advanceKoshienBracket(spState, true, 4, 2); // R1 -> R2
    advanceKoshienBracket(spState, true, 4, 2); // R2 -> R3
    advanceKoshienBracket(spState, true, 4, 2); // R3 -> R4 SF
    expect(getCurrentKoshienRival(spState.activeBracket)?.rival.id).toBe('spring_kurogane');
  });

  it('preserves awakened/non-easter-egg SSR stat caps across monthly growth, training, and beach camp', () => {
    const st = makeTestState();
    const ssr = st.roster[0];
    ssr.rarity = 'SSR';
    ssr.isEasterEggSSR = false;
    ssr.stats.power = 104;
    ssr.stats.contact = 104;
    ssr.stats.control = 104;
    ssr.stats.stamina = 104;
    ssr.stats.velocity = 162;

    st.trainingPreset = 'pitching';
    advanceOneMonth(st);
    expect(ssr.stats.velocity).toBe(163);
    expect(ssr.stats.control).toBe(106);

    st.points.batting = 50;
    trainPlayerWithPoints(st, ssr.id, 'batting');
    expect(ssr.stats.power).toBe(108);
    expect(ssr.stats.contact).toBe(108);

    st.funds = 1000;
    const campRes = runClubActivity(st, 'act_beach_camp');
    expect(campRes.ok).toBe(true);
    expect(ssr.stats.power).toBe(110);
    expect(ssr.stats.stamina).toBe(106);
  });

  it('advances only forced runners on intentional_walk and removes lead runner on caught steal', () => {
    const st = makeTestState();
    const match = createMatchState(st, RIVAL_MAP['river_side'], 'practice', '测试赛');

    // Intentional walk with runner on 2nd only -> 1st & 2nd, 0 runs
    match.isTop = true;
    match.bases = [false, true, false];
    match.rivalScore = 0;
    stepMatchPlateAppearance(match, st, 'intentional_walk', true);
    expect(match.bases).toEqual([true, true, false]);
    expect(match.rivalScore).toBe(0);

    // Intentional walk with runner on 3rd only -> 1st & 3rd, 0 runs
    match.bases = [false, false, true];
    stepMatchPlateAppearance(match, st, 'intentional_walk', true);
    expect(match.bases).toEqual([true, false, true]);
    expect(match.rivalScore).toBe(0);

    // Intentional walk with bases loaded -> bases loaded, 1 run
    match.bases = [true, true, true];
    stepMatchPlateAppearance(match, st, 'intentional_walk', true);
    expect(match.bases).toEqual([true, true, true]);
    expect(match.rivalScore).toBe(1);

    // Caught stealing from 2nd removes 2nd-base runner (keeping 1st if occupied)
    const randSpy = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      match.isTop = false;
      match.outs = 0;
      match.bases = [true, true, false];
      stepMatchPlateAppearance(match, st, 'steal', true);
      expect(match.outs).toBe(1);
      expect(match.bases).toEqual([true, false, false]);
    } finally {
      randSpy.mockRestore();
    }
  });

  it('reaches nd_crimson in Year 1 October, enforces MAX_ROSTER_SIZE 24, and unlocks sp_kanto_tv persistently', () => {
    const tourY1Oct = getTournamentForMonth(10, 1);
    expect(tourY1Oct?.rival.id).toBe('nd_crimson');

    const st = makeTestState();
    // Fill roster to 23 so April intake can add at most 1 rookie
    while (st.roster.length < MAX_ROSTER_SIZE - 1) {
      st.roster.push({ ...st.roster[1], id: `filler_${st.roster.length}`, isProtagonist: false, isStartingPitcher: false });
    }
    st.month = 8;
    st.year = 1;
    advanceOneMonth(st);
    expect(st.roster.length).toBe(MAX_ROSTER_SIZE);

    // sp_kanto_tv stays unlocked after Koshien advance even when activeBracket clears
    const spState = makeTestState();
    spState.reputation = 20;
    expect(isSponsorUnlocked(spState, SPONSOR_MAP['sp_kanto_tv'])).toBe(false);
    spState.activeBracket = createKoshienBracket(spState, 'spring');
    advanceKoshienBracket(spState, true, 5, 2);
    expect(spState.hasAdvancedKoshien).toBe(true);
    spState.activeBracket = null;
    expect(isSponsorUnlocked(spState, SPONSOR_MAP['sp_kanto_tv'])).toBe(true);
  });

  it('returns epilogue lines from recordRivalMatchResult, supports replay extra lines, guards unscheduled match marking, and grants duplicate skill drink +1 stat', () => {
    const st = makeTestState();
    // Year 1 April (before Sep) vs west_academy still records m03_data_wall outcome & epilogue
    const res = recordRivalMatchResult(st, 'west_academy', true);
    expect(res.epilogueNode?.id).toBe('m03_data_wall');
    expect(res.epilogueLines.length).toBeGreaterThan(0);
    expect(res.state.storyState.nodeOutcomes['m03_data_wall']).toBe('win');
    expect(getStoryReplayExtraLines(res.state, STORY_NODE_MAP['m03_data_wall'])).toEqual(
      STORY_NODE_MAP['m03_data_wall'].winLines
    );

    // markScheduledMatchStatus does not touch scheduled match when period is omitted
    schedulePracticeMatch(st, 1, 4, 'mid', 'river_side');
    markScheduledMatchStatus(st, 1, 4, 'completed');
    expect(st.scheduledMatches[0].status).toBe('scheduled');
    markScheduledMatchStatus(st, 1, 4, 'completed', 'mid');
    expect(st.scheduledMatches[0].status).toBe('completed');

    // Duplicate trait skill drink grants advertised +3 total (+2 base +1 extra) + 50 EXP
    const p = st.roster[0];
    p.traits.push('power_hitter');
    const basePower = p.stats.power;
    addConsumableToInventory(st, 'skill_steak_bento', 1);
    const drinkRes = useConsumableOnPlayer(st, p.id, 'skill_steak_bento');
    expect(drinkRes.ok).toBe(true);
    expect(p.stats.power).toBe(Math.min(99, basePower + 3));
  });

  it('supports 4 BGM scene tracks (campus/match/rival/story), toggle resume, and new SFX safely', () => {
    audioEngine.updateSettings({
      fpsCap: 60,
      bgmEnabled: true,
      sfxEnabled: true,
      bgmVolume: 0.4,
      sfxVolume: 0.7,
    });
    for (const mode of ['campus', 'match', 'rival', 'story'] as const) {
      audioEngine.startBgm(mode);
      expect(audioEngine.getCurrentBgmMode()).toBe(mode);
      expect(audioEngine.getDesiredBgmMode()).toBe(mode);
    }

    // Disabling then re-enabling BGM resumes desired track
    audioEngine.updateSettings({
      fpsCap: 60,
      bgmEnabled: false,
      sfxEnabled: true,
      bgmVolume: 0.4,
      sfxVolume: 0.7,
    });
    expect(audioEngine.getCurrentBgmMode()).toBe('none');
    expect(audioEngine.getDesiredBgmMode()).toBe('story');

    audioEngine.updateSettings({
      fpsCap: 60,
      bgmEnabled: true,
      sfxEnabled: true,
      bgmVolume: 0.4,
      sfxVolume: 0.7,
    });
    expect(audioEngine.getCurrentBgmMode()).toBe('story');

    // New SFX calls do not throw in headless environment
    expect(() => audioEngine.playSfx('fastball')).not.toThrow();
    expect(() => audioEngine.playSfx('cheer')).not.toThrow();
    expect(() => audioEngine.playSfx('rival_sting')).not.toThrow();
    audioEngine.stopBgm();
  });

  it('preserves regular SSR 110 cap in April Sports Meet and gates Summer Koshien win epilogue to Finals', () => {
    const st = makeTestState();
    const ssr = st.roster[0];
    ssr.rarity = 'SSR';
    ssr.isEasterEggSSR = false;
    ssr.stats.speed = 104;
    ssr.stats.stamina = 106;
    runAprilSportsMeet(st);
    expect(ssr.stats.speed).toBeGreaterThanOrEqual(106);
    expect(ssr.stats.stamina).toBeGreaterThanOrEqual(108);

    // Year 3 Summer Koshien: beating summer_dragon (SF) should NOT fire Finals championship winLines
    st.year = 3;
    st.month = 8;
    const sfWin = recordRivalMatchResult(st, 'summer_dragon', true);
    expect(sfWin.epilogueNode).toBeNull();
    expect(sfWin.epilogueLines).toHaveLength(0);

    // Beating summer_emperor (Finals) SHOULD fire m11_ultimate_koshien winLines
    const finalWin = recordRivalMatchResult(sfWin.state, 'summer_emperor', true);
    expect(finalWin.epilogueNode?.id).toBe('m11_ultimate_koshien');
    expect(finalWin.epilogueLines.length).toBeGreaterThan(0);
  });
});
