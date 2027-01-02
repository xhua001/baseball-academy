import { recordQuestProgress } from './questEngine';
import { getCoachTalentBonuses, getTrainingFatigue } from './coachTalentEngine';
import {
  GameState,
  PitchDef,
  LineupPreset,
  Player,
  Position,
} from './types';
import {
  BREAKTHROUGH_MAP,
  BREAKTHROUGH_QUESTS,
  CampGridCell,
  CampLootItem,
  ExtractionCampSession,
} from '../data/breakthroughs';
import {
  MAX_PITCH_LEVEL,
  MAX_PITCHES_PER_PLAYER,
  PITCH_MAP,
} from '../data/pitches';
import { equipmentMultiplier, grantEquipment } from './equipmentEngine';
export * from './equipmentEngine';
import { EQUIPMENT_MAP, EQUIPMENTS, TRAITS } from '../data/traits';
import { getStatCapsForPlayer, grantTrainingExp, grantPlayerExp, growStat } from './progressionEngine';

export const MAX_STAR = 5;

const ADJACENT_APTITUDES: Record<Position, { a: Position[]; b: Position[] }> = {
  P: { a: ['1B'], b: ['RF', 'LF'] },
  C: { a: ['1B'], b: ['3B'] },
  '1B': { a: ['3B'], b: ['LF', 'RF'] },
  '2B': { a: ['SS'], b: ['3B', 'CF'] },
  '3B': { a: ['1B', 'SS'], b: ['LF'] },
  SS: { a: ['2B', '3B'], b: ['CF'] },
  LF: { a: ['RF', 'CF'], b: ['1B'] },
  CF: { a: ['LF', 'RF'], b: ['SS', '2B'] },
  RF: { a: ['LF', 'CF'], b: ['1B', '3B'] },
};

export function generatePositionAptitudes(
  mainPos: Position,
  secondaryPositions: Position[] = []
): Partial<Record<Position, 'S' | 'A' | 'B'>> {
  const map: Partial<Record<Position, 'S' | 'A' | 'B'>> = { [mainPos]: 'S' };
  const preset = ADJACENT_APTITUDES[mainPos];
  if (preset) {
    for (const pos of preset.a) {
      if (!map[pos]) map[pos] = 'A';
    }
    for (const pos of preset.b) {
      if (!map[pos]) map[pos] = 'B';
    }
  }
  for (const sec of secondaryPositions) {
    if (!map[sec]) map[sec] = 'A';
  }
  return map;
}

export function getPlayerAptitudeForPosition(
  player: Player,
  pos: Position
): 'S' | 'A' | 'B' | 'C' {
  if (player.position === pos) return 'S';
  const map =
    player.positionAptitudes ??
    generatePositionAptitudes(player.position, player.secondaryPositions);
  return map[pos] ?? 'C';
}

export function getAptitudeDefenseMultiplier(grade: 'S' | 'A' | 'B' | 'C'): number {
  if (grade === 'S' || grade === 'A') return 1.0;
  if (grade === 'B') return 0.92;
  return 0.8;
}

// ==================== 5-STAR TRAIT & EQUIPMENT STACKING ====================

export function getTraitStars(player: Player, traitId: string): number {
  if (!player.traits.includes(traitId)) return 0;
  const raw = player.traitStars?.[traitId];
  return Math.max(1, Math.min(MAX_STAR, raw ?? 1));
}

export function getTraitStarMultiplier(stars: number): number {
  if (stars <= 0) return 0;
  return 1 + (Math.min(MAX_STAR, stars) - 1) * 0.25;
}

export function learnOrUpgradeTraitStar(
  player: Player,
  traitId: string,
  state?: GameState
): { action: 'learned' | 'upgraded' | 'overflow'; stars: number; summary: string } {
  if (!player.traitStars) player.traitStars = {};
  const traitName = TRAITS.find((t) => t.id === traitId)?.name ?? traitId;

  if (!player.traits.includes(traitId)) {
    player.traits.push(traitId);
    player.traitStars[traitId] = 1;
    return {
      action: 'learned',
      stars: 1,
      summary: `习得特技【${traitName} ★1】`,
    };
  }

  const cur = getTraitStars(player, traitId);
  if (cur < MAX_STAR) {
    const next = cur + 1;
    player.traitStars[traitId] = next;
    return {
      action: 'upgraded',
      stars: next,
      summary: `特技【${traitName}】升星至 ★${next}！`,
    };
  }

  // Already ★5 -> overflow into EXP + primary stat
  grantPlayerExp(player, 120);
  const { statCap: cap } = getStatCapsForPlayer(player, state);
  if (player.position === 'P') {
    player.stats.control = growStat(player.stats.control, 3, cap);
  } else {
    player.stats.power = growStat(player.stats.power, 3, cap);
  }
  return {
    action: 'overflow',
    stars: MAX_STAR,
    summary: `【${traitName}】已满 ★5，转化为 +120 EXP 与主属性 +3！`,
  };
}

export function getEquipmentStars(state: GameState, equipId: string): number {
  if (!(state.equipmentStock[equipId] > 0)) return 0;
  return Math.max(1, Math.min(MAX_STAR, state.equipmentStars?.[equipId] ?? 1));
}

export const getEquipmentStarMultiplier = equipmentMultiplier;

export function getEquipmentMaxStarPerk(equipId: string): {
  label: string;
  hrBonus?: number;
  doublePlayBonus?: number;
  fatigueSavePct?: number;
  controlBonus?: number;
} {
  const slot = EQUIPMENT_MAP.get(equipId)?.slot;
  if (slot === 'bat') {
    return { label: '★5满星词条：全垒打弹道 +8%', hrBonus: 0.08 };
  }
  if (slot === 'glove') {
    return { label: '★5满星词条：双杀传球 +10%', doublePlayBonus: 0.1 };
  }
  if (slot === 'cleats') {
    return { label: '★5满星词条：体能消耗 -12%', fatigueSavePct: 0.12 };
  }
  return { label: '★5满星词条：关键局控球与选球 +6', controlBonus: 6 };
}

export function acquireOrUpgradeEquipmentStar(
  state: GameState,
  equipId: string
): { action: 'acquired' | 'upgraded' | 'overflow'; stars: number; summary: string } {
  if (!state.equipmentStars) state.equipmentStars = {};
  const eqName = EQUIPMENTS.find((e) => e.id === equipId)?.name ?? equipId;
  // Legacy reward action, including old custom IDs. Shop purchases use buyEquipment.
  if (!(state.equipmentStock[equipId] > 0)) {
    state.inventoryEquipment.push(equipId);
    state.equipmentStock[equipId] = 1;
    state.equipmentStars[equipId] = 1;
    return { action: 'acquired', stars: 1, summary: `获得装备【${eqName} ★1】` };
  }

  const cur = Math.max(1, Math.min(MAX_STAR, state.equipmentStars[equipId] ?? 1));
  if (cur < MAX_STAR) {
    const next = cur + 1;
    state.equipmentStars[equipId] = next;
    return {
      action: 'upgraded',
      stars: next,
      summary: `装备【${eqName}】叠星至 ★${next}${next === MAX_STAR ? '（满星词条激活！）' : ''}`,
    };
  }

  state.forgeMaterials = (state.forgeMaterials ?? 0) + 2;
  return {
    action: 'overflow',
    stars: MAX_STAR,
    summary: `【${eqName}】已满 ★5，转化为锻造素材 +2！`,
  };
}

export function forgeUpgradeEquipment(
  state: GameState,
  equipId: string
): { ok: boolean; error?: string; stars?: number; summary?: string } {
  const cur = getEquipmentStars(state, equipId);
  if (cur === 0) return { ok: false, error: '尚未拥有该装备' };
  if (cur >= MAX_STAR) return { ok: false, error: '该装备已强化至 ★5 满星' };

  const matCost = cur; // ★1->2: 1 mat, ★2->3: 2 mats, ...
  const fundsCost = equipmentUpgradeCost(state, cur);
  if ((state.forgeMaterials ?? 0) < matCost) {
    return { ok: false, error: `锻造素材不足（需 ${matCost} 个，练习赛/合宿掉落）` };
  }
  if (state.funds < fundsCost) {
    return { ok: false, error: `资金不足（需 ¥${fundsCost}）` };
  }

  state.forgeMaterials = (state.forgeMaterials ?? 0) - matCost;
  state.funds -= fundsCost;
  recordQuestProgress(state, { gearForged: 1 });
  if (!state.equipmentStars) state.equipmentStars = {};
  const next = cur + 1;
  state.equipmentStars[equipId] = next;
  const eqName = EQUIPMENTS.find((e) => e.id === equipId)?.name ?? equipId;
  return {
    ok: true,
    stars: next,
    summary: `🔨 【${eqName}】锻造升星至 ★${next}${next === MAX_STAR ? '（满星金词条觉醒！）' : ''}`,
  };
}

// ==================== PITCH ARSENAL ====================

export function createStarterPitches(pos: Position): { pitchId: string; level: number }[] {
  if (pos !== 'P') return [];
  return [{ pitchId: 'slider', level: 1 }];
}

export function getPitchCost(state: GameState, def: PitchDef, nextLevel: number) {
  const multiplier = getCoachTalentBonuses(state).pitchCostMultiplier;
  const points = Math.round(def.costPoints * (0.75 + nextLevel * 0.25));
  const funds = Math.round(def.costFunds * (0.7 + nextLevel * 0.3));
  return {
    ptCost: Math.round(points * multiplier),
    fundsCost: Math.round(funds * multiplier),
  };
}

export function learnOrUpgradePitch(
  state: GameState,
  playerId: string,
  pitchId: string
): { ok: boolean; error?: string; summary?: string } {
  const player = state.roster.find((p) => p.id === playerId);
  const def = PITCH_MAP[pitchId];
  if (!player || !def) return { ok: false, error: '球员或球种不存在' };
  if (!player.pitches) player.pitches = [];

  const existing = player.pitches.find((p) => p.pitchId === pitchId);
  if (!existing && player.pitches.length >= MAX_PITCHES_PER_PLAYER) {
    return { ok: false, error: `每名投手最多装备 ${MAX_PITCHES_PER_PLAYER} 种变化球` };
  }
  if (existing && existing.level >= MAX_PITCH_LEVEL) {
    return { ok: false, error: `【${def.name}】已达 Lv.${MAX_PITCH_LEVEL} 满级` };
  }

  const nextLevel = existing ? existing.level + 1 : 1;
  const { ptCost, fundsCost } = getPitchCost(state, def, nextLevel);
  if (state.points.pitching < ptCost) {
    return { ok: false, error: `投球点数不足（需 ${ptCost}）` };
  }
  if (state.funds < fundsCost) {
    return { ok: false, error: `资金不足（需 ¥${fundsCost}）` };
  }

  state.points.pitching -= ptCost;
  state.funds -= fundsCost;
  if (existing) {
    existing.level = nextLevel;
  } else {
    player.pitches.push({ pitchId, level: 1 });
  }
  syncPlayerBreakthroughProgress(player);
  return {
    ok: true,
    summary: `⚾ ${player.name} 掌握【${def.name} Lv.${nextLevel}】！`,
  };
}

export function computePitchArsenalMatchBonus(pitcher: Player | undefined): {
  strikeoutBonus: number;
  sluggingSuppress: number;
  groundballBonus: number;
  signaturePitchLabel: string | null;
} {
  if (!pitcher || !pitcher.pitches || pitcher.pitches.length === 0) {
    return {
      strikeoutBonus: 0,
      sluggingSuppress: 0,
      groundballBonus: 0,
      signaturePitchLabel: null,
    };
  }
  let strikeoutBonus = 0;
  let sluggingSuppress = 0;
  let groundballBonus = 0;
  let best = pitcher.pitches[0];
  for (const item of pitcher.pitches) {
    const def = PITCH_MAP[item.pitchId];
    if (!def) continue;
    strikeoutBonus += def.strikeoutBonus * item.level;
    sluggingSuppress += def.sluggingSuppress * item.level;
    groundballBonus += (def.groundballBonus ?? 0) * item.level;
    if (item.level > best.level) best = item;
  }
  const bestDef = PITCH_MAP[best.pitchId];
  return {
    strikeoutBonus: Math.min(0.22, strikeoutBonus),
    sluggingSuppress: Math.min(0.22, sluggingSuppress),
    groundballBonus: Math.min(0.18, groundballBonus),
    signaturePitchLabel: bestDef ? `Lv.${best.level} ${bestDef.name}` : null,
  };
}

// ==================== 3 LINEUP PRESETS ====================

function snapshotCurrentLineup(
  roster: Player[],
  id: string,
  name: string
): LineupPreset {
  const starters = roster
    .filter((p) => p.battingOrder !== null)
    .sort((a, b) => (a.battingOrder ?? 99) - (b.battingOrder ?? 99));
  const positionMap: Partial<Record<Position, string>> = {};
  for (const p of starters) {
    if (!positionMap[p.position]) {
      positionMap[p.position] = p.id;
    }
  }
  const sp = roster.find((p) => p.isStartingPitcher) ?? starters.find((p) => p.position === 'P') ?? null;
  return {
    id,
    name,
    battingOrderIds: starters.map((p) => p.id).slice(0, 9),
    positionMap,
    startingPitcherId: sp ? sp.id : null,
  };
}

export function createDefaultLineupPresets(roster: Player[]): LineupPreset[] {
  return [
    snapshotCurrentLineup(roster, 'preset_1', '⚔️ 主力强攻阵'),
    snapshotCurrentLineup(roster, 'preset_2', '🛡️ 铁壁守备阵'),
    snapshotCurrentLineup(roster, 'preset_3', '🌱 练兵轮换阵'),
  ];
}

export function saveCurrentToLineupPreset(state: GameState, idx: 0 | 1 | 2): void {
  if (!state.lineupPresets || state.lineupPresets.length < 3) {
    state.lineupPresets = createDefaultLineupPresets(state.roster);
  }
  const existing = state.lineupPresets[idx];
  state.lineupPresets[idx] = snapshotCurrentLineup(
    state.roster,
    existing?.id ?? `preset_${idx + 1}`,
    existing?.name ?? `阵型 ${idx + 1}`
  );
  state.activeLineupPresetIdx = idx;
}

export function applyLineupPreset(state: GameState, idx: 0 | 1 | 2): boolean {
  if (!state.lineupPresets || !state.lineupPresets[idx]) return false;
  const preset = state.lineupPresets[idx];
  const byId = new Map(state.roster.map((p) => [p.id, p]));

  // Reset all current orders
  for (const p of state.roster) {
    p.battingOrder = null;
    p.isStartingPitcher = false;
  }

  let order = 1;
  const assigned = new Set<string>();
  for (const pid of preset.battingOrderIds) {
    const p = byId.get(pid);
    if (p && order <= 9) {
      p.battingOrder = order++;
      assigned.add(p.id);
    }
  }
  // Fill any missing slots if players left or changed
  for (const p of state.roster) {
    if (order > 9) break;
    if (!assigned.has(p.id)) {
      p.battingOrder = order++;
      assigned.add(p.id);
    }
  }

  // Restore field positions
  for (const [pos, pid] of Object.entries(preset.positionMap) as [Position, string][]) {
    const p = byId.get(pid);
    if (p) p.position = pos;
  }

  // Restore starting pitcher
  const sp =
    (preset.startingPitcherId ? byId.get(preset.startingPitcherId) : null) ??
    state.roster.find((p) => p.position === 'P' && p.battingOrder !== null) ??
    state.roster[0];
  if (sp) sp.isStartingPitcher = true;

  state.activeLineupPresetIdx = idx;
  return true;
}

export function autoFillOptimalLineup(
  state: GameState,
  mode: 'power' | 'defense' | 'rookie'
): void {
  const positions: Position[] = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
  const used = new Set<string>();
  const chosen: { player: Player; pos: Position }[] = [];

  const scoreFor = (p: Player, pos: Position): number => {
    const apt = getPlayerAptitudeForPosition(p, pos);
    const aptBonus = apt === 'S' ? 40 : apt === 'A' ? 28 : apt === 'B' ? 12 : -25;
    if (mode === 'rookie') {
      return aptBonus + (30 - (p.level || 1)) * 2 + (100 - p.fatigue) * 0.4;
    }
    if (mode === 'defense') {
      return (
        aptBonus +
        p.stats.defense * 1.4 +
        p.stats.arm * 1.1 +
        (pos === 'P' ? p.stats.control * 1.3 + p.stats.breaking : p.stats.contact * 0.7)
      );
    }
    return (
      aptBonus +
      (pos === 'P'
        ? p.stats.velocity + p.stats.control + p.stats.breaking
        : p.stats.power * 1.3 + p.stats.contact * 1.2 + p.stats.speed * 0.7)
    );
  };

  for (const pos of positions) {
    const pool = state.roster.filter((p) => !used.has(p.id) && p.suspendedMonths === 0);
    if (pool.length === 0) break;
    pool.sort((a, b) => scoreFor(b, pos) - scoreFor(a, pos));
    const pick = pool[0];
    used.add(pick.id);
    chosen.push({ player: pick, pos });
  }

  for (const p of state.roster) {
    p.battingOrder = null;
    p.isStartingPitcher = false;
  }

  // Sort batting order: fast contact at 1-2, power at 3-4-5, pitcher at 9
  const sortedBatters = [...chosen].sort((a, b) => {
    if (a.pos === 'P') return 1;
    if (b.pos === 'P') return -1;
    return (
      b.player.stats.power + b.player.stats.contact - (a.player.stats.power + a.player.stats.contact)
    );
  });

  sortedBatters.forEach((item, idx) => {
    item.player.position = item.pos;
    item.player.battingOrder = idx + 1;
    if (item.pos === 'P') item.player.isStartingPitcher = true;
  });

  if (state.activeLineupPresetIdx !== undefined) {
    saveCurrentToLineupPreset(state, state.activeLineupPresetIdx);
  }
}

// ==================== DUO / TRIO CHEMISTRY ====================

export interface ActiveChemistrySummary {
  battery: { label: string; level: number; xp: number; controlBonus: number; fatigueSavePct: number } | null;
  keystone: { label: string; level: number; xp: number; doublePlayBonus: number } | null;
  cleanup: { label: string; level: number; xp: number; clutchPowerBonus: number } | null;
}

function xpToChemLevel(xp: number): number {
  if (xp >= 12) return 5;
  if (xp >= 8) return 4;
  if (xp >= 5) return 3;
  if (xp >= 2) return 2;
  return 1;
}

export function computeActiveChemistry(state: GameState): ActiveChemistrySummary {
  const starters = state.roster.filter((p) => p.battingOrder !== null);
  const pairs = state.chemistryPairs ?? {};

  const p = starters.find((x) => x.isStartingPitcher) ?? starters.find((x) => x.position === 'P');
  const c = starters.find((x) => x.position === 'C');
  const b2 = starters.find((x) => x.position === '2B');
  const ss = starters.find((x) => x.position === 'SS');
  const cleanups = starters
    .filter((x) => x.battingOrder && x.battingOrder >= 3 && x.battingOrder <= 5)
    .sort((a, b) => (a.battingOrder ?? 0) - (b.battingOrder ?? 0));

  const battery =
    p && c
      ? (() => {
          const xp = pairs[`battery:${p.id}:${c.id}`] ?? 0;
          const level = xpToChemLevel(xp);
          return {
            label: `${p.name}×${c.name}`,
            level,
            xp,
            controlBonus: level * 2,
            fatigueSavePct: level * 0.03,
          };
        })()
      : null;

  const keystone =
    b2 && ss
      ? (() => {
          const xp = pairs[`keystone:${b2.id}:${ss.id}`] ?? 0;
          const level = xpToChemLevel(xp);
          return {
            label: `${b2.name}×${ss.name}`,
            level,
            xp,
            doublePlayBonus: level * 0.04,
          };
        })()
      : null;

  const cleanup =
    cleanups.length === 3
      ? (() => {
          const key = `cleanup:${cleanups.map((x) => x.id).join(':')}`;
          const xp = pairs[key] ?? 0;
          const level = xpToChemLevel(xp);
          return {
            label: `${cleanups[0].name}/${cleanups[1].name}/${cleanups[2].name}`,
            level,
            xp,
            clutchPowerBonus: level * 0.035,
          };
        })()
      : null;

  return { battery, keystone, cleanup };
}

export function incrementMatchChemistry(state: GameState): void {
  if (!state.chemistryPairs) state.chemistryPairs = {};
  const starters = state.roster.filter((p) => p.battingOrder !== null);
  const p = starters.find((x) => x.isStartingPitcher) ?? starters.find((x) => x.position === 'P');
  const c = starters.find((x) => x.position === 'C');
  const b2 = starters.find((x) => x.position === '2B');
  const ss = starters.find((x) => x.position === 'SS');
  const cleanups = starters
    .filter((x) => x.battingOrder && x.battingOrder >= 3 && x.battingOrder <= 5)
    .sort((a, b) => (a.battingOrder ?? 0) - (b.battingOrder ?? 0));

  if (p && c) {
    const k = `battery:${p.id}:${c.id}`;
    state.chemistryPairs[k] = (state.chemistryPairs[k] ?? 0) + 1;
  }
  if (b2 && ss) {
    const k = `keystone:${b2.id}:${ss.id}`;
    state.chemistryPairs[k] = (state.chemistryPairs[k] ?? 0) + 1;
  }
  if (cleanups.length === 3) {
    const k = `cleanup:${cleanups.map((x) => x.id).join(':')}`;
    state.chemistryPairs[k] = (state.chemistryPairs[k] ?? 0) + 1;
  }
}

// ==================== PLAYER BREAKTHROUGH QUESTS ====================

export function createInitialBreakthroughs(
  pos: Position
): { id: string; progress: number; claimed: boolean }[] {
  const role = pos === 'P' ? 'pitcher' : 'fielder';
  return BREAKTHROUGH_QUESTS.filter((q) => q.role === role).map((q) => ({
    id: q.id,
    progress: 0,
    claimed: false,
  }));
}

export function syncPlayerBreakthroughProgress(
  player: Player,
  matchPlayed = false
): void {
  if (!player.breakthroughs || player.breakthroughs.length === 0) {
    player.breakthroughs = createInitialBreakthroughs(player.position);
  }
  for (const item of player.breakthroughs) {
    if (item.claimed) continue;
    if (item.id === 'bt_p_1') {
      item.progress = Math.max(item.progress, player.stats.velocity);
    } else if (item.id === 'bt_p_2' || item.id === 'bt_f_2') {
      if (matchPlayed) item.progress += 1;
    } else if (item.id === 'bt_p_3') {
      const maxLv = (player.pitches ?? []).reduce((m, x) => Math.max(m, x.level), 0);
      item.progress = Math.max(item.progress, maxLv);
    } else if (item.id === 'bt_f_1') {
      item.progress = Math.max(item.progress, Math.max(player.stats.power, player.stats.contact));
    } else if (item.id === 'bt_f_3') {
      if (matchPlayed && player.stats.study >= 75) {
        item.progress += 1;
      }
    }
  }
}

export function claimBreakthroughReward(
  state: GameState,
  playerId: string,
  questId: string
): { ok: boolean; error?: string; summary?: string } {
  const player = state.roster.find((p) => p.id === playerId);
  const def = BREAKTHROUGH_MAP[questId];
  if (!player || !def) return { ok: false, error: '球员或突破课题不存在' };
  syncPlayerBreakthroughProgress(player);
  const item = (player.breakthroughs ?? []).find((b) => b.id === questId);
  if (!item) return { ok: false, error: '该球员无此突破课题' };
  if (item.claimed) return { ok: false, error: '该突破奖励已领取' };
  if (item.progress < def.target) {
    return { ok: false, error: `尚未达成目标（${item.progress}/${def.target}）` };
  }

  item.claimed = true;
  if (def.tier === 1) {
    player.growthPoints = (player.growthPoints || 0) + 4;
    grantPlayerExp(player, 120);
  } else if (def.tier === 2) {
    const { statCap: cap } = getStatCapsForPlayer(player, state);
    player.stats.power = growStat(player.stats.power, 2, cap);
    player.stats.contact = growStat(player.stats.contact, 2, cap);
    player.stats.speed = growStat(player.stats.speed, 2, cap);
    player.stats.defense = growStat(player.stats.defense, 2, cap);
    player.stats.control = growStat(player.stats.control, 2, cap);
    player.stats.breaking = growStat(player.stats.breaking, 2, cap);
    learnOrUpgradeTraitStar(player, def.role === 'pitcher' ? 'iron_arm' : 'clutch_soul', state);
  } else {
    player.statCapBonus = (player.statCapBonus ?? 0) + 5;
    player.growthPoints = (player.growthPoints || 0) + 6;
  }

  return {
    ok: true,
    summary: `⚡ ${player.name} 完成觉醒突破【${def.title}】！${def.rewardText}`,
  };
}

// ==================== EXTRACTION CAMP MINIGAME (搜打撤) ====================

export function getCampSeasonForMonth(month: number): 'winter' | 'summer' | null {
  if (month === 1) return 'winter';
  if (month === 7) return 'summer';
  return null;
}

export function getCampKey(year: number, season: 'winter' | 'summer'): string {
  return `Y${year}_${season}`;
}

import { getHeroineActivePerks } from './romanceEngine';

export function equipmentUpgradeCost(state: GameState, stars: number) {
  return (getHeroineActivePerks(state, 'shuyao').maxed ? 160 : 200) * stars;
}

export function createExtractionCampSession(
  year: number,
  season: 'winter' | 'summer',
  state?: GameState
): ExtractionCampSession {
  const ap = state && getHeroineActivePerks(state, 'xiaoxia').maxed ? 13 : 12;
  const width = 6;
  const height = 5;
  const cells: CampGridCell[] = [];
  const tierScale = Math.min(year, 3);

  const safeLoots: CampLootItem[] = [
    { id: 'l_pts_1', kind: 'points', label: `四维训练点 +${12 * tierScale}`, icon: '📘', rarity: 'common', amount: 12 * tierScale },
    { id: 'l_forge_1', kind: 'forge', label: '锻造砥石 ×2', icon: '🪨', rarity: 'common', amount: 2 },
    { id: 'l_food_1', kind: 'consumable', label: '特制成长拉面 ×1', icon: '🍜', rarity: 'common', refId: 'food_exp_ramen', amount: 1 },
    { id: 'l_funds_1', kind: 'funds', label: `合宿补给金 ¥${350 * tierScale}`, icon: '💰', rarity: 'common', amount: 350 * tierScale },
  ];
  const midLoots: CampLootItem[] = [
    { id: 'l_eq_bat', kind: 'equipment', label: '巅峰合金重棒 ×1', icon: '🏏', rarity: 'rare', refId: 'titanium_bat' },
    { id: 'l_eq_glove', kind: 'equipment', label: '职棒级小牛皮手套 ×1', icon: '🧤', rarity: 'rare', refId: 'pro_glove' },
    { id: 'l_skill_1', kind: 'consumable', label: '重炮牛排便当 ×1', icon: '🥩', rarity: 'rare', refId: 'skill_steak_bento', amount: 1 },
    { id: 'l_forge_2', kind: 'forge', label: '精炼皮革油 ×3', icon: '🛢️', rarity: 'rare', amount: 3 },
  ];
  const dangerLoots: CampLootItem[] = [
    { id: 'l_ssr_feast', kind: 'consumable', label: year >= 2 ? '全国冠军庆功圣宴 ×1' : '黄金晋升特餐 ×1', icon: '👑', rarity: 'legendary', refId: year >= 2 ? 'rarity_ssr_banquet' : 'rarity_sr_feast', amount: 1 },
    { id: 'l_trait_1', kind: 'trait', label: '特技秘籍【夺三振博士】(可叠星)', icon: '📜', rarity: 'legendary', refId: 'doctor_k' },
    { id: 'l_exp_big', kind: 'exp', label: `全队魔鬼特训 EXP +${220 * tierScale}`, icon: '🔥', rarity: 'legendary', amount: 220 * tierScale },
  ];

  let safeIdx = 0;
  let midIdx = 0;
  let dangerIdx = 0;

  for (let gy = 0; gy < height; gy++) {
    for (let gx = 0; gx < width; gx++) {
      const zone = gx <= 1 ? 'safe' : gx <= 3 ? 'mid' : 'danger';
      let kind: CampGridCell['kind'] = 'empty';
      let label = '营地空地';
      let icon = '🌿';
      let bossName: string | undefined;
      let bossPower: number | undefined;
      let loot: CampLootItem | undefined;

      if (gx === 0 && gy === 2) {
        kind = 'start';
        label = '入营起点';
        icon = '⛺';
      } else if ((gx === 0 && gy === 0) || (gx === 5 && gy === 2)) {
        kind = 'extract';
        label = '撤离大巴';
        icon = '🚌';
      } else if ((gx === 3 && gy === 1) || (gx === 4 && gy === 2) || (gx === 5 && gy === 4)) {
        kind = 'boss';
        const isCore = gx >= 4;
        bossName = isCore
          ? season === 'winter'
            ? '雪山魔鬼教官'
            : '海岛王牌踢馆队'
          : '特训巡逻教练';
        bossPower = 54 + tierScale * 12 + (isCore ? 10 : 0);
        label = bossName;
        icon = isCore ? '👹' : '🥋';
        loot = isCore
          ? dangerLoots[dangerIdx++ % dangerLoots.length]
          : midLoots[midIdx++ % midLoots.length];
      } else if ((gx + gy) % 2 === 1) {
        kind = 'loot';
        if (zone === 'safe') {
          loot = safeLoots[safeIdx++ % safeLoots.length];
        } else if (zone === 'mid') {
          loot = midLoots[midIdx++ % midLoots.length];
        } else {
          loot = dangerLoots[dangerIdx++ % dangerLoots.length];
        }
        label = loot.label;
        icon = loot.icon;
      }

      const revealed = Math.abs(gx - 0) + Math.abs(gy - 2) <= 1 || kind === 'extract';
      cells.push({
        gx,
        gy,
        zone,
        kind,
        revealed,
        cleared: kind === 'start' || kind === 'empty' || kind === 'extract',
        label,
        icon,
        bossName,
        bossPower,
        loot,
      });
    }
  }

  return {
    key: getCampKey(year, season),
    season,
    title:
      season === 'winter'
        ? `❄️ 第${year}学年寒冬雪山「搜打撤」合宿`
        : `🏖️ 第${year}学年盛夏海岛「搜打撤」合宿`,
    width,
    height,
    playerX: 0,
    playerY: 2,
    ap,
    maxAp: ap,
    safePocketSlots: 2,
    bag: [],
    cells,
    pendingBossCell: null,
    status: 'exploring',
    logs: [
      `🚌 抵达合宿基地！初始 ${ap} 点体力，前 2 格为保险箱，随时抵达撤离大巴可 100% 带回战利品！`,
    ],
  };
}

export function moveCampCell(
  session: ExtractionCampSession,
  gx: number,
  gy: number
): ExtractionCampSession {
  if (session.status !== 'exploring' || session.pendingBossCell) return session;
  const dist = Math.abs(gx - session.playerX) + Math.abs(gy - session.playerY);
  if (dist !== 1) return session;

  const next: ExtractionCampSession = {
    ...session,
    bag: [...session.bag],
    cells: session.cells.map((c) => ({ ...c })),
    logs: [...session.logs],
  };

  next.playerX = gx;
  next.playerY = gy;
  next.ap = Math.max(0, next.ap - 1);

  // Reveal current cell and orthogonal neighbors
  for (const c of next.cells) {
    if (Math.abs(c.gx - gx) + Math.abs(c.gy - gy) <= 1) {
      c.revealed = true;
    }
  }

  const target = next.cells.find((c) => c.gx === gx && c.gy === gy);
  if (!target) return next;

  if (target.kind === 'loot' && !target.cleared && target.loot) {
    target.cleared = true;
    next.bag.push(target.loot);
    next.logs.unshift(`🎒 搜刮成功！获得【${target.loot.label}】（当前背包 ${next.bag.length} 件）`);
  } else if (target.kind === 'boss' && !target.cleared) {
    next.pendingBossCell = { gx, gy };
    next.logs.unshift(`⚔️ 遭遇守关强敌【${target.bossName}】(战力 ${target.bossPower})！请选择正面迎战或撤退！`);
    return next;
  } else if (target.kind === 'extract') {
    next.logs.unshift('🚌 已抵达撤离大巴！点击「安全撤离」即可 100% 带走全部战利品！');
  }

  if (next.ap <= 0 && target.kind !== 'extract') {
    next.status = 'collapsed';
    next.logs.unshift('💫 行动体力耗尽，未能抵达撤离点！紧急抬回营地（仅保底保险箱+40%物资）…');
  }

  return next;
}

export function resolveCampBattle(
  session: ExtractionCampSession,
  teamRating: number,
  tactic: 'fight' | 'retreat'
): ExtractionCampSession {
  if (!session.pendingBossCell || session.status !== 'exploring') return session;
  const { gx, gy } = session.pendingBossCell;
  const next: ExtractionCampSession = {
    ...session,
    bag: [...session.bag],
    cells: session.cells.map((c) => ({ ...c })),
    logs: [...session.logs],
    pendingBossCell: null,
  };
  const cell = next.cells.find((c) => c.gx === gx && c.gy === gy);
  if (!cell) return next;

  if (tactic === 'retreat') {
    next.ap = Math.max(0, next.ap - 1);
    next.logs.unshift(`🏃 战术避战撤离【${cell.bossName}】，消耗 1 点体力。`);
    if (next.ap <= 0) {
      next.status = 'collapsed';
      next.logs.unshift('💫 体力耗尽，触发紧急撤回！');
    }
    return next;
  }

  const powerDiff = teamRating - (cell.bossPower ?? 65);
  const winProb = Math.max(0.25, Math.min(0.92, 0.58 + powerDiff * 0.015));
  const won = Math.random() < winProb;

  if (won) {
    cell.cleared = true;
    if (cell.loot) {
      next.bag.push(cell.loot);
      next.logs.unshift(`🏆 击溃【${cell.bossName}】！夺得稀有宝箱【${cell.loot.label}】！`);
    } else {
      next.logs.unshift(`🏆 击溃【${cell.bossName}】！全队士气大涨！`);
    }
  } else {
    next.ap = Math.max(0, next.ap - 3);
    next.logs.unshift(`💥 苦战不敌【${cell.bossName}】！体力额外 -3！`);
    if (next.ap <= 0) {
      next.status = 'collapsed';
      next.logs.unshift('💫 全员力竭倒下，紧急担架抬回营地…');
    }
  }

  return next;
}

export function finishExtractionCamp(
  state: GameState,
  session: ExtractionCampSession,
  extractedSafely: boolean
): { keptItems: CampLootItem[]; lostCount: number; summary: string } {
  if (!state.completedCampKeys) state.completedCampKeys = [];
  if (state.completedCampKeys.includes(session.key)) {
    return {
      keptItems: [],
      lostCount: 0,
      summary: '本次合宿战利品已结算，无需重复领取。',
    };
  }
  state.completedCampKeys.push(session.key);

  const safeCount = session.safePocketSlots;
  let keptItems: CampLootItem[];
  let lostCount = 0;

  if (extractedSafely) {
    keptItems = [...session.bag];
  } else {
    const safeItems = session.bag.slice(0, safeCount);
    const riskyItems = session.bag.slice(safeCount);
    const keepRiskyCount = Math.floor(riskyItems.length * 0.4);
    keptItems = [...safeItems, ...riskyItems.slice(0, keepRiskyCount)];
    lostCount = session.bag.length - keptItems.length;
    for (const p of state.roster) {
      p.fatigue = Math.min(100, p.fatigue + getTrainingFatigue(state, 20));
    }
  }

  const protag = state.roster.find((p) => p.isProtagonist) ?? state.roster[0];

  for (const item of keptItems) {
    if (item.kind === 'points' && item.amount) {
      state.points.batting += item.amount;
      state.points.pitching += item.amount;
      state.points.stamina += item.amount;
      state.points.tactics += item.amount;
    } else if (item.kind === 'funds' && item.amount) {
      state.funds += item.amount;
    } else if (item.kind === 'forge' && item.amount) {
      state.forgeMaterials = (state.forgeMaterials ?? 0) + item.amount;
    } else if (item.kind === 'consumable' && item.refId) {
      if (!state.inventoryConsumables) state.inventoryConsumables = {};
      state.inventoryConsumables[item.refId] =
        (state.inventoryConsumables[item.refId] ?? 0) + (item.amount ?? 1);
    } else if (item.kind === 'equipment' && item.refId) {
      grantEquipment(state, item.refId);
    } else if (item.kind === 'trait' && item.refId && protag) {
      learnOrUpgradeTraitStar(protag, item.refId, state);
    } else if (item.kind === 'exp' && item.amount) {
      for (const p of state.roster) {
        grantTrainingExp(state, p, Math.round(item.amount * getHeroineActivePerks(state, 'lu_zhaoning').multiplier));
      }
    }
  }

  if (!state.completedCampKeys) state.completedCampKeys = [];
  if (!state.completedCampKeys.includes(session.key)) {
    state.completedCampKeys.push(session.key);
  }

  const summary = extractedSafely
    ? `🚌 合宿安全撤离！满载带回 ${keptItems.length} 件珍稀战利品！`
    : `💫 合宿力竭撤回，保底带回 ${keptItems.length} 件（损失 ${lostCount} 件未入保险箱物资）。`;
  state.newsTicker = [summary, ...state.newsTicker].slice(0, 12);

  return { keptItems, lostCount, summary };
}
