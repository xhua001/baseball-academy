import type { ProChallengeStageId, RivalSchoolDef } from '../engine/types';

export interface ProWorldTeam extends RivalSchoolDef {
  id: ProChallengeStageId;
  forgeMaterials: number;
  talentPoints: number;
}

const common = {
  tier: 'practice', difficulty: 10, proWorldAce: true, rewardReputation: 0, rewardPoints: {},
} as const;

export const PRO_WORLD_TEAMS: ProWorldTeam[] = [
  { ...common, id: 'pro_cpbl', name: '中华职棒新星联队', region: '中国台湾', teamRating: 94,
    aceName: '林冠宇', aceVelocity: 158, style: '速球群与细腻守备串联', color: '#007c84',
    forgeMaterials: 5, rewardFunds: 4000, talentPoints: 2 },
  { ...common, id: 'pro_asia', name: '东亚职棒冠军联队', region: '东亚', teamRating: 98,
    aceName: '森川辰也', aceVelocity: 161, style: '魔球轮换与无死角打线', color: '#2555b5',
    forgeMaterials: 8, rewardFunds: 6000, talentPoints: 2 },
  { ...common, id: 'pro_mlb', name: '北美大联盟全明星队', region: '北美', teamRating: 103,
    aceName: '雷·麦克林', aceVelocity: 165, style: '暴力火球与全员重炮', color: '#ba3e37',
    forgeMaterials: 10, rewardFunds: 0, talentPoints: 3 },
  { ...common, id: 'pro_legends', name: '世界棒球传奇殿堂队', region: '世界', teamRating: 108,
    aceName: '莱昂·星野', aceVelocity: 168, style: '双刀流传说与金手套防线', color: '#6d479a',
    forgeMaterials: 0, rewardFunds: 15000, talentPoints: 0 },
];

export function proRewardLabel(team: ProWorldTeam) {
  return ['钻石杯', team.forgeMaterials && `锻造石 ×${team.forgeMaterials}`,
    team.rewardFunds && `¥${team.rewardFunds.toLocaleString()}`, team.talentPoints && `天赋 +${team.talentPoints}`,
    team.id === 'pro_mlb' && '全队上限 +3', team.id === 'pro_legends' && '传奇名校称号与头版特刊',
  ].filter(Boolean).join(' · ');
}
