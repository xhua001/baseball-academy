import { MONTHLY_COMMISSION_TEMPLATES, ONBOARDING_QUESTS, type QuestReward } from '../data/questsAndScenarios';
import type { GameState, QuestProgressState, TrainingPointType } from './types';

type Trackers = QuestProgressState['monthlyTrackers'];
export const commissionById = new Map(MONTHLY_COMMISSION_TEMPLATES.map(t => [t.id, t]));
export function emptyQuestState(): QuestProgressState {
  return {
    onboardingClaimedIds: [], milestones: [], monthlyMonthKey: '', monthlyQuests: [], monthlyFullClearClaimed: false,
    monthlyTrackers: { hits: 0, hrs: 0, matchesWon: 0, expeditions: 0, dates: 0, heartbeatGain: 0, gearForged: 0, challengeWins: 0 },
  };
}

export function uniqueStrings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string'))] : [];
}

export function hydrateQuestState(state: GameState, random = Math.random): QuestProgressState {
  const old = state.quests;
  const q = emptyQuestState();
  q.onboardingClaimedIds = uniqueStrings(old?.onboardingClaimedIds);
  q.milestones = uniqueStrings(old?.milestones);
  if (typeof old?.collapsed === 'boolean') q.collapsed = old.collapsed;
  q.monthlyMonthKey = state.year + '-' + state.month;
  if (old?.monthlyMonthKey === q.monthlyMonthKey && Array.isArray(old.monthlyQuests)) {
    for (const item of old.monthlyQuests) {
      if (commissionById.has(item?.id) && !q.monthlyQuests.some(m => m.id === item.id)) {
        q.monthlyQuests.push({ id: item.id, claimed: item.claimed === true });
        if (q.monthlyQuests.length === 3) break;
      }
    }
    q.monthlyFullClearClaimed = old.monthlyFullClearClaimed === true;
    for (const key of Object.keys(q.monthlyTrackers) as (keyof Trackers)[]) {
      const n = old.monthlyTrackers?.[key];
      if (Number.isSafeInteger(n) && n > 0) q.monthlyTrackers[key] = n;
    }
  } else {
    q.milestones = q.milestones.filter(k => k !== 'practiceWin' && k !== 'monthlyBuild');
  }
  const pool = MONTHLY_COMMISSION_TEMPLATES.filter(t => !q.monthlyQuests.some(m => m.id === t.id)
    && (state.year > 1 || !['big_rally', 'victories'].includes(t.id))
    && (t.id !== 'heart' || Object.values(state.romance).some(r => r.heartbeat <= 90))
    && (t.id !== 'study' || [5, 6, 10, 11].includes(state.month)));
  while (q.monthlyQuests.length < 3) {
    const [template] = pool.splice(Math.min(pool.length - 1, Math.floor(random() * pool.length)), 1);
    q.monthlyQuests.push({ id: template.id, claimed: false });
  }
  return q;
}

export function refreshMonthlyCommissions(state: GameState, random = Math.random) {
  state.quests = hydrateQuestState(state, random);
  return state.quests.monthlyQuests;
}

// Replace nested values so discarded date previews cannot advance the live save.
export function recordQuestProgress(state: GameState, delta: Partial<Trackers>, ...events: string[]) {
  const q = state.quests;
  const trackers = { ...q.monthlyTrackers };
  for (const key of Object.keys(trackers) as (keyof Trackers)[]) {
    const value = delta[key] ?? 0;
    if (Number.isSafeInteger(value) && value > 0) trackers[key] += value;
  }
  if (trackers.expeditions) events.push('explore');
  if (trackers.dates) events.push('date');
  if (trackers.matchesWon || trackers.hits || trackers.hrs) events.push('match');
  state.quests = { ...q, monthlyTrackers: trackers, milestones: [...new Set([...q.milestones, ...events])] };
}

function award(s: GameState, r: QuestReward) {
  s.funds += r.funds ?? 0;
  s.reputation += r.rep ?? 0;
  s.forgeMaterials = (s.forgeMaterials ?? 0) + (r.stones ?? 0);
  s.points.tactics += r.tactics ?? 0;
  for (const key of Object.keys(s.points) as TrainingPointType[]) s.points[key] += r.points ?? 0;
  if (r.rest) for (const p of s.roster) p.fatigue = Math.max(0, p.fatigue - r.rest);
  return true;
}

export const activeOnboardingQuest = (s: GameState) => ONBOARDING_QUESTS.find(t => !s.quests.onboardingClaimedIds.includes(t.id));
export function claimOnboardingQuest(s: GameState, id: string) {
  const task = activeOnboardingQuest(s);
  if (!task || task.id !== id || !task.evaluate(s)) return false;
  s.quests.onboardingClaimedIds.push(id);
  return award(s, task.reward);
}

export function claimMonthlyCommission(s: GameState, id: string) {
  const item = s.quests.monthlyQuests.find(m => m.id === id);
  const def = commissionById.get(id);
  if (!item || item.claimed || !def || def.progress(s.quests.monthlyTrackers, s) < def.target) return false;
  item.claimed = true;
  return award(s, def.reward);
}

export function claimMonthlyFullClearChest(s: GameState) {
  const q = s.quests;
  if (q.monthlyFullClearClaimed || q.monthlyQuests.length !== 3 || !q.monthlyQuests.every(m => m.claimed)) return false;
  q.monthlyFullClearClaimed = true;
  return award(s, { stones: 2, rep: 5 });
}
