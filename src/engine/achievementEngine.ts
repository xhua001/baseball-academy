import { ACHIEVEMENTS, ACHIEVEMENT_MAP, LIMITED_UNIFORM_RULES, type AchievementDef } from '../data/achievements';
import { EXPEDITIONS } from '../data/expeditions';
import { EQUIPMENTS } from '../data/traits';
import { PRO_WORLD_TEAMS } from '../data/proWorldTeams';
import { COACH_BRANCHES, COACH_TALENTS, type CoachBranch } from '../data/coachTalents';
import { getStadiumVisualTier } from './animationV4';
import { isGrandSlam, isHomeAward } from './awardsEngine';
import { getHonorWall } from './honorWallStore';
import { getPlayerOverall } from './protagonist';
import { getUnlockedCgIds } from './v3MinigamesEngine';
import type { GameState, MatchState } from './types';

export const ACHIEVEMENTS_STORAGE_KEY = 'baseball_academy_achievements_v51';

export interface PersistentAchievementStore {
  unlockedIds: string[];
  unlockedAt: Record<string, string>;
  challengeWins: number;
  shutouts: number;
  blowoutWins: number;
  anyMatchWon: boolean;
}

const EMPTY_STORE: PersistentAchievementStore = {
  unlockedIds: [],
  unlockedAt: {},
  challengeWins: 0,
  shutouts: 0,
  blowoutWins: 0,
  anyMatchWon: false,
};

export function loadAchievementStore(): PersistentAchievementStore {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return { ...EMPTY_STORE, unlockedIds: [], unlockedAt: {} };
    const parsed = JSON.parse(raw) as Partial<PersistentAchievementStore> | null;
    if (!parsed || typeof parsed !== 'object') return { ...EMPTY_STORE, unlockedIds: [], unlockedAt: {} };
    const validIds = Array.isArray(parsed.unlockedIds)
      ? Array.from(new Set(parsed.unlockedIds.filter((id): id is string => typeof id === 'string' && !!ACHIEVEMENT_MAP[id])))
      : [];
    const unlockedAt: Record<string, string> = {};
    if (parsed.unlockedAt && typeof parsed.unlockedAt === 'object') {
      for (const id of validIds) {
        const ts = parsed.unlockedAt[id];
        if (typeof ts === 'string') unlockedAt[id] = ts;
      }
    }
    return {
      unlockedIds: validIds,
      unlockedAt,
      challengeWins: Number.isSafeInteger(parsed.challengeWins) ? Math.max(0, parsed.challengeWins!) : 0,
      shutouts: Number.isSafeInteger(parsed.shutouts) ? Math.max(0, parsed.shutouts!) : 0,
      blowoutWins: Number.isSafeInteger(parsed.blowoutWins) ? Math.max(0, parsed.blowoutWins!) : 0,
      anyMatchWon: parsed.anyMatchWon === true,
    };
  } catch {
    return { ...EMPTY_STORE, unlockedIds: [], unlockedAt: {} };
  }
}

export function saveAchievementStore(store: PersistentAchievementStore): void {
  try {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function recordMatchAchievementStats(match: MatchState): PersistentAchievementStore {
  const store = loadAchievementStore();
  if (match.playerWon) {
    store.anyMatchWon = true;
    if (match.rivalScore === 0) store.shutouts += 1;
    if (match.playerScore - match.rivalScore >= 10) store.blowoutWins += 1;
    saveAchievementStore(store);
  }
  return store;
}

export function recordAsyncChallengeWin(): PersistentAchievementStore {
  const store = loadAchievementStore();
  store.challengeWins += 1;
  store.anyMatchWon = true;
  saveAchievementStore(store);
  return store;
}

export function evaluateAchievements(
  state?: GameState,
  inheritedHeirlooms: string[] = []
): {
  store: PersistentAchievementStore;
  newlyUnlocked: AchievementDef[];
  totalPoints: number;
  unlockedUniformIds: string[];
} {
  const store = loadAchievementStore();
  const wall = getHonorWall(state, inheritedHeirlooms);
  const cgs = new Set(getUnlockedCgIds());
  const existing = new Set(store.unlockedIds);
  const checks = new Set<string>(existing);

  const heirloomIds = new Set(EQUIPMENTS.filter((e) => e.legendarySkill).map((e) => e.id));
  const totalChallengeWins = Math.max(store.challengeWins, state?.asyncChallengeWins ?? 0);

  // Match achievements
  if (
    store.anyMatchWon ||
    wall.cups.length > 0 ||
    (state?.defeatedPracticeRivalIds?.length ?? 0) > 0 ||
    (state?.championshipsCount ?? 0) > 0
  ) {
    checks.add('ach_first_win');
  }
  if (store.shutouts > 0) checks.add('ach_shutout');
  if (store.blowoutWins > 0) checks.add('ach_blowout_10');
  if (wall.cups.some((c) => c.id !== 'derby') || (state?.championshipsCount ?? 0) >= 1) {
    checks.add('ach_first_title');
  }
  if ((state?.championshipsCount ?? 0) >= 4 || wall.cups.filter((c) => c.id !== 'derby').length >= 4) {
    checks.add('ach_four_titles');
  }
  if (state?.u18WorldCupWon || wall.cups.some((c) => c.id === 'world')) {
    checks.add('ach_u18_champ');
  }
  if (
    PRO_WORLD_TEAMS.every(
      (t) =>
        wall.proChallengeCleared.includes(t.id) ||
        (state?.proChallenge?.clearedStageIds ?? []).includes(t.id)
    )
  ) {
    checks.add('ach_pro_clear_all');
  }

  // Roster & Star achievements
  if (state) {
    if (state.roster.some((p) => getPlayerOverall(p, state.equipmentStars) >= 90)) {
      checks.add('ach_ace_90');
    }
    if (Object.keys(state.v4Gameplay?.signatures ?? {}).length >= 1) {
      checks.add('ach_signature_move');
    }
    if (Object.values(state.equipmentStars ?? {}).some((s) => s >= 5)) {
      checks.add('ach_gear_5star');
    }
    if (
      state.roster.some(
        (p) => p.equipmentIds.filter((id) => heirloomIds.has(id)).length >= 5
      )
    ) {
      checks.add('ach_five_heirlooms_worn');
    }
    if ((state.dynasty?.alumniRoster?.length ?? 0) >= 10) {
      checks.add('ach_alumni_10');
    }
  }
  const homeAwardRuns = new Set(wall.awards.filter(isHomeAward).map((a) => a.run));
  for (const run of homeAwardRuns) {
    const runAwards = wall.awards.filter((a) => a.run === run && isHomeAward(a));
    const byPlayer = new Map<string, typeof runAwards>();
    for (const a of runAwards) {
      if (!a.playerId) continue;
      const list = byPlayer.get(a.playerId) ?? [];
      list.push(a);
      byPlayer.set(a.playerId, list);
    }
    for (const list of byPlayer.values()) {
      if (isGrandSlam({ awards: list })) {
        checks.add('ach_mlb_grand_slam');
        break;
      }
    }
  }

  // Campus & Expedition achievements
  if (state) {
    const comboCount = state.discoveredComboIds?.length ?? 0;
    if (comboCount >= 5) checks.add('ach_combos_5');
    if (comboCount >= 12) checks.add('ach_combos_12');
    if (getStadiumVisualTier(state.facilities, state.reputation) >= 3) {
      checks.add('ach_stadium_tier3');
    }
    const unlockedTalents = new Set(state.coachTalents?.unlockedIds ?? []);
    if (
      (Object.keys(COACH_BRANCHES) as CoachBranch[]).some((branch) =>
        COACH_TALENTS.filter((n) => n.branch === branch).every((n) => unlockedTalents.has(n.id))
      )
    ) {
      checks.add('ach_talent_branch');
    }
  }
  const masteredAreas = EXPEDITIONS.filter((area) => (wall.progress[area.id] ?? 0) >= 100).length;
  if (masteredAreas >= 1) checks.add('ach_expedition_1');
  if (masteredAreas >= EXPEDITIONS.length) checks.add('ach_expedition_all');

  // Romance & Heirloom achievements
  if (state) {
    if (
      (state.freeDateState?.history?.length ?? 0) >= 1 ||
      Object.values(state.romance ?? {}).some((r) => r.datesCount >= 1)
    ) {
      checks.add('ach_first_date');
    }
    if (Object.values(state.romance ?? {}).some((r) => r.endingType === 'true_love' || r.confessed)) {
      checks.add('ach_true_love');
    }
    const zhixia = state.romance?.wen_zhixia;
    const zhaoning = state.romance?.lu_zhaoning;
    if (zhixia?.endingType || zhaoning?.endingType) {
      checks.add('ach_new_heroine_love');
    }
  }
  if (wall.heirlooms.length >= 3) checks.add('ach_heirlooms_3');
  if (wall.heirlooms.length >= 5) checks.add('ach_heirlooms_5');
  if (cgs.has('v4_epilogue_allstars')) checks.add('ach_allstars_cg');

  // Dynasty & Async Challenge achievements
  if (state) {
    if (state.dynasty?.enabled || state.year >= 4) checks.add('ach_dynasty_y4');
    if (state.year >= 10) checks.add('ach_dynasty_y10');
    if ((state.dynasty?.mentorshipUsedYear ?? 0) > 0) checks.add('ach_alumni_mentor');
  }
  if (totalChallengeWins >= 1) checks.add('ach_async_win_1');
  if (totalChallengeWins >= 5) checks.add('ach_async_win_5');

  const now = new Date().toISOString();
  const newlyUnlocked: AchievementDef[] = [];
  for (const def of ACHIEVEMENTS) {
    if (checks.has(def.id) && !existing.has(def.id)) {
      store.unlockedIds.push(def.id);
      store.unlockedAt[def.id] = now;
      newlyUnlocked.push(def);
    }
  }
  if (newlyUnlocked.length > 0 || store.challengeWins < totalChallengeWins) {
    store.challengeWins = totalChallengeWins;
    saveAchievementStore(store);
  }

  const totalPoints = store.unlockedIds.reduce((sum, id) => sum + (ACHIEVEMENT_MAP[id]?.points ?? 0), 0);
  const unlockedUniformIds = getUnlockedLimitedUniformIds(store, checks.has('ach_u18_champ'));
  return { store, newlyUnlocked, totalPoints, unlockedUniformIds };
}

export function getUnlockedLimitedUniformIds(
  store: PersistentAchievementStore = loadAchievementStore(),
  hasU18Champ = store.unlockedIds.includes('ach_u18_champ')
): string[] {
  const count = store.unlockedIds.length;
  return LIMITED_UNIFORM_RULES.filter(
    (r) => count >= r.requiredAchievements || (r.altU18Champion && hasU18Champ)
  ).map((r) => r.uniformId);
}

export function isUniformUnlocked(uniformId: string, state?: GameState): boolean {
  const rule = LIMITED_UNIFORM_RULES.find((r) => r.uniformId === uniformId);
  if (!rule) return true;
  const store = loadAchievementStore();
  const hasU18 =
    store.unlockedIds.includes('ach_u18_champ') ||
    state?.u18WorldCupWon === true;
  return store.unlockedIds.length >= rule.requiredAchievements || (!!rule.altU18Champion && hasU18);
}

export function claimAllAchievementRewards(state: GameState): {
  claimedCount: number;
  funds: number;
  forge: number;
  reputation: number;
} {
  const { store } = evaluateAchievements(state);
  if (!Array.isArray(state.claimedAchievementIds)) {
    state.claimedAchievementIds = [];
  }
  const claimedSet = new Set(state.claimedAchievementIds);
  let claimedCount = 0;
  let funds = 0;
  let forge = 0;
  let reputation = 0;

  for (const id of store.unlockedIds) {
    if (claimedSet.has(id)) continue;
    const def = ACHIEVEMENT_MAP[id];
    if (!def) continue;
    state.claimedAchievementIds.push(id);
    claimedSet.add(id);
    claimedCount += 1;
    funds += def.rewardFunds;
    forge += def.rewardForge;
    reputation += def.rewardRep;
  }

  if (claimedCount > 0) {
    state.funds += funds;
    state.forgeMaterials = (state.forgeMaterials ?? 0) + forge;
    state.reputation += reputation;
    state.newsTicker = [
      `🎖️ 领取 ${claimedCount} 项殿堂成就奖励：资金 +¥${funds}、锻造石 +${forge}、声望 +${reputation}！`,
      ...state.newsTicker,
    ].slice(0, 12);
  }

  return { claimedCount, funds, forge, reputation };
}
