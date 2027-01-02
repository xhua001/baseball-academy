import { EXPEDITIONS } from '../data/expeditions';
import { FACILITY_MAP } from '../data/facilities';
import { MANAGERS } from '../data/managers';
import { syncHonorWall } from './honorWallStore';
import { assignRosterArtwork } from './portraitAssignment';
import { ALL_POSITIONS } from './protagonist';
import { hydrateLoadedState, SAVE_KEY_PREFIX } from './saveManager';
import type { GameState, Player } from './types';

// A file is an explicitly exported game, never an arbitrary localStorage dump.
export const TRIAL_IMPORT_LIMIT = 8 * 1024 * 1024;
const AUTO = SAVE_KEY_PREFIX + 'auto';
const UNDO = 'baseball_academy_tap_import_undo_v1';
const unsafe = new Set(['__proto__', 'prototype', 'constructor']);

const record = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const strings = (value: unknown) => Array.isArray(value) && value.every(v => typeof v === 'string');
const integer = (value: number, min: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= min && value <= max;

function safeTree(value: unknown, depth = 0): boolean {
  if (depth > 48) return false;
  if (typeof value === 'number') return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
  if (!value || typeof value !== 'object') return true;
  if (Array.isArray(value)) return value.every(v => safeTree(v, depth + 1));
  return Object.entries(value).every(([key, v]) => !unsafe.has(key) && safeTree(v, depth + 1));
}

function validPlayer(p: Player) {
  return !!p && text(p.id) && !unsafe.has(p.id) && text(p.name) && ALL_POSITIONS.includes(p.position)
    && integer(p.grade, 1, 3) && integer(p.level, 1) && ['R', 'SR', 'SSR'].includes(p.rarity)
    && text(p.appearance?.hairColor) && text(p.appearance.uniformId)
    && [p.appearance.hairStyle, p.appearance.eyeStyle, p.appearance.accessory, p.x, p.y, p.targetX, p.targetY,
      p.exp, p.growthPoints, p.fatigue, p.morale, p.suspendedMonths, p.careerHR, p.careerHits, p.careerStrikeouts,
      p.stats?.power, p.stats?.contact, p.stats?.speed, p.stats?.defense, p.stats?.arm, p.stats?.velocity,
      p.stats?.control, p.stats?.breaking, p.stats?.stamina, p.stats?.study].every(Number.isFinite)
    && strings(p.traits) && strings(p.equipmentIds) && strings(p.secondaryPositions)
    && (p.pitches === undefined || (Array.isArray(p.pitches) && p.pitches.every(a => text(a?.pitchId) && integer(a.level, 1))))
    && (p.breakthroughs === undefined || (Array.isArray(p.breakthroughs) && p.breakthroughs.every(b => text(b?.id))));
}

// A full class can graduate together. Only the pending draft may have no active players.
function isDraftBetweenClasses(s: GameState) {
  const d = s.dynasty;
  if (!(d?.enabled === true && s.freePlayMode && !s.graduated && s.year >= 4 && s.month === 9 &&
        integer(d.draftCompletedYear, 0, s.year - 1) && d.alumniRoster?.length > 0 &&
        Array.isArray(d.pendingDraftProspects) && d.pendingDraftProspects.length >= 3)) return false;
  const seen = new Set(d.alumniRoster.map(a => a.player.id));
  return d.pendingDraftProspects.every(p => {
    if (!text(p.id) || p.id !== p.player.id || seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}

// Only validate external v5 backups here. Slot migrations stay in saveManager.
function validState(s: GameState): boolean {
  if (!record(s) || !safeTree(s) || s.version !== 4 || !text(s.schoolName) ||
    !integer(s.year, 1) || !integer(s.month, 1, 12) || !integer(s.totalMonthsElapsed, 0) ||
    !integer(s.gridWidth, 1, 64) || !integer(s.gridHeight, 1, 64) || !integer(s.campusTier, 1, 3) ||
    ![0, 0.5, 1, 2].includes(s.gameSpeed) || !['balanced', 'slugger', 'pitching', 'defense', 'study'].includes(s.trainingPreset) ||
    ![s.dayProgress, s.funds, s.reputation, s.points?.batting, s.points?.pitching, s.points?.stamina, s.points?.tactics,
      s.championshipsCount, s.activitiesUsedThisMonth].every(Number.isFinite) ||
    ![s.graduated, s.freePlayMode, s.matchThisMonthDone].every(v => typeof v === 'boolean')) return false;

  if (!Array.isArray(s.roster) || !integer(s.roster.length, 0, 64) || !s.roster.every(validPlayer) ||
    new Set(s.roster.map(p => p.id)).size !== s.roster.length ||
    !Array.isArray(s.facilities) || s.facilities.length > s.gridWidth * s.gridHeight ||
    !s.facilities.every(f => f && text(f.uid) && Object.prototype.hasOwnProperty.call(FACILITY_MAP, f.defId)
      && integer(f.gx, 0, s.gridWidth - 1) && integer(f.gy, 0, s.gridHeight - 1) && integer(f.level, 1)) ||
    !Array.isArray(s.activeCombos) || !s.activeCombos.every(c => text(c?.comboId) && strings(c.participantUids))) return false;

  if (![s.managers, s.romance, s.storyState, s.inventoryConsumables, s.equipmentStock, s.activityCooldowns,
    s.sponsors, s.dynasty, s.proChallenge, s.coachTalents, s.freeDateState, s.v4Gameplay].every(record) ||
    !MANAGERS.some(m => m.id === s.activeManagerId) ||
    !MANAGERS.every(m => s.managers[m.id]?.id === m.id && integer(s.managers[m.id].level, 1, 5)
      && Array.isArray(s.managers[m.id].seenStoryLevels) && Number.isFinite(s.managers[m.id].affection)) ||
    ![s.discoveredComboIds, s.inventoryEquipment, s.newsTicker, s.completedPeriodsThisMonth, s.defeatedPracticeRivalIds,
      s.storyState.completedNodeIds, s.storyState.unlockedRivalIds, s.storyState.earnedBadges].every(strings) ||
    !Array.isArray(s.dynasty.alumniRoster) || !s.dynasty.alumniRoster.every(a => a && validPlayer(a.player)) ||
    !Array.isArray(s.dynasty.pendingDraftProspects) || !s.dynasty.pendingDraftProspects.every(d => d && validPlayer(d.player)) ||
    !Array.isArray(s.trophies) || !s.trophies.every(t => text(t?.tournament) && text(t.title) && integer(t.year, 1)) ||
    !Array.isArray(s.scheduledMatches) || !s.scheduledMatches.every(m => m && ['early', 'mid', 'late'].includes(m.period)) ||
    (s.activeBracket !== null && (!Array.isArray(s.activeBracket.nodes) || !s.activeBracket.nodes.every(record))) ||
    (s.lineupPresets !== undefined && (!Array.isArray(s.lineupPresets) || !s.lineupPresets.every(l =>
      text(l?.id) && strings(l.battingOrderIds) && record(l.positionMap))))) return false;

  if (!s.roster.length && !isDraftBetweenClasses(s)) return false;
  const run = s.expedition;
  return !run || (EXPEDITIONS.some(e => e.id === run.areaId) && strings(run.ids) && strings(run.logs) &&
    strings(run.bag?.gear) && record(run.bag.training) && Number.isFinite(run.stats?.maxHp) && integer(run.step, 0));
}

export function previewTrialImport(raw: string): GameState | null {
  try {
    if (raw.length > TRIAL_IMPORT_LIMIT || new TextEncoder().encode(raw).length > TRIAL_IMPORT_LIMIT) return null;
    const file = JSON.parse(raw);
    if (file?.format !== 'baseball_academy_save_backup' || file.schemaVersion !== 5 ||
      !text(file.exportedAt) || !Number.isFinite(Date.parse(file.exportedAt)) || !validState(file.state)) return null;
    // importSaveJson writes to the shared honor wall. A preview must not do so.
    const state = hydrateLoadedState(file.state);
    if (state) assignRosterArtwork(state.roster);
    return state;
  } catch {
    return null;
  }
}

function replace(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  if (localStorage.getItem(key) !== value) throw new Error('存档写入未完成');
}

export function commitTrialImport(raw: string, current: GameState): GameState | null {
  const next = previewTrialImport(raw);
  if (!next) return null;
  try {
    const auto = localStorage.getItem(AUTO);
    const previous = localStorage.getItem(UNDO);
    // The open game may have unsaved changes or come from another slot.
    const backup = JSON.stringify({ current, auto });
    if (!validState(JSON.parse(backup).current)) return null;
    const payload = JSON.stringify({ savedAt: new Date().toISOString(), state: next });
    try {
      replace(UNDO, backup);
      replace(AUTO, payload);
    } catch {
      // Keep the recovery copy if the original slot cannot be restored.
      if (localStorage.getItem(AUTO) !== auto) replace(AUTO, auto);
      if (localStorage.getItem(UNDO) !== previous) replace(UNDO, previous);
      return null;
    }
    syncHonorWall(next);
    return next;
  } catch {
    return null;
  }
}

function recovery() {
  const raw = localStorage.getItem(UNDO);
  if (!raw) return null;
  const entry: { current: GameState; auto: string | null } = JSON.parse(raw);
  if ((entry.auto !== null && typeof entry.auto !== 'string') || !validState(entry.current)) return null;
  return entry;
}

export function hasTrialRestore(): boolean {
  try { return !!recovery(); } catch { return false; }
}

export function restoreTrialImport(): GameState | null {
  try {
    const entry = recovery();
    if (!entry) return null;
    const imported = localStorage.getItem(AUTO);
    try {
      replace(AUTO, entry.auto);
      replace(UNDO, null);
    } catch {
      if (localStorage.getItem(AUTO) !== imported) replace(AUTO, imported);
      return null;
    }
    return entry.current;
  } catch {
    return null;
  }
}
