import { getCoachTalentBonuses } from './coachTalentEngine';
import { ALL_STAR_MONTH, buildRankingSeeds, HOME_ID, MVP_SCORE, type SchoolRanking } from '../data/leagueRankings';
import { RIVAL_CHARACTERS } from '../data/storyline';
import { isNewspaperIssue, recordNewspaperIssue, type NewspaperIssue } from './newspaperEngine';
import { getStatCapsForPlayer, grantTrainingExp } from './progressionEngine';
import { getHeroineActivePerks } from './romanceEngine';
import type { GameState, RivalCharacterId } from './types';
import { makeSignature, type SignatureMove } from './zoneAndSignatureEngine';

export { recordNewspaperIssue };
export type { NewspaperIssue };

interface DerbyResult {
  year: number;
  playerId: string;
  name: string;
  score: number;
  title: string;
  reputationGain: number;
  interestGain: number;
  exhibition: string;
}

export interface V4GameplayState {
  bestNationalRank?: number;
  careerWins?: number;
  partialRecords?: boolean;
  rankingPoints: number;
  rankings: SchoolRanking[];
  derbies: DerbyResult[];
  scoutInterest: Record<string, number>;
  campYear: number;
  campUses?: number;
  duoBonds: Partial<Record<RivalCharacterId, number>>;
  signatures: Record<string, SignatureMove>;
  issues: NewspaperIssue[];
}

function bounded(n: number, max: number) {
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0;
}

function standings(schoolName: string, points: number, week: number) {
  return buildRankingSeeds(schoolName).map((seed, i) => ({
    ...seed,
    // Stable simulated weekly form. Reloading a slot never rerolls the table.
    points: seed.id === HOME_ID ? points : seed.points + Math.round(18 * Math.sin(i * 19 + week)),
  })).sort((a, b) => b.points - a.points);
}

export function createInitialV4GameplayState(schoolName = '上海申江中学'): V4GameplayState {
  const rankings = standings(schoolName, 255, 0);
  return {
    rankingPoints: 255, rankings, careerWins: 0,
    bestNationalRank: rankings.findIndex(row => row.id === HOME_ID) + 1,
    derbies: [], scoutInterest: {}, campYear: 0, duoBonds: {}, signatures: {}, issues: [],
  };
}

export function updateNationalRankings(state: GameState, matchDelta = 0): GameState {
  const game = state.v4Gameplay;
  const rankingPoints = bounded(game.rankingPoints + (Number.isFinite(matchDelta) ? matchDelta : 0), 900);
  const week = state.totalMonthsElapsed * 4 + Math.min(3, Math.floor(state.dayProgress / 25));
  const rankings = standings(state.schoolName, rankingPoints, week);
  const rank = rankings.findIndex(row => row.id === HOME_ID) + 1;
  const bestNationalRank = Math.min(rank, game.bestNationalRank ?? rank);
  return { ...state, v4Gameplay: { ...game, rankings, rankingPoints, bestNationalRank } };
}

export function hydrateV4GameplayState(state: GameState): GameState {
  const old = state.v4Gameplay;
  const game = createInitialV4GameplayState(state.schoolName);
  // Older saves have only the last table and no all-season win counter.
  const peak = old?.bestNationalRank;
  const last = Array.isArray(old?.rankings) ? old.rankings.findIndex(row => row?.id === HOME_ID) + 1 : 0;
  game.bestNationalRank = peak && Number.isInteger(peak) && peak > 0 && peak <= game.rankings.length
    ? peak : last && last <= game.rankings.length ? last : undefined;
  const wins = old?.careerWins;
  if (wins !== undefined && Number.isSafeInteger(wins) && wins >= 0) game.careerWins = wins;
  else game.partialRecords = true;
  if (old?.partialRecords || !peak) game.partialRecords = true;
  game.rankingPoints = Number.isFinite(old?.rankingPoints) ? old.rankingPoints :
    255 + state.championshipsCount * 100 + state.defeatedPracticeRivalIds.length * 12;
  if (Array.isArray(old?.issues)) game.issues = old.issues.filter(isNewspaperIssue);
  if (Array.isArray(old?.derbies)) {
    game.derbies = old.derbies.filter(d => d && Number.isInteger(d.year) && d.year > 0 &&
      [d.name, d.title, d.exhibition, d.playerId].every(value => typeof value === 'string') &&
      [d.score, d.reputationGain, d.interestGain].every(Number.isFinite));
  }
  game.campYear = bounded(old?.campYear, Number.MAX_SAFE_INTEGER);
  // v4 saves kept only the year, which already accounts for one camp.
  if (game.campYear) game.campUses = old?.campUses === 2 ? 2 : 1;
  for (const { id } of RIVAL_CHARACTERS) {
    const bond = bounded(old?.duoBonds?.[id] ?? 0, 100);
    if (bond) game.duoBonds[id] = bond;
  }
  for (const [id, interest] of Object.entries(old?.scoutInterest ?? {})) {
    game.scoutInterest[id] = bounded(interest, 100);
  }
  for (const [id, input] of Object.entries(old?.signatures ?? {})) {
    const move = makeSignature(id, input);
    if (move) game.signatures[id] = move;
  }
  return updateNationalRankings({ ...state, v4Gameplay: game });
}

// Graduation consumes a month without advancing August. Endless play resumes from there.
export function academicYear(state: GameState) {
  return state.freePlayMode && !state.dynasty?.enabled ? Math.max(state.year, 1 + Math.floor((state.totalMonthsElapsed - 1) / 12)) : state.year;
}

export function isAllStarWeekendReady(state: GameState) {
  return !state.graduated && state.month === ALL_STAR_MONTH &&
    !state.v4Gameplay.derbies.some(d => d.year === academicYear(state));
}

export function scoreDerbyPitch(position: number, target: number) {
  const error = Math.abs(position - target);
  return error <= 0.045 ? 20 : error <= 0.12 ? 14 : error <= 0.18 ? 6 : 0;
}

export function resolveAllStarDerby(state: GameState, playerId: string, swingScore: number): GameState {
  const player = state.roster.find(p => p.id === playerId);
  if (!isAllStarWeekendReady(state) || !player || player.suspendedMonths > 0 || !Number.isFinite(swingScore)) return state;
  const game = state.v4Gameplay;
  const score = bounded(swingScore, 100);
  const year = academicYear(state);
  const title = score >= MVP_SCORE ? '全明星 MVP' : '全明星新锐';
  const reputationGain = 8 + Math.floor(score / 5);
  const oldInterest = game.scoutInterest[playerId] ?? 0;
  const interestGain = Math.min(100 - oldInterest, 10 + Math.floor(score / 4));
  // The derby representative bats for the East in the simulated exhibition.
  const east = 1 + Math.floor((score + player.stats.power) / 32);
  const west = 3 + year % 2;
  const exhibition = `东西部表演赛 · 东部 ${east === west ? east + 1 : east}∶${west} 西部`;
  const result = { year, playerId, name: player.name, score, title, reputationGain, interestGain, exhibition };
  const headline = `${player.name}当选${title}`;
  const next = {
    ...state, reputation: state.reputation + reputationGain,
    newsTicker: [headline, ...state.newsTicker].slice(0, 12),
    v4Gameplay: {
      ...game, derbies: [result, ...game.derbies],
      scoutInterest: { ...game.scoutInterest, [playerId]: oldInterest + interestGain },
    },
  };
  return recordNewspaperIssue(next, 'derby', headline,
    `${state.schoolName}代表在五球本垒打大赛中拿下 ${score} 分。${exhibition}。`, player.name);
}

export const CAMP_DRILLS = {
  r01_amagi: { stat: 'control', label: '双王牌控球', attribute: '控球', combo: '双星速投' },
  r02_shiratori: { stat: 'breaking', label: '交叉配球', attribute: '变化球', combo: '冰封弧线' },
  r03_kurosawa: { stat: 'power', label: '连环重炮', attribute: '力量', combo: '烈阳双响' },
  r04_mikage: { stat: 'contact', label: '读球接力', attribute: '打击', combo: '破阵连击' },
} as const;

export function jointCampsUsed(state: GameState) {
  return state.v4Gameplay.campYear === academicYear(state) ? state.v4Gameplay.campUses ?? 1 : 0;
}

export function canRunRivalJointCamp(state: GameState) {
  return !state.graduated && jointCampsUsed(state) < getCoachTalentBonuses(state).jointCampMax;
}

export function performRivalJointCamp(state: GameState, rivalId: RivalCharacterId): GameState {
  const rival = RIVAL_CHARACTERS.find(r => r.id === rivalId);
  if (!canRunRivalJointCamp(state) || !rival || !state.roster.length) return state;
  const game = state.v4Gameplay;
  const route = state.romance.lu_zhaoning;
  const exp = Math.round(100 * getHeroineActivePerks(state, 'lu_zhaoning').multiplier) *
    getCoachTalentBonuses(state).jointCampExpMultiplier;
  const { stat, combo } = CAMP_DRILLS[rivalId];
  const roster = state.roster.map(p => {
    const player = { ...p, stats: { ...p.stats } };
    const cap = getStatCapsForPlayer(player, state).statCap;
    if (player.stats[stat] < cap) player.stats[stat] = Math.min(cap, player.stats[stat] + 2);
    grantTrainingExp(state, player, exp);
    return player;
  });
  return {
    ...state, roster,
    romance: { ...state.romance, lu_zhaoning: {
      ...route, bondLevel: Math.min(5, route.bondLevel + 1) as typeof route.bondLevel,
      heartbeat: Math.min(100, route.heartbeat + 12),
    } },
    newsTicker: [`与${rival.name}完成联合合宿，习得「${combo}」！全员经验 +${exp}`, ...state.newsTicker].slice(0, 12),
    v4Gameplay: {
      ...game, campYear: academicYear(state), campUses: jointCampsUsed(state) + 1,
      duoBonds: { ...game.duoBonds, [rivalId]: Math.min(100, (game.duoBonds[rivalId] ?? 0) + 25) },
    },
  };
}
