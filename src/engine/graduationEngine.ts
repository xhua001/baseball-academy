import { maybeTriggerLockerSkit } from './teammateBondEngine';
import { refreshSeasonalMerchant } from './seasonalMerchantEngine';
import { refreshMonthlyCommissions } from './questEngine';
import { getScenarioScoreMultiplier } from './scenarioEngine';
import type { GameState, NewGamePlusData, WeatherType } from './types';
import { ensureHonorIdentity, syncHonorWall } from './honorWallStore';
import { loadNewGamePlusData, saveGraduationToNewGamePlus } from './saveManager';
import { isGrandSlam, resetSeasonStats } from './awardsEngine';
import { HEROINES } from '../data/heroinesV4';
import { HEIRLOOM_BY_HEROINE } from '../data/traits';
import { MANAGER_MAP } from '../data/managers';
import { getBestEndingManager } from './managerEngine';
import { getTeamRating } from './protagonist';
import { chosenHeroine, legacyManager, refreshMonthlyFreeDateActions } from './romanceEngine';

export function getWeatherForMonth(month: number): WeatherType {
  if (month === 4) return 'sakura';
  if (month === 6 || month === 9) return Math.random() < 0.55 ? 'rainy' : 'sunny';
  if (month === 10 || month === 11) return 'autumn';
  if (month === 12 || month === 1 || month === 2) return 'snowy';
  return 'sunny';
}

export function computeGraduationReport(state: GameState): {
  totalScore: number;
  finalRank: 'S' | 'A' | 'B' | 'C';
  teamRating: number;
  avgStudy: number;
  protagonistDestination: string;
  endingManagerId: string | null;
} {
  const teamRating = getTeamRating(state.roster, state.equipmentStars, state);
  const avgStudy = Math.round(
    state.roster.reduce((s, p) => s + p.stats.study, 0) / Math.max(1, state.roster.length)
  );
  const bestMgr = getBestEndingManager(state);
  // Score one relationship, on the same 0–100 scale as legacy affection.
  const bestBond = Math.max(bestMgr?.affection ?? 0, ...Object.values(state.romance)
    .map(route => route.bondLevel * 10 + route.heartbeat / 2));
  const baseScore =
    state.reputation * 10 +
    state.championshipsCount * 450 +
    teamRating * 15 +
    state.discoveredComboIds.length * 40 +
    bestBond * 8;
  const multiplier = getScenarioScoreMultiplier(state);
  const totalScore = multiplier === 1 ? baseScore : Math.round(baseScore * multiplier);

  const finalRank: 'S' | 'A' | 'B' | 'C' =
    totalScore >= 3200
      ? 'S'
      : totalScore >= 2100
        ? 'A'
        : totalScore >= 1200
          ? 'B'
          : 'C';

  const protag = state.roster.find((p) => p.isProtagonist);
  const protagonistDestination = protag && isGrandSlam(protag)
    ? '传奇满贯状元！以第一顺位加盟职棒豪门！'
    : protag?.isEasterEggSSR
    ? '以状元双刀流传奇身份震撼登陆顶级职业大联盟！'
    : finalRank === 'S'
      ? '以第一轮第一顺位状元签加盟中央职棒豪门！'
      : finalRank === 'A'
        ? '获职棒选秀高顺位指名，正式踏上职业舞台！'
        : finalRank === 'B'
          ? '以体育特长生身份保送全国顶尖名校棒球队！'
          : '带着三年珍贵回忆升入理想大学，继续热爱棒球！';

  return {
    totalScore,
    finalRank,
    teamRating,
    avgStudy,
    protagonistDestination,
    endingManagerId: bestMgr ? bestMgr.id : null,
  };
}

// August has already settled when graduation opens. Do not run its economy again.
export function finishGraduation(
  state: GameState, destination: 'free_play' | 'new_game_plus', managerId: string | null = null
): NewGamePlusData | null {
  if (!state.graduated && !(state.freePlayMode && destination === 'new_game_plus')) return null;
  const id = `hof_${ensureHonorIdentity(state)}`;
  const saved = loadNewGamePlusData();
  // A v4.1 Free Play save may have skipped inheritance entirely.
  if (state.freePlayMode && saved.hallOfFame.some(entry => entry.id === id)) {
    return syncHonorWall(state, saved.heirloomEquipmentIds) ? saved : null;
  }

  const report = computeGraduationReport(state);
  const protagonist = state.roster.find(p => p.isProtagonist);
  const chosen = chosenHeroine(state);
  const manager = !chosen && managerId && state.managers[managerId]?.level >= 5
    ? MANAGER_MAP[managerId] : null;
  const entry = {
    id, schoolName: state.schoolName, protagonistName: protagonist?.name || '主角',
    isEasterEggSSR: !!protagonist?.isEasterEggSSR, finalRank: report.finalRank,
    score: report.totalScore, championships: state.championshipsCount,
    endingManagerName: chosen ? HEROINES[chosen].name : manager?.name ?? null,
    completedAt: new Date().toISOString(),
  };
  const updated = saveGraduationToNewGamePlus(state, entry,
    chosen ? legacyManager[chosen] ?? null : manager?.id ?? null,
    chosen ? HEIRLOOM_BY_HEROINE[chosen] : manager?.heirloomId ?? null);
  // Keep the ceremony open if storage failed, so the player can retry safely.
  const stored = loadNewGamePlusData();
  if (!stored.hallOfFame.some(e => e.id === id && e.completedAt === entry.completedAt) ||
      !updated.heirloomEquipmentIds.every(item => stored.heirloomEquipmentIds.includes(item))) return null;
  if (!syncHonorWall(state, updated.heirloomEquipmentIds)) return null;
  if (destination === 'free_play') {
    state.graduated = false;
    state.freePlayMode = true;
    state.gameSpeed = 1;
    // The school year is a grade (1–3). Elapsed months track years after graduation.
    state.month = 9;
    refreshMonthlyCommissions(state);
    refreshSeasonalMerchant(state);
    maybeTriggerLockerSkit(state);
    state.dayProgress = 0;
    state.activeBracket = null;
    state.matchThisMonthDone = false;
    state.completedPeriodsThisMonth = [];
    resetSeasonStats(state);
    state.weather = getWeatherForMonth(state.month);
    state.freeDateState = refreshMonthlyFreeDateActions(state).freeDateState;
  }
  return updated;
}
