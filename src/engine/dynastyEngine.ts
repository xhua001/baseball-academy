import { maybeTriggerLockerSkit } from './teammateBondEngine';
import { refreshSeasonalMerchant } from './seasonalMerchantEngine';
import { refreshMonthlyCommissions } from './questEngine';
import { adjustIncome } from './scenarioEngine';
import type { DraftProspect, GameState, Player, Position, ProChallengeStageId, TrainingPointType } from './types';
import { PRO_WORLD_TEAMS } from '../data/proWorldTeams';
import { MAX_PITCH_LEVEL, MAX_PITCHES_PER_PLAYER, PITCH_MAP } from '../data/pitches';
import { ALL_POSITIONS, assignDefaultLineup, generateTeammate, getPlayerOverall } from './protagonist';
import { createInitialBreakthroughs, createStarterPitches, generatePositionAptitudes,
  learnOrUpgradeTraitStar } from './depthProgressionEngine';
import { autoEquip, hydrateEquipmentStock } from './equipmentEngine';
import { assignRosterArtwork } from './portraitAssignment';
import { getCoachTalentBonuses, getNationalChampionshipCount } from './coachTalentEngine';
import { finishGraduation, getWeatherForMonth } from './graduationEngine';
import { refreshMonthlyFreeDateActions } from './romanceEngine';
import { resetSeasonStats } from './awardsEngine';
import { syncHonorWall } from './honorWallStore';
import { grantTrainingExp } from './progressionEngine';
import { makeSignature } from './zoneAndSignatureEngine';
import { recordNewspaperIssue } from './newspaperEngine';

export const MAX_ROSTER_SIZE = 24;
const schools = ['上海 · 浦东实验', '广东 · 海珠中学', '台湾 · 花莲中学', '北京 · 西城实验',
  '江苏 · 金陵中学', '四川 · 锦江中学', '浙江 · 西湖中学', '辽宁 · 滨海中学'];

function freshman(state: GameState, id: string, position: Position, elite = false) {
  const uniform = state.roster[0]?.appearance.uniformId ?? state.dynasty.alumniRoster[0]?.player.appearance.uniformId;
  const player = generateTeammate(id, position, 1, state.reputation, uniform ?? 'classic_stripe');
  if (elite) {
    player.rarity = 'SSR';
    player.stats.stamina += 6;
    if (position === 'P') player.stats.control += 8;
    else player.stats.contact += 8;
  }
  if (!player.traits.length) player.traits.push(position === 'P' ? 'iron_arm' : 'spray_hitter');
  if (elite) player.traits.push('gold_glove');
  player.traitStars = Object.fromEntries(player.traits.map(t => [t, 1]));
  player.positionAptitudes = generatePositionAptitudes(position, player.secondaryPositions);
  player.pitches = createStarterPitches(position);
  player.breakthroughs = createInitialBreakthroughs(position);
  if (state.proChallenge.clearedStageIds.includes('pro_mlb')) player.statCapBonus = 3;
  return player;
}

export function generateFreshmanDraftProspects(state: GameState): DraftProspect[] {
  const count = getCoachTalentBonuses(state).draftCount;
  const positions = [...ALL_POSITIONS];
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  const covered = new Set(state.roster.map(p => p.position));
  const rank = (pos: Position) => pos === 'P' ? -1 : Number(covered.has(pos));
  positions.sort((a, b) => rank(a) - rank(b));
  const guaranteed = count === 8 ? Math.floor(Math.random() * count) : -1;
  const prospects = positions.slice(0, count).map((position, i) => {
    const id = `draft_${state.year}_${i}`;
    const player = freshman(state, id, position, i === guaranteed || Math.random() < 0.08);
    return { id, player, region: schools[(state.year + i) % schools.length], rarity: player.rarity };
  });
  assignRosterArtwork(prospects.map(p => p.player));
  return prospects;
}

// Called only after the outgoing August has settled and awards have been claimed.
export function rollDynastyYear(state: GameState) {
  const d = state.dynasty;
  // Stock counts all owned copies, including worn ones. Reconcile old shared equipment first.
  hydrateEquipmentStock(state);
  state.roster = state.roster.filter(player => {
    if (player.grade < 3) {
      player.grade = player.grade === 1 ? 2 : 3;
      return true;
    }
    player.equipmentIds = [];
    player.battingOrder = null;
    player.isStartingPitcher = false;
    d.alumniRoster.push({ player, graduationYear: state.year });
    return false;
  });
  state.year++;
  state.month = 9;
  refreshMonthlyCommissions(state);
  state.dayProgress = 0;
  state.matchThisMonthDone = false;
  state.completedPeriodsThisMonth = [];
  state.activeBracket = null;
  state.graduated = false;
  state.freePlayMode = true;
  d.enabled = true;
  d.dynastyYear = state.year;
  resetSeasonStats(state);
  assignDefaultLineup(state.roster);
  state.freeDateState = refreshMonthlyFreeDateActions(state).freeDateState;
  d.pendingDraftProspects = generateFreshmanDraftProspects(state);
}

export function enterDynastyMode(state: GameState, managerId: string | null = null) {
  if (state.dynasty.enabled || state.year !== 3 || !(state.graduated || state.freePlayMode) || state.expedition) return null;
  // Bank the original graduating class before moving anyone off the roster.
  const banked = finishGraduation(state, 'new_game_plus', managerId);
  if (!banked) return null;
  rollDynastyYear(state);
  refreshSeasonalMerchant(state);
  maybeTriggerLockerSkit(state);
  state.gameSpeed = 1;
  state.weather = getWeatherForMonth(9);
  return banked;
}

type Result = { ok: boolean; error?: string; summary?: string };
export function completeFreshmanDraft(state: GameState, selectedIds: string[]): Result {
  const d = state.dynasty;
  if (!d.enabled || state.month !== 9 || d.draftCompletedYear === state.year || !d.pendingDraftProspects.length)
    return { ok: false, error: '本学年选秀已结束' };
  const slots = Math.max(0, Math.min(3, MAX_ROSTER_SIZE - state.roster.length));
  const picks = d.pendingDraftProspects.filter(p => selectedIds.includes(p.id));
  if (selectedIds.length !== picks.length || picks.length > slots || (!picks.length && slots > 0))
    return { ok: false, error: `请从本届候选人中选择最多 ${slots} 人` };
  state.roster.push(...picks.map(p => p.player));
  // With no tournament recruits the original graduating class leaves only four students.
  const walkOns = Math.max(0, 9 - state.roster.length);
  for (let i = 0; i < walkOns; i++) {
    const pos = ALL_POSITIONS.find(pos => !state.roster.some(p => p.position === pos)) ?? 'P';
    state.roster.push(freshman(state, `reserve_${state.year}_${i}`, pos));
  }
  assignRosterArtwork(state.roster);
  assignDefaultLineup(state.roster);
  d.pendingDraftProspects = [];
  d.draftCompletedYear = state.year;
  maybeTriggerLockerSkit(state);
  const summary = `第 ${state.year} 学年签约 ${picks.length} 人` + (walkOns ? `，校内补员 ${walkOns} 人` : '');
  state.newsTicker.unshift(summary);
  return { ok: true, summary };
}

export function setAlumniGuestCoaches(state: GameState, alumniIds: string[]): Result {
  const d = state.dynasty;
  if (!d.enabled || alumniIds.length > 2 || new Set(alumniIds).size !== alumniIds.length ||
      alumniIds.some(id => !d.alumniRoster.some(a => a.player.id === id)))
    return { ok: false, error: '最多聘任两位不同的本校校友' };
  d.guestCoachIds = [...alumniIds];
  return { ok: true };
}

export function getAlumniMonthlyBonus(state: GameState) {
  const points: Record<TrainingPointType, number> = { pitching: 0, batting: 0, tactics: 0, stamina: 0 };
  let exp = 0;
  for (const id of state.dynasty.guestCoachIds) {
    const player = state.dynasty.alumniRoster.find(a => a.player.id === id)?.player;
    if (!player) continue;
    points[player.position === 'P' || player.isTwoWay ? 'pitching' : 'batting'] += 12;
    points.tactics += 4;
    exp += 15;
  }
  return { points, exp };
}

export function runAlumniMentorship(state: GameState, alumniId: string, studentId: string): Result {
  const d = state.dynasty;
  const coach = d.alumniRoster.find(a => a.player.id === alumniId)?.player;
  const student = state.roster.find(p => p.id === studentId);
  if (!d.enabled || !coach || !d.guestCoachIds.includes(alumniId) || !student)
    return { ok: false, error: '请先选择在聘教练与在校球员' };
  if (d.mentorshipUsedYear === state.year) return { ok: false, error: '本学年已完成传承' };
  const moves = state.v4Gameplay.signatures;
  const move = Object.hasOwn(moves, studentId) ? null : makeSignature(studentId, moves[coach.id]);
  const pitches = student.pitches ??= [];
  const pitch = [...(coach.pitches ?? [])].sort((a, b) => b.level - a.level).find(p => {
    const current = pitches.find(q => q.pitchId === p.pitchId);
    return current ? current.level < MAX_PITCH_LEVEL : pitches.length < MAX_PITCHES_PER_PLAYER;
  });
  let learned: string;
  if (move) {
    moves[studentId] = move;
    learned = move.name;
  } else if (pitch) {
    const current = pitches.find(q => q.pitchId === pitch.pitchId);
    if (current) current.level++;
    else pitches.push({ pitchId: pitch.pitchId, level: 1 });
    learned = PITCH_MAP[pitch.pitchId]?.name ?? pitch.pitchId;
  } else {
    const traits = [...coach.traits].sort((a, b) => (coach.traitStars?.[b] ?? 1) - (coach.traitStars?.[a] ?? 1));
    const trait = [...traits, coach.position === 'P' ? 'iron_arm' : 'spray_hitter', 'gold_glove']
      .find(id => (student.traitStars?.[id] ?? 0) < 5);
    if (!trait) return { ok: false, error: '该球员已精通教练的特技，请更换学员' };
    learned = learnOrUpgradeTraitStar(student, trait, state).summary;
  }
  const { exp } = grantTrainingExp(state, student, 150);
  d.mentorshipUsedYear = state.year;
  return { ok: true, summary: `${student.name} 获得「${learned}」与 ${exp} EXP` };
}

export function isProChallengeUnlocked(state: GameState, id: ProChallengeStageId) {
  const index = PRO_WORLD_TEAMS.findIndex(t => t.id === id);
  return index >= 0 && (state.dynasty.enabled || state.freePlayMode || state.graduated) &&
    getNationalChampionshipCount(state) > 0 && PRO_WORLD_TEAMS.slice(0, index)
      .every(team => state.proChallenge.clearedStageIds.includes(team.id));
}

export function buildLegendDreamTeamRoster(state: GameState): Player[] {
  const unique = new Map(state.roster.map(p => [p.id, p]));
  for (const { player } of state.dynasty.alumniRoster) {
    if (!unique.has(player.id)) unique.set(player.id, player);
  }
  const pool = [...unique.values()];
  const scores = new Map(pool.map(p => [p.id, getPlayerOverall(p, state.equipmentStars, state)]));
  pool.sort((a, b) => scores.get(b.id)! - scores.get(a.id)!);
  const field = new Map<Position, Player>();
  const chosen = new Set<string>();
  for (const pos of ALL_POSITIONS) {
    const best = pool.find(p => !chosen.has(p.id) && (p.position === pos || (pos === 'P' && p.isTwoWay)));
    if (best) { field.set(pos, best); chosen.add(best.id); }
  }
  for (const pos of ALL_POSITIONS) {
    if (field.has(pos)) continue;
    const next = pool.find(p => !chosen.has(p.id));
    if (next) { field.set(pos, next); chosen.add(next.id); }
  }
  // Reserve representation for both generations even in a century-old save.
  const active = new Set(state.roster.map(p => p.id));
  const varsityStar = pool.find(p => active.has(p.id));
  const alumniStar = pool.find(p => !active.has(p.id));
  if (varsityStar) chosen.add(varsityStar.id);
  if (alumniStar) chosen.add(alumniStar.id);
  for (const p of pool) {
    if (chosen.size >= 18) break;
    chosen.add(p.id);
  }
  const team = structuredClone(pool.filter(p => chosen.has(p.id)));
  const starters = [...field.values()];
  const positions = [...field.keys()];
  for (const p of team) {
    const slot = starters.findIndex(s => s.id === p.id);
    p.battingOrder = slot < 0 ? null : slot + 1;
    p.assignedPosition = positions[slot];
    p.isStartingPitcher = p.assignedPosition === 'P';
    p.suspendedMonths = 0;
  }
  // Lend only idle gear to the selected alumni. Keep every active player's equipment reserved.
  const alumni = team.filter(p => !active.has(p.id));
  const loan = { ...state, roster: [...state.roster, ...alumni] };
  for (const p of alumni) autoEquip(loan, p);
  return team.sort((a, b) => getPlayerOverall(b, state.equipmentStars, state) -
    getPlayerOverall(a, state.equipmentStars, state));
}

export function applyProChallengeVictory(state: GameState, stageId: ProChallengeStageId): Result {
  const team = PRO_WORLD_TEAMS.find(t => t.id === stageId);
  const progress = state.proChallenge;
  if (!team || !isProChallengeUnlocked(state, stageId)) return { ok: false, error: '关卡尚未解锁' };
  if (progress.clearedStageIds.includes(stageId)) return { ok: false, error: '本关首通奖励已领取' };
  progress.clearedStageIds.push(stageId);
  state.funds += adjustIncome(state, team.rewardFunds);
  state.forgeMaterials = (state.forgeMaterials ?? 0) + team.forgeMaterials;
  if (stageId === 'pro_mlb') {
    for (const p of state.roster) p.statCapBonus = (p.statCapBonus ?? 0) + 3;
  }
  if (stageId === 'pro_legends') {
    progress.legendTitleUnlocked = true;
    state.v4Gameplay = recordNewspaperIssue(state, 'championship', `世界棒球传奇名校 · ${state.schoolName}`,
      '《申江青春体坛》职业殿堂制霸特刊 · 四战登顶，校史新章由此开启。').v4Gameplay;
  }
  syncHonorWall(state);
  return { ok: true, summary: `💎 首通「${team.name}」` };
}
