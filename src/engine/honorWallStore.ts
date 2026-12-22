import { AWARDS, isHomeAward, type AnnualAwardRecord } from './awardsEngine';
import type { GameState } from './types';

export const HONOR_WALL_KEY = 'baseball_academy_honor_wall_v41';
export const CUPS = {
  national_day: '国庆杯', new_year: '新年杯', spring: '春季锦标赛', summer: '夏季总决赛',
  world: 'U18 世界大赛', derby: '全明星本垒打大赛',
};
export type CupId = keyof typeof CUPS;
interface Win { id: CupId; year: number; run: string; round: number; school: string }
interface RecordHolder { name: string; score: number }
interface HonorWall {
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

// Older saves lack a unique run identifier. Use stable fields so slot copies and rollback
// resolve to the same campaign even before the first 4.1 write.
export function ensureHonorIdentity(state: GameState) {
  if (!state.honorRunId) {
    const p = state.roster.find(p => p.isProtagonist);
    state.honorRunId = JSON.stringify([state.schoolName, state.playthroughNumber ?? 1, p?.name, p?.gender, p?.appearance]);
  }
  return state.honorRunId;
}

function cupId(tournament: string): CupId | undefined {
  if (/U18|世界大赛/i.test(tournament)) return 'world';
  if (/本垒打|derby/.test(tournament)) return 'derby';
  if (/国庆|national_day/.test(tournament)) return 'national_day';
  if (/新年|new_year/.test(tournament)) return 'new_year';
  if (/春季|spring/.test(tournament)) return 'spring';
  if (/夏季|summer/.test(tournament)) return 'summer';
}

function readWall(): HonorWall {
  const empty: HonorWall = { cups: [], awards: [], progress: {}, heirlooms: [] };
  try {
    const stored = localStorage.getItem(HONOR_WALL_KEY);
    if (!stored) return empty;
    const data = JSON.parse(stored) as HonorWall;
    if (Array.isArray(data.cups)) empty.cups = data.cups.filter(c => c && Object.hasOwn(CUPS, c.id));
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
  const owned = Object.keys(state?.equipmentStock ?? {}).filter(id => (state?.equipmentStock?.[id] ?? 0) > 0);
  wall.heirlooms = [...new Set([...wall.heirlooms, ...inherited, ...(state?.inventoryEquipment ?? []), ...owned]
    .filter(id => id.startsWith('heirloom_')))];
  if (!state) return wall;
  const run = ensureHonorIdentity(state);
  const school = state.schoolName;
  const wins: Win[] = [];
  function win(id: CupId, year: number) {
    const round = 1 + wins.filter(c => c.id === id && c.year === year).length;
    wins.push({ run, school, id, year, round });
  }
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
  for (const award of state.awardHistory ?? []) {
    if (!wall.awards.some(a => a.run === run && a.id === award.id && a.year === award.year)) {
      wall.awards.push({ ...award, run, school });
    }
  }
  for (const [id, progress] of Object.entries(state.expeditionProgress ?? {})) {
    if (Number.isFinite(progress)) wall.progress[id] = Math.min(100, Math.max(wall.progress[id] ?? 0, progress));
  }
  for (const p of state.roster) {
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
  return wall.cups.length + wall.awards.filter(isHomeAward).length;
}

export function applyHonorWallBenefits(state: GameState) {
  const walls = state.facilities.filter(f => f.defId === 'honor_wall').length;
  if (!walls) return;
  const titles = totalHonors(getHonorWall(state));
  state.reputation += walls * (1 + Math.floor(titles / 3));
  state.points.tactics += walls * titles;
  for (const combo of state.activeCombos) {
    if (combo.comboId === 'honor_corridor') {
      state.reputation += 3;
      for (const p of state.roster) p.stats.study = Math.min(100, p.stats.study + 2);
    }
    if (combo.comboId === 'legend_axis') {
      for (const p of state.roster) p.morale = Math.min(100, p.morale + 8);
    }
  }
}
