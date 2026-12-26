export const COACH_BRANCHES = {
  stamina: '🔥 魔鬼体能流',
  data: '📊 数据魔球流',
  bond: '💖 青春羁绊流',
  biz: '💰 商业豪门流',
} as const;

export type CoachBranch = keyof typeof COACH_BRANCHES;
type Tier = 1 | 2 | 3 | 4;
export type CoachTalentId = `${CoachBranch}_${Tier}`;

export interface CoachTalent {
  id: CoachTalentId;
  branch: CoachBranch;
  tier: Tier;
  name: string;
  description: string;
  prerequisite?: CoachTalentId;
}

type NodeLabel = [name: string, description: string];

function branchNodes(branch: CoachBranch, rows: [NodeLabel, NodeLabel, NodeLabel, NodeLabel]): CoachTalent[] {
  return rows.map(([name, description], index) => {
    const tier = (index + 1) as Tier;
    return {
      id: `${branch}_${tier}`, branch, tier, name, description,
      prerequisite: index === 0 ? undefined : `${branch}_${index as Tier}`,
    };
  });
}

export const COACH_TALENTS = [
  ...branchNodes('stamina', [
    ['铁人热身', '训练疲劳 −20%'],
    ['荒野行军', '探险初始体力 +30%'],
    ['永动机能', '比赛投手耐力消耗 −20%'],
    ['突破极限', '全队基础属性软上限 +6'],
  ]),
  ...branchNodes('data', [
    ['球路解析', '变化球习得和升级消耗 −30%'],
    ['鹰眼预判', '一球决胜甜蜜点与控球绿区 +25%'],
    ['精密布阵', '全队守备与双杀概率 +12%'],
    ['神级调度', 'Zone 持续 4 回合，每场可触发 2 次'],
  ]),
  ...branchNodes('bond', [
    ['周末邀约', '每月免费约会或送礼 2 次'],
    ['心动加速', '约会与送礼的心动、羁绊收益 +35%'],
    ['同心应援', '每场可应援 2 次，传家宝光环效果 +20%'],
    ['宿命共鸣', '每学年可联合合宿 2 次，全队经验翻倍'],
  ]),
  ...branchNodes('biz', [
    ['精明采购', '校园建造与装备购入费用 −18%'],
    ['王牌公关', '赞助谈判满意度 +20，首次签约金 +30%'],
    ['名校声浪', '荣誉墙每月战术、声望与资金产出翻倍'],
    ['球探网络', '王朝选秀候选 8 人，至少 1 名 SSR'],
  ]),
];
