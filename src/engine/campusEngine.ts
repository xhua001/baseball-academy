import {
  ActiveCombo,
  GameState,
  PlacedFacility,
  TrainingPointType,
} from './types';
import { FACILITY_MAP } from '../data/facilities';
import { COMBOS, COMBO_MAP } from '../data/combos';

export function canPlaceFacility(
  facilities: PlacedFacility[],
  gridWidth: number,
  gridHeight: number,
  defId: string,
  gx: number,
  gy: number,
  ignoreUid?: string
): boolean {
  const def = FACILITY_MAP[defId];
  if (!def) return false;
  if (gx < 0 || gy < 0 || gx + def.width > gridWidth || gy + def.height > gridHeight) {
    return false;
  }

  for (const placed of facilities) {
    if (ignoreUid && placed.uid === ignoreUid) continue;
    const pDef = FACILITY_MAP[placed.defId];
    if (!pDef) continue;
    const overlapX = gx < placed.gx + pDef.width && gx + def.width > placed.gx;
    const overlapY = gy < placed.gy + pDef.height && gy + def.height > placed.gy;
    if (overlapX && overlapY) return false;
  }
  return true;
}

/**
 * Checks whether two placed facilities are within 3x3 proximity
 * (Manhattan/Chebyshev edge distance <= 2 tiles)
 */
function areFacilitiesNearby(a: PlacedFacility, b: PlacedFacility): boolean {
  if (a.uid === b.uid) return false;
  const defA = FACILITY_MAP[a.defId];
  const defB = FACILITY_MAP[b.defId];
  if (!defA || !defB) return false;

  const dx = Math.max(
    0,
    Math.max(a.gx - (b.gx + defB.width - 1), b.gx - (a.gx + defA.width - 1))
  );
  const dy = Math.max(
    0,
    Math.max(a.gy - (b.gy + defB.height - 1), b.gy - (a.gy + defA.height - 1))
  );
  return Math.max(dx, dy) <= 2;
}

export function detectActiveCombos(facilities: PlacedFacility[]): ActiveCombo[] {
  const results: ActiveCombo[] = [];
  const seenKey = new Set<string>();

  for (const combo of COMBOS) {
    const req = combo.facilityIds;
    const anchors = facilities.filter((f) => f.defId === req[0]);

    for (const anchor of anchors) {
      const participants: PlacedFacility[] = [anchor];
      let matched = true;

      for (let i = 1; i < req.length; i++) {
        const candidate = facilities.find(
          (f) =>
            f.defId === req[i] &&
            !participants.some((p) => p.uid === f.uid) &&
            areFacilitiesNearby(anchor, f)
        );
        if (!candidate) {
          matched = false;
          break;
        }
        participants.push(candidate);
      }

      if (matched) {
        const key = `${combo.id}:${participants
          .map((p) => p.uid)
          .sort()
          .join(',')}`;
        if (!seenKey.has(key)) {
          seenKey.add(key);
          results.push({
            comboId: combo.id,
            anchorUid: anchor.uid,
            participantUids: participants.map((p) => p.uid),
          });
        }
      }
    }
  }

  return results;
}

export function placeFacilityOnCampus(
  state: GameState,
  defId: string,
  gx: number,
  gy: number
): { ok: boolean; error?: string; newlyDiscoveredCombos: string[] } {
  const def = FACILITY_MAP[defId];
  if (!def) return { ok: false, error: '设施不存在', newlyDiscoveredCombos: [] };
  if (state.reputation < def.unlockReputation) {
    return {
      ok: false,
      error: `需要声望 ${def.unlockReputation} 才能解锁`,
      newlyDiscoveredCombos: [],
    };
  }
  if (state.funds < def.cost) {
    return { ok: false, error: '学院资金不足', newlyDiscoveredCombos: [] };
  }
  if (!canPlaceFacility(state.facilities, state.gridWidth, state.gridHeight, defId, gx, gy)) {
    return { ok: false, error: '该位置已被占用或超出范围', newlyDiscoveredCombos: [] };
  }

  state.funds -= def.cost;
  const newFac: PlacedFacility = {
    uid: `fac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    defId,
    gx,
    gy,
    level: 1,
  };
  state.facilities.push(newFac);
  const newlyDiscoveredCombos = recomputeCombos(state);
  return { ok: true, newlyDiscoveredCombos };
}

export function relocateFacility(
  state: GameState,
  uid: string,
  newGx: number,
  newGy: number
): { ok: boolean; newlyDiscoveredCombos: string[] } {
  const fac = state.facilities.find((f) => f.uid === uid);
  if (!fac) return { ok: false, newlyDiscoveredCombos: [] };
  if (
    !canPlaceFacility(
      state.facilities,
      state.gridWidth,
      state.gridHeight,
      fac.defId,
      newGx,
      newGy,
      uid
    )
  ) {
    return { ok: false, newlyDiscoveredCombos: [] };
  }
  fac.gx = newGx;
  fac.gy = newGy;
  const newlyDiscoveredCombos = recomputeCombos(state);
  return { ok: true, newlyDiscoveredCombos };
}

export function demolishFacility(state: GameState, uid: string): number {
  const idx = state.facilities.findIndex((f) => f.uid === uid);
  if (idx === -1) return 0;
  const fac = state.facilities[idx];
  const def = FACILITY_MAP[fac.defId];
  const refund = def ? Math.floor(def.cost * 0.5) : 0;
  state.facilities.splice(idx, 1);
  state.funds += refund;
  recomputeCombos(state);
  return refund;
}

export function upgradeFacility(
  state: GameState,
  uid: string
): { ok: boolean; error?: string } {
  const fac = state.facilities.find((f) => f.uid === uid);
  if (!fac) return { ok: false, error: '设施不存在' };
  if (fac.level >= 5) return { ok: false, error: '已达最高等级 Lv.5' };
  const def = FACILITY_MAP[fac.defId];
  if (!def) return { ok: false, error: '配置异常' };
  const cost = Math.round(def.cost * 0.65 * fac.level);
  if (state.funds < cost) return { ok: false, error: `需要资金 ¥${cost}` };

  state.funds -= cost;
  fac.level += 1;
  return { ok: true };
}

export function getFacilityComboOpportunities(
  state: GameState,
  defId: string
): { priority: 'ready' | 'synergy' | 'none'; comboNames: string[] } {
  const activeIds = new Set(state.activeCombos.map((c) => c.comboId));
  const builtDefIds = new Set(state.facilities.map((f) => f.defId));
  const readyNames: string[] = [];
  const synergyNames: string[] = [];

  for (const combo of COMBOS) {
    if (activeIds.has(combo.id)) continue;
    if (!combo.facilityIds.includes(defId)) continue;
    const others = combo.facilityIds.filter((id) => id !== defId);
    const builtOthers = others.filter((id) => builtDefIds.has(id));
    if (others.length > 0 && builtOthers.length === others.length) {
      readyNames.push(combo.name);
    } else if (builtOthers.length > 0) {
      synergyNames.push(combo.name);
    }
  }

  if (readyNames.length > 0) {
    return { priority: 'ready', comboNames: readyNames };
  }
  if (synergyNames.length > 0) {
    return { priority: 'synergy', comboNames: synergyNames };
  }
  return { priority: 'none', comboNames: [] };
}

export function recomputeCombos(state: GameState): string[] {
  const active = detectActiveCombos(state.facilities);
  state.activeCombos = active;
  const newlyDiscovered: string[] = [];

  for (const ac of active) {
    if (!state.discoveredComboIds.includes(ac.comboId)) {
      state.discoveredComboIds.push(ac.comboId);
      newlyDiscovered.push(ac.comboId);
      const comboDef = COMBO_MAP[ac.comboId];
      if (comboDef) {
        state.reputation += comboDef.reputationBonus;
      }
    }
  }
  return newlyDiscovered;
}

export function computeMonthlyCampusSummary(state: GameState): {
  income: number;
  upkeep: number;
  points: Record<TrainingPointType, number>;
  fatigueRelief: number;
} {
  let income = 320 + state.roster.length * 25; // 基础学费
  let upkeep = 0;
  let fatigueRelief = 6;
  const points: Record<TrainingPointType, number> = {
    batting: 4,
    pitching: 4,
    stamina: 4,
    tactics: 4,
  };

  const isRainy = state.weather === 'rainy';

  for (const fac of state.facilities) {
    const def = FACILITY_MAP[fac.defId];
    if (!def) continue;
    const lvMult = 1 + (fac.level - 1) * 0.25;
    income += Math.round(def.incomePerMonth * lvMult);
    upkeep += def.upkeep;

    // Rainy weather doubles indoor dome output!
    const weatherMult =
      isRainy && fac.defId === 'indoor_dome'
        ? 2.0
        : isRainy && def.category === 'training' && fac.defId !== 'gym' && fac.defId !== 'video_room'
          ? 0.75
          : 1.0;

    for (const [k, v] of Object.entries(def.pointOutput)) {
      const pt = k as TrainingPointType;
      if (typeof v === 'number') {
        points[pt] += Math.round(v * lvMult * weatherMult);
      }
    }
    if (def.fatigueDelta < 0) {
      fatigueRelief += Math.abs(def.fatigueDelta) * 0.35;
    }
  }

  // Combo bonuses
  for (const ac of state.activeCombos) {
    const combo = COMBO_MAP[ac.comboId];
    if (!combo) continue;
    income += combo.incomeBonus;
    fatigueRelief += combo.fatigueReduction;
    for (const [k, v] of Object.entries(combo.bonusPoints)) {
      const pt = k as TrainingPointType;
      if (typeof v === 'number') {
        points[pt] += v;
      }
    }
  }

  return {
    income: Math.round(income),
    upkeep: Math.round(upkeep),
    points,
    fatigueRelief: Math.round(fatigueRelief),
  };
}

export function createStarterFacilities(): PlacedFacility[] {
  return [
    { uid: 'fac_start_1', defId: 'batting_cage', gx: 3, gy: 3, level: 1 },
    { uid: 'fac_start_2', defId: 'bullpen', gx: 6, gy: 3, level: 1 },
    { uid: 'fac_start_3', defId: 'classroom', gx: 3, gy: 7, level: 1 },
    { uid: 'fac_start_4', defId: 'clubroom', gx: 6, gy: 7, level: 1 },
    { uid: 'fac_start_5', defId: 'vending_machine', gx: 5, gy: 4, level: 1 },
    { uid: 'fac_start_6', defId: 'sakura_tree', gx: 2, gy: 7, level: 1 },
  ];
}
