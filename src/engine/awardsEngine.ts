import type { GameState, Player, PlayerStats, RivalCharacterId } from './types';
import { RIVAL_CHARACTERS } from '../data/storyline';
import { getEffectiveStats, getPlayerOverall } from './protagonist';
import { getPlayerAptitudeForPosition, learnOrUpgradeTraitStar } from './depthProgressionEngine';
import { getStatCapsForPlayer, grantPlayerExp } from './progressionEngine';
import { recordNewspaperIssue } from './newspaperEngine';

export const AWARDS = {
  cy_young: { label: '🏆 赛扬奖', reputation: 25, cash: 1200, perk: '球速、控球、变化 +2' },
  gold_glove: { label: '🧤 金手套奖', reputation: 18, cash: 800, perk: '守备、肩力 +3 · 金手套升星' },
  silver_slugger: { label: '🏏 银棒奖', reputation: 18, cash: 800, perk: '力量、巧打 +3 · 打击特技升星' },
  mvp: { label: '👑 年度 MVP', reputation: 35, cash: 1800, perk: '全核心属性 +2' },
  rookie_of_year: { label: '🌟 年度最佳新人', reputation: 15, cash: 0, perk: '自由成长点 +6 · 经验 +300' },
};
export type AwardId = keyof typeof AWARDS;
export const AWARD_IDS = Object.keys(AWARDS) as AwardId[];

export interface SeasonStats {
  hr: number;
  hits: number;
  strikeouts: number;
  gamesPlayed: number;
  wins: number;
}

export interface AnnualAwardRecord {
  year: number;
  id: AwardId;
  playerId: string;
  name: string;
  score: number;
  data: string;
  rivalId?: RivalCharacterId;
  vacant?: boolean;
  leagueRookie?: true;
}

const emptySeason = (): SeasonStats => ({ hr: 0, hits: 0, strikeouts: 0, gamesPlayed: 0, wins: 0 });

export function seasonOf(p: Player) {
  return p.seasonStats ??= emptySeason();
}

export function resetSeasonStats(state: GameState) {
  for (const p of state.roster) p.seasonStats = emptySeason();
}

export function isGrandSlam(player: Pick<Player, 'awards'>) {
  const ids = new Set(player.awards?.map(a => a.id));
  return ids.has('mvp') && ids.has('gold_glove') && (ids.has('cy_young') || ids.has('silver_slugger'));
}

export function isAwardsDue(state: GameState) {
  return state.month === 8 && (!state.freePlayMode || state.dynasty?.enabled) && !state.graduated &&
    !state.awardHistory?.some(a => a.year === state.year);
}

interface Candidate {
  playerId: string;
  name: string;
  rivalId?: RivalCharacterId;
  scores: Partial<Record<AwardId, number>>;
  data: Record<AwardId, string>;
}

function schoolCandidate(state: GameState, player: Player, championships: number): Candidate {
  const s = getEffectiveStats(player, state.equipmentStars, state);
  const { hr, hits, strikeouts, gamesPlayed, wins } = player.seasonStats ?? emptySeason();
  const grade = getPlayerAptitudeForPosition(player, player.assignedPosition ?? player.position);
  const defense = (s.defense + s.arm + s.speed) * { S: 1.1, A: 1, B: 0.92, C: 0.8 }[grade];
  const pitcher = player.position === 'P' || (player.isTwoWay && (player.isStartingPitcher || strikeouts > 0));
  const slugger = player.position !== 'P' || player.isTwoWay;
  const overall = getPlayerOverall(player, state.equipmentStars, state);
  const pitching = (s.velocity - 100) * 1.6 + s.control + s.breaking + strikeouts * 0.6 + wins * 5;
  const batting = hr * 12 + hits * 3 + s.power + s.contact;
  const highlights = wins * 6 + championships * 25;
  const contribution = hr * 6 + hits * 2 + strikeouts * 0.35 + gamesPlayed;
  return {
    playerId: player.id, name: player.name,
    scores: {
      cy_young: pitcher ? pitching : undefined,
      gold_glove: defense + gamesPlayed * 3,
      silver_slugger: slugger ? batting : undefined,
      mvp: overall * 3 + contribution + highlights,
      rookie_of_year: player.grade === 1 ? overall * 2 + contribution + wins * 2 : undefined,
    },
    data: {
      cy_young: `${strikeouts} 三振 · ${wins} 胜 · ${s.velocity} km/h`,
      gold_glove: `守备 ${s.defense} · 肩力 ${s.arm} · ${gamesPlayed} 场`,
      silver_slugger: `${hr} 本垒打 · ${hits} 安打 · 力量 ${s.power}`,
      mvp: `${wins} 胜 · ${hr} 本垒打 · ${strikeouts} 三振`,
      rookie_of_year: `综合 ${overall} · ${gamesPlayed} 场 · ${hits} 安打`,
    },
  };
}

// Rivals have no playable school season. Use reproducible, year-specific benchmarks.
function rivalCandidates(year: number): Candidate[] {
  const y = Math.min(year, 3) - 1;
  return RIVAL_CHARACTERS.map(r => {
    const ace = r.code === 'R01';
    const pitcher = ace || r.code === 'R02';
    const catcher = r.code === 'R04';
    const strikeouts = pitcher ? (ace ? 21 : 19) + 6 * y : 0;
    const hr = pitcher ? y : (catcher ? 2 : 5) + y;
    const games = 9 + y * 3;
    const defense = (catcher ? 86 : 64) + 5 * y;
    return {
      playerId: r.id, name: r.name, rivalId: r.id,
      scores: {
        cy_young: pitcher ? (ace ? 360 : 350) + y * 70 : undefined,
        gold_glove: (catcher ? 283 : 225) + y * 23,
        silver_slugger: pitcher ? undefined : (catcher ? 209 : 259) + y * 27,
        mvp: (ace ? 326 : pitcher ? 310 : catcher ? 311 : 322) + y * 36,
        rookie_of_year: year === 1 ? (ace ? 216 : 201) : undefined,
      },
      data: {
        cy_young: `${strikeouts} 三振 · ${games - 2} 胜`,
        gold_glove: `守备 ${defense} · ${games} 场`,
        silver_slugger: `${hr} 本垒打 · ${11 + y * 3} 安打`,
        mvp: `${games - 2} 胜 · ${hr} 本垒打 · ${strikeouts} 三振`,
        rookie_of_year: `${games} 场 · ${strikeouts} 三振 · ${hr} 本垒打`,
      },
    };
  });
}

export function evaluateAnnualAwards(state: GameState): AnnualAwardRecord[] {
  const championships = state.trophies.filter(t => t.year === state.year && /国庆|新年|春季|夏季|U18/.test(t.tournament)).length;
  const candidates = state.roster.filter(p => (p.seasonStats?.gamesPlayed ?? 0) >= 1)
    .map(p => schoolCandidate(state, p, championships)).concat(rivalCandidates(state.year));
  return AWARD_IDS.map(id => {
    let winner: Candidate | undefined;
    let score = -Infinity;
    for (const c of candidates) {
      const value = c.scores[id];
      if (value !== undefined && value > score) {
        winner = c;
        score = value;
      }
    }
    // The four story rivals are no longer freshmen after year one.
    if (id === 'rookie_of_year' && state.year >= 2) {
      const baseline = 220 + (Math.min(state.year, 3) - 1) * 28;
      if (score < baseline) {
        const [name, data] = state.year === 2
          ? ['陈星野', '苏州姑苏中学 · 高一 · 14 场 · 23 安打']
          : ['吴一鸣', '杭州西子中学 · 高一 · 16 场 · 28 安打'];
        return { id, year: state.year, playerId: 'league_rookie_' + state.year, leagueRookie: true,
          name, score: baseline, data };
      }
    }
    if (!winner) return { id, year: state.year, vacant: true, playerId: '', name: '本届空缺', score: 0, data: '没有符合条件的球员' };
    return { id, year: state.year, playerId: winner.playerId, name: winner.name,
      rivalId: winner.rivalId, score: Math.round(score), data: winner.data[id] };
  });
}

function grantMedal(state: GameState, p: Player, award: AnnualAwardRecord) {
  (p.awards ??= []).push(award);
  const { statCap, velCap } = getStatCapsForPlayer(p, state);
  function boost(amount: number, ...keys: (keyof PlayerStats)[]) {
    for (const key of keys) {
      const cap = key === 'velocity' ? velCap : statCap;
      p.stats[key] = Math.max(p.stats[key], Math.min(cap, p.stats[key] + amount));
    }
  }
  switch (award.id) {
    case 'cy_young':
      boost(2, 'velocity', 'control', 'breaking');
      break;
    case 'gold_glove':
      boost(3, 'defense', 'arm');
      learnOrUpgradeTraitStar(p, 'gold_glove', state);
      break;
    case 'silver_slugger':
      boost(3, 'power', 'contact');
      learnOrUpgradeTraitStar(p, p.traitStars?.power_hitter === 5 ? 'spray_hitter' : 'power_hitter', state);
      break;
    case 'mvp':
      boost(2, 'velocity', 'control', 'breaking', 'stamina', 'power', 'contact', 'speed', 'defense', 'arm');
      break;
    case 'rookie_of_year':
      p.growthPoints += 6;
      grantPlayerExp(p, 300);
  }
}

export function isHomeAward(award: AnnualAwardRecord) {
  return !award.vacant && !award.rivalId && !award.leagueRookie;
}

export function claimAnnualAwards(state: GameState) {
  if (!isAwardsDue(state)) return false;
  const records = evaluateAnnualAwards(state);
  (state.awardHistory ??= []).push(...records);
  const won = records.filter(isHomeAward);
  if (won.length) {
    for (const record of won) {
      grantMedal(state, state.roster.find(p => p.id === record.playerId)!, record);
      state.funds += AWARDS[record.id].cash;
      state.reputation += AWARDS[record.id].reputation;
    }
    const headline = `全国年度大赏特刊 · ${state.schoolName}斩获 ${won.length} 项大奖`;
    state.newsTicker.unshift(headline);
    state.newsTicker.splice(12);
    state.v4Gameplay = recordNewspaperIssue(state, 'awards', headline,
      won.map(a => a.name + ' ' + AWARDS[a.id].label).join('、'), won[0].name).v4Gameplay;
  }
  return true;
}
