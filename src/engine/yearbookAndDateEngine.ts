import { DATE_MODES, QUIZZES, RIDDLES, WIN_REACTIONS } from '../data/dateMinigames';
import { EXPEDITIONS } from '../data/expeditions';
import { HEROINES, HEROINE_IDS } from '../data/heroinesV4';
import { HOME_ID } from '../data/leagueRankings';
import { CHALLENGE_MODIFIERS, SCENARIOS } from '../data/questsAndScenarios';
import { cgPath, confessionCg, dateCg } from '../data/romanceGallery';
import { AWARDS, isHomeAward } from './awardsEngine';
import { computeGraduationReport } from './graduationEngine';
import { getPlayerOverall } from './protagonist';
import { recordQuestProgress } from './questEngine';
import { chosenHeroine } from './romanceEngine';
import type { DateLocationId, GameState, HeroineId } from './types';
import { generateProDraftReport } from './v3MinigamesEngine';
import { academicYear } from './v4GameplayEngine';

// Keep this a snapshot of one career. The global wall may contain other runs at the same school.
export function buildYearbookData(state: GameState, inheritedHeirlooms: readonly string[] = []) {
  const { v4Gameplay: game, romance } = state;
  const currentRank = game.rankings.findIndex(row => row.id === HOME_ID) + 1;
  const bestNationalRank = currentRank ? Math.min(currentRank, game.bestNationalRank ?? currentRank)
    : game.bestNationalRank ?? null;
  const players = new Map(state.roster.map(player => [player.id, player]));
  for (const { player } of state.dynasty.alumniRoster) {
    if (!players.has(player.id)) players.set(player.id, player);
  }
  const stars = [...players.values()]
    .map(player => ({ player, ovr: getPlayerOverall(player, state.equipmentStars, state) }))
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 3)
    .map(({ player, ovr }) => {
      const medals = new Map<string, { id: string; year: number; label: string }>();
      for (const award of [...(player.awards ?? []), ...(state.awardHistory ?? [])]) {
        if (award?.playerId === player.id && isHomeAward(award) && Object.hasOwn(AWARDS, award.id)) {
          medals.set(award.year + '-' + award.id, { year: award.year, id: award.id, label: AWARDS[award.id].label });
        }
      }
      return {
        id: player.id, name: player.name, position: player.position, ovr,
        careerHR: player.careerHR, careerK: player.careerStrikeouts, medals: [...medals.values()],
      };
    });

  // A completed fifth act takes precedence over unchosen routes at the same level.
  const id = chosenHeroine(state) ?? [...HEROINE_IDS].sort((a, b) =>
    romance[b].bondLevel - romance[a].bondLevel || romance[b].heartbeat - romance[a].heartbeat ||
    romance[b].datesCount - romance[a].datesCount)[0];
  const route = romance[id];
  const confessed = route.endingType === 'true_love' || route.confessed;
  const heroine = route.bondLevel || route.heartbeat || route.datesCount || route.endingType ? {
    id, name: HEROINES[id].name, bondLevel: route.bondLevel, heartbeat: route.heartbeat,
    endingLabel: confessed ? '真爱恋人' : route.endingType === 'youth_partners' ? '青春挚友' : '故事未完',
    cgUrl: cgPath(confessed ? confessionCg(id) : dateCg(id)),
    cgUnlocked: confessed || route.unlockedChapters.includes(3),
    quote: HEROINES[id].cheer,
  } : null;
  const year = academicYear(state);
  return {
    title: state.dynasty.enabled ? '王朝校史纪念册' : state.freePlayMode ? '青春校史纪念册' : '三年青春毕业纪念册',
    graduated: state.graduated,
    schoolName: state.schoolName, playthrough: state.playthroughNumber, year,
    yearSpan: year === 1 ? '第 1 学年' : `第 1–${year} 学年`,
    scenario: (SCENARIOS.find(s => s.id === state.scenarioId) ?? SCENARIOS[0]).name,
    badges: [...(state.scenarioBadges ?? [])],
    modifiers: CHALLENGE_MODIFIERS.filter(m => state.challengeModifiers?.includes(m.id)).map(m => m.name),
    openingOath: state.openingOath ?? null,
    ...computeGraduationReport(state),
    draft: generateProDraftReport(state.roster, state.equipmentStars, state),
    wins: game.careerWins ?? 0, partialRecords: !!game.partialRecords || game.careerWins === undefined,
    championships: state.championshipsCount, trophies: state.trophies.map(t => ({ ...t })),
    bestNationalRank, stars, heroine,
    combos: new Set(state.discoveredComboIds).size,
    masteredExpeditions: EXPEDITIONS.filter(area => (state.expeditionProgress?.[area.id] ?? 0) >= 100).length,
    expeditionCount: EXPEDITIONS.length,
    retiredJerseys: (state.retiredJerseys ?? []).map(j => ({ ...j })),
    heirlooms: [...new Set(inheritedHeirlooms)],
  };
}

export type YearbookData = ReturnType<typeof buildYearbookData>;

export function getDateMinigame(state: GameState, id: HeroineId, location: DateLocationId) {
  const mode = DATE_MODES[location];
  const played = state.freeDateState.history.filter(row => row?.location && DATE_MODES[row.location] === mode &&
    (mode !== 'quiz' || row.heroine === id)).length;
  if (mode === 'claw') {
    return { mode, targetCenter: [50, 75, 25][played % 3], sweetHalfWidth: 9 } as const;
  }
  const bank = mode === 'riddle' ? RIDDLES : QUIZZES[id];
  return { mode, question: bank[played % bank.length] };
}

// One traversal takes 1.4 seconds. Use the same 0–100 scale for motion and static choices.
export function clawPosition(elapsedMs: number) {
  return 100 - Math.abs((elapsedMs % 2800) / 14 - 100);
}

export function evaluateClaw(position: number, targetCenter: number, sweetHalfWidth: number) {
  return position >= 0 && position <= 100 && Math.abs(position - targetCenter) <= sweetHalfWidth;
}

export function dateReaction(id: HeroineId, won: boolean) {
  return won ? { ...WIN_REACTIONS[id], voiceCue: 'encourage' as const }
    : { expression: 'happy', voiceCue: 'date', text: '差一点点！能一起玩就很开心啦。' } as const;
}

export function applyDateMinigameResult(state: GameState, id: HeroineId, won: boolean, skipped = false): GameState {
  const free = state.freeDateState;
  const last = free.history.at(-1);
  // Only a new date can issue a pending entry. Old saves, gifts and spent entries cannot pay again.
  if (state.graduated || !last?.location || last.heroine !== id || last.minigame !== 'pending' ||
      last.monthKey !== free.lastDateMonthKey || last.monthKey !== `${state.year}-${state.month}`) return state;
  const route = state.romance[id];
  const heartbeat = Math.min(100, Math.max(0, route.heartbeat + (won && !skipped ? 10 : 2)));
  const gain = heartbeat - route.heartbeat;
  const history = free.history.slice();
  history[history.length - 1] = {
    ...last, gain: last.gain + gain, minigame: skipped ? 'skipped' : won ? 'won' : 'lost',
  };
  const next = {
    ...state, freeDateState: { ...free, history },
    romance: { ...state.romance, [id]: { ...route, heartbeat } },
  };
  recordQuestProgress(next, { heartbeatGain: gain });
  return next;
}
