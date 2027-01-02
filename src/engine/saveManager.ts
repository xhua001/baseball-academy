import { hydrateBonds } from './teammateBondEngine';
import { hydrateMerchant } from './seasonalMerchantEngine';
import { hydrateQuestState, uniqueStrings } from './questEngine';
import { normalizeRules } from './scenarioEngine';
import { PRO_WORLD_TEAMS } from '../data/proWorldTeams';
import { getCoachTalentBonuses, hydrateCoachTalents } from './coachTalentEngine';
import { ensureHonorIdentity, syncHonorWall } from './honorWallStore';
import { hydrateEquipmentStock } from './depthProgressionEngine';
import {
  GameSettings,
  GameState,
  HallOfFameEntry,
  NewGamePlusData,
} from './types';
import { assignRosterArtwork } from './portraitAssignment';
import { migrateStoryState } from './storyEngine';
import {
  createDefaultLineupPresets,
  createInitialBreakthroughs,
  createStarterPitches,
  generatePositionAptitudes,
  syncPlayerBreakthroughProgress,
} from './depthProgressionEngine';

import { createInitialManagers } from './managerEngine';
import { initialFreeDateState, migrateRomanceFromManagers, refreshMonthlyFreeDateActions } from './romanceEngine';

import { hydrateV4GameplayState } from './v4GameplayEngine';

export const SAVE_KEY_PREFIX = 'baseball_academy_save_v1_';
const NG_PLUS_KEY = 'baseball_academy_ngplus_v1';
const SETTINGS_KEY = 'baseball_academy_settings_v1';

export type SaveSlotId = 'auto' | 'slot1' | 'slot2' | 'slot3';

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  exists: boolean;
  schoolName?: string;
  year?: number;
  month?: number;
  protagonistName?: string;
  isEasterEggSSR?: boolean;
  savedAt?: string;
}

export function saveGameToSlot(slotId: SaveSlotId, state: GameState): boolean {
  try {
    ensureHonorIdentity(state);
    const payload = {
      savedAt: new Date().toISOString(),
      state,
    };
    localStorage.setItem(SAVE_KEY_PREFIX + slotId, JSON.stringify(payload));
    syncHonorWall(state);
    return true;
  } catch {
    return false;
  }
}

function hydrateDynasty(state: GameState) {
  state.coachTalents = hydrateCoachTalents(state.coachTalents);
  const cleared = uniqueIds(state.proChallenge?.clearedStageIds);
  const clearedStageIds = PRO_WORLD_TEAMS
    .filter((_, i) => PRO_WORLD_TEAMS.slice(0, i + 1).every(team => cleared.includes(team.id)))
    .map(team => team.id);
  state.proChallenge = { clearedStageIds, legendTitleUnlocked: clearedStageIds.includes('pro_legends') };

  const d = state.dynasty;
  const enabled = state.year >= 4 && (d?.enabled === true || state.freePlayMode === true);
  const ids = new Set(state.roster.map(p => p.id));
  const alumniRoster = (Array.isArray(d?.alumniRoster) ? d.alumniRoster : []).filter(record => {
    const p = record?.player;
    if (!p?.id || !p.stats || !p.appearance || ids.has(p.id)) return false;
    ids.add(p.id);
    p.equipmentIds = [];
    p.traits ??= [];
    return true;
  });
  const completed = Number.isSafeInteger(d?.draftCompletedYear) ? d.draftCompletedYear : 0;
  const prospects = enabled && state.month === 9 && completed !== state.year &&
    Array.isArray(d?.pendingDraftProspects) ? d.pendingDraftProspects.filter(p => {
      if (!p?.id || p.player?.id !== p.id || !p.player.stats || !p.player.appearance || ids.has(p.id)) return false;
      ids.add(p.id);
      return true;
    }) : [];
  state.dynasty = {
    enabled, dynastyYear: enabled ? state.year : 0, alumniRoster,
    guestCoachIds: uniqueIds(d?.guestCoachIds).filter(id => alumniRoster.some(a => a.player.id === id)).slice(0, 2),
    mentorshipUsedYear: Number.isSafeInteger(d?.mentorshipUsedYear) ? d.mentorshipUsedYear : 0,
    draftCompletedYear: completed, pendingDraftProspects: prospects,
  };
  if (enabled) {
    state.freePlayMode = true;
    state.graduated = false;
  }
}

export function hydrateLoadedState(state: GameState): GameState | null {
  if (!state || !Array.isArray(state.roster)) return null;
  normalizeRules(state);
  state.dailySupplyClaimedDates = uniqueStrings(state.dailySupplyClaimedDates);
  state.scenarioBadges = uniqueStrings(state.scenarioBadges);
  hydrateDynasty(state);
  const defaults = createInitialManagers();
  const managers = { ...defaults, ...state.managers };
  for (const id of Object.keys(defaults)) {
    managers[id] = { ...defaults[id], ...state.managers?.[id] };
  }
  state.managers = managers;
  if (!managers[state.activeManagerId]) state.activeManagerId = 'xiaoxia';
  state.romance = migrateRomanceFromManagers(managers, state.romance);
  const free = state.freeDateState;
  const allowance = getCoachTalentBonuses(state).monthlyFreeDates;
  state.freeDateState = {
    ...initialFreeDateState(state.year, state.month),
    ...free,
    actionsLeftThisMonth: Number.isSafeInteger(free?.actionsLeftThisMonth)
      ? Math.max(0, Math.min(free.actionsLeftThisMonth, allowance)) : allowance,
    history: Array.isArray(free?.history) ? free.history : [],
  };
  state.freeDateState = refreshMonthlyFreeDateActions(state).freeDateState;
  state.version = 4;
  if (!Array.isArray(state.scheduledMatches)) {
    state.scheduledMatches = [];
  }
  if (!Array.isArray(state.completedPeriodsThisMonth)) {
    state.completedPeriodsThisMonth = state.matchThisMonthDone ? ['mid'] : [];
  }
  if (!Array.isArray(state.defeatedPracticeRivalIds)) {
    state.defeatedPracticeRivalIds = [];
  }
  if (state.activeBracket === undefined) {
    state.activeBracket = null;
  }
  if (typeof state.hasAdvancedKoshien !== 'boolean') {
    state.hasAdvancedKoshien = false;
  }
  if (!state.sponsors || typeof state.sponsors !== 'object') {
    state.sponsors = {};
  }
  if (typeof state.activitiesUsedThisMonth !== 'number') {
    state.activitiesUsedThisMonth = 0;
  }
  if (!state.activityCooldowns || typeof state.activityCooldowns !== 'object') {
    state.activityCooldowns = {};
  }
  if (!state.inventoryConsumables || typeof state.inventoryConsumables !== 'object') {
    state.inventoryConsumables = {};
  }
  for (const p of state.roster) {
    if (!Array.isArray(p.traits)) p.traits = [];
    if (!Array.isArray(p.secondaryPositions)) p.secondaryPositions = [];
    if (typeof p.level !== 'number' || p.level < 1) p.level = 1;
    if (typeof p.exp !== 'number' || p.exp < 0) p.exp = 0;
    if (typeof p.growthPoints !== 'number' || p.growthPoints < 0) p.growthPoints = 0;
    if (!p.traitStars || typeof p.traitStars !== 'object') {
      p.traitStars = Object.fromEntries(p.traits.map((t) => [t, 1]));
    }
    if (!p.positionAptitudes || typeof p.positionAptitudes !== 'object') {
      p.positionAptitudes = generatePositionAptitudes(p.position, p.secondaryPositions);
    }
    if (!Array.isArray(p.pitches)) {
      p.pitches = createStarterPitches(p.position);
    }
    if (!Array.isArray(p.breakthroughs) || p.breakthroughs.length === 0) {
      p.breakthroughs = createInitialBreakthroughs(p.position);
    }
    syncPlayerBreakthroughProgress(p);
  }
  hydrateEquipmentStock(state);
  state.equipmentStars = Object.fromEntries(state.inventoryEquipment.map(id => {
    const stars = state.equipmentStars?.[id] ?? 1;
    return [id, Number.isSafeInteger(stars) ? Math.min(5, Math.max(1, stars)) : 1];
  }));
  if (typeof state.forgeMaterials !== 'number') {
    state.forgeMaterials = 4;
  }
  if (!Array.isArray(state.lineupPresets) || state.lineupPresets.length < 3) {
    state.lineupPresets = createDefaultLineupPresets(state.roster);
    state.activeLineupPresetIdx = 0;
  }
  state.chemistryPairs = Object.fromEntries(Object.entries(state.chemistryPairs ?? {})
    .filter(([, xp]) => Number.isFinite(xp) && xp >= 0));
  if (!Array.isArray(state.completedCampKeys)) {
    state.completedCampKeys = [];
  }
  if (typeof state.championshipsCount !== 'number' || Number.isNaN(state.championshipsCount)) {
    state.championshipsCount = 0;
  }
  if (!Array.isArray(state.trophies)) {
    state.trophies = [];
  }
  if (!Array.isArray(state.newsTicker)) {
    state.newsTicker = [];
  }
  if (state.activeBracket && state.activeBracket.bracketSize !== 32) {
    state.activeBracket = null;
  }
  if (!state.negotiationBlockedMonths || typeof state.negotiationBlockedMonths !== 'object') {
    state.negotiationBlockedMonths = {};
  }
  if (!Array.isArray(state.negotiationBonusClaimedIds)) {
    state.negotiationBonusClaimedIds = [];
  }
  if (!Array.isArray(state.claimedAchievementIds)) {
    state.claimedAchievementIds = [];
  }
  if (typeof state.asyncChallengeWins !== 'number' || state.asyncChallengeWins < 0) {
    state.asyncChallengeWins = 0;
  }
  if (typeof state.asyncChallengeRewardsUsedThisMonth !== 'number' || state.asyncChallengeRewardsUsedThisMonth < 0) {
    state.asyncChallengeRewardsUsedThisMonth = 0;
  }
  state.storyState = migrateStoryState(state);
  state.v4Gameplay = hydrateV4GameplayState(state).v4Gameplay;
  state.expeditionProgress ??= {};
  state.awardHistory = Array.isArray(state.awardHistory) ? state.awardHistory.filter(a => a && a.id) : [];
  ensureHonorIdentity(state);
  hydrateBonds(state);
  hydrateMerchant(state);
  state.quests = hydrateQuestState(state);
  return state;
}

export function exportSaveJson(state: GameState): string {
  ensureHonorIdentity(state);
  return JSON.stringify(
    {
      format: 'baseball_academy_save_backup',
      schemaVersion: 5,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

export function importSaveJson(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw);
    const candidate = (parsed?.state ?? parsed) as GameState;
    if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.roster) || candidate.roster.length === 0) {
      return null;
    }
    if (typeof candidate.schoolName !== 'string' || typeof candidate.year !== 'number' || typeof candidate.month !== 'number') {
      return null;
    }
    const hydrated = hydrateLoadedState(candidate);
    if (!hydrated) return null;
    assignRosterArtwork(hydrated.roster);
    syncHonorWall(hydrated);
    return hydrated;
  } catch {
    return null;
  }
}

export function loadGameFromSlot(slotId: SaveSlotId): GameState | null {
  try {
    const key = SAVE_KEY_PREFIX + slotId;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.state) return null;
    const state = hydrateLoadedState(parsed.state as GameState);
    if (!state) return null;
    const mixedRoster = state.roster.some((player) => player.gender !== 'male');
    assignRosterArtwork(state.roster);
    if (mixedRoster) {
      try {
        // Keep the slot timestamp and its other payload fields intact during migration.
        if (localStorage.getItem(key) === raw) localStorage.setItem(key, JSON.stringify(parsed));
      } catch {
        // The in-memory roster is ready even if the device cannot write the upgrade yet.
      }
    }
    return state;
  } catch {
    return null;
  }
}

export function listSaveSlots(): SaveSlotMeta[] {
  const slots: SaveSlotId[] = ['auto', 'slot1', 'slot2', 'slot3'];
  return slots.map((slotId) => {
    try {
      const raw = localStorage.getItem(SAVE_KEY_PREFIX + slotId);
      if (!raw) return { slotId, exists: false };
      const parsed = JSON.parse(raw);
      const st = parsed?.state as GameState | undefined;
      if (!st) return { slotId, exists: false };
      // Import legacy trophies even when the player opens the wall before loading a slot.
      if (!st.honorRunId && Array.isArray(st.roster)) syncHonorWall(st);
      const protag = st.roster.find(p => p.isProtagonist) ?? st.dynasty?.alumniRoster?.find(a => a.player.isProtagonist)?.player;
      return {
        slotId,
        exists: true,
        schoolName: st.schoolName,
        year: st.year,
        month: st.month,
        protagonistName: protag?.name,
        isEasterEggSSR: protag?.isEasterEggSSR,
        savedAt: parsed.savedAt,
      };
    } catch {
      return { slotId, exists: false };
    }
  });
}

function readRecord(key: string): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(key);
    const value = raw && JSON.parse(raw);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // Storage can be unavailable or hold an incomplete write.
  }
  return {};
}

function uniqueIds(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))]
    : [];
}

export function loadNewGamePlusData(): NewGamePlusData {
  const data = readRecord(NG_PLUS_KEY);
  const count = data.playthroughCount;
  return {
    discoveredComboIds: uniqueIds(data.discoveredComboIds),
    unlockedEndingManagerIds: uniqueIds(data.unlockedEndingManagerIds),
    heirloomEquipmentIds: uniqueIds(data.heirloomEquipmentIds),
    hallOfFame: Array.isArray(data.hallOfFame) ? data.hallOfFame.filter(entry =>
      typeof entry?.id === 'string' && typeof entry.schoolName === 'string' &&
      typeof entry.protagonistName === 'string' && typeof entry.finalRank === 'string' &&
      Number.isFinite(entry.score) && Number.isFinite(entry.championships) &&
      (entry.endingManagerName == null || typeof entry.endingManagerName === 'string')
    ) : [],
    playthroughCount: typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : 0,
  };
}

export function saveGraduationToNewGamePlus(
  state: GameState,
  entry: HallOfFameEntry,
  endingManagerId: string | null,
  heirloomId: string | null
): NewGamePlusData {
  const current = loadNewGamePlusData();
  const comboSet = new Set([
    ...current.discoveredComboIds,
    ...state.discoveredComboIds,
  ]);
  const endingSet = new Set(current.unlockedEndingManagerIds);
  if (endingManagerId) endingSet.add(endingManagerId);

  const heirloomSet = new Set(current.heirloomEquipmentIds);
  if (heirloomId) heirloomSet.add(heirloomId);

  const otherEntries = current.hallOfFame.filter(e => e.id !== entry.id);
  const updated: NewGamePlusData = {
    discoveredComboIds: Array.from(comboSet),
    unlockedEndingManagerIds: Array.from(endingSet),
    heirloomEquipmentIds: Array.from(heirloomSet),
    hallOfFame: [entry, ...otherEntries].slice(0, 20),
    playthroughCount: current.playthroughCount + (otherEntries.length === current.hallOfFame.length ? 1 : 0),
  };
  try {
    localStorage.setItem(NG_PLUS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadSettings(): GameSettings {
  const data = readRecord(SETTINGS_KEY);
  const volume = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
  return {
    fpsCap: data.fpsCap === 30 ? 30 : 60,
    bgmEnabled: data.bgmEnabled !== false,
    sfxEnabled: data.sfxEnabled !== false,
    voiceEnabled: data.voiceEnabled !== false,
    clutchManualEnabled: data.clutchManualEnabled !== false,
    reducedMotion: data.reducedMotion === true,
    bgmVolume: volume(data.bgmVolume, 0.35),
    sfxVolume: volume(data.sfxVolume, 0.65),
    voiceVolume: volume(data.voiceVolume, 0.9),
  };
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
