import {
  GameState,
  RivalCharacterDef,
  RivalCharacterId,
  StoryDialogueLine,
  StoryNodeDef,
  StoryOutcome,
  StoryProgressState,
  TrainingPointType,
} from './types';
import {
  RIVAL_CHARACTER_MAP,
  SCHOOL_TO_RIVAL_MAP,
  STORY_ACT_NAMES,
  STORY_NODE_MAP,
  STORY_NODES,
} from '../data/storyline';
import { grantPlayerExp } from './progressionEngine';

/**
 * Convert academic (year, month) where September is month 0 of a year into a zero-based linear index.
 */
export function getAcademicMonthIndex(year: number, month: number): number {
  const offsetInYear = month >= 9 ? month - 9 : month + 3;
  return (year - 1) * 12 + offsetInYear;
}

export function createInitialStoryState(): StoryProgressState {
  return {
    completedNodeIds: [],
    nodeOutcomes: {},
    unlockedRivalIds: [],
    rivalRecords: {},
    earnedBadges: [],
    hasUnreadStory: false,
  };
}

/**
 * Lossless migration for v1.0–v1.7 saves:
 * Archives strictly-past monthly nodes so legacy saves aren't spammed by old popups,
 * while unlocking rivals from archived chapters and keeping current/future nodes live.
 */
export function migrateStoryState(state: GameState): StoryProgressState {
  if (state.storyState && Array.isArray(state.storyState.completedNodeIds)) {
    return {
      completedNodeIds: [...state.storyState.completedNodeIds],
      nodeOutcomes: { ...(state.storyState.nodeOutcomes || {}) },
      unlockedRivalIds: [...(state.storyState.unlockedRivalIds || [])],
      rivalRecords: { ...(state.storyState.rivalRecords || {}) },
      earnedBadges: [...(state.storyState.earnedBadges || [])],
      hasUnreadStory: Boolean(state.storyState.hasUnreadStory),
    };
  }

  const fresh = createInitialStoryState();
  const currentIdx = getAcademicMonthIndex(state.year, state.month);
  const unlockedSet = new Set<RivalCharacterId>();

  for (const node of STORY_NODES) {
    const nodeIdx = getAcademicMonthIndex(node.triggerYear, node.triggerMonth);
    if (nodeIdx < currentIdx) {
      fresh.completedNodeIds.push(node.id);
      fresh.nodeOutcomes[node.id] = 'archived';
      for (const rid of node.unlockRivalIds || []) {
        unlockedSet.add(rid);
      }
    }
  }

  fresh.unlockedRivalIds = Array.from(unlockedSet);
  return fresh;
}

export function getRivalForSchool(schoolId: string): RivalCharacterDef | null {
  return SCHOOL_TO_RIVAL_MAP[schoolId] ?? null;
}

/**
 * Returns the next due monthly story node for the current (year, month) if not yet completed.
 */
export function getDueMonthlyStoryNode(state: GameState): StoryNodeDef | null {
  if (state.freePlayMode || state.graduated) return null;
  const completed = new Set(state.storyState?.completedNodeIds ?? []);
  const currentIdx = getAcademicMonthIndex(state.year, state.month);

  for (const node of STORY_NODES) {
    if (completed.has(node.id)) continue;
    const nodeIdx = getAcademicMonthIndex(node.triggerYear, node.triggerMonth);
    if (nodeIdx === currentIdx) {
      return node;
    }
  }
  return null;
}

/**
 * Returns post-match epilogue lines recorded for a story node's win/loss outcome (for replay).
 */
export function getStoryReplayExtraLines(
  state: GameState,
  node: StoryNodeDef
): StoryDialogueLine[] {
  const outcome = state.storyState?.nodeOutcomes?.[node.id];
  if (outcome === 'win') return node.winLines ?? [];
  if (outcome === 'loss') return node.lossLines ?? [];
  return [];
}

/**
 * Records a head-to-head match result against one of the 4 lifelong rivals
 * and returns any post-match reaction dialogue lines + rival info + epilogue node/lines.
 */
export function recordRivalMatchResult(
  state: GameState,
  opponentSchoolId: string,
  didWin: boolean
): {
  state: GameState;
  rival: RivalCharacterDef | null;
  reactionLine: string | null;
  epilogueNode: StoryNodeDef | null;
  epilogueLines: StoryDialogueLine[];
} {
  const rival = getRivalForSchool(opponentSchoolId);
  if (!rival) {
    return {
      state,
      rival: null,
      reactionLine: null,
      epilogueNode: null,
      epilogueLines: [],
    };
  }

  const prevStory = state.storyState ?? createInitialStoryState();
  const prevRec = prevStory.rivalRecords[rival.id] ?? { wins: 0, losses: 0 };
  const nextRec = {
    wins: prevRec.wins + (didWin ? 1 : 0),
    losses: prevRec.losses + (didWin ? 0 : 1),
    lastYear: state.year,
    lastMonth: state.month,
  };

  const unlockedSet = new Set<RivalCharacterId>(prevStory.unlockedRivalIds);
  unlockedSet.add(rival.id);

  // Record win/loss outcome onto matching story nodes for this year (including m03_data_wall before Sep in Year 1)
  const nextOutcomes = { ...prevStory.nodeOutcomes };
  let epilogueNode: StoryNodeDef | null = null;
  let epilogueLines: StoryDialogueLine[] = [];
  for (const node of STORY_NODES) {
    if (
      node.triggerSchoolIds?.includes(opponentSchoolId) &&
      node.triggerYear === state.year
    ) {
      // For multi-round Summer Koshien nodes (Semifinal + Final), only defeating the Final boss
      // (summer_emperor) triggers the championship-concession win epilogue; losing to either triggers lossLines.
      const isFinalsWinGated =
        didWin &&
        node.triggerSchoolIds.includes('summer_emperor') &&
        opponentSchoolId !== 'summer_emperor';
      if (isFinalsWinGated) continue;

      nextOutcomes[node.id] = didWin ? 'win' : 'loss';
      const candidateLines = (didWin ? node.winLines : node.lossLines) ?? [];
      if (candidateLines.length > 0) {
        epilogueNode = node;
        epilogueLines = candidateLines;
      }
    }
  }

  const nextState: GameState = {
    ...state,
    storyState: {
      ...prevStory,
      unlockedRivalIds: Array.from(unlockedSet),
      rivalRecords: {
        ...prevStory.rivalRecords,
        [rival.id]: nextRec,
      },
      nodeOutcomes: nextOutcomes,
      hasUnreadStory: true,
    },
  };

  return {
    state: nextState,
    rival,
    reactionLine: didWin ? rival.winReaction : rival.lossReaction,
    epilogueNode,
    epilogueLines,
  };
}

/**
 * Pure function: marks a story node completed and applies all gameplay rewards.
 */
export function completeStoryNode(
  state: GameState,
  nodeId: string,
  outcome: StoryOutcome = 'normal'
): { state: GameState; appliedRewardText: string } {
  const node = STORY_NODE_MAP[nodeId];
  if (!node) {
    return { state, appliedRewardText: '' };
  }

  const prevStory = state.storyState ?? createInitialStoryState();
  const alreadyCompleted = prevStory.completedNodeIds.includes(nodeId);

  const unlockedSet = new Set<RivalCharacterId>(prevStory.unlockedRivalIds);
  for (const rid of node.unlockRivalIds || []) {
    unlockedSet.add(rid);
  }
  for (const rid of node.featuredRivalIds || []) {
    unlockedSet.add(rid);
  }

  const badgeSet = new Set<string>(prevStory.earnedBadges);
  if (node.reward.badgeTitle) {
    badgeSet.add(node.reward.badgeTitle);
  }

  const existingOutcome = prevStory.nodeOutcomes[nodeId];
  const resolvedOutcome: StoryOutcome =
    outcome === 'normal' && (existingOutcome === 'win' || existingOutcome === 'loss')
      ? existingOutcome
      : outcome;

  const nextStory: StoryProgressState = {
    ...prevStory,
    completedNodeIds: alreadyCompleted
      ? prevStory.completedNodeIds
      : [...prevStory.completedNodeIds, nodeId],
    nodeOutcomes: {
      ...prevStory.nodeOutcomes,
      [nodeId]: resolvedOutcome,
    },
    unlockedRivalIds: Array.from(unlockedSet),
    earnedBadges: Array.from(badgeSet),
    hasUnreadStory: true,
  };

  if (alreadyCompleted) {
    return {
      state: { ...state, storyState: nextStory },
      appliedRewardText: '',
    };
  }

  const reward = node.reward;
  const nextPoints: Record<TrainingPointType, number> = { ...state.points };
  if (reward.points) {
    for (const [k, v] of Object.entries(reward.points) as [TrainingPointType, number][]) {
      nextPoints[k] = (nextPoints[k] || 0) + v;
    }
  }

  const nextInventory: Record<string, number> = { ...state.inventoryConsumables };
  if (reward.consumables) {
    for (const [cid, qty] of Object.entries(reward.consumables)) {
      nextInventory[cid] = (nextInventory[cid] || 0) + qty;
    }
  }

  const nextRoster = state.roster.map((p) => {
    const updated = { ...p };
    if (reward.fatigueRecover) {
      updated.fatigue = Math.max(0, updated.fatigue - reward.fatigueRecover);
    }
    if (reward.protagonistGrowthPoints && updated.isProtagonist) {
      updated.growthPoints = (updated.growthPoints || 0) + reward.protagonistGrowthPoints;
    }
    if (reward.teamExp && reward.teamExp > 0) {
      grantPlayerExp(updated, reward.teamExp);
    }
    return updated;
  });

  const newsEntry = `📖 主线篇章【${node.title}】达成！${node.rewardSummary}`;

  const nextState: GameState = {
    ...state,
    funds: state.funds + (reward.funds ?? 0),
    reputation: state.reputation + (reward.reputation ?? 0),
    points: nextPoints,
    inventoryConsumables: nextInventory,
    roster: nextRoster,
    storyState: nextStory,
    newsTicker: [newsEntry, ...state.newsTicker].slice(0, 12),
  };

  return {
    state: nextState,
    appliedRewardText: node.rewardSummary,
  };
}

export function getStoryProgressSummary(state: GameState): {
  completedCount: number;
  totalCount: number;
  currentActTitle: string;
  nextNode: StoryNodeDef | null;
} {
  const completed = new Set(state.storyState?.completedNodeIds ?? []);
  const nextNode = STORY_NODES.find((n) => !completed.has(n.id)) ?? null;
  return {
    completedCount: completed.size,
    totalCount: STORY_NODES.length,
    currentActTitle: state.year > 3 ? '百年王朝' : STORY_ACT_NAMES[state.year as 1 | 2 | 3],
    nextNode,
  };
}

export function getRivalById(id: RivalCharacterId): RivalCharacterDef {
  return RIVAL_CHARACTER_MAP[id];
}
