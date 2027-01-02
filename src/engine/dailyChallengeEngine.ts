import { RIVAL_MAP } from '../data/rivals';
import { RIVAL_CHARACTERS } from '../data/storyline';
import { createMatchState } from './matchEngine';
import { createNewGameState } from './seasonEngine';
import { fnv1a, mulberry32 } from './seededRandom';
import type { GameState, MatchState, TrainingPointType } from './types';
export { fnv1a, mulberry32 } from './seededRandom';

export const DAILY_STORAGE_KEY = 'baseball_academy_daily_v60';
const templates = ['ninth_comeback', 'one_run_save', 'rival_extras', 'slugfest_blitz'] as const;
export const DAILY_TITLES = {
  ninth_comeback: '九局下惊天逆转', one_run_save: '一分守成铁壁',
  rival_extras: '宿敌加时决死战', slugfest_blitz: '极限全垒打轰炸',
};

export function getLocalDateKey(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
}

// Treat a calendar label as a UTC day number so daylight saving cannot break a streak.
function ordinal(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return NaN;
  const time = Date.parse(key + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(key) ? time / 86400000 : NaN;
}

export function dailyTemplate(dateKey: string) {
  const day = ordinal(dateKey);
  if (!Number.isFinite(day)) throw new RangeError('无效日期');
  return templates[((day % 4) + 4) % 4];
}

export function buildDailyChallengeMatch(dateKey = getLocalDateKey()) {
  const template = dailyTemplate(dateKey);
  const seed = fnv1a(dateKey);
  const random = mulberry32(seed);
  const comeback = template === 'ninth_comeback';
  const save = template === 'one_run_save';
  const extras = template === 'rival_extras';
  const blitz = template === 'slugfest_blitz';
  const def = RIVAL_CHARACTERS[Math.floor(random() * RIVAL_CHARACTERS.length)];
  const opponent = RIVAL_MAP[def.schoolId];
  const rival = { ...opponent, dailyChallengeDate: dateKey, dailyTemplate: template,
    aceVelocity: comeback ? 160 + Math.floor(random() * 9) : opponent.aceVelocity };
  const state = createNewGameState('青春选拔队', {
    name: '林一鸣', gender: 'male', position: 'P',
    appearance: { hairStyle: 0, hairColor: '#26334d', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  }, null, random);
  state.retiredJerseys = [];
  state.honorRunId = 'daily-' + dateKey;
  for (const player of state.roster) {
    player.fatigue = 0;
    player.stats.power = (blitz ? 94 : 76) + Math.floor(random() * 10);
    player.stats.contact = (blitz ? 88 : 76) + Math.floor(random() * 10);
    if (player.isStartingPitcher) {
      Object.assign(player.stats, { velocity: 154, control: 86, breaking: 85, stamina: 90 });
      player.pitches = [{ pitchId: 'slider', level: 3 }, { pitchId: 'forkball', level: 2 }];
    }
  }
  const match = createMatchState(state, rival, 'practice', '每日残局 · ' + DAILY_TITLES[template]);
  match.inning = extras ? 10 : blitz ? 7 : 9;
  match.isTop = !comeback;
  match.outs = comeback ? 2 : save ? 1 : 0;
  match.bases = comeback ? [true, true, true] : [false, save || extras, save];
  match.playerScore = 2 + Math.floor(random() * 3);
  match.rivalScore = match.playerScore + (comeback ? 2 + Math.floor(random() * 2) : save ? -1 : extras ? 0 : 4);
  const scores = (runs: number) => {
    const row = Array<number>(Math.max(9, match.inning)).fill(0);
    for (let i = 0; i < runs; i++) row[Math.floor(random() * (match.inning - 1))]++;
    return row;
  };
  const box = match.boxScore;
  box.sampleSeed = seed;
  match.playerInningScores = scores(match.playerScore);
  match.rivalInningScores = scores(match.rivalScore);
  box.inningRunsPlayer = [...match.playerInningScores];
  box.inningRunsRival = [...match.rivalInningScores];
  const lineup = Object.keys(box.batters);
  match.playerBatterIdx = comeback ? 3 : 0;
  box.runnerIds = match.bases.map((occupied, i) => !occupied ? null : match.isTop ? match.pitcherId : lineup[2 - i]);
  match.logs = [{ inning: match.inning, isTop: match.isTop, highlight: 'special',
    text: DAILY_TITLES[template] + ' · ' + rival.name + ' · ' + rival.aceName + ' ' + rival.aceVelocity + 'km/h' }];
  match.lastPlayAnim = { type: 'idle', label: '残局开球', timestamp: 0 };
  return { state, match, template, seed };
}

interface DailyRecord { playerScore: number; rivalScore: number; appearances: number }
interface DailyStore { completedDates: string[]; streak: number; bestRuns: Record<string, DailyRecord> }

export function streakThrough(dates: string[], key: string) {
  const days = new Set(dates.map(ordinal).filter(Number.isFinite));
  let n = 0;
  const end = ordinal(key);
  while (days.has(end - n)) n++;
  return n;
}

export function loadDailyChallengeStore(): DailyStore {
  const store: DailyStore = { completedDates: [], streak: 0, bestRuns: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(DAILY_STORAGE_KEY) ?? 'null') as DailyStore | null;
    if (Array.isArray(raw?.completedDates)) {
      store.completedDates = [...new Set(raw.completedDates.filter(k => typeof k === 'string' && Number.isFinite(ordinal(k))))].sort();
      for (const key of store.completedDates) {
        const best = raw.bestRuns?.[key];
        if (best && [best.playerScore, best.rivalScore, best.appearances].every(n => Number.isSafeInteger(n) && n >= 0)) {
          store.bestRuns[key] = best;
        }
      }
      store.streak = streakThrough(store.completedDates, store.completedDates.at(-1) ?? '');
    }
  } catch { /* Missing or unavailable storage leaves quick play available. */ }
  return store;
}

export function recordDailyChallengeResult(match: MatchState) {
  const key = match.rival.dailyChallengeDate;
  if (!key || !Number.isFinite(ordinal(key)) || !match.finished || !match.playerWon || match.playerScore <= match.rivalScore) return false;
  const store = loadDailyChallengeStore();
  if (!store.completedDates.includes(key)) store.completedDates.push(key);
  store.completedDates.sort();
  store.streak = streakThrough(store.completedDates, store.completedDates.at(-1)!);
  const appearances = match.playerBatterIdx + match.boxScore.rivalBatterIdx - (match.rival.dailyTemplate === 'ninth_comeback' ? 3 : 0);
  const old = store.bestRuns[key];
  const { playerScore, rivalScore } = match;
  if (!old || appearances < old.appearances ||
      (appearances === old.appearances && playerScore - rivalScore > old.playerScore - old.rivalScore)) {
    store.bestRuns[key] = { playerScore, rivalScore, appearances };
  }
  try {
    const payload = JSON.stringify(store);
    localStorage.setItem(DAILY_STORAGE_KEY, payload);
    return localStorage.getItem(DAILY_STORAGE_KEY) === payload;
  } catch { return false; }
}

export function dailySupplyMultiplier(dates: string[], key: string) {
  const streak = streakThrough(dates, key);
  return streak === 3 || streak === 7 ? 2 : 1;
}

export function claimDailySupply(state: GameState, dateKey = getLocalDateKey()) {
  const { completedDates } = loadDailyChallengeStore();
  if (!completedDates.includes(dateKey) || state.dailySupplyClaimedDates?.includes(dateKey)) return false;
  const mult = dailySupplyMultiplier(completedDates, dateKey);
  (state.dailySupplyClaimedDates ??= []).push(dateKey);
  state.forgeMaterials = (state.forgeMaterials ?? 0) + 2 * mult;
  state.funds += 500 * mult;
  for (const key of Object.keys(state.points) as TrainingPointType[]) state.points[key] += 10 * mult;
  return true;
}
