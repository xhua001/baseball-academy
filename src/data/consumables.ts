import { ConsumableDef, MatchTournamentType, RivalSchoolDef } from '../engine/types';

export const CONSUMABLES: ConsumableDef[] = [
  // === A. 基础食饮 (6) ===
  {
    id: 'food_onigiri',
    name: '能量饭团',
    icon: '🍙',
    category: 'basic',
    cost: 120,
    description: '力量 +2，并缓解疲劳 -10%。',
    statBoost: { power: 2 },
    fatigueDelta: -10,
  },
  {
    id: 'food_sandwich',
    name: '巧打三明治',
    icon: '🥪',
    category: 'basic',
    cost: 120,
    description: '巧打 +2，学力 +2，提升安打与选球稳定性。',
    statBoost: { contact: 2, study: 2 },
  },
  {
    id: 'drink_electrolyte',
    name: '极速电解质饮',
    icon: '🥤',
    category: 'basic',
    cost: 140,
    description: '跑垒 +2，体力 +3，缓解疲劳 -15%。',
    statBoost: { speed: 2, stamina: 3 },
    fatigueDelta: -15,
  },
  {
    id: 'drink_milk',
    name: '高钙强肩牛奶',
    icon: '🥛',
    category: 'basic',
    cost: 130,
    description: '守备 +2，肩力 +2，强化内野传杀与外野长传。',
    statBoost: { defense: 2, arm: 2 },
  },
  {
    id: 'drink_fastball',
    name: '冰镇速球运动饮',
    icon: '🧊',
    category: 'basic',
    cost: 160,
    description: '控球 +2，变化 +2，球速 +1 km/h。',
    statBoost: { control: 2, breaking: 2, velocity: 1 },
  },
  {
    id: 'food_exp_ramen',
    name: '特制成长拉面',
    icon: '🍜',
    category: 'basic',
    cost: 180,
    description: '角色直接获得 +120 EXP，快速升级赢取自由成长点！',
    expGain: 120,
  },

  // === B. 秘制技能特饮 (6) ===
  {
    id: 'skill_steak_bento',
    name: '重炮牛排便当',
    icon: '🥩',
    category: 'skill',
    cost: 680,
    description: '必定习得特技【重炮手】且力量 +2（已掌握则改为力量+3 +50 EXP）。',
    statBoost: { power: 2 },
    grantTraitId: 'power_hitter',
  },
  {
    id: 'skill_flash_drink',
    name: '电光功能特饮',
    icon: '⚡',
    category: 'skill',
    cost: 520,
    description: '必定习得特技【盗垒电光】且跑垒 +2（已掌握则改为跑垒+3 +50 EXP）。',
    statBoost: { speed: 2 },
    grantTraitId: 'speedster',
  },
  {
    id: 'skill_iron_tea',
    name: '铁腕秘制浓茶',
    icon: '🍵',
    category: 'skill',
    cost: 680,
    description: '必定习得特技【铁腕】且体力 +3（已掌握则改为体力+3 +50 EXP）。',
    statBoost: { stamina: 3 },
    grantTraitId: 'iron_arm',
  },
  {
    id: 'skill_doctork_elixir',
    name: '三振博士能量瓶',
    icon: '🧪',
    category: 'skill',
    cost: 780,
    description: '必定习得特技【夺三振博士】且控球 +2（已掌握则改为控球+3 +50 EXP）。',
    statBoost: { control: 2 },
    grantTraitId: 'doctor_k',
  },
  {
    id: 'skill_glove_salad',
    name: '金手套营养沙拉',
    icon: '🥗',
    category: 'skill',
    cost: 580,
    description: '必定习得特技【金手套】且守备 +2（已掌握则改为守备+3 +50 EXP）。',
    statBoost: { defense: 2 },
    grantTraitId: 'gold_glove',
  },
  {
    id: 'skill_scholar_coffee',
    name: '状元提神黑咖啡',
    icon: '☕',
    category: 'skill',
    cost: 450,
    description: '必定习得特技【文武双全】且学力 +6（已掌握则改为学力+6 +50 EXP）。',
    statBoost: { study: 6 },
    grantTraitId: 'honor_student',
  },

  // === C. 传说品质觉醒料理 (2) ===
  {
    id: 'rarity_sr_feast',
    name: '黄金晋升特餐',
    icon: '🍱',
    category: 'rarity',
    cost: 1200,
    description: '仅限 R 品质球员：永久晋升为 SR（升级成长点 +5/级，全核心属性 +3）！',
    upgradeRarityFrom: 'R',
    upgradeRarityTo: 'SR',
  },
  {
    id: 'rarity_ssr_banquet',
    name: '全国冠军庆功圣宴',
    icon: '👑',
    category: 'rarity',
    cost: 2600,
    description: '仅限 SR 品质球员：永久觉醒为 SSR（升级成长点 +8/级，全核心属性 +5，解锁 110 上限）！',
    upgradeRarityFrom: 'SR',
    upgradeRarityTo: 'SSR',
  },
];

export const CONSUMABLE_MAP: Record<string, ConsumableDef> = Object.fromEntries(
  CONSUMABLES.map((c) => [c.id, c])
);

const BASIC_IDS = CONSUMABLES.filter((c) => c.category === 'basic').map((c) => c.id);
const SKILL_IDS = CONSUMABLES.filter((c) => c.category === 'skill').map((c) => c.id);

export function rollPostMatchConsumables(
  rival: RivalSchoolDef,
  tournament: MatchTournamentType,
  playerWon: boolean
): string[] {
  if (!playerWon) return [];
  const drops: string[] = [];

  // Always drop 1 basic food/drink on win
  const basicId = BASIC_IDS[Math.floor(Math.random() * BASIC_IDS.length)];
  drops.push(basicId);

  // Mid-high tier wins have 45% chance to drop a skill drink
  if ((rival.teamRating >= 60 || tournament !== 'practice') && Math.random() < 0.45) {
    const skillId = SKILL_IDS[Math.floor(Math.random() * SKILL_IDS.length)];
    drops.push(skillId);
  }

  // Top tier / tournament wins have 28% chance to drop a rarity awakening feast
  if (rival.teamRating >= 78 && Math.random() < 0.28) {
    drops.push(rival.teamRating >= 85 ? 'rarity_ssr_banquet' : 'rarity_sr_feast');
  }

  return drops;
}
