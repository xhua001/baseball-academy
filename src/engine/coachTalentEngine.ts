import { COACH_TALENTS, type CoachTalentId } from '../data/coachTalents';
import { EXPEDITIONS } from '../data/expeditions';
import { PRO_WORLD_TEAMS } from '../data/proWorldTeams';
import { isHomeAward } from './awardsEngine';
import type { CoachTalentState, GameState } from './types';

export function hydrateCoachTalents(raw?: CoachTalentState): CoachTalentState {
  const ids = new Set(Array.isArray(raw?.unlockedIds) ? raw.unlockedIds : []);
  const valid = new Set<string>();
  for (const node of COACH_TALENTS) {
    if (ids.has(node.id) && (!node.prerequisite || valid.has(node.prerequisite))) {
      valid.add(node.id);
    }
  }
  const unlockedIds = [...ids].filter(id => valid.has(id));
  const year = raw?.respecUsedYear ?? 0;
  return { unlockedIds, respecUsedYear: Number.isSafeInteger(year) && year > 0 ? year : 0 };
}

// The historical counter also includes the once-only U18 world championship.
export function getNationalChampionshipCount(state: GameState) {
  const total = Number.isFinite(state.championshipsCount) ? Math.floor(state.championshipsCount) : 0;
  const trophies = state.trophies ?? [];
  const world = state.u18WorldCupWon || trophies.some(t => /U18|世界大赛/i.test(t?.tournament));
  const national = trophies.filter(t => /国庆|新年|春季|夏季|national_day|new_year|spring|summer/.test(t?.tournament)).length;
  return Math.max(national, total - Number(world));
}

// Rebuild from this career's records. The shared Honor Wall includes other saves.
export function getEarnedCoachTalentPoints(state: GameState): number {
  const reputation = Number.isFinite(state.reputation) ? Math.max(0, Math.floor(state.reputation / 50)) : 0;
  const cups = getNationalChampionshipCount(state);
  const awards = (state.awardHistory ?? []).filter(a => a && isHomeAward(a)).length;
  const areas = EXPEDITIONS.filter(area => (state.expeditionProgress?.[area.id] ?? 0) >= 100).length;
  const clears = new Set(state.proChallenge?.clearedStageIds);
  const stages = PRO_WORLD_TEAMS.reduce((sum, team) => sum + (clears.has(team.id) ? team.talentPoints : 0), 0);
  return reputation + cups + awards + areas + stages;
}

export function getAvailableCoachTalentPoints(state: GameState): number {
  return Math.max(0, getEarnedCoachTalentPoints(state) - (state.coachTalents?.unlockedIds?.length ?? 0));
}

export function getCoachTalentBonuses(state: Pick<GameState, 'coachTalents' | 'scenarioId'>) {
  const has = (id: CoachTalentId) => state.coachTalents?.unlockedIds?.includes(id);
  return {
    trainingFatigueMultiplier: has('stamina_1') ? 0.8 : 1,
    expeditionHpMultiplier: has('stamina_2') ? 1.3 : 1,
    pitcherStaminaMultiplier: has('stamina_3') ? 0.8 : 1,
    statCapBonus: has('stamina_4') ? 6 : 0,
    pitchCostMultiplier: has('data_1') ? 0.7 : 1,
    talentSweetSpotBonus: has('data_2') ? 0.25 : 0,
    defenseBonus: has('data_3') ? 0.12 : 0,
    zoneTurns: has('data_4') ? 4 : 3,
    zoneMaxTriggers: has('data_4') ? 2 : 1,
    monthlyFreeDates: (has('bond_1') ? 2 : 1) + Number(state.scenarioId === 'romance_harem'),
    romanceMultiplier: has('bond_2') ? 1.35 : 1,
    cheerMaxTriggers: has('bond_3') ? 2 : 1,
    heirloomMultiplier: has('bond_3') ? 1.2 : 1,
    jointCampMax: has('bond_4') ? 2 : 1,
    jointCampExpMultiplier: has('bond_4') ? 2 : 1,
    shopCostMultiplier: has('biz_1') ? 0.82 : 1,
    sponsorSatisfactionBonus: has('biz_2') ? 20 : 0,
    signingBonusMultiplier: has('biz_2') ? 1.3 : 1,
    honorWallMultiplier: has('biz_3') ? 2 : 1,
    draftCount: has('biz_4') ? 8 : 6,
  };
}

export type CoachTalentBonuses = ReturnType<typeof getCoachTalentBonuses>;

export function getShopCost(state: GameState, cost: number) {
  return Math.round(cost * getCoachTalentBonuses(state).shopCostMultiplier);
}

export function getTrainingFatigue(state: GameState, amount: number) {
  return Math.round(amount * getCoachTalentBonuses(state).trainingFatigueMultiplier *
    (state.challengeModifiers?.includes('mod_heavy_fatigue') ? 1.25 : 1));
}

// A reset followed by a repurchase must not refill a spent weekend action.
function updateWeekendAllowance(state: GameState, delta: number) {
  const free = state.freeDateState;
  const spent = free.history.filter(a => a?.monthKey === free.lastDateMonthKey).length;
  const left = getCoachTalentBonuses(state).monthlyFreeDates - spent;
  free.actionsLeftThisMonth = Math.max(0, Math.min(left, free.actionsLeftThisMonth + delta));
}

type TalentResult = { ok: boolean; error?: string };

export function unlockCoachTalent(state: GameState, id: string): TalentResult {
  const node = COACH_TALENTS.find(n => n.id === id);
  if (!node) return { ok: false, error: '天赋不存在' };
  const talents = state.coachTalents ??= hydrateCoachTalents();
  if (talents.unlockedIds.includes(id)) return { ok: false, error: '已习得该天赋' };
  if (node.prerequisite && !talents.unlockedIds.includes(node.prerequisite)) {
    return { ok: false, error: '请先习得本流派上一阶天赋' };
  }
  if (getAvailableCoachTalentPoints(state) < 1) return { ok: false, error: '名帅天赋点不足' };
  talents.unlockedIds.push(id);
  if (id === 'bond_1') updateWeekendAllowance(state, 1);
  return { ok: true };
}

export function respecCoachTalents(state: GameState): TalentResult {
  if (state.coachTalents?.respecUsedYear === state.year) return { ok: false, error: '本学年已洗点' };
  if (!state.coachTalents?.unlockedIds.length) return { ok: false, error: '没有可重置的天赋' };
  const hadWeekend = state.coachTalents.unlockedIds.includes('bond_1');
  state.coachTalents = { unlockedIds: [], respecUsedYear: state.year };
  if (hadWeekend) updateWeekendAllowance(state, -1);
  return { ok: true };
}
