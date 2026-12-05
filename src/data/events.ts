import { TrainingPointType } from '../engine/types';

export interface RandomEventDef {
  id: string;
  title: string;
  body: string[];
  choices: {
    label: string;
    effectHint: string;
    fundsDelta?: number;
    reputationDelta?: number;
    pointsDelta?: Partial<Record<TrainingPointType, number>>;
    fatigueDelta?: number;
    studyDelta?: number;
    affectionDelta?: number;
  }[];
}

export const RANDOM_EVENTS: RandomEventDef[] = [
  {
    id: 'pro_scout_visit',
    title: '职棒球探突击视察！',
    body: [
      '一位戴着墨镜的职棒中央联盟球探悄然出现在球场外，认真记录着队员们的投打表现！',
      '“你们这所学校的训练氛围很不错啊，能让我看一场队内红白对抗赛吗？”',
    ],
    choices: [
      {
        label: '全力展示王牌投打对决！',
        effectHint: '声望+10，投打点数+12，全队疲劳+10',
        reputationDelta: 10,
        pointsDelta: { batting: 12, pitching: 12 },
        fatigueDelta: 10,
      },
      {
        label: '请球探顺便指导战术细节',
        effectHint: '战术点数+18，声望+6，资金+150',
        reputationDelta: 6,
        fundsDelta: 150,
        pointsDelta: { tactics: 18 },
      },
    ],
  },
  {
    id: 'rainy_mud_training',
    title: '突发骤雨！泥地特训还是室内研讨？',
    body: [
      '午后天空突然飘起大雨，红土球场瞬间变得泥泞不堪。队员们跃跃欲试地看着你等待指示。',
    ],
    choices: [
      {
        label: '在室内看录像并复习功课',
        effectHint: '战术点数+14，全队学力+6，疲劳-8',
        pointsDelta: { tactics: 14 },
        studyDelta: 6,
        fatigueDelta: -8,
      },
      {
        label: '热血雨中泥地体能拉练！',
        effectHint: '体能点数+20，声望+5，全队疲劳+12',
        pointsDelta: { stamina: 20 },
        reputationDelta: 5,
        fatigueDelta: 12,
      },
    ],
  },
  {
    id: 'local_tv_interview',
    title: '地方电视台校园专访',
    body: [
      '电视台记者慕名前来拍摄《热血高校棒球部》专题片，经理人也精心打扮准备配合宣传。',
    ],
    choices: [
      {
        label: '重点宣传球队与经理人风采',
        effectHint: '声望+12，资金+350，经理人好感+8',
        reputationDelta: 12,
        fundsDelta: 350,
        affectionDelta: 8,
      },
      {
        label: '婉拒多余镜头，专注封闭加练',
        effectHint: '四维点数各+8，声望+4',
        pointsDelta: { batting: 8, pitching: 8, stamina: 8, tactics: 8 },
        reputationDelta: 4,
      },
    ],
  },
  {
    id: 'campus_festival',
    title: '校园文化祭盛大开幕！',
    body: [
      '一年一度的校园文化祭来啦！棒球部准备在操场边摆摊——要做什么企划呢？',
    ],
    choices: [
      {
        label: '九宫格投球挑战赛摊位',
        effectHint: '资金+500，声望+8，经理人好感+6',
        fundsDelta: 500,
        reputationDelta: 8,
        affectionDelta: 6,
      },
      {
        label: '全队免费分发应援团扇并休息',
        effectHint: '全队疲劳-18，声望+10，经理人好感+8',
        fatigueDelta: -18,
        reputationDelta: 10,
        affectionDelta: 8,
      },
    ],
  },
  {
    id: 'alumni_donation',
    title: '热心校友回校探班',
    body: [
      '一位早已毕业的前棒球部老学长提着两大箱崭新棒球回到母校，满眼怀念地看着焕然一新的校园。',
    ],
    choices: [
      {
        label: '感谢学长赞助，投入设施经费',
        effectHint: '资金+600，声望+5',
        fundsDelta: 600,
        reputationDelta: 5,
      },
      {
        label: '请学长给现役球员传授秘籍',
        effectHint: '打击+15，投球+15，全队学力+4',
        pointsDelta: { batting: 15, pitching: 15 },
        studyDelta: 4,
      },
    ],
  },
  {
    id: 'summer_fireworks',
    title: '河畔夏夜花火大会',
    body: [
      '训练结束后，远处河畔升起绚丽的烟花。经理人轻轻拉了拉你的衣袖：“监督，难得今夜没有加练，一起看会儿烟花吧？”',
    ],
    choices: [
      {
        label: '和经理人并肩欣赏烟花',
        effectHint: '当前经理人好感+14，全队疲劳-10',
        affectionDelta: 14,
        fatigueDelta: -10,
      },
      {
        label: '邀请全队一起烤肉联欢！',
        effectHint: '全队疲劳-15，经理人好感+8，资金-120',
        fatigueDelta: -15,
        affectionDelta: 8,
        fundsDelta: -120,
      },
    ],
  },
];

export const ROOKIE_SURNAMES = [
  '陈', '林', '张', '王', '李', '周', '吴', '陆', '顾', '沈',
  '叶', '苏', '许', '程', '唐', '韩', '宋', '白', '江', '谢',
  '赵', '钱', '孙', '杨', '朱', '秦', '何', '吕', '施', '孔',
  '曹', '严', '华', '金', '魏', '陶', '姜', '徐', '高', '方',
];

export const ROOKIE_GIVEN_NAMES_MALE = [
  '明轩', '致远', '景行', '子昂', '浩然', '文博', '思齐', '嘉禾', '宇航', '天佑',
  '泽宇', '俊杰', '晨阳', '星河', '承泽', '瑞阳', '逸飞', '鸿煊', '建安', '靖宇',
  '振华', '家豪', '展鹏', '修远', '明哲', '峻熙', '云帆', '清风', '凌志', '旭尧',
  '一鸣', '子轩', '振宇', '博文', '长风', '启明',
];

