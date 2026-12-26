export type AchievementCategory = 'match' | 'roster' | 'campus' | 'romance' | 'dynasty';

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  icon: string;
  title: string;
  description: string;
  points: number;
  rewardFunds: number;
  rewardForge: number;
  rewardRep: number;
}

export interface LimitedUniformRule {
  uniformId: string;
  requiredAchievements: number;
  altU18Champion?: boolean;
  label: string;
}

export const LIMITED_UNIFORM_RULES: LimitedUniformRule[] = [
  { uniformId: 'golden_dynasty', requiredAchievements: 6, label: '解锁 6 项成就' },
  { uniformId: 'sakura_night', requiredAchievements: 12, label: '解锁 12 项成就' },
  { uniformId: 'cyber_neon', requiredAchievements: 18, label: '解锁 18 项成就' },
  { uniformId: 'china_red', requiredAchievements: 24, altU18Champion: true, label: '解锁 24 项成就或夺得 U18 冠军' },
];

export const ACHIEVEMENT_CATEGORIES: Record<AchievementCategory, string> = {
  match: '赛场制霸',
  roster: '球星养成',
  campus: '校园探险',
  romance: '青春羁绊',
  dynasty: '王朝挑战',
};

export const ACHIEVEMENTS: AchievementDef[] = [
  // 1. 赛场制霸 (7)
  { id: 'ach_first_win', category: 'match', icon: '⚾', title: '青春首胜', description: '在正式比赛或练习赛中取得首场胜利。', points: 10, rewardFunds: 300, rewardForge: 1, rewardRep: 3 },
  { id: 'ach_shutout', category: 'match', icon: '🧊', title: '完封铁壁', description: '在任意一场比赛中以零失分击败对手。', points: 20, rewardFunds: 500, rewardForge: 2, rewardRep: 5 },
  { id: 'ach_blowout_10', category: 'match', icon: '💥', title: '十分血洗', description: '在任意一场比赛中净胜对手 10 分以上。', points: 20, rewardFunds: 600, rewardForge: 2, rewardRep: 6 },
  { id: 'ach_first_title', category: 'match', icon: '🏆', title: '全国冠军初体验', description: '夺得任意一座 32 强全国大赛总冠军。', points: 30, rewardFunds: 1000, rewardForge: 3, rewardRep: 10 },
  { id: 'ach_four_titles', category: 'match', icon: '👑', title: '四季大满贯', description: '单周目累计夺得 4 座以上全国大赛冠军。', points: 50, rewardFunds: 2000, rewardForge: 5, rewardRep: 18 },
  { id: 'ach_u18_champ', category: 'match', icon: '🌍', title: '世界之巅 U18', description: '率领中国梦之队夺得 U18 世界中学生大赛冠军。', points: 50, rewardFunds: 2500, rewardForge: 5, rewardRep: 20 },
  { id: 'ach_pro_clear_all', category: 'match', icon: '💎', title: '职业殿堂制霸', description: '通关全部 4 关职业与世界传奇联队终局挑战。', points: 50, rewardFunds: 3000, rewardForge: 8, rewardRep: 25 },

  // 2. 球星养成 (6)
  { id: 'ach_ace_90', category: 'roster', icon: '🌟', title: '怪物王牌诞生', description: '培养出任意一位综合评价达到 90 以上的球星。', points: 20, rewardFunds: 600, rewardForge: 2, rewardRep: 6 },
  { id: 'ach_signature_move', category: 'roster', icon: '⚡', title: '独门魔球/绝技', description: '在绝技实验室为王牌自创至少 1 项招牌绝技。', points: 15, rewardFunds: 400, rewardForge: 2, rewardRep: 4 },
  { id: 'ach_mlb_grand_slam', category: 'roster', icon: '🎖️', title: '传奇满贯状元', description: '单名球员集齐 MLB 年度 MVP + 赛扬/银棒 + 金手套。', points: 50, rewardFunds: 2000, rewardForge: 5, rewardRep: 15 },
  { id: 'ach_gear_5star', category: 'roster', icon: '🔨', title: '神匠锻造 ★5', description: '将任意一件装备锻造强化至 ★5 满星品质。', points: 25, rewardFunds: 800, rewardForge: 3, rewardRep: 6 },
  { id: 'ach_five_heirlooms_worn', category: 'roster', icon: '✨', title: '五重传奇神装', description: '单名球员在 5 个护具饰品槽同时佩戴 5 件女主传家宝。', points: 50, rewardFunds: 2500, rewardForge: 6, rewardRep: 20 },
  { id: 'ach_alumni_10', category: 'roster', icon: '🎓', title: '桃李满天下', description: '在百年王朝校友名册中累计送出 10 位毕业生。', points: 30, rewardFunds: 1200, rewardForge: 3, rewardRep: 10 },

  // 3. 校园与探险 (6)
  { id: 'ach_combos_5', category: 'campus', icon: '🏫', title: '黄金校园布局', description: '累计发现至少 5 个校园设施相性组合。', points: 15, rewardFunds: 400, rewardForge: 1, rewardRep: 5 },
  { id: 'ach_combos_12', category: 'campus', icon: '🌆', title: '开罗规划大师', description: '累计发现至少 12 个校园设施相性组合。', points: 30, rewardFunds: 1200, rewardForge: 3, rewardRep: 12 },
  { id: 'ach_stadium_tier3', category: 'campus', icon: '🏟️', title: '职业级梦幻球场', description: '校园球场视觉进化至 3 阶职业草坪与 LED 计分屏。', points: 25, rewardFunds: 900, rewardForge: 2, rewardRep: 10 },
  { id: 'ach_expedition_1', category: 'campus', icon: '🧭', title: '野外探险先锋', description: '将任意 1 个野外探险区域探索度刷满 100% 制霸。', points: 20, rewardFunds: 500, rewardForge: 2, rewardRep: 6 },
  { id: 'ach_expedition_all', category: 'campus', icon: '🗺️', title: '六大秘境全制霸', description: '将全部 6 个野外探险区域探索度均达到 100%。', points: 50, rewardFunds: 2400, rewardForge: 6, rewardRep: 20 },
  { id: 'ach_talent_branch', category: 'campus', icon: '🧠', title: '一代宗师流派', description: '将主教练 4 大流派中任意一条天赋树全部 4 阶点满。', points: 30, rewardFunds: 1000, rewardForge: 3, rewardRep: 10 },

  // 4. 青春与羁绊 (6)
  { id: 'ach_first_date', category: 'romance', icon: '☕', title: '申城初约', description: '与任意一位女主完成首次周末自由约会。', points: 10, rewardFunds: 300, rewardForge: 1, rewardRep: 3 },
  { id: 'ach_true_love', category: 'romance', icon: '💖', title: '盛夏真爱告白', description: '与任意一位女主达成第 5 幕真爱告白结局。', points: 30, rewardFunds: 1000, rewardForge: 3, rewardRep: 10 },
  { id: 'ach_new_heroine_love', category: 'romance', icon: '📷', title: '星光与绯红', description: '与温知夏或陆昭宁达成第 5 幕个人毕业结局。', points: 35, rewardFunds: 1200, rewardForge: 3, rewardRep: 12 },
  { id: 'ach_heirlooms_3', category: 'romance', icon: '🎀', title: '三份青春信物', description: '跨周目累计收集至少 3 件女主毕业传家宝。', points: 30, rewardFunds: 1200, rewardForge: 4, rewardRep: 10 },
  { id: 'ach_heirlooms_5', category: 'romance', icon: '💍', title: '五女主全传家宝', description: '跨周目集齐全部 5 位女主的毕业传奇传家宝。', points: 50, rewardFunds: 2800, rewardForge: 6, rewardRep: 22 },
  { id: 'ach_allstars_cg', category: 'romance', icon: '📸', title: '永不散场的盛夏', description: '解锁五女主捧杯隐藏团圆 CG《盛夏全员合照》。', points: 50, rewardFunds: 2000, rewardForge: 5, rewardRep: 18 },

  // 5. 王朝与挑战 (5)
  { id: 'ach_dynasty_y4', category: 'dynasty', icon: '🏛️', title: '百年王朝启幕', description: '高三毕业后开启百年名校王朝模式（进入第 4 学年）。', points: 25, rewardFunds: 800, rewardForge: 2, rewardRep: 8 },
  { id: 'ach_dynasty_y10', category: 'dynasty', icon: '🐉', title: '十年豪门底蕴', description: '在百年王朝模式中经营至第 10 学年或更久。', points: 50, rewardFunds: 2500, rewardForge: 6, rewardRep: 20 },
  { id: 'ach_alumni_mentor', category: 'dynasty', icon: '🔥', title: '薪火相传', description: '邀请传奇校友客座教练完成首次绝技传承特训。', points: 25, rewardFunds: 700, rewardForge: 2, rewardRep: 8 },
  { id: 'ach_async_win_1', category: 'dynasty', icon: '🌐', title: '跨校切磋首胜', description: '使用「球队挑战码」击败 1 支好友或预设传奇球队。', points: 20, rewardFunds: 600, rewardForge: 2, rewardRep: 6 },
  { id: 'ach_async_win_5', category: 'dynasty', icon: '⚔️', title: '挑战码常胜军', description: '累计击败 5 支「球队挑战码」跨校传奇对手。', points: 40, rewardFunds: 1800, rewardForge: 5, rewardRep: 15 },
];

export const ACHIEVEMENT_MAP: Record<string, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS.map((a) => [a.id, a])
);
