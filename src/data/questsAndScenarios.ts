import type { ChallengeModifierId, GameState, ScenarioId } from '../engine/types';

export const SCENARIOS: { id: ScenarioId; name: string; detail: string; multiplier: number }[] = [
  { id: 'standard', name: '标准青春物语', detail: '¥1,600 · 标准阵容，体验完整的高中三年。', multiplier: 1 },
  { id: 'club_revival', name: '废部逆袭', detail: '¥400 · 10 人。高一 8 月末声望达 35 或打进全国八强。', multiplier: 1.35 },
  { id: 'romance_harem', name: '青春修罗场', detail: '¥1,200 · 五人羁绊 Lv.1，每月多一次约会，季度触发修罗场。', multiplier: 1 },
  { id: 'trick_pitch', name: '魔球奇袭', detail: '滑球、指叉 Lv.2，战术 +40。强振威力 −20%，短打、盗垒、变化球三振与双杀 +35%。', multiplier: 1.25 },
  { id: 'dynasty_target', name: '名门卫冕', detail: '¥2,400 · 声望 45，二阶守备场与打击笼。对手战力 +8，首轮遇强豪。', multiplier: 1.3 },
];

export const CHALLENGE_MODIFIERS: { id: ChallengeModifierId; name: string; detail: string; bonus: number }[] = [
  { id: 'mod_tight_budget', name: '铁血预算', detail: '比赛与赞助收入 −25%', bonus: 15 },
  { id: 'mod_no_ssr_shop', name: '平民铁军', detail: '商店禁购 SSR 装备', bonus: 20 },
  { id: 'mod_rival_buff', name: '宿敌觉醒', detail: '对手战力 +6，宿敌球速 +4', bonus: 20 },
  { id: 'mod_strict_exam', name: '魔鬼考纲', detail: '考试及格线升至 68', bonus: 15 },
  { id: 'mod_heavy_fatigue', name: '极限体能', detail: '训练和比赛疲劳 +25%', bonus: 15 },
  { id: 'mod_clutch_hard', name: '一球定生死', detail: '决胜速度 +20%，完美加成翻倍', bonus: 20 },
];

export interface QuestReward { funds?: number; stones?: number; rep?: number; tactics?: number; points?: number; rest?: number }
interface Quest {
  id: string;
  title: string;
  goal: string;
  reward: QuestReward;
  evaluate: (state: GameState) => boolean;
}
export const ONBOARDING_QUESTS: Quest[] = [
  { id: 'build', title: '迈出建校第一步', goal: '新建设施或激活相性', reward: { funds: 350, tactics: 10 },
    evaluate: s => s.facilities.some(f => !f.uid.startsWith('fac_start_')) || s.activeCombos.length > 0 || s.quests.milestones.includes('built') },
  { id: 'equip', title: '武装王牌主力', goal: '一人穿戴两件装备', reward: { funds: 300, stones: 1 },
    evaluate: s => s.roster.some(p => p.equipmentIds.length >= 2) },
  { id: 'match', title: '青春第一战', goal: '打完练习赛或大赛', reward: { funds: 400, points: 8 },
    evaluate: s => s.quests.milestones.includes('match') || s.completedPeriodsThisMonth.length > 0 ||
      s.scheduledMatches.some(m => m.status === 'completed') || s.defeatedPracticeRivalIds.length > 0 || !!s.hasAdvancedKoshien },
  { id: 'explore', title: '初次野外探险', goal: '完成一次野外探险', reward: { stones: 2, rep: 5 },
    evaluate: s => s.quests.milestones.includes('explore') || Object.values(s.expeditionProgress ?? {}).some(v => v > 0) },
  { id: 'date', title: '申城心动之约', goal: '约会或送礼一次', reward: { funds: 300, rest: 10 },
    evaluate: s => s.quests.milestones.includes('date') || s.freeDateState.history.length > 0 ||
      Object.values(s.romance).some(r => r.datesCount > 0 || r.giftedIds.length > 0) },
  { id: 'study', title: '备战期中大考', goal: '一人学力 65 或期中全员及格', reward: { tactics: 15, rep: 6 },
    evaluate: s => s.roster.some(p => p.stats.study >= 65) || s.quests.milestones.includes('midterm') },
  { id: 'national', title: '冲击全国赛场', goal: '全国赛进次轮或完封获胜', reward: { stones: 3, funds: 800, rep: 10 },
    evaluate: s => !!s.hasAdvancedKoshien || (s.activeBracket?.currentRound ?? 0) >= 2 || s.quests.milestones.includes('shutout') },
];

type Trackers = GameState['quests']['monthlyTrackers'];
interface Commission {
  id: string;
  title: string;
  target: number;
  progress: (t: Trackers, s: GameState) => number;
  reward: QuestReward;
}
const stone = { funds: 200, stones: 1 };
const points = { funds: 250, points: 5 };
export const MONTHLY_COMMISSION_TEMPLATES: Commission[] = [
  { id: 'rally', title: '3 安打或 1 全垒打', target: 3, progress: t => Math.max(t.hits, t.hrs * 3), reward: stone },
  { id: 'contact', title: '累计安打', target: 5, progress: t => t.hits, reward: points },
  { id: 'slugger', title: '击出全垒打', target: 1, progress: t => t.hrs, reward: stone },
  { id: 'win', title: '赢得比赛', target: 1, progress: t => t.matchesWon + t.challengeWins, reward: points },
  { id: 'travel', title: '完成野外探险', target: 1, progress: t => t.expeditions, reward: stone },
  { id: 'weekend', title: '约会或送礼', target: 1, progress: t => t.dates, reward: points },
  { id: 'heart', title: '累计心动', target: 10, progress: t => t.heartbeatGain, reward: stone },
  { id: 'forge', title: '装备升星', target: 1, progress: t => t.gearForged, reward: points },
  { id: 'duel', title: '赢跨校挑战或练习赛', target: 1, progress: (t,s) => t.challengeWins + Number(s.quests.milestones.includes('practiceWin')), reward: stone },
  { id: 'rest', title: '月末全队疲劳低于 55', target: 1, progress: (_,s) => Number(s.dayProgress >= 80 && s.roster.every(p => p.fatigue < 55)), reward: points },
  { id: 'build', title: '新建设施', target: 1, progress: (_,s) => Number(s.quests.milestones.includes('monthlyBuild')), reward: stone },
  { id: 'combo', title: '维持校园相性', target: 2, progress: (_,s) => s.activeCombos.length, reward: points },
  { id: 'team', title: '双装备球员', target: 2, progress: (_,s) => s.roster.filter(p => p.equipmentIds.length >= 2).length, reward: points },
  { id: 'study', title: '学力 65 的球员', target: 3, progress: (_,s) => s.roster.filter(p => p.stats.study >= 65).length, reward: stone },
  { id: 'victories', title: '本月赢两场', target: 2, progress: t => t.matchesWon + t.challengeWins, reward: stone },
  { id: 'big_rally', title: '累计安打', target: 9, progress: t => t.hits, reward: stone },
  { id: 'field_trip', title: '探险并约会', target: 2, progress: t => Number(t.dates > 0) + Number(t.expeditions > 0), reward: stone },
  { id: 'cheer', title: '约会并赢球', target: 2, progress: t => Number(t.dates > 0) + Number(t.matchesWon + t.challengeWins > 0), reward: points },
];
