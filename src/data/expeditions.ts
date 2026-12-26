import type { HeroineId } from '../engine/types';

export const EXPEDITIONS = [
  { id: 'dianshan_wetland', name: '淀山湖湿地步道', icon: '🪷', tier: 1, cost: 200, reputation: 0,
    landscape: '🌾　🪷　🌿　🦆', loot: '训练点、锻造石、N / R 装备',
    common: ['wood_practice_bat', 'canvas_glove', 'rubber_train_shoes'], rare: ['bamboo_bat', 'pro_glove'],
    treasure: 'bamboo_bat', bonus: '声望 +10', rep: 10 },
  { id: 'sheshan_bamboo', name: '佘山竹海古道', icon: '🎋', tier: 2, cost: 380, reputation: 20,
    landscape: '🎋　🌳　🎋　🍃', loot: '巧打、守备、锻造石、R 装备',
    common: ['light_cleats', 'shin_leg_guard'], rare: ['maple_balance_bat', 'polarized_visor'],
    treasure: 'maple_balance_bat', bonus: '锻造石 +3', rep: 0 },
  { id: 'chongming_coast', name: '崇明东滩海风营地', icon: '⛺', tier: 3, cost: 580, reputation: 45,
    landscape: '🌊　⛵　⛺　🌾', loot: '资金、体能与投球点、SR 装备',
    common: ['cushion_stamina_shoes', 'pro_glove'], rare: ['carbon_sprint_cleats', 'infield_quick_glove'],
    treasure: 'carbon_sprint_cleats', bonus: '声望 +18', rep: 18 },
  { id: 'huangshan_peaks', name: '黄山云海险峰', icon: '⛰️', tier: 4, cost: 850, reputation: 75,
    landscape: '☁️　⛰️　🌲　🏔️', loot: '全队经验、锻造石、SR 装备',
    common: ['carbon_swift_bat', 'titanium_neck_loop'], rare: ['titanium_bat', 'ace_glove'],
    treasure: 'ace_glove', bonus: '全员自由成长点 +2', rep: 0 },
  { id: 'zhoushan_island', name: '舟山碧海无人岛', icon: '🏝️', tier: 5, cost: 1200, reputation: 110,
    landscape: '🌴　🏝️　🐚　🌊', loot: '高额声望、锻造石、SSR 装备',
    common: ['redclay_metal_cleats', 'pro_batting_helmet'], rare: ['sonic_wing_cleats', 'legend_gold_glove'],
    treasure: 'sonic_wing_cleats', bonus: '声望 +28', rep: 28 },
  { id: 'changbai_tianchi', name: '长白山天池雪域', icon: '🏔️', tier: 6, cost: 1600, reputation: 145,
    landscape: '❄️　🏔️　🌲　☃️', loot: '全队成长、赞助口碑、高概率 SSR',
    common: ['ace_metronome_band', 'slugger_elbow_guard'], rare: ['national_champion_pin', 'legend_rosewood_bat', 'legend_gold_glove'],
    treasure: 'legend_rosewood_bat', bonus: '声望 +40', rep: 40 },
] as const;

export type ExpeditionArea = typeof EXPEDITIONS[number];

export const LEADER_PERKS: Record<HeroineId, string> = {
  xiaoxia: '温泉回血 +25%，耗尽体力也能带回 75% 战利品',
  zhiqiu: '地形体力消耗 −25%，走完全程额外增加 8% 探索度',
  shuyao: '沿途资金与赞助商满意度 +45%',
  wen_zhixia: '领队声望随羁绊 +20%～50%，走完全程或首次制霸登上探险特刊',
  lu_zhaoning: '更容易从宝箱里发现稀有装备与锻造石',
};

export const ROUTE = [
  { percent: 10, kind: 'chest', name: '🎁 隐藏宝箱' },
  { percent: 25, kind: 'obstacle', name: '🪨 崎岖山路' },
  { percent: 40, kind: 'match', name: '⚾ 街头野球挑战' },
  { percent: 50, kind: 'rest', name: '♨️ 营地温泉' },
  { percent: 65, kind: 'obstacle', name: '⛰️ 翻越山脊' },
  { percent: 80, kind: 'chest', name: '🗝️ 密室入口' },
  { percent: 90, kind: 'obstacle', name: '🧗 绝壁攀登' },
  { percent: 100, kind: 'finish', name: '👑 终点大宝箱' },
] as const;
