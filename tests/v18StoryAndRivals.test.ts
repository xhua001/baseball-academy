import { describe, expect, it } from 'vitest';
import { createNewGameState } from '../src/engine/seasonEngine';
import {
  completeStoryNode,
  getAcademicMonthIndex,
  getDueMonthlyStoryNode,
  getRivalForSchool,
  getStoryProgressSummary,
  migrateStoryState,
  recordRivalMatchResult,
} from '../src/engine/storyEngine';
import { RIVAL_CHARACTERS, STORY_NODES } from '../src/data/storyline';
import { RIVAL_MAP } from '../src/data/rivals';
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

    // Move to Year 1 June -> M02 triggers and unlocks R03 Kurosawa Homura
    const juneState: GameState = { ...afterM01, year: 1, month: 6 };
    const due2 = getDueMonthlyStoryNode(juneState);
    expect(due2?.id).toBe('m02_homura_reunion');
    const { state: afterM02 } = completeStoryNode(juneState, 'm02_homura_reunion', 'normal');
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
    // Past nodes (Y1 Apr/Jun/Sep/Jan + Y2 May/Jun/Aug = 7 nodes) are archived
    expect(migrated.completedNodeIds.length).toBe(7);
    expect(migrated.nodeOutcomes['m01_sakura_oath']).toBe('archived');
    expect(migrated.unlockedRivalIds).toContain('r01_amagi');
    expect(migrated.unlockedRivalIds).toContain('r02_shiratori');
    expect(migrated.unlockedRivalIds).toContain('r03_kurosawa');
    expect(migrated.unlockedRivalIds).toContain('r04_mikage');

    // Upcoming node Y2 Oct (M08) is NOT archived and will trigger cleanly
    const upgraded: GameState = { ...legacy, storyState: migrated };
    expect(getDueMonthlyStoryNode(upgraded)).toBeNull();
    const octState: GameState = { ...upgraded, year: 2, month: 10 };
    expect(getDueMonthlyStoryNode(octState)?.id).toBe('m08_autumn_captain');

    const summary = getStoryProgressSummary(upgraded);
    expect(summary.completedCount).toBe(7);
    expect(summary.totalCount).toBe(12);
    expect(summary.nextNode?.id).toBe('m08_autumn_captain');
  });
});
