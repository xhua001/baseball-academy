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

export const HEIRLOOM_BY_HEROINE = {
  xiaoxia: 'heirloom_xiaoxia', zhiqiu: 'heirloom_zhiqiu', shuyao: 'heirloom_yuzhi',
  wen_zhixia: 'heirloom_zhixia', lu_zhaoning: 'heirloom_zhaoning',
};

export const EQUIPMENTS: EquipmentDef[] = [
  {
    id: 'wood_practice_bat', name: '校园训练木棒', slot: 'bat', rarity: 'N', cost: 220,
    statBonus: { contact: 4, power: 2 }, description: '新生过渡高性价比',
  },
  {
    id: 'bamboo_bat', name: '特制竹制球棒', slot: 'bat', rarity: 'R', cost: 450,
    statBonus: { contact: 7, power: 4 }, description: '轻盈易上手，一二棒首选',
  },
  {
    id: 'maple_balance_bat', name: '枫木平衡巧打棒', slot: 'bat', rarity: 'R', cost: 780,
    unlockReputation: 20,
    statBonus: { contact: 11, speed: 4, power: 5 }, description: '安打机器专用',
  },
  {
    id: 'carbon_swift_bat', name: '碳纤维疾风球棒', slot: 'bat', rarity: 'SR', cost: 1350,
    unlockReputation: 45, unlockFacilityId: 'batting_cage', unlockFacilityLevel: 2,
    statBonus: { contact: 13, power: 10, speed: 6 }, description: '攻跑一体核心主力',
  },
  {
    id: 'titanium_bat', name: '巅峰合金重棒', slot: 'bat', rarity: 'SR', cost: 1680,
    unlockReputation: 55, unlockFacilityId: 'baseball_shop', unlockFacilityLevel: 1,
    statBonus: { power: 16, contact: 7 }, description: '重炮四棒本垒打利器',
  },
  {
    id: 'legend_rosewood_bat', name: '传世紫檀名匠棒', slot: 'bat', rarity: 'SSR', cost: 3200,
    unlockReputation: 110, unlockByTitle: true,
    statBonus: { power: 22, contact: 15, stamina: 6 }, description: '终极神兵，★5 弹道质变',
  },
  {
    id: 'canvas_glove', name: '帆布练习手套', slot: 'glove', rarity: 'N', cost: 220,
    statBonus: { defense: 5, control: 3 }, description: '野手向 · 新生入门标配',
  },
  {
    id: 'pro_glove', name: '职棒级小牛皮手套', slot: 'glove', rarity: 'R', cost: 650,
    statBonus: { defense: 11, control: 8 }, description: '野手向 · 均衡耐用守备装',
  },
  {
    id: 'infield_quick_glove', name: '内野快传短指手套', slot: 'glove', rarity: 'SR', cost: 1250,
    unlockReputation: 35,
    statBonus: { defense: 16, arm: 8, speed: 4 }, description: '野手向 · 游击/二垒双杀神器',
  },
  {
    id: 'outfield_deep_glove', name: '外野广域深网手套', slot: 'glove', rarity: 'SR', cost: 1320,
    unlockReputation: 45,
    statBonus: { defense: 15, arm: 12, stamina: 5 }, description: '野手向 · 外野雷射肩阻杀装',
  },
  {
    id: 'ace_glove', name: '王牌定制黑金手套', slot: 'glove', rarity: 'SR', cost: 1850,
    unlockReputation: 60, unlockFacilityId: 'bullpen', unlockFacilityLevel: 2,
    statBonus: { velocity: 4, breaking: 13, control: 11 }, description: '投手向 · 顶级投手王牌御用',
  },
  {
    id: 'legend_gold_glove', name: '传说金手套「申江壁垒」', slot: 'glove', rarity: 'SSR', cost: 3400,
    unlockReputation: 120, unlockFacilityId: 'baseball_shop', unlockFacilityLevel: 2,
    statBonus: { defense: 20, control: 16, breaking: 12, velocity: 5 }, description: '投野兼修 · 投守兼修终极金手套',
  },
  {
    id: 'rubber_train_shoes', name: '橡胶底训练鞋', slot: 'cleats', rarity: 'N', cost: 200,
    statBonus: { speed: 5, stamina: 4 }, description: '操场日常训练标配',
  },
  {
    id: 'light_cleats', name: '疾风钉鞋', slot: 'cleats', rarity: 'R', cost: 580,
    statBonus: { speed: 12, stamina: 6 }, description: '红土抓地提速',
  },
  {
    id: 'cushion_stamina_shoes', name: '缓震耐力长跑鞋', slot: 'cleats', rarity: 'R', cost: 760,
    unlockReputation: 25,
    statBonus: { stamina: 14, defense: 5 }, description: '先发投手防掉体神器',
  },
  {
    id: 'carbon_sprint_cleats', name: '碳板起跑钉鞋', slot: 'cleats', rarity: 'SR', cost: 1280,
    unlockReputation: 45, unlockFacilityId: 'running_track', unlockFacilityLevel: 2,
    statBonus: { speed: 18, contact: 5, stamina: 6 }, description: '核弹头一棒盗垒利器',
  },
  {
    id: 'redclay_metal_cleats', name: '红土抓地金属钉鞋', slot: 'cleats', rarity: 'SR', cost: 1480,
    unlockReputation: 65,
    statBonus: { defense: 12, speed: 14, power: 6 }, description: '攻防兼备实战靴',
  },
  {
    id: 'sonic_wing_cleats', name: '音速羽翼战靴', slot: 'cleats', rarity: 'SSR', cost: 3000,
    unlockReputation: 110,
    statBonus: { speed: 23, stamina: 16, defense: 8 }, description: '顶级战靴，大幅降疲劳',
  },
  {
    id: 'sweat_wristband', name: '吸汗运动护腕', slot: 'charm', rarity: 'N', cost: 180,
    statBonus: { stamina: 6, study: 4 }, description: '新生实用护具',
  },
  {
    id: 'batting_grip_gloves', name: '防滑打击手套', slot: 'charm', rarity: 'N', cost: 240,
    statBonus: { contact: 5, power: 4 }, description: '提升握棒稳定性',
  },
  {
    id: 'polarized_visor', name: '抗眩光偏光护目镜', slot: 'charm', rarity: 'R', cost: 620,
    unlockReputation: 20,
    statBonus: { contact: 8, defense: 9 }, description: '晴天/夜灯防失误',
  },
  {
    id: 'shin_leg_guard', name: '碳素护腿胫甲', slot: 'charm', rarity: 'R', cost: 680,
    unlockReputation: 25,
    statBonus: { power: 7, speed: 7, stamina: 6 }, description: '打击防触身球护具',
  },
  {
    id: 'victory_charm', name: '状元红绳平安符', slot: 'charm', rarity: 'R', cost: 820,
    statBonus: { study: 14, stamina: 8, contact: 5 }, description: '防挂科必备护符',
  },
  {
    id: 'titanium_neck_loop', name: '钛合金运动项圈', slot: 'charm', rarity: 'SR', cost: 1180,
    unlockReputation: 40,
    statBonus: { stamina: 12, speed: 8, defense: 6 }, description: '经典职棒球员同款抗疲劳项圈',
  },
  {
    id: 'slugger_elbow_guard', name: '强打碳纤维护肘', slot: 'charm', rarity: 'SR', cost: 1380,
    unlockReputation: 50,
    statBonus: { power: 12, stamina: 10, contact: 6 }, description: '重炮手防伤增威',
  },
  {
    id: 'ace_metronome_band', name: '王牌节奏训练腕带', slot: 'charm', rarity: 'SR', cost: 1450,
    unlockReputation: 55,
    statBonus: { control: 14, breaking: 11, stamina: 8 }, description: '投手稳定配球核心',
  },
  {
    id: 'pro_batting_helmet', name: '职棒碳纤双耳头盔', slot: 'charm', rarity: 'SR', cost: 1620,
    unlockReputation: 70,
    statBonus: { power: 11, contact: 12, defense: 8 }, description: '高阶全能防护头盔',
  },
  {
    id: 'national_champion_pin', name: '全国制霸荣誉金章', slot: 'charm', rarity: 'SSR', cost: 3300,
    unlockReputation: 130, unlockByTitle: true,
    statBonus: { power: 12, contact: 12, control: 12, study: 14 }, description: '全能豪门象征',
  },
  {
    id: 'heirloom_xiaoxia', name: '小夏的蜂蜜柠檬护腕', slot: 'charm', rarity: 'SSR', cost: 0,
    legendarySkill: '盛夏永动',
    statBonus: { stamina: 18, speed: 10, power: 8 }, description: '林小夏 Lv.5 继承（限1） · 比赛体力消耗 -30%，开场士气 +15，换边保底 45，落后再回 8（至 59），赛后全队士气 ≥ 70',
  },
  {
    id: 'heirloom_zhiqiu', name: '知秋的冠军战术手账', slot: 'charm', rarity: 'SSR', cost: 0,
    legendarySkill: '神算配球',
    statBonus: { control: 15, contact: 14, study: 20 }, description: '苏知秋 Lv.5 继承（限1） · 得点圈与两好球局面巧打/控球额外 +18%，三振与上垒率提升（每打席模拟两好球，概率 40%）',
  },
  {
    id: 'heirloom_yuzhi', name: '书瑶的锦绣应援丝带', slot: 'charm', rarity: 'SSR', cost: 0,
    legendarySkill: '璀璨应援',
    statBonus: { power: 14, velocity: 5, breaking: 12 }, description: '白书瑶 Lv.5 继承（限1） · 长打与本垒打率额外 +15%，获胜奖金与赞助收益 +25%',
  },
  {
    id: 'heirloom_zhixia', name: '知夏的复古胶卷挂饰', slot: 'charm', rarity: 'SSR', cost: 0,
    legendarySkill: '高光定格',
    statBonus: { contact: 16, speed: 14, study: 16 }, description: '温知夏 Lv.5 继承（限1） · 第 7 局起或满垒/平分时全属性 +16%（球速按超出 108 的部分计算），触发 Zone 所需连续成功次数减 1',
  },
  {
    id: 'heirloom_zhaoning', name: '昭宁的绯红名门丝带', slot: 'charm', rarity: 'SSR', cost: 0,
    legendarySkill: '名门威压',
    statBonus: { velocity: 6, power: 14, control: 14 }, description: '陆昭宁 Lv.5 继承（限1） · 对阵大赛强校（战力 ≥ 80）或宿敌，抵消 6 点战力，球速超出 108 的部分与力量 +18%',
  },
];

export const EQUIPMENT_MAP = new Map(EQUIPMENTS.map(e => [e.id, e]));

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
  // v5.1 Achievement-unlocked Limited Uniforms
  { id: 'golden_dynasty', name: '百年王朝鎏金', primary: '#18181b', secondary: '#d97706', accent: '#fef08a', limited: true },
  { id: 'sakura_night', name: '申城夜樱战袍', primary: '#1e1b4b', secondary: '#ec4899', accent: '#fbcfe8', limited: true },
  { id: 'cyber_neon', name: '极意电光战袍', primary: '#0f172a', secondary: '#06b6d4', accent: '#facc15', limited: true },
  { id: 'china_red', name: '龙魂赤红国家队', primary: '#991b1b', secondary: '#f59e0b', accent: '#fef3c7', limited: true },
];

export const HAIR_COLORS = [
  '#1f2937', // 墨黑
  '#5c3a21', // 栗棕
  '#b45309', // 琥珀金
  '#1d4ed8', // 深海蓝
  '#be123c', // 绯红
  '#6d28d9', // 星紫
];
