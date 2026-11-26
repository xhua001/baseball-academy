import { EquipmentDef, TraitDef, TrainingPreset } from '../engine/types';

export const TRAITS: TraitDef[] = [
  {
    id: 'dual_legend',
    name: '绝世双刀流',
    rarity: 'SSR',
    category: 'legend',
    description: '华堂堂专属：先发投球时打击毫不衰减、每局回复额外体力；击出本垒打直接+30%全队士气！',
    costPoints: 0,
    pointType: 'tactics',
  },
  {
    id: 'absolute_ace',
    name: '绝对王牌 (ACE)',
    rarity: 'SSR',
    category: 'legend',
    description: '华堂堂专属：得点圈危机或第8~9局全属性+20%，极大压制对手安打率！',
    costPoints: 0,
    pointType: 'pitching',
  },
  {
    id: 'bases_loaded_king',
    name: '满垒男',
    rarity: 'SR',
    category: 'batting',
    description: '满垒或得点圈有人时，打击力量与巧打大幅提升。',
    costPoints: 45,
    pointType: 'batting',
  },
  {
    id: 'power_hitter',
    name: '重炮手',
    rarity: 'SR',
    category: 'batting',
    description: '强振指令下的本垒打概率显著提高。',
    costPoints: 40,
    pointType: 'batting',
  },
  {
    id: 'spray_hitter',
    name: '广角打击',
    rarity: 'R',
    category: 'batting',
    description: '巧打安打率+12%，不易击出双杀打。',
    costPoints: 25,
    pointType: 'batting',
  },
  {
    id: 'speedster',
    name: '盗垒电光',
    rarity: 'R',
    category: 'batting',
    description: '盗垒成功率+20%，内野安打概率提升。',
    costPoints: 25,
    pointType: 'stamina',
  },
  {
    id: 'iron_arm',
    name: '铁腕',
    rarity: 'SR',
    category: 'pitching',
    description: '投球体力消耗降低25%，越到比赛后半越稳健。',
    costPoints: 40,
    pointType: 'stamina',
  },
  {
    id: 'doctor_k',
    name: '夺三振博士',
    rarity: 'SR',
    category: 'pitching',
    description: '两好球后球速与变化球威力提升，三振率大增。',
    costPoints: 45,
    pointType: 'pitching',
  },
  {
    id: 'intimidator',
    name: '威压感',
    rarity: 'SSR',
    category: 'team',
    description: '登场时令对手投打能力下降10%，震慑全场。',
    costPoints: 80,
    pointType: 'tactics',
  },
  {
    id: 'clutch_soul',
    name: '逆境魂',
    rarity: 'SR',
    category: 'team',
    description: '比分落后时全属性+12%，更容易打出逆转安打。',
    costPoints: 35,
    pointType: 'tactics',
  },
  {
    id: 'gold_glove',
    name: '金手套',
    rarity: 'R',
    category: 'team',
    description: '守备失误率归零，大幅提升双杀与外野长传阻杀率。',
    costPoints: 30,
    pointType: 'tactics',
  },
  {
    id: 'honor_student',
    name: '文武双全',
    rarity: 'R',
    category: 'team',
    description: '日常训练时同步提升学力，永不挂科禁赛。',
    costPoints: 20,
    pointType: 'tactics',
  },
];

export const EQUIPMENTS: EquipmentDef[] = [
  {
    id: 'bamboo_bat',
    name: '特制竹制球棒',
    slot: 'bat',
    cost: 400,
    description: '手感轻盈，提升巧打与力量。',
    statBonus: { contact: 6, power: 4 },
  },
  {
    id: 'titanium_bat',
    name: '甲子园合金重棒',
    slot: 'bat',
    cost: 1200,
    description: '清脆金属击球音，大幅增强长打爆发力！',
    statBonus: { power: 14, contact: 6 },
  },
  {
    id: 'pro_glove',
    name: '职棒级小牛皮手套',
    slot: 'glove',
    cost: 650,
    description: '极佳接球包裹感，守备与控球双提升。',
    statBonus: { defense: 10, control: 8 },
  },
  {
    id: 'ace_glove',
    name: '王牌定制黑金手套',
    slot: 'glove',
    cost: 1500,
    description: '顶级投手御用，球速与变化球显著增强。',
    statBonus: { velocity: 4, breaking: 12, control: 10 },
  },
  {
    id: 'light_cleats',
    name: '疾风钉鞋',
    slot: 'cleats',
    cost: 550,
    description: '红土场地抓地力极强，跑垒速度飞跃。',
    statBonus: { speed: 12, stamina: 6 },
  },
  {
    id: 'victory_charm',
    name: '必胜达摩护身符',
    slot: 'charm',
    cost: 800,
    description: '祈求全队文武双全、百战百胜。',
    statBonus: { study: 12, stamina: 8, contact: 5 },
  },
  // Manager Lv.5 New Game+ Heirlooms
  {
    id: 'heirloom_xiaoxia',
    name: '小夏的蜂蜜柠檬护腕',
    slot: 'charm',
    cost: 0,
    description: '林小夏毕业赠礼（二周目继承）：全属性大幅加成与体力庇佑。',
    statBonus: { stamina: 18, speed: 10, power: 8 },
  },
  {
    id: 'heirloom_zhiqiu',
    name: '知秋的冠军战术手账',
    slot: 'charm',
    cost: 0,
    description: '苏知秋毕业赠礼（二周目继承）：控球、巧打与学力全面飞跃。',
    statBonus: { control: 15, contact: 14, study: 20 },
  },
  {
    id: 'heirloom_yuzhi',
    name: '羽织的星光应援缎带',
    slot: 'charm',
    cost: 0,
    description: '白羽织毕业赠礼（二周目继承）：激发王牌光环，攻防全面提升。',
    statBonus: { power: 14, velocity: 5, breaking: 12 },
  },
];

export const TRAINING_PRESETS: TrainingPreset[] = [
  {
    id: 'balanced',
    name: '均衡发展',
    description: '兼顾打击、投球、体能与学业，适合稳步成长。',
  },
  {
    id: 'slugger',
    name: '强打重炮',
    description: '重点强化力量与巧打，打造恐怖暴力打线。',
  },
  {
    id: 'pitching',
    name: '王牌投手',
    description: '重点强化球速、控球与变化球，以铁壁投球制胜。',
  },
  {
    id: 'defense',
    name: '铁壁守备',
    description: '重点强化守备、肩力与跑垒，减少失误稳扎稳打。',
  },
  {
    id: 'study',
    name: '考前冲刺',
    description: '大幅提升全队学力并缓解疲劳，防止期末挂科禁赛。',
  },
];

export const UNIFORMS = [
  { id: 'classic_stripe', name: '经典蓝白条纹', primary: '#f8fafc', secondary: '#1d4ed8', accent: '#ef4444' },
  { id: 'crimson_flame', name: '热血赤红队服', primary: '#fff1f2', secondary: '#dc2626', accent: '#f59e0b' },
  { id: 'sakura_sky', name: '晴空樱花学院', primary: '#f0f9ff', secondary: '#0284c7', accent: '#f472b6' },
  { id: 'emerald_ivy', name: '常青藤森绿', primary: '#f0fdf4', secondary: '#15803d', accent: '#eab308' },
  { id: 'royal_gold', name: '黑金豪门名校', primary: '#1e293b', secondary: '#f59e0b', accent: '#f8fafc' },
  { id: 'violet_star', name: '星辰紫罗兰', primary: '#faf5ff', secondary: '#7c3aed', accent: '#38bdf8' },
];

export const HAIR_COLORS = [
  '#1f2937', // 墨黑
  '#5c3a21', // 栗棕
  '#b45309', // 琥珀金
  '#1d4ed8', // 深海蓝
  '#be123c', // 绯红
  '#6d28d9', // 星紫
];
