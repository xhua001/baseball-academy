import { CHALLENGE_MODIFIERS, SCENARIOS } from '../data/questsAndScenarios';
import { isLifelongRivalSchool } from '../data/rivals';
import type { ChallengeModifierId, GameState, PendingEventModal, RivalSchoolDef } from './types';
import { recordQuestProgress, uniqueStrings } from './questEngine';

type Rules = Pick<GameState, 'scenarioId' | 'challengeModifiers'>;
export function normalizeRules(state: Rules) {
  state.scenarioId = SCENARIOS.find(s => s.id === state.scenarioId)?.id ?? 'standard';
  const ids = uniqueStrings(state.challengeModifiers);
  state.challengeModifiers = CHALLENGE_MODIFIERS.filter(m => ids.includes(m.id)).map(m => m.id);
}
export const hasModifier = (state: Rules, id: ChallengeModifierId) => !!state.challengeModifiers?.includes(id);
export const adjustIncome = (state: Rules, funds: number) => Math.round(funds * (hasModifier(state, 'mod_tight_budget') ? .75 : 1));
export function getScenarioScoreMultiplier(state: Rules) {
  const base = SCENARIOS.find(s => s.id === state.scenarioId)?.multiplier ?? 1;
  const percent = CHALLENGE_MODIFIERS.reduce((total, m) => total + (hasModifier(state, m.id) ? m.bonus : 0), 100);
  return Math.round(base * percent * 100) / 10000;
}

export function opponentRatingBonus(state: Rules) {
  return (state.scenarioId === 'dynasty_target' ? 8 : 0) + (hasModifier(state, 'mod_rival_buff') ? 6 : 0);
}

export function scenarioOpponent<T extends RivalSchoolDef>(state: Rules, rival: T): T {
  const buff = hasModifier(state, 'mod_rival_buff');
  const rating = opponentRatingBonus(state);
  if (!rating) return rival;
  return { ...rival, teamRating: rival.teamRating + rating,
    aceVelocity: rival.aceVelocity + (buff && isLifelongRivalSchool(rival.id) ? 4 : 0) };
}

export function initializeScenario(s: GameState) {
  normalizeRules(s);
  if (s.scenarioId === 'club_revival') {
    s.funds = 400;
    s.reputation = 0;
    s.facilities = s.facilities.filter(f => ['clubroom', 'bullpen'].includes(f.defId));
  } else if (s.scenarioId === 'romance_harem') {
    s.funds = 1200;
    for (const r of Object.values(s.romance)) r.bondLevel = 1;
    s.freeDateState.actionsLeftThisMonth++;
  } else if (s.scenarioId === 'trick_pitch') {
    const ace = s.roster.find(p => p.isStartingPitcher)!;
    const ids = ['slider', 'forkball'];
    ace.pitches = [...ids.map(pitchId => ({ pitchId, level: 2 })), ...(ace.pitches ?? []).filter(p => !ids.includes(p.pitchId))];
    s.points.tactics += 40;
  } else if (s.scenarioId === 'dynasty_target') {
    s.funds = 2400;
    s.reputation = 45;
    s.facilities.find(f => f.defId === 'batting_cage')!.level = 2;
    s.facilities.push({ uid: 'fac_start_ground', defId: 'infield_ground', gx: 10, gy: 3, level: 2 });
  }
}

export function unlockBadge(s: GameState, badge: string) {
  const badges = s.scenarioBadges ??= [];
  if (!badges.includes(badge)) badges.push(badge);
}
export function settleRevivalDeadline(s: GameState, events: PendingEventModal[]) {
  if (s.scenarioId !== 'club_revival' || s.year !== 1 || s.month !== 8 || s.revivalDeadlinePassed !== undefined) return;
  s.revivalDeadlinePassed = s.reputation >= 35 || s.quests.milestones.includes('quarterfinal') || (s.activeBracket?.currentRound ?? 0) >= 3;
  if (s.revivalDeadlinePassed) unlockBadge(s, '废部奇迹');
  events.push({
    id: 'revival_deadline', type: 'random',
    title: s.revivalDeadlinePassed ? '🏅 废部奇迹' : '⚠️ 社团险些废部',
    body: [s.revivalDeadlinePassed ? '棒球部通过了校方审查，获得废部奇迹徽章！' : '校友紧急联名保住了球场。新学年继续带队训练，用胜利赢回信任吧！'],
  });
}

export function inviteComedy(s: GameState, events: PendingEventModal[]) {
  if (s.scenarioId !== 'romance_harem' || ![2, 5, 8, 11].includes(s.month)) return;
  events.push({ id: 'comedy_' + s.totalMonthsElapsed, type: 'random', title: '💌 青春修罗场 · 五份便当',
    body: ['五个人同时把便当放在你面前。小夏已经举起筷子，知秋在看表，大家都在等你先尝哪份。'],
    choices: ['拼成野餐，大家一起吃', '先吃小夏的饭团', '先尝知秋的玉子烧'].map((label, i) => ({
      label, effectHint: i ? '她心动 +16，其他人 −2' : '全员心动 +6', actionId: 'comedy:' + i,
    })) });
}

export function resolveComedy(s: GameState, index: number) {
  const key = 'comedy_' + s.totalMonthsElapsed;
  if (s.scenarioId !== 'romance_harem' || ![2, 5, 8, 11].includes(s.month) ||
      ![0, 1, 2].includes(index) || s.quests.milestones.includes(key)) return;
  let gain = 0;
  for (const [id, r] of Object.entries(s.romance)) {
    const delta = index === 0 ? 6 : id === (index === 1 ? 'xiaoxia' : 'zhiqiu') ? 16 : -2;
    const old = r.heartbeat;
    r.heartbeat = Math.min(100, Math.max(0, old + delta));
    gain += Math.max(0, r.heartbeat - old);
  }
  recordQuestProgress(s, { heartbeatGain: gain }, key);
  if (!index) unlockBadge(s, '修罗场大师');
  s.newsTicker.unshift(index ? '「偏心！明天轮到我的便当啦！」' : '五份便当拼成了全队的野餐。');
  s.newsTicker.splice(12);
}
