import { RIVAL_CHARACTERS } from './storyline';

export const LIFELONG_RIVAL_NAMES = new Set(RIVAL_CHARACTERS.map(r => r.name));
export const isLifelongRivalName = (name: string) => LIFELONG_RIVAL_NAMES.has(name.trim());
export const isLifelongRivalSchool = (id: string) =>
  RIVAL_CHARACTERS.some(r => [r.schoolId, r.id, r.code.toLowerCase()].includes(id));

export function getLockedRivalAce(school: RivalSchoolDef) {
  const ace = RIVAL_CHARACTERS.find(r => r.schoolId === school.id || r.name === school.aceName.trim());
  return ace && { ...ace, velocity: school.aceVelocity } as const;
}

import { Player, Position, Rarity, RivalSchoolDef, TrainingPointType } from '../engine/types';
import { HAIR_COLORS } from './traits';
import {
  createInitialBreakthroughs,
  createStarterPitches,
  generatePositionAptitudes,
} from '../engine/depthProgressionEngine';

interface PracticeSeed {
  id: string;
  name: string;
  region: string;
  tierGroup: 1 | 2 | 3 | 4 | 5 | 6;
  rating: number;
  vel: number;
  style: string;
  aceName: string;
  color: string;
  focus: TrainingPointType;
}

const PRACTICE_SEEDS: PracticeSeed[] = [
  // === 梯队 1（高 1 华东/华北/华南近郊新锐 · 8校 · 战力 42~51）===
  { id: 'river_side', name: '上海复旦实验', region: '上海市·华东', tierGroup: 1, rating: 44, vel: 126, style: '轻松快乐棒球', aceName: '陈志远', color: '#22c55e', focus: 'batting' },
  { id: 'pine_hill', name: '上海浦江二中', region: '上海市·华东', tierGroup: 1, rating: 49, vel: 130, style: '充沛体能跑垒流', aceName: '周明哲', color: '#84cc16', focus: 'stamina' },
  { id: 'prac_03', name: '上海格致育才', region: '上海市·华东', tierGroup: 1, rating: 42, vel: 124, style: '新生热血冲击', aceName: '林子昂', color: '#10b981', focus: 'batting' },
  { id: 'prac_04', name: '苏州姑苏中学', region: '江苏省·华东', tierGroup: 1, rating: 45, vel: 127, style: '灵动刚腕投法', aceName: '吴承泽', color: '#06b6d4', focus: 'pitching' },
  { id: 'prac_05', name: '无锡锡山高级中学', region: '江苏省·华东', tierGroup: 1, rating: 46, vel: 128, style: '基础战术短打', aceName: '徐景行', color: '#8b5cf6', focus: 'tactics' },
  { id: 'prac_06', name: '宁波甬江中学', region: '浙江省·华东', tierGroup: 1, rating: 48, vel: 129, style: '团队串联巧打', aceName: '郑思齐', color: '#14b8a6', focus: 'batting' },
  { id: 'prac_07', name: '合肥庐州一中', region: '安徽省·华东', tierGroup: 1, rating: 50, vel: 131, style: '耐力拉锯打法', aceName: '王浩然', color: '#16a34a', focus: 'stamina' },
  { id: 'prac_08', name: '福州榕城一中', region: '福建省·华东', tierGroup: 1, rating: 51, vel: 132, style: '积极盗垒奇袭', aceName: '黄嘉禾', color: '#eab308', focus: 'stamina' },

  // === 梯队 2（高 1 省市重点劲旅 · 8校 · 战力 52~59）===
  { id: 'prac_09', name: '杭州钱塘外国语', region: '浙江省·华东', tierGroup: 2, rating: 52, vel: 133, style: '细腻控球变化球', aceName: '沈文博', color: '#0ea5e9', focus: 'pitching' },
  { id: 'prac_10', name: '杭州西子中学', region: '浙江省·华东', tierGroup: 2, rating: 53, vel: 134, style: '重型力量打线', aceName: '钱天佑', color: '#ef4444', focus: 'batting' },
  { id: 'prac_11', name: '济南泉城实验', region: '山东省·华东', tierGroup: 2, rating: 54, vel: 134, style: '华丽内野双杀', aceName: '孙俊杰', color: '#a855f7', focus: 'tactics' },
  { id: 'prac_12', name: '青岛琴岛二中', region: '山东省·华东', tierGroup: 2, rating: 55, vel: 135, style: '外野飞毛腿守备', aceName: '李晨阳', color: '#f59e0b', focus: 'stamina' },
  { id: 'prac_13', name: '南昌豫章附中', region: '江西省·华中', tierGroup: 2, rating: 56, vel: 136, style: '沉稳专注配球', aceName: '刘星河', color: '#6366f1', focus: 'tactics' },
  { id: 'prac_14', name: '宜昌峡江中学', region: '湖北省·华中', tierGroup: 2, rating: 57, vel: 137, style: '高角度压制速球', aceName: '杨宇航', color: '#2563eb', focus: 'pitching' },
  { id: 'prac_15', name: '洛阳河洛一中', region: '河南省·华中', tierGroup: 2, rating: 58, vel: 138, style: '刚猛挥棒强振', aceName: '赵建安', color: '#059669', focus: 'batting' },
  { id: 'prac_16', name: '南宁邕城二中', region: '广西·华南', tierGroup: 2, rating: 59, vel: 139, style: '顽强防守反击', aceName: '梁展鹏', color: '#ec4899', focus: 'stamina' },

  // === 梯队 3（高 2 区域特色强校 · 8校 · 战力 60~67）===
  { id: 'harbor_tech', name: '深圳鹏城中学', region: '广东省·华南', tierGroup: 3, rating: 62, vel: 140, style: '暴力长打重炮队', aceName: '张振华', color: '#0284c7', focus: 'batting' },
  { id: 'prac_18', name: '深圳南山外国语', region: '广东省·华南', tierGroup: 3, rating: 60, vel: 140, style: '强肩长传阻杀', aceName: '许修远', color: '#0369a1', focus: 'tactics' },
  { id: 'prac_19', name: '珠海香洲一中', region: '广东省·华南', tierGroup: 3, rating: 61, vel: 141, style: '无限体能拉锯', aceName: '何云帆', color: '#ea580c', focus: 'stamina' },
  { id: 'prac_20', name: '佛山禅城石门', region: '广东省·华南', tierGroup: 3, rating: 63, vel: 142, style: '数据布阵智囊流', aceName: '吕清风', color: '#7c3aed', focus: 'tactics' },
  { id: 'prac_21', name: '海口琼州中学', region: '海南省·华南', tierGroup: 3, rating: 64, vel: 143, style: '沉稳慢球变速', aceName: '冯逸飞', color: '#d97706', focus: 'pitching' },
  { id: 'prac_22', name: '昆明春城师附', region: '云南省·西南', tierGroup: 3, rating: 65, vel: 143, style: '全员电光盗垒', aceName: '段凌志', color: '#16a34a', focus: 'stamina' },
  { id: 'prac_23', name: '贵阳筑城一中', region: '贵州省·西南', tierGroup: 3, rating: 66, vel: 144, style: '左打安打机器', aceName: '唐家豪', color: '#9333ea', focus: 'batting' },
  { id: 'prac_24', name: '绵阳涪城中学', region: '四川省·西南', tierGroup: 3, rating: 67, vel: 145, style: '漩涡滑球王牌', aceName: '宋旭尧', color: '#1d4ed8', focus: 'pitching' },

  // === 梯队 4（高 2 省会传统名门 · 8校 · 战力 68~75）===
  { id: 'west_academy', name: '成都蓉城七中', region: '四川省·西南', tierGroup: 4, rating: 68, vel: 146, style: '精密数据配球', aceName: '谢知行', color: '#6366f1', focus: 'tactics' },
  { id: 'prac_26', name: '成都锦官树德', region: '四川省·西南', tierGroup: 4, rating: 69, vel: 147, style: '科学配速投球', aceName: '程靖宇', color: '#0ea5e9', focus: 'pitching' },
  { id: 'prac_27', name: '重庆巴蜀育才', region: '重庆市·西南', tierGroup: 4, rating: 70, vel: 147, style: '正统强攻铁军', aceName: '曹峻熙', color: '#b91c1c', focus: 'batting' },
  { id: 'prac_28', name: '重庆山城八中', region: '重庆市·西南', tierGroup: 4, rating: 71, vel: 148, style: '山城铁肺持久战', aceName: '蒋博文', color: '#15803d', focus: 'stamina' },
  { id: 'prac_29', name: '拉萨雪域中学', region: '西藏·西南', tierGroup: 4, rating: 72, vel: 149, style: '高原铁壁守备', aceName: '高泽宇', color: '#4f46e5', focus: 'tactics' },
  { id: 'prac_30', name: '太原并州五中', region: '山西省·华北', tierGroup: 4, rating: 73, vel: 149, style: '三晋热血猛打', aceName: '韩瑞阳', color: '#dc2626', focus: 'batting' },
  { id: 'prac_31', name: '呼和浩特青城一中', region: '内蒙古·华北', tierGroup: 4, rating: 74, vel: 150, style: '草原刚速左投', aceName: '朱鸿煊', color: '#0284c7', focus: 'pitching' },
  { id: 'prac_32', name: '兰州金城一中', region: '甘肃省·西北', tierGroup: 4, rating: 75, vel: 151, style: '金城铁壁内野', aceName: '魏明朗', color: '#ca8a04', focus: 'tactics' },

  // === 梯队 5（高 3 跨区强豪名校 · 8校 · 战力 76~83）===
  { id: 'prac_33', name: '乌鲁木齐天山一中', region: '新疆·西北', tierGroup: 5, rating: 76, vel: 152, style: '西域连打炮火', aceName: '马天骄', color: '#d97706', focus: 'batting' },
  { id: 'prac_34', name: '银川塞上中学', region: '宁夏·西北', tierGroup: 5, rating: 77, vel: 152, style: '大漠铁腕先发', aceName: '傅承志', color: '#0284c7', focus: 'pitching' },
  { id: 'prac_35', name: '西宁湟水中学', region: '青海省·西北', tierGroup: 5, rating: 78, vel: 153, style: '高原机动力跑垒', aceName: '严景明', color: '#e11d48', focus: 'stamina' },
  { id: 'prac_36', name: '西安古城铁一', region: '陕西省·西北', tierGroup: 5, rating: 79, vel: 154, style: '十三朝古法配球', aceName: '秦安邦', color: '#7c3aed', focus: 'tactics' },
  { id: 'prac_37', name: '吉林松江一中', region: '吉林省·东北', tierGroup: 5, rating: 80, vel: 155, style: '全员长打轰炸', aceName: '姜浩宇', color: '#2563eb', focus: 'batting' },
  { id: 'prac_38', name: '鞍山钢都一中', region: '辽宁省·东北', tierGroup: 5, rating: 81, vel: 155, style: '钢铁耐力强攻', aceName: '戚振宇', color: '#0891b2', focus: 'stamina' },
  { id: 'prac_39', name: '石家庄燕赵二中', region: '河北省·华北', tierGroup: 5, rating: 82, vel: 156, style: '爆发型火焰速球', aceName: '孔令辉', color: '#dc2626', focus: 'pitching' },
  { id: 'prac_40', name: '武汉荆楚二中', region: '湖北省·华中', tierGroup: 5, rating: 83, vel: 157, style: '铁血精密战术', aceName: '陶思远', color: '#475569', focus: 'tactics' },

  // === 梯队 6（高 3 全国特邀顶尖名校 · 8校 · 战力 84~90）===
  { id: 'prac_41', name: '北京景山实验', region: '北京市·华北', tierGroup: 6, rating: 84, vel: 158, style: '京城名门投打', aceName: '叶青云', color: '#1d4ed8', focus: 'pitching' },
  { id: 'prac_42', name: '北京海淀外国语', region: '北京市·华北', tierGroup: 6, rating: 85, vel: 158, style: '学霸狂轰打线', aceName: '方知礼', color: '#eab308', focus: 'batting' },
  { id: 'prac_43', name: '天津海河耀华', region: '天津市·华北', tierGroup: 6, rating: 86, vel: 159, style: '全能均衡铁军', aceName: '夏侯渊博', color: '#b91c1c', focus: 'stamina' },
  { id: 'prac_44', name: '郑州中原外国语', region: '河南省·华中', tierGroup: 6, rating: 87, vel: 160, style: '中原精英战术', aceName: '杜子腾', color: '#7f1d1d', focus: 'tactics' },
  { id: 'prac_45', name: '台北蓬莱建中', region: '台湾·特别赛区', tierGroup: 6, rating: 88, vel: 160, style: '全员长打华丽流', aceName: '林冠宇', color: '#1e3a8a', focus: 'batting' },
  { id: 'prac_46', name: '台中宝岛一中', region: '台湾·特别赛区', tierGroup: 6, rating: 89, vel: 161, style: '161km疾风速球', aceName: '陈柏翰', color: '#0f766e', focus: 'pitching' },
  { id: 'prac_47', name: '香港维港书院', region: '香港·特别赛区', tierGroup: 6, rating: 89, vel: 162, style: '铁血双王牌压制', aceName: '霍启明', color: '#1e40af', focus: 'tactics' },
  { id: 'prac_48', name: '澳门濠江中学', region: '澳门·特别赛区', tierGroup: 6, rating: 90, vel: 163, style: '濠江全明星试炼', aceName: '何鸿志', color: '#991b1b', focus: 'batting' },
];

function buildPracticeSchool(s: PracticeSeed): RivalSchoolDef {
  const basePts = 8 + (s.tierGroup - 1) * 4;
  const rewardPoints: Partial<Record<TrainingPointType, number>> = {
    batting: Math.round(basePts * (s.focus === 'batting' ? 1.55 : 0.75)),
    pitching: Math.round(basePts * (s.focus === 'pitching' ? 1.55 : 0.75)),
    stamina: Math.round(basePts * (s.focus === 'stamina' ? 1.55 : 0.7)),
    tactics: Math.round(basePts * (s.focus === 'tactics' ? 1.55 : 0.7)),
  };
  return {
    id: s.id,
    name: s.name,
    region: `T${s.tierGroup} · ${s.region}`,
    tier: 'practice',
    difficulty: Math.min(10, s.tierGroup + Math.floor((s.rating - 40) / 14)),
    style: s.style,
    aceName: s.aceName,
    aceVelocity: s.vel,
    teamRating: s.rating,
    rewardFunds: Math.round(260 + (s.rating - 42) * 32),
    rewardReputation: Math.round(4 + (s.tierGroup - 1) * 4),
    rewardPoints,
    color: s.color,
  };
}

const PRACTICE_SCHOOLS: RivalSchoolDef[] = PRACTICE_SEEDS.map(buildPracticeSchool);

const OFFICIAL_SCHOOLS: RivalSchoolDef[] = [
  // === 全国春季高中棒球锦标赛对手 (4) ===
  {
    id: 'spring_sakura',
    name: '厦门鹭岛双十',
    region: '全国春季锦标赛·八强',
    tier: 'spring',
    difficulty: 3,
    style: '灵巧短打与盗垒',
    aceName: '林致远',
    aceVelocity: 135,
    teamRating: 56,
    rewardFunds: 550,
    rewardReputation: 12,
    rewardPoints: { batting: 14, stamina: 14, tactics: 10 },
    color: '#ec4899',
  },
  {
    id: 'spring_blue_sky',
    name: '长沙湘雅实验',
    region: '全国春季锦标赛·八强',
    tier: 'spring',
    difficulty: 5,
    style: '均衡攻防铁军',
    aceName: '周子谦',
    aceVelocity: 143,
    teamRating: 66,
    rewardFunds: 780,
    rewardReputation: 16,
    rewardPoints: { batting: 18, pitching: 18, tactics: 12 },
    color: '#0ea5e9',
  },
  {
    id: 'spring_kurogane',
    name: '武汉江城华师一',
    region: '全国春季锦标赛·半决赛',
    tier: 'spring',
    difficulty: 6,
    style: '铁壁守备零失误',
    aceName: '楚天阔',
    aceVelocity: 147,
    teamRating: 74,
    rewardFunds: 1050,
    rewardReputation: 22,
    rewardPoints: { pitching: 22, tactics: 20, stamina: 15 },
    color: '#475569',
  },
  {
    id: 'spring_king',
    name: '南京金陵实验',
    region: '全国春季锦标赛·总决赛',
    tier: 'spring',
    difficulty: 7,
    style: '魔球左投统御全场',
    aceName: '顾清寒',
    aceVelocity: 151,
    teamRating: 80,
    rewardFunds: 1500,
    rewardReputation: 32,
    rewardPoints: { batting: 25, pitching: 25, tactics: 22, stamina: 20 },
    color: '#8b5cf6',
  },

  // === 全国夏季高中棒球总决赛对手 (4) ===
  {
    id: 'summer_sun',
    name: '广州羊城华附',
    region: '全国夏季总决赛·八强',
    tier: 'summer',
    difficulty: 5,
    style: '盛夏耐力消耗战',
    aceName: '陈启明',
    aceVelocity: 144,
    teamRating: 68,
    rewardFunds: 900,
    rewardReputation: 18,
    rewardPoints: { stamina: 24, batting: 18, pitching: 16 },
    color: '#f97316',
  },
  {
    id: 'summer_thunder',
    name: '长沙岳麓长郡',
    region: '全国夏季总决赛·八强',
    tier: 'summer',
    difficulty: 7,
    style: '全员长打轰炸线',
    aceName: '彭震宇',
    aceVelocity: 152,
    teamRating: 78,
    rewardFunds: 1400,
    rewardReputation: 28,
    rewardPoints: { batting: 30, pitching: 22, stamina: 20 },
    color: '#eab308',
  },
  {
    id: 'summer_dragon',
    name: '广州岭南执信',
    region: '全国夏季总决赛·半决赛',
    tier: 'summer',
    difficulty: 8,
    style: '156km速球重炮双核',
    aceName: '秦烈阳',
    aceVelocity: 156,
    teamRating: 86,
    rewardFunds: 1950,
    rewardReputation: 38,
    rewardPoints: { pitching: 34, batting: 28, tactics: 26 },
    color: '#1d4ed8',
  },
  {
    id: 'summer_emperor',
    name: '北京燕园附中',
    region: '全国夏季总决赛·总决赛',
    tier: 'summer',
    difficulty: 10,
    style: '银河战舰无死角豪门',
    aceName: '沈凌云',
    aceVelocity: 161,
    teamRating: 93,
    rewardFunds: 3200,
    rewardReputation: 60,
    rewardPoints: { batting: 45, pitching: 45, stamina: 40, tactics: 40 },
    color: '#dc2626',
  },

  // === 10月全国国庆杯对手 (4) ===
  {
    id: 'nd_crimson',
    name: '西安长安工附',
    region: '10月全国国庆杯·小组赛',
    tier: 'national_day',
    difficulty: 4,
    style: '快节奏机动作战',
    aceName: '郭靖安',
    aceVelocity: 140,
    teamRating: 64,
    rewardFunds: 1100,
    rewardReputation: 16,
    rewardPoints: { batting: 18, stamina: 18, tactics: 14 },
    color: '#b91c1c',
  },
  {
    id: 'nd_golden',
    name: '天津沽上南开',
    region: '10月全国国庆杯·八强',
    tier: 'national_day',
    difficulty: 6,
    style: '顶尖设备豪门军团',
    aceName: '张伯苓之',
    aceVelocity: 148,
    teamRating: 75,
    rewardFunds: 1650,
    rewardReputation: 24,
    rewardPoints: { batting: 24, pitching: 24, tactics: 20 },
    color: '#ca8a04',
  },
  {
    id: 'nd_starlight',
    name: '衡水冀州中学',
    region: '10月全国国庆杯·半决赛',
    tier: 'national_day',
    difficulty: 8,
    style: '铁血纪律全能军团',
    aceName: '赵云飞',
    aceVelocity: 155,
    teamRating: 84,
    rewardFunds: 2300,
    rewardReputation: 35,
    rewardPoints: { pitching: 30, batting: 30, tactics: 28 },
    color: '#7c3aed',
  },
  {
    id: 'nd_national_allstar',
    name: '北京清河附中',
    region: '10月全国国庆杯·冠军决赛',
    tier: 'national_day',
    difficulty: 9,
    style: '全国精英黄金阵容',
    aceName: '顾长风',
    aceVelocity: 159,
    teamRating: 90,
    rewardFunds: 3800,
    rewardReputation: 55,
    rewardPoints: { batting: 40, pitching: 40, stamina: 35, tactics: 38 },
    color: '#e11d48',
  },

  // === 1月全国新年杯对手 (4) ===
  {
    id: 'ny_snow_pine',
    name: '哈尔滨冰城三中',
    region: '1月全国新年杯·十六强',
    tier: 'new_year',
    difficulty: 5,
    style: '严寒耐力铁血守备',
    aceName: '关山月',
    aceVelocity: 142,
    teamRating: 66,
    rewardFunds: 1150,
    rewardReputation: 18,
    rewardPoints: { stamina: 20, pitching: 18, tactics: 14 },
    color: '#0284c7',
  },
  {
    id: 'ny_sunrise',
    name: '长春北国师附',
    region: '1月全国新年杯·八强',
    tier: 'new_year',
    difficulty: 6,
    style: '新春疾风连打流',
    aceName: '宋北辰',
    aceVelocity: 148,
    teamRating: 75,
    rewardFunds: 1650,
    rewardReputation: 25,
    rewardPoints: { batting: 24, stamina: 22, tactics: 20 },
    color: '#f97316',
  },
  {
    id: 'ny_crimson_crane',
    name: '沈阳奉天育才',
    region: '1月全国新年杯·半决赛',
    tier: 'new_year',
    difficulty: 8,
    style: '精准控球优雅配球',
    aceName: '沈浩天',
    aceVelocity: 154,
    teamRating: 84,
    rewardFunds: 2350,
    rewardReputation: 36,
    rewardPoints: { pitching: 30, tactics: 30, batting: 26 },
    color: '#be123c',
  },
  {
    id: 'ny_shogun',
    name: '大连滨海二十四中',
    region: '1月全国新年杯·冠军决赛',
    tier: 'new_year',
    difficulty: 9,
    style: '全国冬季王者之师',
    aceName: '陆沧海',
    aceVelocity: 160,
    teamRating: 91,
    rewardFunds: 3900,
    rewardReputation: 58,
    rewardPoints: { batting: 42, pitching: 42, stamina: 38, tactics: 38 },
    color: '#1d4ed8',
  },
];

export const RIVAL_SCHOOLS: RivalSchoolDef[] = [
  ...PRACTICE_SCHOOLS,
  ...OFFICIAL_SCHOOLS,
];

export const PRACTICE_RIVAL_COUNT = PRACTICE_SCHOOLS.length; // 48

export const RIVAL_MAP: Record<string, RivalSchoolDef> = Object.fromEntries(
  RIVAL_SCHOOLS.map((r) => [r.id, r])
);

const SLUGGER_SURNAMES = ['陈', '张', '王', '刘', '赵', '周', '吴', '徐', '朱', '秦', '韩', '郭'];
const SLUGGER_GIVEN = ['振华', '志强', '天宇', '浩天', '建安', '威武', '刚毅', '鸿涛', '宏远', '烈阳', '峻熙', '长风'];
const SPEED_SURNAMES = ['林', '陆', '苏', '顾', '沈', '叶', '程', '宋', '谢', '许', '唐', '高'];
const SPEED_GIVEN = ['明轩', '致远', '子昂', '云帆', '逸飞', '清风', '星河', '俊杰', '景行', '凌志', '启明', '思齐'];

const SLUGGER_POSITIONS: Position[] = ['1B', '3B', 'C', 'RF'];
const SPEED_POSITIONS: Position[] = ['CF', 'SS', '2B', 'LF'];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Kairosoft-style post-match recruitment: generates 3 distinct star players
 * from a defeated practice school (1 Ace Pitcher + 1 Power Slugger + 1 Speed/Field Star).
 */
export function generateRecruitCandidatesForRival(
  rival: RivalSchoolDef,
  uniformId: string,
  tournamentRound?: 1 | 2 | 3 | 4 | 5
): Player[] {
  const locked = getLockedRivalAce(rival);
  const seed = hashString(rival.id);
  const base = Math.max(40, Math.min(92, rival.teamRating));
  const rarity: Rarity = base >= 82 ? 'SSR' : base >= 62 ? 'SR' : 'R';
  const clamp = (v: number, lo = 30, hi = 97) => Math.max(lo, Math.min(hi, Math.round(v)));

  const makeAppearance = (offset: number) => ({
    hairStyle: (seed + offset) % 8,
    hairColor: HAIR_COLORS[(seed + offset * 3) % HAIR_COLORS.length],
    eyeStyle: (seed + offset) % 4,
    accessory: (seed + offset) % 5 === 0 ? 1 : 0,
    uniformId,
  });

  // Candidate 1: The School's Signature Ace Pitcher
  const aceTraits: string[] = [];
  if (rival.aceVelocity >= 150) aceTraits.push('doctor_k');
  else if (base >= 60) aceTraits.push('iron_arm');
  if (base >= 85) aceTraits.push('intimidator');

  const aceCandidate: Player = {
    id: `recruit_${rival.id}_ace`,
    name: locked ? ['程远航', '杜旭', '严浩宇', '许磊'][seed % 4] : rival.aceName,
    recruitable: true,
    gender: 'male',
    grade: base >= 76 ? 2 : 1,
    isProtagonist: false,
    isEasterEggSSR: false,
    isTwoWay: base >= 84,
    rarity,
    level: 1,
    exp: 0,
    growthPoints: 0,
    position: 'P',
    secondaryPositions: base >= 84 ? ['RF'] : [],
    appearance: makeAppearance(1),
    stats: {
      power: clamp(base * (base >= 84 ? 0.98 : 0.72)),
      contact: clamp(base * (base >= 84 ? 0.96 : 0.74)),
      speed: clamp(base * 0.78),
      defense: clamp(base * 0.85),
      arm: clamp(base * 0.96),
      velocity: Math.min(163, Math.max(124, rival.aceVelocity - (locked ? 5 : 0))),
      control: clamp(base + 4),
      breaking: clamp(base + 3),
      stamina: clamp(base + 5),
      study: clamp(62 + (seed % 22), 55, 92),
    },
    fatigue: 5,
    morale: 92,
    traits: aceTraits,
    equipmentIds: [],
    suspendedMonths: 0,
    battingOrder: null,
    isStartingPitcher: false,
    careerHR: 0,
    careerHits: 0,
    careerStrikeouts: 0,
    x: 6,
    y: 6,
    targetX: 6,
    targetY: 6,
    activityText: locked ? '二号王牌投手' : '新加盟王牌',
  };

  // Candidate 2: Power Slugger / Catcher Core
  const sluggerPos = SLUGGER_POSITIONS[seed % SLUGGER_POSITIONS.length];
  const sluggerName = `${SLUGGER_SURNAMES[seed % SLUGGER_SURNAMES.length]}${SLUGGER_GIVEN[(seed >> 3) % SLUGGER_GIVEN.length]}`;
  const sluggerTraits: string[] = [];
  if (base >= 64) sluggerTraits.push(sluggerPos === 'C' ? 'gold_glove' : 'power_hitter');
  if (base >= 80) sluggerTraits.push('bases_loaded_king');

  const sluggerCandidate: Player = {
    id: `recruit_${rival.id}_slugger`,
    name: sluggerName === rival.aceName ? `${sluggerName}二` : sluggerName,
    gender: 'male',
    grade: base >= 78 ? 2 : 1,
    isProtagonist: false,
    isEasterEggSSR: false,
    isTwoWay: false,
    rarity: base >= 84 ? 'SSR' : base >= 60 ? 'SR' : 'R',
    level: 1,
    exp: 0,
    growthPoints: 0,
    position: sluggerPos,
    secondaryPositions: [sluggerPos === '1B' ? '3B' : '1B'],
    appearance: makeAppearance(2),
    stats: {
      power: clamp(base + 7),
      contact: clamp(base + 3),
      speed: clamp(base - 4),
      defense: clamp(sluggerPos === 'C' ? base + 5 : base),
      arm: clamp(sluggerPos === 'C' ? base + 6 : base + 1),
      velocity: 120,
      control: 40,
      breaking: 35,
      stamina: clamp(base + 2),
      study: clamp(60 + ((seed >> 2) % 24), 54, 92),
    },
    fatigue: 5,
    morale: 90,
    traits: sluggerTraits,
    equipmentIds: [],
    suspendedMonths: 0,
    battingOrder: null,
    isStartingPitcher: false,
    careerHR: 0,
    careerHits: 0,
    careerStrikeouts: 0,
    x: 7,
    y: 6,
    targetX: 7,
    targetY: 6,
    activityText: '新加盟强打',
  };

  // Candidate 3: Speedster / Defense Specialist
  const speedPos = SPEED_POSITIONS[(seed >> 2) % SPEED_POSITIONS.length];
  const speedName = `${SPEED_SURNAMES[(seed >> 1) % SPEED_SURNAMES.length]}${SPEED_GIVEN[(seed >> 4) % SPEED_GIVEN.length]}`;
  const speedTraits: string[] = [];
  if (base >= 58) speedTraits.push(speedPos === 'SS' || speedPos === '2B' ? 'gold_glove' : 'speedster');
  if (base >= 76) speedTraits.push('spray_hitter');

  const speedCandidate: Player = {
    id: `recruit_${rival.id}_speed`,
    name:
      speedName === rival.aceName || speedName === sluggerCandidate.name
        ? `${speedName}朗`
        : speedName,
    gender: 'male',
    grade: 1,
    isProtagonist: false,
    isEasterEggSSR: false,
    isTwoWay: false,
    rarity: base >= 84 ? 'SSR' : base >= 60 ? 'SR' : 'R',
    level: 1,
    exp: 0,
    growthPoints: 0,
    position: speedPos,
    secondaryPositions: [speedPos === 'CF' ? 'LF' : '2B'],
    appearance: makeAppearance(3),
    stats: {
      power: clamp(base - 2),
      contact: clamp(base + 6),
      speed: clamp(base + 8),
      defense: clamp(base + 5),
      arm: clamp(base + 2),
      velocity: 122,
      control: 42,
      breaking: 38,
      stamina: clamp(base + 4),
      study: clamp(64 + ((seed >> 3) % 24), 56, 94),
    },
    fatigue: 5,
    morale: 90,
    traits: speedTraits,
    equipmentIds: [],
    suspendedMonths: 0,
    battingOrder: null,
    isStartingPitcher: false,
    careerHR: 0,
    careerHits: 0,
    careerStrikeouts: 0,
    x: 8,
    y: 6,
    targetX: 8,
    targetY: 6,
    activityText: '新加盟快腿',
  };

  const candidates = [aceCandidate, sluggerCandidate, speedCandidate];
  // Guarantee premium rarity in higher major-tournament rounds:
  // R3 (八强) -> at least 1 SR; R4/R5 (半决赛/决赛) -> at least 1 SSR!
  if (tournamentRound && tournamentRound >= 4) {
    aceCandidate.rarity = 'SSR';
    if (aceCandidate.traits.length < 2) {
      aceCandidate.traits = Array.from(new Set([...aceCandidate.traits, 'doctor_k', 'iron_arm'])).slice(0, 2);
    }
  } else if (tournamentRound && tournamentRound >= 3 && aceCandidate.rarity === 'R') {
    aceCandidate.rarity = 'SR';
  }

  for (const c of candidates) {
    c.positionAptitudes = generatePositionAptitudes(c.position, c.secondaryPositions);
    c.pitches =
      c.position === 'P'
        ? tournamentRound && tournamentRound >= 4
          ? [
              { pitchId: 'slider', level: 2 },
              { pitchId: 'forkball', level: 2 },
            ]
          : createStarterPitches('P')
        : [];
    c.breakthroughs = createInitialBreakthroughs(c.position);
    c.traitStars = Object.fromEntries(c.traits.map((t) => [t, 1]));
  }

  return candidates;
}

// Preserve the original array API for earlier callers.
export function generateRecruitCandidatesFromRival(...args: Parameters<typeof generateRecruitCandidatesForRival>) {
  return { candidates: generateRecruitCandidatesForRival(...args), lockedRivalAce: getLockedRivalAce(args[0]) };
}
