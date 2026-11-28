import { GameState, Player, PlayerStats, Rarity } from './types';
import { CONSUMABLE_MAP } from '../data/consumables';
import { TRAITS } from '../data/traits';

export const MAX_PLAYER_LEVEL = 30;

export function getExpToNextLevel(level: number): number {
  return 60 + Math.max(0, level - 1) * 35;
}

export function getGrowthPointsForRarity(rarity: Rarity): number {
  if (rarity === 'SSR') return 8;
  if (rarity === 'SR') return 5;
  return 3;
}

export function getStatCapsForPlayer(player: Player): { statCap: number; velCap: number } {
  const isSSR = player.rarity === 'SSR' || player.isEasterEggSSR;
  return {
    statCap: isSSR ? 110 : 99,
    velCap: player.isEasterEggSSR ? 168 : isSSR ? 165 : 160,
  };
}

export function grantPlayerExp(
  player: Player,
  amount: number
): { levelsGained: number; growthPointsGained: number } {
  if (amount <= 0 || player.level >= MAX_PLAYER_LEVEL) {
    return { levelsGained: 0, growthPointsGained: 0 };
  }
  if (typeof player.level !== 'number' || player.level < 1) player.level = 1;
  if (typeof player.exp !== 'number' || player.exp < 0) player.exp = 0;
  if (typeof player.growthPoints !== 'number' || player.growthPoints < 0) player.growthPoints = 0;

  player.exp += Math.round(amount);
  let levelsGained = 0;
  let growthPointsGained = 0;

  while (player.level < MAX_PLAYER_LEVEL) {
    const need = getExpToNextLevel(player.level);
    if (player.exp < need) break;
    player.exp -= need;
    player.level += 1;
    levelsGained += 1;
    const gp = getGrowthPointsForRarity(player.rarity);
    player.growthPoints += gp;
    growthPointsGained += gp;
  }

  if (player.level >= MAX_PLAYER_LEVEL) {
    player.exp = 0;
  }

  return { levelsGained, growthPointsGained };
}

export function allocateGrowthPoint(
  player: Player,
  statKey: keyof PlayerStats
): { ok: boolean; error?: string } {
  const cost = statKey === 'velocity' ? 2 : 1;
  if (player.growthPoints < cost) {
    return {
      ok: false,
      error: statKey === 'velocity' ? '提升球速需消耗 2 点成长点！' : '待分配成长点不足！',
    };
  }
  const { statCap, velCap } = getStatCapsForPlayer(player);
  const cap = statKey === 'velocity' ? velCap : statKey === 'study' ? 100 : statCap;
  if (player.stats[statKey] >= cap) {
    return { ok: false, error: '该属性已达到当前品质上限！' };
  }
  player.stats[statKey] = Math.min(cap, player.stats[statKey] + 1);
  player.growthPoints -= cost;
  return { ok: true };
}

export function autoAllocateGrowthPoints(player: Player): number {
  let spent = 0;
  let safety = 0;
  while (player.growthPoints > 0 && safety < 200) {
    safety++;
    let priority: (keyof PlayerStats)[];
    if (player.stats.study < 55) {
      priority = ['study', 'contact', 'defense', 'stamina'];
    } else if (player.isTwoWay) {
      priority = ['velocity', 'power', 'control', 'contact', 'breaking', 'stamina', 'speed', 'defense'];
    } else if (player.position === 'P') {
      priority = ['velocity', 'control', 'breaking', 'stamina', 'arm', 'defense'];
    } else if (player.position === 'C') {
      priority = ['defense', 'arm', 'contact', 'power', 'stamina', 'study'];
    } else if (player.position === '1B' || player.position === '3B') {
      priority = ['power', 'contact', 'defense', 'arm', 'stamina', 'speed'];
    } else if (player.position === '2B' || player.position === 'SS') {
      priority = ['defense', 'speed', 'contact', 'arm', 'stamina', 'power'];
    } else {
      // LF / CF / RF
      priority = ['power', 'contact', 'speed', 'arm', 'defense', 'stamina'];
    }

    let allocated = false;
    for (const key of priority) {
      const res = allocateGrowthPoint(player, key);
      if (res.ok) {
        spent += key === 'velocity' ? 2 : 1;
        allocated = true;
        break;
      }
    }
    if (!allocated) break;
  }
  return spent;
}

export function addConsumableToInventory(
  state: GameState,
  itemId: string,
  count = 1
): void {
  if (!state.inventoryConsumables) state.inventoryConsumables = {};
  state.inventoryConsumables[itemId] = (state.inventoryConsumables[itemId] ?? 0) + count;
}

export function buyConsumable(
  state: GameState,
  itemId: string
): { ok: boolean; error?: string } {
  const def = CONSUMABLE_MAP[itemId];
  if (!def) return { ok: false, error: '未找到该食饮道具' };
  if (state.funds < def.cost) {
    return { ok: false, error: `资金不足，需要 ¥${def.cost}` };
  }
  state.funds -= def.cost;
  addConsumableToInventory(state, itemId, 1);
  return { ok: true };
}

export function useConsumableOnPlayer(
  state: GameState,
  playerId: string,
  itemId: string
): { ok: boolean; error?: string; message?: string } {
  const def = CONSUMABLE_MAP[itemId];
  if (!def) return { ok: false, error: '未找到该食饮道具' };
  const player = state.roster.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: '未找到目标球员' };
  const owned = state.inventoryConsumables?.[itemId] ?? 0;
  if (owned <= 0) return { ok: false, error: '背包中该食饮数量不足' };

  // Validate rarity upgrade eligibility BEFORE consuming item
  if (def.upgradeRarityFrom && def.upgradeRarityTo) {
    if (player.rarity !== def.upgradeRarityFrom) {
      return {
        ok: false,
        error: `【${def.name}】仅限 ${def.upgradeRarityFrom} 品质球员使用（当前为 ${player.rarity}）！`,
      };
    }
  }

  // Consume 1 unit
  state.inventoryConsumables[itemId] = owned - 1;
  if (state.inventoryConsumables[itemId] <= 0) {
    delete state.inventoryConsumables[itemId];
  }

  const parts: string[] = [];

  // 1. Rarity Upgrade
  if (def.upgradeRarityFrom && def.upgradeRarityTo) {
    player.rarity = def.upgradeRarityTo;
    const bonus = def.upgradeRarityTo === 'SSR' ? 5 : 3;
    const { statCap, velCap } = getStatCapsForPlayer(player);
    player.stats.power = Math.min(statCap, player.stats.power + bonus);
    player.stats.contact = Math.min(statCap, player.stats.contact + bonus);
    player.stats.speed = Math.min(statCap, player.stats.speed + bonus);
    player.stats.defense = Math.min(statCap, player.stats.defense + bonus);
    player.stats.arm = Math.min(statCap, player.stats.arm + bonus);
    player.stats.control = Math.min(statCap, player.stats.control + bonus);
    player.stats.breaking = Math.min(statCap, player.stats.breaking + bonus);
    player.stats.stamina = Math.min(statCap, player.stats.stamina + bonus);
    if (player.position === 'P' || player.isTwoWay) {
      player.stats.velocity = Math.min(velCap, player.stats.velocity + 2);
    }
    parts.push(
      `品质晋升为 ${def.upgradeRarityTo}（升级成长点 +${getGrowthPointsForRarity(def.upgradeRarityTo)}/级，全核心属性 +${bonus}）`
    );
  }

  const { statCap, velCap } = getStatCapsForPlayer(player);

  // 2. Stat Boosts
  if (def.statBoost) {
    for (const [k, v] of Object.entries(def.statBoost)) {
      const key = k as keyof PlayerStats;
      if (typeof v === 'number') {
        const cap = key === 'velocity' ? velCap : key === 'study' ? 100 : statCap;
        player.stats[key] = Math.min(cap, player.stats[key] + v);
      }
    }
    parts.push('属性提升');
  }

  // 3. Fatigue Recovery
  if (def.fatigueDelta) {
    player.fatigue = Math.max(0, Math.min(100, player.fatigue + def.fatigueDelta));
    parts.push(`疲劳 ${def.fatigueDelta}%`);
  }

  // 4. Trait Grant (with automatic compensation if already owned)
  if (def.grantTraitId) {
    const trDef = TRAITS.find((t) => t.id === def.grantTraitId);
    if (!player.traits.includes(def.grantTraitId)) {
      player.traits.push(def.grantTraitId);
      parts.push(`习得特技【${trDef?.name ?? def.grantTraitId}】`);
    } else {
      let extraStatNote = '';
      if (def.statBoost) {
        const primaryKey = Object.keys(def.statBoost)[0] as keyof PlayerStats | undefined;
        if (primaryKey) {
          const cap = primaryKey === 'velocity' ? velCap : primaryKey === 'study' ? 100 : statCap;
          player.stats[primaryKey] = Math.min(cap, player.stats[primaryKey] + 1);
          extraStatNote = '额外主属性 +1、';
        }
      }
      const expRes = grantPlayerExp(player, 50);
      parts.push(
        `已掌握【${trDef?.name ?? def.grantTraitId}】，转化为${extraStatNote}+50 EXP${expRes.levelsGained > 0 ? `（升 ${expRes.levelsGained} 级！）` : ''}`
      );
    }
  }

  // 5. Direct EXP Gain
  if (def.expGain) {
    const expRes = grantPlayerExp(player, def.expGain);
    parts.push(
      `EXP +${def.expGain}${expRes.levelsGained > 0 ? `（升至 Lv.${player.level}，获 +${expRes.growthPointsGained} 成长点！）` : ''}`
    );
  }

  const msg = `${def.icon} ${player.name} 使用了【${def.name}】：${parts.join('，')}！`;
  state.newsTicker.unshift(msg);
  if (state.newsTicker.length > 12) state.newsTicker.length = 12;
  return { ok: true, message: msg };
}
