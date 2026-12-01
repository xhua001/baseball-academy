import { BreakthroughQuestDef } from '../engine/types';

export const BREAKTHROUGH_QUESTS: BreakthroughQuestDef[] = [
  // Pitcher 3-tier breakthrough quests
  {
    id: 'bt_p_1',
    tier: 1,
    role: 'pitcher',
    title: '火球雏形',
    description: '球速达到 140 km/h',
    target: 140,
    rewardText: '自由成长点 +4，EXP +120',
  },
  {
    id: 'bt_p_2',
    tier: 2,
    role: 'pitcher',
    title: '百战登板',
    description: '累计出战 3 场比赛（练习赛/大赛均可）',
    target: 3,
    rewardText: '全核心属性 +2，免费习得/升星特技【铁腕】',
  },
  {
    id: 'bt_p_3',
    tier: 3,
    role: 'pitcher',
    title: '魔球宗师',
    description: '拥有任意变化球升至 Lv.3 以上',
    target: 3,
    rewardText: '永久属性上限 +5，自由成长点 +6',
  },

  // Fielder 3-tier breakthrough quests
  {
    id: 'bt_f_1',
    tier: 1,
    role: 'fielder',
    title: '核心主力',
    description: '力量或巧打任意一项达到 70',
    target: 70,
    rewardText: '自由成长点 +4，EXP +120',
  },
  {
    id: 'bt_f_2',
    tier: 2,
    role: 'fielder',
    title: '沙场历练',
    description: '累计出战 3 场比赛（练习赛/大赛均可）',
    target: 3,
    rewardText: '全核心属性 +2，免费习得/升星特技【关键先生】',
  },
  {
    id: 'bt_f_3',
    tier: 3,
    role: 'fielder',
    title: '文武双全',
    description: '学力达到 75 且累计出战 5 场比赛',
    target: 5,
    rewardText: '永久属性上限 +5，自由成长点 +6',
  },
];

export const BREAKTHROUGH_MAP: Record<string, BreakthroughQuestDef> =
  Object.fromEntries(BREAKTHROUGH_QUESTS.map((q) => [q.id, q]));

export interface CampLootItem {
  id: string;
  kind: 'points' | 'funds' | 'forge' | 'consumable' | 'equipment' | 'trait' | 'exp';
  label: string;
  icon: string;
  rarity: 'common' | 'rare' | 'legendary';
  amount?: number;
  refId?: string;
}

export type CampCellZone = 'safe' | 'mid' | 'danger';
export type CampCellKind = 'start' | 'extract' | 'loot' | 'boss' | 'empty';

export interface CampGridCell {
  gx: number;
  gy: number;
  zone: CampCellZone;
  kind: CampCellKind;
  revealed: boolean;
  cleared: boolean;
  label: string;
  icon: string;
  bossName?: string;
  bossPower?: number;
  loot?: CampLootItem;
}

export interface ExtractionCampSession {
  key: string; // e.g. 'Y1_winter' | 'Y1_summer'
  season: 'winter' | 'summer';
  title: string;
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  ap: number;
  maxAp: number;
  safePocketSlots: number;
  bag: CampLootItem[];
  cells: CampGridCell[];
  pendingBossCell: { gx: number; gy: number } | null;
  status: 'exploring' | 'extracted' | 'collapsed';
  logs: string[];
}
