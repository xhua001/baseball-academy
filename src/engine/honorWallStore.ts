import { SCENARIOS } from '../data/questsAndScenarios';
import { uniqueStrings } from './questEngine';
import type { ScenarioId, RetiredJerseyRecord } from './types';
import { AWARDS, isHomeAward, type AnnualAwardRecord } from './awardsEngine';
import { PRO_WORLD_TEAMS } from '../data/proWorldTeams';
import { getCoachTalentBonuses } from './coachTalentEngine';
import type { GameState, ProChallengeStageId } from './types';

export const HONOR_WALL_KEY = 'baseball_academy_honor_wall_v41';
export const CUPS = {
  national_day: '国庆杯', new_year: '新年杯', spring: '春季锦标赛', summer: '夏季总决赛',
  world: 'U18 世界大赛', derby: '全明星本垒打大赛',
};
export type CupId = keyof typeof CUPS;
interface Win { id: CupId; year: number; run: string; round: number; school: string }
interface RecordHolder { name: string; score: number }
type SchoolJersey = RetiredJerseyRecord & { school: string };
interface HonorWall {
  retiredJerseys: SchoolJersey[];
  scenarioMastery: Partial<Record<ScenarioId, number>>;
  scenarioBadges: string[];
  proChallengeCleared: ProChallengeStageId[];
  legendTitleUnlocked: boolean;
  cups: Win[];
  awards: (AnnualAwardRecord & { run: string; school: string })[];
  progress: Record<string, number>;
  heirlooms: string[];
  hr?: RecordHolder;
  strikeouts?: RecordHolder;
}

export function createHonorRunId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

// v4.1 generated five-part legacy keys before some saves acquired a gender.
// Normalize both the slot and the shared wall while leaving UUIDs untouched.
function normalizeRun(run: string) {
  if (typeof run === 'string' && run.startsWith('[')) {
    try {
      const parts = JSON.parse(run);
      if (Array.isArray(parts) && parts.length === 5) {
        return JSON.stringify([parts[0], parts[1], parts[2], parts[4]]);
      }
    } catch { /* Preserve unknown identifiers. */ }
  }
  return run;
}

// Older saves lack a unique run identifier. Use stable fields so slot copies and rollback
// resolve to the same campaign even before the first 4.1 write.
export function ensureHonorIdentity(state: GameState) {
  if (!state.honorRunId) {
    const p = state.roster.find(p => p.isProtagonist);
    state.honorRunId = JSON.stringify([state.schoolName, state.playthroughNumber ?? 1, p?.name, p?.appearance]);
  } else state.honorRunId = normalizeRun(state.honorRunId);
  return state.honorRunId;
}

type WallAward = HonorWall['awards'][number];

function mergeAward(records: Map<string, WallAward>, award: WallAward) {
  const key = JSON.stringify([award.run, award.id, award.year]);
  const old = records.get(key);
  // A rollback can improve the record, but must never revoke a home medal.
  if (old && isHomeAward(old) && !isHomeAward(award)) return;
  if (!old || (isHomeAward(award) && !isHomeAward(old)) ||
      (!award.vacant && (old.vacant || award.score > old.score))) {
    records.set(key, award);
  }
}

function cupId(tournament: string): CupId | undefined {
  if (/U18|世界大赛/i.test(tournament)) return 'world';
  if (/本垒打|derby/.test(tournament)) return 'derby';
  if (/国庆|national_day/.test(tournament)) return 'national_day';
  if (/新年|new_year/.test(tournament)) return 'new_year';
  if (/春季|spring/.test(tournament)) return 'spring';
  if (/夏季|summer/.test(tournament)) return 'summer';
}

function addJerseys(wall: HonorWall, entries: SchoolJersey[]) {
  for (const j of entries) {
    if (!j || typeof j.school !== 'string' || !Number.isInteger(j.jerseyNumber) ||
        j.jerseyNumber < 1 || j.jerseyNumber > 99 || typeof j.playerId !== 'string' ||
        !j.playerId || typeof j.playerName !== 'string' || typeof j.titleSummary !== 'string' ||
        !Number.isFinite(j.ovr) || !Number.isInteger(j.retiredYear) ||
        !['P','C','1B','2B','3B','SS','LF','CF','RF'].includes(j.position)) continue;
    const school = wall.retiredJerseys.filter(r => r.school === j.school);
    if (school.length >= 6 || school.some(r => r.jerseyNumber === j.jerseyNumber ||
        (r.playerId === j.playerId && r.run === j.run))) continue;
    wall.retiredJerseys.push(j);
  }
}

function mergeSchoolJerseys(wall: HonorWall, state: GameState) {
  if (Array.isArray(state.retiredJerseys)) {
    addJerseys(wall, state.retiredJerseys.map(j => ({ ...j, school: state.schoolName, run: j?.run ?? state.honorRunId })));
  }
}

export function loadSchoolJerseys(state: GameState): RetiredJerseyRecord[] {
  const wall = readWall();
  mergeSchoolJerseys(wall, state);
  return wall.retiredJerseys.filter(j => j.school === state.schoolName).map(({ school, ...j }) => j);
}

function readWall(): HonorWall {
  const empty: HonorWall = { retiredJerseys: [], scenarioMastery: {}, scenarioBadges: [], cups: [], awards: [], progress: {}, heirlooms: [], proChallengeCleared: [], legendTitleUnlocked: false };
  try {
    const stored = localStorage.getItem(HONOR_WALL_KEY);
    if (!stored) return empty;
    const data = JSON.parse(stored) as HonorWall;
    if (Array.isArray(data.retiredJerseys)) addJerseys(empty, data.retiredJerseys);
    empty.scenarioBadges = uniqueStrings(data.scenarioBadges);
    for (const { id } of SCENARIOS) {
      const stars = data.scenarioMastery?.[id];
      if (stars !== undefined && Number.isInteger(stars) && stars >= 0 && stars <= 6) empty.scenarioMastery[id] = stars;
    }
    if (Array.isArray(data.proChallengeCleared)) {
      empty.proChallengeCleared = PRO_WORLD_TEAMS.filter(t => data.proChallengeCleared.includes(t.id)).map(t => t.id);
    }
    empty.legendTitleUnlocked = data.legendTitleUnlocked === true || empty.proChallengeCleared.includes('pro_legends');
    if (Array.isArray(data.cups)) {
      const cups = new Map<string, Win>();
      for (const c of data.cups) {
        if (!c || !Object.hasOwn(CUPS, c.id)) continue;
        c.run = normalizeRun(c.run);
        cups.set(JSON.stringify([c.run, c.id, c.year, c.round]), c);
      }
      empty.cups = [...cups.values()];
    }
    if (Array.isArray(data.awards)) empty.awards = data.awards.filter(a => a && Object.hasOwn(AWARDS, a.id) &&
      typeof a.name === 'string' && typeof a.data === 'string' && typeof a.school === 'string');
    if (Array.isArray(data.heirlooms)) empty.heirlooms = data.heirlooms.filter(id => typeof id === 'string');
    for (const [id, progress] of Object.entries(data.progress ?? {})) {
      if (Number.isFinite(progress) && progress > 0) empty.progress[id] = Math.min(100, progress);
    }
    for (const key of ['hr', 'strikeouts'] as const) {
      const entry = data[key];
      if (entry && typeof entry.name === 'string' && Number.isFinite(entry.score)) empty[key] = entry;
    }
  } catch { /* Storage is optional in private browsing. */ }
  return empty;
}

export function getHonorWall(state?: GameState, inherited: string[] = []): HonorWall {
  const wall = readWall();
  const awards = new Map<string, WallAward>();
  for (const a of wall.awards) mergeAward(awards, { ...a, run: normalizeRun(a.run) });
  const run = state && ensureHonorIdentity(state);
  if (state && run) {
    mergeSchoolJerseys(wall, state);
    for (const award of state.awardHistory ?? []) mergeAward(awards, { ...award, run, school: state.schoolName });
  }
  wall.awards = [...awards.values()];
  const owned = Object.keys(state?.equipmentStock ?? {}).filter(id => (state?.equipmentStock?.[id] ?? 0) > 0);
  wall.heirlooms = [...new Set([...wall.heirlooms, ...inherited, ...(state?.inventoryEquipment ?? []), ...owned]
    .filter(id => id.startsWith('heirloom_')))];
  if (!state || !run) return wall;
  wall.proChallengeCleared = [...new Set([...wall.proChallengeCleared, ...(state.proChallenge?.clearedStageIds ?? [])])];
  wall.legendTitleUnlocked ||= state.proChallenge?.legendTitleUnlocked === true;
  wall.scenarioBadges = [...new Set([...wall.scenarioBadges, ...(state.scenarioBadges ?? [])])];
  if (state.graduated || state.freePlayMode) {
    const id = state.scenarioId ?? 'standard';
    wall.scenarioMastery[id] = Math.max(wall.scenarioMastery[id] ?? 0, new Set(state.challengeModifiers).size);
  }
  const school = state.schoolName;
  const wins: Win[] = [];
  const win = (id: CupId, year: number) => {
    const round = 1 + wins.filter(c => c.id === id && c.year === year).length;
    wins.push({ run, school, id, year, round });
  };
  for (const trophy of state.trophies ?? []) {
    const id = cupId(trophy.tournament);
    if (id) win(id, trophy.year);
  }
  if (state.u18WorldCupWon && !wins.some(c => c.id === 'world')) win('world', 3);
  for (const d of [...(state.v4Gameplay?.derbies ?? [])].reverse()) {
    if (d.title === '全明星 MVP' && !wins.some(c => c.id === 'derby' && c.year === d.year)) win('derby', d.year);
  }
  for (const w of wins.sort((a, b) => a.year - b.year)) {
    if (!wall.cups.some(c => c.run === run && c.year === w.year && c.id === w.id && c.round === w.round)) wall.cups.push(w);
  }
  for (const [id, progress] of Object.entries(state.expeditionProgress ?? {})) {
    if (Number.isFinite(progress)) wall.progress[id] = Math.min(100, Math.max(wall.progress[id] ?? 0, progress));
  }
  const alumni = state.dynasty?.alumniRoster ?? [];
  for (const p of [...state.roster, ...alumni.map(a => a.player)]) {
    if (p.careerHR > (wall.hr?.score ?? 0)) wall.hr = { name: p.name, score: p.careerHR };
    if (p.careerStrikeouts > (wall.strikeouts?.score ?? 0)) wall.strikeouts = { name: p.name, score: p.careerStrikeouts };
  }
  return wall;
}

export function syncHonorWall(state?: GameState, inherited: string[] = []) {
  try {
    const wall = JSON.stringify(getHonorWall(state, inherited));
    if (localStorage.getItem(HONOR_WALL_KEY) !== wall) localStorage.setItem(HONOR_WALL_KEY, wall);
    return true;
  } catch { return false; }
}

export function totalHonors(wall: HonorWall) {
  return wall.cups.length + wall.proChallengeCleared.length + wall.awards.filter(isHomeAward).length;
}

export function getHonorWallBenefits(state: GameState) {
  // Keep legacy duplicates in place so owners can relocate or sell them.
  const level = Math.max(0, ...state.facilities.filter(f => f.defId === 'honor_wall').map(f => f.level));
  if (!level) return { reputation: 0, tactics: 0 };
  const multiplier = 1 + (Math.min(5, level) - 1) * 0.25;
  const titles = totalHonors(getHonorWall(state));
  const { honorWallMultiplier } = getCoachTalentBonuses(state);
  return {
    reputation: honorWallMultiplier * Math.round(multiplier * (1 + Math.floor(titles / 3))),
    tactics: honorWallMultiplier * Math.round(multiplier * titles),
  };
}

export function applyHonorWallBenefits(state: GameState) {
  const { reputation, tactics } = getHonorWallBenefits(state);
  if (!reputation) return;
  state.reputation += reputation;
  state.points.tactics += tactics;
  const active = new Set(state.activeCombos.map(c => c.comboId));
  if (active.has('honor_corridor')) {
    state.reputation += 3;
    for (const p of state.roster) p.stats.study = Math.min(100, p.stats.study + 2);
  }
  if (active.has('legend_axis')) {
    for (const p of state.roster) p.morale = Math.min(100, p.morale + 8);
  }
}
