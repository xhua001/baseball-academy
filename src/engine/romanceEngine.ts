import { recordQuestProgress } from './questEngine';
import { getCoachTalentBonuses } from './coachTalentEngine';
import { CHAPTERS, GIFTS, HEROINES, HEROINE_IDS, LOCATIONS } from '../data/heroinesV4';
import { recordNewspaperIssue } from './newspaperEngine';
import type {
  DateLocationId, FreeDateState, GameState, HeroineId, HeroineRomanceState,
  RomanceEnding, RomanceState,
} from './types';

export const legacyManager: Partial<Record<HeroineId, string>> = {
  xiaoxia: 'xiaoxia', zhiqiu: 'zhiqiu', shuyao: 'yuzhi',
};

export function heroineForManager(manager: string) {
  return HEROINE_IDS.find(id => legacyManager[id] === manager);
}

function clamp(value: number, max: number) {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}

function progress(route: HeroineRomanceState, bond: number, heartbeat: number): HeroineRomanceState {
  return {
    ...route,
    bondLevel: clamp(route.bondLevel + bond, 5) as HeroineRomanceState['bondLevel'],
    heartbeat: clamp(route.heartbeat + heartbeat, 100),
  };
}

// Bond is an integer perk index. Accumulate hundredths instead of rounding +35% away.
function weekendProgress(state: GameState, route: HeroineRomanceState, gain: number) {
  const multiplier = getCoachTalentBonuses(state).romanceMultiplier;
  const bond = (route.bondProgress ?? 0) + Math.round(multiplier * 100);
  const next = progress(route, Math.floor(bond / 100), Math.round(gain * multiplier));
  if (bond % 100 || route.bondProgress) next.bondProgress = next.bondLevel === 5 ? 0 : bond % 100;
  return next;
}

export function createInitialRomanceState(): RomanceState {
  return Object.fromEntries(HEROINE_IDS.map((id): [HeroineId, HeroineRomanceState] => [id, {
    bondLevel: 0, heartbeat: 0, unlockedChapters: [], datesCount: 0, giftedIds: [],
    outfit: 'uniform', confessed: false, endingType: null,
  }])) as RomanceState;
}

export function migrateRomanceFromManagers(managers: GameState['managers'], existing?: RomanceState) {
  const routes = createInitialRomanceState();
  for (const id of HEROINE_IDS) {
    const old = existing?.[id];
    const manager = legacyManager[id];
    const floor = manager ? managers[manager]?.level ?? 0 : 0;
    const route = progress(routes[id], Math.max(floor, clamp(old?.bondLevel ?? 0, 5)), old?.heartbeat ?? 0);
    if (old?.bondProgress && route.bondLevel < 5) route.bondProgress = clamp(old.bondProgress, 99);
    route.datesCount = clamp(old?.datesCount ?? 0, Number.MAX_SAFE_INTEGER);
    route.giftedIds = Array.isArray(old?.giftedIds) ? [...old.giftedIds] : [];
    if (Array.isArray(old?.unlockedChapters)) {
      for (let act = 1; act <= 5 && old.unlockedChapters.includes(act); act++) route.unlockedChapters.push(act);
    }
    if (old?.outfit === 'special') route.outfit = 'special';
    if (old?.endingType === 'true_love' || old?.endingType === 'youth_partners') {
      route.endingType = old.endingType;
      route.confessed = old.endingType === 'true_love';
    }
    routes[id] = route;
  }
  return routes;
}

export function initialFreeDateState(year: number, month: number): FreeDateState {
  return { actionsLeftThisMonth: 1, lastDateMonthKey: `${year}-${month}`, history: [] };
}

export function refreshMonthlyFreeDateActions(state: GameState): GameState {
  const fresh = initialFreeDateState(state.year, state.month);
  if (state.freeDateState?.lastDateMonthKey === fresh.lastDateMonthKey) return state;
  fresh.actionsLeftThisMonth = getCoachTalentBonuses(state).monthlyFreeDates;
  return { ...state, freeDateState: { ...fresh, history: state.freeDateState?.history ?? [] } };
}

export function getHeroineActivePerks(state: GameState, id: HeroineId) {
  const route = state.romance[id];
  const values = {
    xiaoxia: [0, 10, 15, 20, 25, 30], zhiqiu: [0, 8, 12, 16, 20, 25],
    shuyao: [0, 15, 20, 25, 32, 40], wen_zhixia: [0, 20, 28, 35, 42, 50],
    lu_zhaoning: [0, 25, 32, 40, 50, 60],
  };
  const percent = values[id][route.bondLevel];
  return {
    percent, multiplier: 1 + percent / 100,
    guard: route.unlockedChapters.includes(4), maxed: route.bondLevel === 5,
  };
}

function updateRoute(state: GameState, id: HeroineId, route: HeroineRomanceState): GameState {
  return { ...state, romance: { ...state.romance, [id]: route } };
}

function spendWeekend(state: GameState, id: HeroineId, next: HeroineRomanceState,
  event: { location: DateLocationId; minigame: 'pending' } | { gift: string }) {
  const free = state.freeDateState;
  const updated = updateRoute(state, id, next);
  recordQuestProgress(updated, { dates: 1, heartbeatGain: next.heartbeat - state.romance[id].heartbeat });
  return {
    ...updated,
    freeDateState: {
      ...free, actionsLeftThisMonth: free.actionsLeftThisMonth - 1,
      history: [...free.history, {
        monthKey: free.lastDateMonthKey, heroine: id, ...event,
        gain: next.heartbeat - state.romance[id].heartbeat,
      }],
    },
  };
}

export function dateRestriction(state: GameState, id: HeroineId, location: DateLocationId) {
  if (location === 'school_rooftop' && state.romance[id].heartbeat < 50) return '心动 ≥ 50';
  if (location === 'chenghuang_festival' && ![7, 8].includes(state.month)) return '仅限 7–8 月';
  return '';
}

export function performDateAction(state: GameState, id: HeroineId, location: DateLocationId,
  style: 'listen' | 'play' = 'listen'): GameState {
  const spot = LOCATIONS.find(item => item.id === location);
  const route = state.romance[id];
  if (!route || !spot || state.graduated || state.freeDateState.actionsLeftThisMonth < 1 ||
      dateRestriction(state, id, location)) return state;

  const playful = id === 'xiaoxia' || id === 'wen_zhixia';
  const gain = (spot.preferred.includes(id) ? 16 : 10) + (playful === (style === 'play') ? 4 : 0);
  const souvenir = location === 'nanjing_west_shop' && !route.giftedIds.includes('limited_pin');
  const next = weekendProgress(state, route, gain + (souvenir ? 5 : 0));
  next.datesCount++;
  if (souvenir) {
    next.giftedIds = [...route.giftedIds, 'limited_pin'];
  }
  return spendWeekend(state, id, next, { location, minigame: 'pending' });
}

export function giveHeroineGift(state: GameState, id: HeroineId, giftId: string): GameState {
  const gift = GIFTS.find(item => item.id === giftId);
  const route = state.romance[id];
  if (!route || !gift || state.graduated || state.freeDateState.actionsLeftThisMonth < 1 ||
      state.funds < gift.cost) return state;
  const next = weekendProgress(state, route, gift.preferred === id ? 20 : 7);
  next.giftedIds = [...new Set([...route.giftedIds, giftId])];
  return spendWeekend({ ...state, funds: state.funds - gift.cost }, id, next, { gift: giftId });
}

export function evaluateGraduationEndings(state: GameState) {
  const endings = {} as Record<HeroineId, RomanceEnding | null>;
  let stars = 0;
  for (const id of HEROINE_IDS) {
    const route = state.romance[id];
    if (route.bondLevel >= 4) stars++;
    endings[id] = route.endingType ?? (route.bondLevel < 5 ? null :
      route.heartbeat >= 80 ? 'true_love' : 'youth_partners');
  }
  return { endings, secret: !!state.u18WorldCupWon && stars >= 3 };
}

export function chosenHeroine(state: GameState) {
  return HEROINE_IDS.find(id => state.romance[id].endingType !== null);
}

export function triggerHeroineChapter(state: GameState, id: HeroineId): number | null {
  const route = state.romance[id];
  if (!route || route.endingType) return null;
  const act = route.unlockedChapters.length + 1;
  if (act > route.bondLevel || (act === 5 && (!state.graduated || chosenHeroine(state)))) return null;
  return act;
}

export function applyChapterChoice(state: GameState, id: HeroineId, act: number, choiceIndex: number): GameState {
  if (triggerHeroineChapter(state, id) !== act) return state;
  const route = state.romance[id];
  const choice = CHAPTERS[id][act - 1].choices[choiceIndex];
  if (act === 5 ? choiceIndex !== 0 : !choice) return state;
  const next = progress(route, choice?.bond ?? 0, choice?.heartbeat ?? 0);
  next.unlockedChapters = [...route.unlockedChapters, act];
  if (act === 4) next.outfit = 'special';
  if (act === 5) {
    next.endingType = evaluateGraduationEndings(state).endings[id];
    next.confessed = next.endingType === 'true_love';
  }
  const updated = updateRoute(state, id, next);
  recordQuestProgress(updated, { heartbeatGain: next.heartbeat - route.heartbeat });
  if (!next.confessed) return updated;
  const name = HEROINES[id].name;
  return recordNewspaperIssue(updated, 'confession', `${name}的毕业告白`,
    `${state.schoolName}毕业特刊 · ${CHAPTERS[id][4].title}。三年的约定，今天终于说出口。`, name);
}

export function applyMatchHighlight(state: GameState): GameState {
  const id = heroineForManager(state.activeManagerId);
  return id ? updateRoute(state, id, progress(state.romance[id], 0, 3)) : state;
}
