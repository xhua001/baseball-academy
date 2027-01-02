import { getShopCost } from './coachTalentEngine';
import type { EquipmentDef, GameState, Player, PlayerStats } from './types';
import { EQUIPMENT_MAP, EQUIPMENTS } from '../data/traits';
import { FACILITY_MAP } from '../data/facilities';

export function equippedCount(state: GameState, id: string) {
  return state.roster.filter(p => p.equipmentIds.includes(id)).length;
}

export function availableCount(state: GameState, id: string) {
  return Math.max(0, (state.equipmentStock[id] ?? 0) - equippedCount(state, id));
}

// Old saves granted a model licence, sometimes shared by the whole team. Keep
// those worn copies (including heirlooms) but do not mint further unique items.
export function hydrateEquipmentStock(state: GameState) {
  const inventory = new Set(Array.isArray(state.inventoryEquipment) ? state.inventoryEquipment : []);
  const worn = new Map<string, number>();
  for (const player of state.roster) {
    const ids = new Set(Array.isArray(player.equipmentIds) ? player.equipmentIds : []);
    const slots = { bat: 1, glove: 1, cleats: 1, charm: 5 };
    player.equipmentIds = [];
    for (const id of ids) {
      const item = EQUIPMENT_MAP.get(id);
      if (!item) continue;
      // Return excess items to storage, preserving one copy per former owner.
      worn.set(id, (worn.get(id) ?? 0) + 1);
      if (slots[item.slot] > 0) {
        slots[item.slot]--;
        player.equipmentIds.push(id);
      }
    }
  }
  const previous = state.equipmentStock ?? {};
  const stock: Record<string, number> = {};
  for (const id of new Set([...inventory, ...worn.keys(), ...Object.keys(previous)])) {
    if (!EQUIPMENT_MAP.has(id)) continue;
    const count = Math.max(inventory.has(id) ? 1 : 0, worn.get(id) ?? 0,
      Number.isSafeInteger(previous[id]) ? previous[id] : 0);
    if (count > 0) stock[id] = count;
  }
  state.equipmentStock = stock;
  state.inventoryEquipment = Object.keys(stock);
}

export function grantEquipment(state: GameState, id: string, count = 1) {
  const item = EQUIPMENT_MAP.get(id);
  if (!item || !Number.isSafeInteger(count) || count < 1) return;
  const owned = state.equipmentStock[id] ?? 0;
  state.equipmentStock[id] = item.legendarySkill ? Math.max(1, owned) : owned + count;
  if (!state.inventoryEquipment.includes(id)) state.inventoryEquipment.push(id);
  (state.equipmentStars ??= {})[id] ??= 1;
}

export function equipmentLock(state: GameState, eq: EquipmentDef): string {
  if (eq.rarity === 'SSR' && state.challengeModifiers?.includes('mod_no_ssr_shop')) return '平民铁军 · 禁购 SSR';
  if (!eq.cost) return eq.description.split(' · ')[0];
  if (state.reputation >= (eq.unlockReputation ?? 0)) return '';
  const conditions = ['学院声望 ≥ ' + eq.unlockReputation];
  if (eq.unlockByTitle) {
    if (state.championshipsCount > 0) return '';
    conditions.push('大赛夺冠');
  }
  if (eq.unlockFacilityId) {
    const level = eq.unlockFacilityLevel ?? 1;
    if (state.facilities.some(f => f.defId === eq.unlockFacilityId && f.level >= level)) return '';
    conditions.push(FACILITY_MAP[eq.unlockFacilityId].name + ' Lv.' + level);
  }
  return conditions.join(' 或 ');
}

type GearChange = { ok: boolean; summary?: string; error?: string };

export function buyEquipment(state: GameState, id: string): GearChange {
  const eq = EQUIPMENT_MAP.get(id);
  if (!eq) return { ok: false, error: '未知装备' };
  const locked = equipmentLock(state, eq);
  if (locked) return { ok: false, error: locked };
  const cost = getShopCost(state, eq.cost);
  if (state.funds < cost) return { ok: false, error: '经费不足' };
  state.funds -= cost;
  grantEquipment(state, id);
  return { ok: true, summary: eq.name + ' ×1 已入库' };
}

// A supplied charm ID targets a particular slot. Never silently evict a sixth charm.
export function previewLoadout(player: Player, eq: EquipmentDef, replace?: string): string[] | null {
  const ids = player.equipmentIds;
  if (ids.includes(eq.id)) return null;
  const same = ids.filter(id => EQUIPMENT_MAP.get(id)?.slot === eq.slot);
  const old = eq.slot === 'charm' ? replace : same[0];
  if (old && !same.includes(old)) return null;
  if (old) return ids.map(id => id === old ? eq.id : id);
  return same.length < (eq.slot === 'charm' ? 5 : 1) ? [...ids, eq.id] : null;
}

export function equipItem(state: GameState, playerId: string, id: string,
  options: { replace?: string; source?: 'buy' | 'borrow'; from?: string } = {}): GearChange {
  const target = state.roster.find(p => p.id === playerId);
  const eq = EQUIPMENT_MAP.get(id);
  if (!eq || !target) return { ok: false, error: '未知球员或装备' };
  const next = previewLoadout(target, eq, options.replace);
  if (!next) return { ok: false, error: '不可重复穿戴，请先选择要替换的槽位' };
  // Validate the destination before charging or changing the donor's equipment.
  if (options.source === 'buy') {
    const result = buyEquipment(state, id);
    if (!result.ok) return result;
  } else if (options.source === 'borrow') {
    const donor = state.roster.find(p => p.id === options.from);
    if (!donor || !donor.equipmentIds.includes(id)) return { ok: false, error: '该队友未穿戴此装备' };
    donor.equipmentIds = donor.equipmentIds.filter(item => item !== id);
  } else if (availableCount(state, id) < 1) {
    return { ok: false, error: '仓库无闲置装备，请购买或借调' };
  }
  target.equipmentIds = next;
  return { ok: true, summary: target.name + ' 已装备【' + eq.name + '】' };
}

// Optimise the additive equipment score independently in each slot. Give
// position-relevant stats and unique on-field skills priority over raw price.
export function autoEquip(state: GameState, player: Player): GearChange {
  if (!state.roster.includes(player)) return { ok: false, error: '球员已离队' };
  const score = (e: EquipmentDef) => {
    const pitch = player.position === 'P' || player.isTwoWay;
    const bat = player.position !== 'P' || player.isTwoWay;
    const weights: Partial<PlayerStats> = {
      velocity: pitch ? 3 : 0.2, breaking: pitch ? 2 : 0.2, control: pitch ? 2 : 0.2,
      power: bat ? 2 : 1, contact: bat ? 2 : 1,
    };
    const stars = state.equipmentStars?.[e.id] ?? 1;
    const value = Object.entries(e.statBonus).reduce((v, [k, n]) =>
      v + Math.round(n * equipmentMultiplier(stars)) * (weights[k as keyof PlayerStats] ?? 1), 0);
    return value + (stars === 5 ? 10 : 0) + (e.legendarySkill ? 40 : 0);
  };
  const pool = EQUIPMENTS.filter(e => player.equipmentIds.includes(e.id) || availableCount(state, e.id) > 0)
    .sort((a, b) => score(b) - score(a));
  player.equipmentIds = ['bat', 'glove', 'cleats', 'charm'].flatMap(slot =>
    pool.filter(e => e.slot === slot).slice(0, slot === 'charm' ? 5 : 1).map(e => e.id));
  return { ok: true, summary: player.name + ' 已按守位配装 ' + player.equipmentIds.length + '/8，无额外花费' };
}

export function equipmentMultiplier(stars: number) {
  return stars <= 0 ? 0 : 1 + (Math.min(5, stars) - 1) * 0.25;
}
