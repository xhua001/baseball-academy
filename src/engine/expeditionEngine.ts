import { recordQuestProgress } from './questEngine';
import { getCoachTalentBonuses } from './coachTalentEngine';
import { EXPEDITIONS, ROUTE, type ExpeditionArea } from '../data/expeditions';
import { HEROINE_IDS } from '../data/heroinesV4';
import { EQUIPMENTS } from '../data/traits';
import { grantEquipment } from './depthProgressionEngine';
import { addSponsorSatisfaction, MAX_ACTIVITIES_PER_MONTH } from './managementEngine';
import { recordNewspaperIssue } from './newspaperEngine';
import { getStatCapsForPlayer, grantPlayerExp } from './progressionEngine';
import { getEffectiveStats } from './protagonist';
import { getHeroineActivePerks } from './romanceEngine';
import type { GameState, HeroineId, Player, TrainingPointType } from './types';

export function expeditionUnlocked(state: GameState, area: ExpeditionArea) {
  return state.reputation >= area.reputation || (area.tier === 6 && state.year >= 3);
}

export function canExplore(player: Player) {
  return player.fatigue < 75 && !(player.suspendedMonths > 0);
}

export function recommendExpeditionTeam(state: GameState) {
  return state.roster.filter(canExplore).map(p => {
    const s = getEffectiveStats(p, state.equipmentStars, state);
    return { id: p.id, score: s.stamina + s.speed + s.defense + s.study - p.fatigue };
  }).sort((a, b) => b.score - a.score).slice(0, 5).map(entry => entry.id);
}

export function expeditionStats(state: GameState, ids: string[]) {
  const team = state.roster.filter(p => ids.includes(p.id));
  let hp = 0, discovery = 0, breakthrough = 0;
  for (const p of team) {
    const s = getEffectiveStats(p, state.equipmentStars, state);
    hp += s.stamina + 100 - p.fatigue;
    discovery += (s.study + s.defense) / 2;
    breakthrough += (s.speed + s.power) / 2;
  }
  const mean = (value: number) => Math.round(value / Math.max(1, team.length));
  const maxHp = Math.round(mean(hp) * getCoachTalentBonuses(state).expeditionHpMultiplier);
  return { maxHp, discovery: mean(discovery), breakthrough: mean(breakthrough) };
}

export interface ExpeditionLoot {
  coins: number;
  stones: number;
  reputation: number;
  sponsor: number;
  gear: string[];
  training: Record<TrainingPointType, number>;
  exp: number;
  teamExp: number;
  statGain: number;
  growth: number;
}

export interface ExpeditionSession {
  areaId: ExpeditionArea['id'];
  ids: string[];
  leader: HeroineId;
  stats: ReturnType<typeof expeditionStats>;
  hp: number;
  step: number;
  decision: boolean;
  fullProgress: number;
  bag: ExpeditionLoot;
  logs: string[];
}

export function expeditionBlock(state: GameState, area: ExpeditionArea, ids: string[], leader: HeroineId) {
  if (state.expedition) return '已有队伍正在探险';
  if (!expeditionUnlocked(state, area)) return '秘境尚未解锁';
  if (!HEROINE_IDS.includes(leader) || !state.romance[leader]?.bondLevel) return '领队需羁绊 Lv.1';
  if (ids.length < 3 || ids.length > 5 || new Set(ids).size !== ids.length) return '请选择 3–5 名不同球员';
  if (!ids.every(id => state.roster.some(p => p.id === id && canExplore(p)))) return '请检查队员的疲劳和禁赛状态';
  if (state.activitiesUsedThisMonth >= MAX_ACTIVITIES_PER_MONTH) return '本月活动次数已用完';
  if (state.funds < area.cost) return '经费不足';
  return '';
}

export function startExpedition(state: GameState, areaId: string, ids: string[], leader: HeroineId, rand = Math.random) {
  const area = EXPEDITIONS.find(a => a.id === areaId);
  if (!area || expeditionBlock(state, area, ids, leader)) return false;
  const stats = expeditionStats(state, ids);
  state.funds -= area.cost;
  state.activitiesUsedThisMonth++;
  state.expedition = {
    areaId: area.id, ids: [...ids], leader, stats, hp: stats.maxHp, step: 0, decision: false,
    fullProgress: 25 + Math.floor(rand() * 16) + (leader === 'zhiqiu' ? 8 : 0),
    bag: { coins: 0, stones: 0, reputation: 0, sponsor: 0, gear: [], exp: 0, teamExp: 0,
      training: { batting: 0, pitching: 0, stamina: 0, tactics: 0 }, statGain: 0, growth: 0 },
    logs: [area.name + ' · 出发！'],
  };
  return true;
}

export function expeditionPercent(run: ExpeditionSession) {
  return ROUTE[run.step - 1]?.percent ?? 0;
}

export function explorationGain(run: ExpeditionSession) {
  return Math.floor(run.fullProgress * expeditionPercent(run) / 100);
}

export function equipmentName(id: string) {
  return EQUIPMENTS.find(eq => eq.id === id)?.name ?? id;
}

function openChest(run: ExpeditionSession, area: ExpeditionArea, final: boolean, rand: () => number) {
  const { bag, leader, stats } = run;
  const lucky = leader === 'lu_zhaoning';
  const quality = stats.discovery / 300;
  const coins = Math.round(area.cost * (final ? .58 : .23) * (1 + quality) *
    (leader === 'shuyao' ? 1.45 : 1) * (area.tier === 3 ? 1.4 : 1));
  bag.coins += coins;
  let text = '资金 +¥' + coins;
  if (final || rand() < .18 + quality + (lucky ? .42 : 0)) {
    const stones = final ? Math.ceil(area.tier / 2) + Math.floor(rand() * 3) : 1;
    bag.stones += stones;
    text += ' · 锻造石 +' + stones;
  }
  if (final || rand() < .1 + quality + (lucky ? .25 : 0)) {
    const rare = rand() < (area.tier === 6 ? .49 : .11) + quality + (lucky ? .4 : 0);
    const items = rare ? area.rare : area.common;
    const item = items[Math.floor(rand() * items.length)];
    bag.gear.push(item);
    text += ' · ' + equipmentName(item);
  }
  return text;
}

function exploreNode(state: GameState, run: ExpeditionSession, area: ExpeditionArea, rand: () => number) {
  const node = ROUTE[run.step++];
  const { tier } = area;
  const { leader, bag, stats } = run;
  let text = '';
  if (node.kind === 'chest' || node.kind === 'finish') {
    const final = node.kind === 'finish';
    text = openChest(run, area, final, rand);
    if (final) {
      bag.sponsor += Math.round((tier === 6 ? 20 : 6) * (leader === 'shuyao' ? 1.45 : 1));
      bag.reputation += tier === 5 ? 20 : tier * 2;
      if (tier === 4) bag.teamExp += 120;
      if (tier === 6) bag.statGain += 2;
    }
  } else if (node.kind === 'rest') {
    const healed = Math.min(stats.maxHp - run.hp, leader === 'xiaoxia' ? 30 : 24);
    run.hp += healed;
    for (const p of state.roster) {
      if (run.ids.includes(p.id)) p.fatigue = Math.max(0, p.fatigue - 8);
    }
    text = '体力 +' + healed + ' · 探险队疲劳 −8';
  } else {
    const effort = Math.max(8, Math.round(17 + tier * 7 + rand() * 16 - stats.breakthrough * .29));
    const cost = node.kind === 'match' ? Math.round(effort * .8)
      : Math.round(effort * (leader === 'zhiqiu' ? .75 : 1));
    run.hp = Math.max(0, run.hp - cost);
    text = '体力 −' + cost;
    if (run.hp && node.kind === 'match') {
      if (stats.breakthrough + rand() * 65 >= 40 + tier * 6) {
        bag.exp += 50 + tier * 15;
        bag.reputation += tier * 2;
        text += ' · 胜利！队员经验与声望增加';
      } else {
        text += ' · 惜败，再接再厉！';
      }
    } else if (run.hp) {
      const points = 3 + tier * 2;
      if (tier === 3) {
        bag.training.stamina += points;
        bag.training.pitching += points;
      } else {
        bag.training.batting += points;
        bag.training.tactics += points;
      }
      if (tier === 2) bag.statGain++;
      text += ' · 训练点 +' + points * 2;
    }
  }
  run.logs.push(node.name + ' · ' + text);
  run.decision = node.percent === 50 || node.percent === 80;
}

export interface ExpeditionResult {
  area: ExpeditionArea;
  ending: 'safe' | 'complete' | 'exhausted';
  share: number;
  gain: number;
  progress: number;
  first: boolean;
  bag: ExpeditionLoot;
  report: boolean;
  logs: string[];
}

function settle(state: GameState, run: ExpeditionSession, area: ExpeditionArea): ExpeditionResult {
  // The bag is escrow until landing. Only the live session can reach this function.
  delete state.expedition;
  const { leader, bag } = run;
  const ending = !run.hp ? 'exhausted' : run.step === ROUTE.length ? 'complete' : 'safe';
  const share = ending === 'exhausted' ? (leader === 'xiaoxia' ? .75 : .5) : 1;
  const progressMap = state.expeditionProgress ??= {};
  const previous = progressMap[area.id] ?? 0;
  const gain = Math.min(100 - previous, Math.floor(explorationGain(run) * share));
  const progress = progressMap[area.id] = previous + gain;
  if (ending === 'complete' || gain > 0) recordQuestProgress(state, { expeditions: 1 });
  const first = previous < 100 && progress === 100;
  bag.coins = Math.floor(bag.coins * share);
  const reputationMult = leader === 'wen_zhixia' ? getHeroineActivePerks(state, leader).multiplier : 1;
  bag.reputation = Math.floor(bag.reputation * share * reputationMult);
  bag.exp = Math.floor(bag.exp * share);
  // Preserve single-item drops on Xiaoxia's rescue. Ordinary retreats still round down.
  const roundLoot = share >= 0.75 ? Math.ceil : Math.floor;
  bag.stones = roundLoot(bag.stones * share);
  bag.statGain = roundLoot(bag.statGain * share);
  bag.gear = bag.gear.slice(0, roundLoot(bag.gear.length * share));
  // First-clear gifts are separate from the at-risk bag.
  if (first) {
    bag.gear.push(area.treasure);
    bag.reputation += area.rep;
    if (area.tier === 2) bag.stones += 3;
    if (area.tier === 4) bag.growth += 2;
  }
  state.funds += bag.coins;
  state.reputation += bag.reputation;
  if (bag.sponsor) addSponsorSatisfaction(state, bag.sponsor);
  state.forgeMaterials = (state.forgeMaterials ?? 0) + bag.stones;
  for (const key of Object.keys(bag.training) as TrainingPointType[]) {
    bag.training[key] = Math.floor(bag.training[key] * share);
    state.points[key] += bag.training[key];
  }
  for (const id of bag.gear) grantEquipment(state, id);
  for (const p of state.roster) {
    const member = run.ids.includes(p.id);
    if (member && ending === 'exhausted') p.fatigue = Math.min(100, p.fatigue + 18);
    grantPlayerExp(p, bag.teamExp + (member ? bag.exp : 0));
    p.growthPoints += bag.growth;
    if (bag.statGain && (area.tier === 6 || member)) {
      const { statCap } = getStatCapsForPlayer(p, state);
      const attributes = area.tier === 6 ? ['power', 'contact', 'defense', 'control', 'stamina'] as const
        : ['contact', 'defense'] as const;
      for (const key of attributes) {
        p.stats[key] += Math.max(0, Math.min(statCap - p.stats[key], bag.statGain));
      }
    }
  }
  const report = leader === 'wen_zhixia' && (first || ending === 'complete');
  const summary = state.schoolName + '探险队' + (first ? '首次制霸' : '探访') + area.name +
    '，探索度 ' + progress + '%，带回 ' + bag.gear.length + ' 件装备。';
  if (report) {
    state.v4Gameplay = recordNewspaperIssue(state, 'expedition', '探险特刊 · ' + area.name, summary).v4Gameplay;
  }
  state.newsTicker.unshift('🧭 ' + summary);
  state.newsTicker.splice(12);
  return { area, ending, share, gain, progress, first, bag, report, logs: run.logs };
}

export type ExpeditionAction = 'step' | 'skip' | 'continue' | 'return';

export function advanceExpedition(state: GameState, action: ExpeditionAction, rand = Math.random): ExpeditionResult | undefined {
  const run = state.expedition;
  const area = EXPEDITIONS.find(a => a.id === run?.areaId);
  if (!run || !area) return;
  if (run.decision) {
    if (action === 'return') return settle(state, run, area);
    if (action === 'continue') run.decision = false;
    return;
  }
  if (action !== 'step' && action !== 'skip') return;
  do {
    exploreNode(state, run, area, rand);
    if (!run.hp || run.step === ROUTE.length) return settle(state, run, area);
  } while (action === 'skip' && !run.decision);
}
