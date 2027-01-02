import type { EquipmentSetId, Player, PlayerStats } from '../engine/types';

// Some accessories and shoes are shared. Membership is per unique worn model.
export const EQUIPMENT_SETS = {
  swift_steal: {
    name: '⚡ 疾风盗垒', two: '跑垒 +8 · 盗垒 +15%', four: '内野安打 +12% · 跑垒免疲劳',
    items: ['bamboo_bat', 'carbon_swift_bat', 'light_cleats', 'carbon_sprint_cleats', 'sonic_wing_cleats',
      'batting_grip_gloves', 'sweat_wristband'],
  },
  power_bomber: {
    name: '💥 重炮轰炸', two: '力量 +10 · 长打 +8%', four: '全垒打 +8% · 强振惩罚减半',
    items: ['titanium_bat', 'legend_rosewood_bat', 'slugger_elbow_guard', 'pro_batting_helmet', 'shin_leg_guard'],
  },
  ace_iron: {
    name: '🧊 王牌铁腕', two: '控球 +10 · 变化球 +10%', four: '投球消耗 −15% · 两好球三振 +10%',
    items: ['ace_glove', 'legend_gold_glove', 'ace_metronome_band', 'cushion_stamina_shoes', 'titanium_neck_loop'],
  },
  gold_defense: {
    name: '🧤 铁壁守备', two: '守备 +10 · 肩力 +8', four: '双杀与飞扑 +14% · 零失误',
    items: ['canvas_glove', 'pro_glove', 'infield_quick_glove', 'outfield_deep_glove',
      'redclay_metal_cleats', 'polarized_visor', 'shin_leg_guard'],
  },
  scholar_all: {
    name: '📚 状元文武', two: '学力 +12 · 巧打 +8', four: '免挂科 · 赛后经验 +25%',
    items: ['wood_practice_bat', 'maple_balance_bat', 'victory_charm', 'sweat_wristband',
      'national_champion_pin', 'rubber_train_shoes', 'cushion_stamina_shoes'],
  },
  youth_quintet: {
    name: '🌟 青春五重奏', two: '全属性 +6 · 初始士气 +10', four: '传家宝技能 +20%',
    items: ['heirloom_xiaoxia', 'heirloom_zhiqiu', 'heirloom_yuzhi', 'heirloom_zhixia', 'heirloom_zhaoning'],
  },
} satisfies Record<EquipmentSetId, { name: string; two: string; four: string; items: string[] }>;

export const itemSets = new Map<string, EquipmentSetId[]>();
for (const id of Object.keys(EQUIPMENT_SETS) as EquipmentSetId[]) {
  for (const item of EQUIPMENT_SETS[id].items) itemSets.set(item, [...(itemSets.get(item) ?? []), id]);
}

export function getActiveEquipmentSets(player: Pick<Player, 'equipmentIds'>) {
  const counts = new Map<EquipmentSetId, number>();
  for (const item of new Set(player.equipmentIds)) {
    for (const id of itemSets.get(item) ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const active = [...counts].filter(([, count]) => count >= 2).map(([id, count]) => ({ id, count }));
  const has = (id: EquipmentSetId, min = 2) => (counts.get(id) ?? 0) >= min;
  const statBonus: Partial<PlayerStats> = has('youth_quintet') ? {
    power: 6, contact: 6, speed: 6, defense: 6, arm: 6, velocity: 6, control: 6, breaking: 6, stamina: 6, study: 6,
  } : {};
  const add = (key: keyof PlayerStats, n: number) => { statBonus[key] = (statBonus[key] ?? 0) + n; };
  if (has('swift_steal')) add('speed', 8);
  if (has('power_bomber')) add('power', 10);
  if (has('ace_iron')) add('control', 10);
  if (has('gold_defense')) { add('defense', 10); add('arm', 8); }
  if (has('scholar_all')) { add('study', 12); add('contact', 8); }
  return {
    active, statBonus,
    stealBonus: has('swift_steal') ? .15 : 0,
    infieldHitBonus: has('swift_steal', 4) ? .12 : 0,
    runningFatigueFree: has('swift_steal', 4),
    sluggingBonus: has('power_bomber') ? .08 : 0,
    powerHrBonus: has('power_bomber', 4) ? .08 : 0,
    breakingBonus: has('ace_iron') ? .10 : 0,
    pitchStaminaSave: has('ace_iron', 4) ? .15 : 0,
    twoStrikeKBonus: has('ace_iron', 4) ? .10 : 0,
    defenseDpBonus: has('gold_defense', 4) ? .14 : 0,
    examImmunity: has('scholar_all', 4),
    expBonusPct: has('scholar_all', 4) ? .25 : 0,
    initialSpirit: has('youth_quintet') ? 10 : 0,
    heirloomAmplifyPct: has('youth_quintet', 4) ? .20 : 0,
  };
}
