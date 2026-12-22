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

const SAVE_KEY_PREFIX = 'baseball_academy_save_v1_';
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

export function loadGameFromSlot(slotId: SaveSlotId): GameState | null {
  try {
    const key = SAVE_KEY_PREFIX + slotId;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.state) return null;
    const state = parsed.state as GameState;
    if (!Array.isArray(state.roster)) return null;
    const defaults = createInitialManagers();
    const managers = { ...defaults, ...state.managers };
    for (const id of Object.keys(defaults)) {
      managers[id] = { ...defaults[id], ...state.managers?.[id] };
    }
    state.managers = managers;
    if (!managers[state.activeManagerId]) state.activeManagerId = 'xiaoxia';
    state.romance = migrateRomanceFromManagers(managers, state.romance);
    const free = state.freeDateState;
    state.freeDateState = {
      ...initialFreeDateState(state.year, state.month),
      ...free,
      actionsLeftThisMonth: free?.actionsLeftThisMonth === 0 ? 0 : 1,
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
    if (!state.equipmentStars || typeof state.equipmentStars !== 'object') {
      state.equipmentStars = Object.fromEntries(
        (state.inventoryEquipment || []).map((id) => [id, 1])
      );
    }
    if (typeof state.forgeMaterials !== 'number') {
      state.forgeMaterials = 4;
    }
    if (!Array.isArray(state.lineupPresets) || state.lineupPresets.length < 3) {
      state.lineupPresets = createDefaultLineupPresets(state.roster);
      state.activeLineupPresetIdx = 0;
    }
    if (!state.chemistryPairs || typeof state.chemistryPairs !== 'object') {
      state.chemistryPairs = {};
    }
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
    state.storyState = migrateStoryState(state);
    state.v4Gameplay = hydrateV4GameplayState(state).v4Gameplay;
    hydrateEquipmentStock(state);
    state.expeditionProgress ??= {};
    state.awardHistory ??= [];
    ensureHonorIdentity(state);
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
      const protag = st.roster.find((p) => p.isProtagonist);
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

export function loadNewGamePlusData(): NewGamePlusData {
  try {
    const raw = localStorage.getItem(NG_PLUS_KEY);
    if (raw) return JSON.parse(raw) as NewGamePlusData;
  } catch {
    // ignore
  }
  return {
    discoveredComboIds: [],
    unlockedEndingManagerIds: [],
    heirloomEquipmentIds: [],
    hallOfFame: [],
    playthroughCount: 0,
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

  const updated: NewGamePlusData = {
    discoveredComboIds: Array.from(comboSet),
    unlockedEndingManagerIds: Array.from(endingSet),
    heirloomEquipmentIds: Array.from(heirloomSet),
    hallOfFame: [entry, ...current.hallOfFame].slice(0, 20),
    playthroughCount: current.playthroughCount + 1,
  };
  try {
    localStorage.setItem(NG_PLUS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as GameSettings;
  } catch {
    // ignore
  }
  return {
    fpsCap: 60,
    bgmEnabled: true,
    sfxEnabled: true,
    bgmVolume: 0.35,
    sfxVolume: 0.65,
  };
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
