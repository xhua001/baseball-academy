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
  // === 梯队 1（高 1 街区/近郊新锐 · 8校 · 战力 42~51）===
  { id: 'river_side', name: '川边社区高中', region: '本地街区', tierGroup: 1, rating: 44, vel: 126, style: '轻松快乐棒球', aceName: '佐藤健', color: '#22c55e', focus: 'batting' },
  { id: 'pine_hill', name: '松丘农业高中', region: '近郊县区', tierGroup: 1, rating: 49, vel: 130, style: '充沛体能跑垒流', aceName: '田中大地', color: '#84cc16', focus: 'stamina' },
  { id: 'prac_03', name: '若叶台第一中学', region: '若叶町', tierGroup: 1, rating: 42, vel: 124, style: '新生热血冲击', aceName: '小林悠斗', color: '#10b981', focus: 'batting' },
  { id: 'prac_04', name: '南风渔港水产校', region: '南风港', tierGroup: 1, rating: 45, vel: 127, style: '海风刚腕投法', aceName: '海野浪平', color: '#06b6d4', focus: 'pitching' },
  { id: 'prac_05', name: '银杏坂文理学院', region: '银杏区', tierGroup: 1, rating: 46, vel: 128, style: '基础战术短打', aceName: '森田修一', color: '#8b5cf6', focus: 'tactics' },
  { id: 'prac_06', name: '朝雾丘商业高校', region: '朝雾町', tierGroup: 1, rating: 48, vel: 129, style: '团队串联巧打', aceName: '雾岛翔', color: '#14b8a6', focus: 'batting' },
  { id: 'prac_07', name: '绿川林艺实业', region: '绿川郡', tierGroup: 1, rating: 50, vel: 131, style: '耐力拉锯打法', aceName: '杉山岳', color: '#16a34a', focus: 'stamina' },
  { id: 'prac_08', name: '向日葵市立东高', region: '东郊区', tierGroup: 1, rating: 51, vel: 132, style: '积极盗垒奇袭', aceName: '日向阳介', color: '#eab308', focus: 'stamina' },

  // === 梯队 2（高 1 地区中学劲旅 · 8校 · 战力 52~59）===
  { id: 'prac_09', name: '清流北高校', region: '清流市', tierGroup: 2, rating: 52, vel: 133, style: '细腻控球变化球', aceName: '水泽清人', color: '#0ea5e9', focus: 'pitching' },
  { id: 'prac_10', name: '赤坂铁道工业', region: '赤坂市', tierGroup: 2, rating: 53, vel: 134, style: '重型力量打线', aceName: '铁村豪', color: '#ef4444', focus: 'batting' },
  { id: 'prac_11', name: '藤花女子附男部', region: '藤花市', tierGroup: 2, rating: 54, vel: 134, style: '华丽内野双杀', aceName: '藤原雅也', color: '#a855f7', focus: 'tactics' },
  { id: 'prac_12', name: '白砂海岸高校', region: '白砂湾', tierGroup: 2, rating: 55, vel: 135, style: '外野飞毛腿守备', aceName: '砂川拓也', color: '#f59e0b', focus: 'stamina' },
  { id: 'prac_13', name: '望月山麓学园', region: '望月县', tierGroup: 2, rating: 56, vel: 136, style: '夜战专注配球', aceName: '望月朔', color: '#6366f1', focus: 'tactics' },
  { id: 'prac_14', name: '高岭综合高中', region: '高岭市', tierGroup: 2, rating: 57, vel: 137, style: '高角度压制速球', aceName: '高峰峻', color: '#2563eb', focus: 'pitching' },
  { id: 'prac_15', name: '翠竹武道附中', region: '竹原区', tierGroup: 2, rating: 58, vel: 138, style: '刚猛挥棒强振', aceName: '竹内剑司', color: '#059669', focus: 'batting' },
  { id: 'prac_16', name: '铃兰北郊实业', region: '铃兰市', tierGroup: 2, rating: 59, vel: 139, style: '顽强防守反击', aceName: '铃木真悟', color: '#ec4899', focus: 'stamina' },

  // === 梯队 3（高 2 市级特色强校 · 8校 · 战力 60~67）===
  { id: 'harbor_tech', name: '海港工业高专', region: '临海港区', tierGroup: 3, rating: 62, vel: 140, style: '暴力长打重炮队', aceName: '黑川刚', color: '#0284c7', focus: 'batting' },
  { id: 'prac_18', name: '苍海船务学院', region: '横滨港区', tierGroup: 3, rating: 60, vel: 140, style: '强肩长传阻杀', aceName: '潮田航', color: '#0369a1', focus: 'tactics' },
  { id: 'prac_19', name: '红叶峡温泉高校', region: '红叶谷', tierGroup: 3, rating: 61, vel: 141, style: '无限体能拉锯', aceName: '汤浅泉', color: '#ea580c', focus: 'stamina' },
  { id: 'prac_20', name: '星川信息科技高', region: '星川市', tierGroup: 3, rating: 63, vel: 142, style: 'AI数据布阵流', aceName: '星井理央', color: '#7c3aed', focus: 'tactics' },
  { id: 'prac_21', name: '琥珀酒造实业校', region: '琥珀市', tierGroup: 3, rating: 64, vel: 143, style: '沉稳慢球变速', aceName: '酒井醇', color: '#d97706', focus: 'pitching' },
  { id: 'prac_22', name: '疾风陆上体校', region: '千叶市', tierGroup: 3, rating: 65, vel: 143, style: '全员电光盗垒', aceName: '风间疾斗', color: '#16a34a', focus: 'stamina' },
  { id: 'prac_23', name: '紫阳花艺能附高', region: '镰仓区', tierGroup: 3, rating: 66, vel: 144, style: '左打安打机器', aceName: '紫藤律', color: '#9333ea', focus: 'batting' },
  { id: 'prac_24', name: '鸣门海峡高校', region: '德岛县', tierGroup: 3, rating: 67, vel: 145, style: '漩涡滑球王牌', aceName: '鸣海涡', color: '#1d4ed8', focus: 'pitching' },

  // === 梯队 4（高 2 府县传统名门 · 8校 · 战力 68~75）===
  { id: 'west_academy', name: '西京进学名门', region: '西京市', tierGroup: 4, rating: 68, vel: 146, style: '精密数据配球', aceName: '清水悠真', color: '#6366f1', focus: 'tactics' },
  { id: 'prac_26', name: '筑波实验棒球高', region: '茨城县', tierGroup: 4, rating: 69, vel: 147, style: '科学配速投球', aceName: '筑紫研二', color: '#0ea5e9', focus: 'pitching' },
  { id: 'prac_27', name: '武藏野传统学院', region: '东京都西', tierGroup: 4, rating: 70, vel: 147, style: '正统强攻铁军', aceName: '武藏小次郎', color: '#b91c1c', focus: 'batting' },
  { id: 'prac_28', name: '信浓高原体育高', region: '长野县', tierGroup: 4, rating: 71, vel: 148, style: '高原铁肺持久战', aceName: '真田信行', color: '#15803d', focus: 'stamina' },
  { id: 'prac_29', name: '神户洋馆学园', region: '兵库县', tierGroup: 4, rating: 72, vel: 149, style: '优雅双杀守备', aceName: '神崎怜', color: '#4f46e5', focus: 'tactics' },
  { id: 'prac_30', name: '博多明太商业', region: '福冈县', tierGroup: 4, rating: 73, vel: 149, style: '九州热血猛打', aceName: '黑田猛', color: '#dc2626', focus: 'batting' },
  { id: 'prac_31', name: '仙台杜之都高校', region: '宫城县', tierGroup: 4, rating: 74, vel: 150, style: '东北刚速左投', aceName: '伊达政宗介', color: '#0284c7', focus: 'pitching' },
  { id: 'prac_32', name: '金泽加贺名校', region: '石川县', tierGroup: 4, rating: 75, vel: 151, style: '金箔铁壁内野', aceName: '前田利辉', color: '#ca8a04', focus: 'tactics' },

  // === 梯队 5（高 3 跨区强豪学院 · 8校 · 战力 76~83）===
  { id: 'prac_33', name: '名古屋金鯱高校', region: '爱知县', tierGroup: 5, rating: 76, vel: 152, style: '中京连打炮火', aceName: '织田信长朗', color: '#d97706', focus: 'batting' },
  { id: 'prac_34', name: '札幌雪原实业', region: '北海道', tierGroup: 5, rating: 77, vel: 152, style: '极寒铁腕先发', aceName: '北条吹雪', color: '#0284c7', focus: 'pitching' },
  { id: 'prac_35', name: '广岛红鲤学院', region: '广岛县', tierGroup: 5, rating: 78, vel: 153, style: '机动力极限跑垒', aceName: '毛利元就也', color: '#e11d48', focus: 'stamina' },
  { id: 'prac_36', name: '京都平安古都高', region: '京都府', tierGroup: 5, rating: 79, vel: 154, style: '千年古法配球', aceName: '安倍晴明彦', color: '#7c3aed', focus: 'tactics' },
  { id: 'prac_37', name: '横滨湾星附属高', region: '神奈川', tierGroup: 5, rating: 80, vel: 155, style: '全员长打轰炸', aceName: '星海流星', color: '#2563eb', focus: 'batting' },
  { id: 'prac_38', name: '冲绳琉球海神高', region: '冲绳县', tierGroup: 5, rating: 81, vel: 155, style: '烈日耐力强攻', aceName: '比嘉海斗', color: '#0891b2', focus: 'stamina' },
  { id: 'prac_39', name: '熊本阿苏火山高', region: '熊本县', tierGroup: 5, rating: 82, vel: 156, style: '爆发型火焰速球', aceName: '加藤清正雄', color: '#dc2626', focus: 'pitching' },
  { id: 'prac_40', name: '新潟越后稻穗高', region: '新潟县', tierGroup: 5, rating: 83, vel: 157, style: '铁血精密战术', aceName: '上杉谦信宏', color: '#475569', focus: 'tactics' },

  // === 梯队 6（高 3 全国特邀豪门 · 8校 · 战力 84~90）===
  { id: 'prac_41', name: '明治神宫特邀院', region: '东京都', tierGroup: 6, rating: 84, vel: 158, style: '东京六校级投打', aceName: '神宫寺尊', color: '#1d4ed8', focus: 'pitching' },
  { id: 'prac_42', name: '关西浪速虎跃高', region: '大阪府', tierGroup: 6, rating: 85, vel: 158, style: '猛虎狂轰打线', aceName: '虎杖猛虎', color: '#eab308', focus: 'batting' },
  { id: 'prac_43', name: '甲斐武田骑兵高', region: '山梨县', tierGroup: 6, rating: 86, vel: 159, style: '风林火山全能战', aceName: '武田信玄郎', color: '#b91c1c', focus: 'stamina' },
  { id: 'prac_44', name: '早稻田球圣附中', region: '新宿区', tierGroup: 6, rating: 87, vel: 160, style: '学霸精英棒球', aceName: '早稻田圣一', color: '#7f1d1d', focus: 'tactics' },
  { id: 'prac_45', name: '庆应白衣绅士院', region: '港区', tierGroup: 6, rating: 88, vel: 160, style: '全员长打华丽流', aceName: '福泽光一郎', color: '#1e3a8a', focus: 'batting' },
  { id: 'prac_46', name: '九州萨摩隼人高', region: '鹿儿岛', tierGroup: 6, rating: 89, vel: 161, style: '161km隼翼速球', aceName: '岛津义弘志', color: '#0f766e', focus: 'pitching' },
  { id: 'prac_47', name: '关东王座青道院', region: '西东京', tierGroup: 6, rating: 89, vel: 162, style: '铁血双王牌压制', aceName: '御幸一也郎', color: '#1e40af', focus: 'tactics' },
  { id: 'prac_48', name: '全国特邀·霸王阁', region: '全国巡回', tierGroup: 6, rating: 90, vel: 163, style: '全明星终极试炼', aceName: '霸王龙之介', color: '#991b1b', focus: 'batting' },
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
  // === 春季甲子园对手 (4) ===
  {
    id: 'spring_sakura',
    name: '樱丘男子联合学园',
    region: '春季甲子园·八强',
    tier: 'spring',
    difficulty: 3,
    style: '灵巧短打与盗垒',
    aceName: '早川凛',
    aceVelocity: 135,
    teamRating: 56,
    rewardFunds: 550,
    rewardReputation: 12,
    rewardPoints: { batting: 14, stamina: 14, tactics: 10 },
    color: '#ec4899',
  },
  {
    id: 'spring_blue_sky',
    name: '青空商业高校',
    region: '春季甲子园·八强',
    tier: 'spring',
    difficulty: 5,
    style: '均衡攻防铁军',
    aceName: '渡边翔太',
    aceVelocity: 143,
    teamRating: 66,
    rewardFunds: 780,
    rewardReputation: 16,
    rewardPoints: { batting: 18, pitching: 18, tactics: 12 },
    color: '#0ea5e9',
  },
  {
    id: 'spring_kurogane',
    name: '黑铁水产豪门',
    region: '春季甲子园·半决赛',
    tier: 'spring',
    difficulty: 6,
    style: '铁壁守备零失误',
    aceName: '铁壁龙马',
    aceVelocity: 147,
    teamRating: 74,
    rewardFunds: 1050,
    rewardReputation: 22,
    rewardPoints: { pitching: 22, tactics: 20, stamina: 15 },
    color: '#475569',
  },
  {
    id: 'spring_king',
    name: '白凰春季卫冕学园',
    region: '春季甲子园·总决赛',
    tier: 'spring',
    difficulty: 7,
    style: '魔球左投统御全场',
    aceName: '白鸟雪夜',
    aceVelocity: 151,
    teamRating: 80,
    rewardFunds: 1500,
    rewardReputation: 32,
    rewardPoints: { batting: 25, pitching: 25, tactics: 22, stamina: 20 },
    color: '#8b5cf6',
  },

  // === 夏季全国甲子园对手 (4) ===
  {
    id: 'summer_sun',
    name: '烈阳南国高中',
    region: '夏季甲子园·八强',
    tier: 'summer',
    difficulty: 5,
    style: '盛夏耐力消耗战',
    aceName: '赤岭太阳',
    aceVelocity: 144,
    teamRating: 68,
    rewardFunds: 900,
    rewardReputation: 18,
    rewardPoints: { stamina: 24, batting: 18, pitching: 16 },
    color: '#f97316',
  },
  {
    id: 'summer_thunder',
    name: '雷鸣北陆实业',
    region: '夏季甲子园·八强',
    tier: 'summer',
    difficulty: 7,
    style: '全员长打轰炸线',
    aceName: '雷神轰',
    aceVelocity: 152,
    teamRating: 78,
    rewardFunds: 1400,
    rewardReputation: 28,
    rewardPoints: { batting: 30, pitching: 22, stamina: 20 },
    color: '#eab308',
  },
  {
    id: 'summer_dragon',
    name: '苍龙东都霸主',
    region: '夏季甲子园·半决赛',
    tier: 'summer',
    difficulty: 8,
    style: '156km速球双王牌',
    aceName: '黑泽 焰',
    aceVelocity: 156,
    teamRating: 86,
    rewardFunds: 1950,
    rewardReputation: 38,
    rewardPoints: { pitching: 34, batting: 28, tactics: 26 },
    color: '#1d4ed8',
  },
  {
    id: 'summer_emperor',
    name: '帝王大阪绝对王者',
    region: '夏季甲子园·总决赛',
    tier: 'summer',
    difficulty: 10,
    style: '银河战舰无死角豪门',
    aceName: '天城 凛',
    aceVelocity: 161,
    teamRating: 93,
    rewardFunds: 3200,
    rewardReputation: 60,
    rewardPoints: { batting: 45, pitching: 45, stamina: 40, tactics: 40 },
    color: '#dc2626',
  },

  // === 10月国庆赛会对手 (4) ===
  {
    id: 'nd_crimson',
    name: '赤枫金秋学院',
    region: '10月国庆赛会·小组赛',
    tier: 'national_day',
    difficulty: 4,
    style: '快节奏机动作战',
    aceName: '枫原拓海',
    aceVelocity: 140,
    teamRating: 64,
    rewardFunds: 1100,
    rewardReputation: 16,
    rewardPoints: { batting: 18, stamina: 18, tactics: 14 },
    color: '#b91c1c',
  },
  {
    id: 'nd_golden',
    name: '金穗财团附属中学',
    region: '10月国庆赛会·八强',
    tier: 'national_day',
    difficulty: 6,
    style: '顶尖设备豪门军团',
    aceName: '金城光辉',
    aceVelocity: 148,
    teamRating: 75,
    rewardFunds: 1650,
    rewardReputation: 24,
    rewardPoints: { batting: 24, pitching: 24, tactics: 20 },
    color: '#ca8a04',
  },
  {
    id: 'nd_starlight',
    name: '星耀国立附中',
    region: '10月国庆赛会·半决赛',
    tier: 'national_day',
    difficulty: 8,
    style: '全明星天才集结',
    aceName: '星野耀司',
    aceVelocity: 155,
    teamRating: 84,
    rewardFunds: 2300,
    rewardReputation: 35,
    rewardPoints: { pitching: 30, batting: 30, tactics: 28 },
    color: '#7c3aed',
  },
  {
    id: 'nd_national_allstar',
    name: '国庆全国联队·凤凰阁',
    region: '10月国庆赛会·冠军决赛',
    tier: 'national_day',
    difficulty: 9,
    style: '全国精英黄金阵容',
    aceName: '凤鸣九天',
    aceVelocity: 159,
    teamRating: 90,
    rewardFunds: 3800,
    rewardReputation: 55,
    rewardPoints: { batting: 40, pitching: 40, stamina: 35, tactics: 38 },
    color: '#e11d48',
  },

  // === 1月新年全国杯对手 (4) ===
  {
    id: 'ny_snow_pine',
    name: '雪松北国实业',
    region: '1月新年杯·十六强',
    tier: 'new_year',
    difficulty: 5,
    style: '严寒耐力铁血守备',
    aceName: '雪村凛太郎',
    aceVelocity: 142,
    teamRating: 66,
    rewardFunds: 1150,
    rewardReputation: 18,
    rewardPoints: { stamina: 20, pitching: 18, tactics: 14 },
    color: '#0284c7',
  },
  {
    id: 'ny_sunrise',
    name: '初日东海学园',
    region: '1月新年杯·八强',
    tier: 'new_year',
    difficulty: 6,
    style: '新春疾风连打流',
    aceName: '朝日阳斗',
    aceVelocity: 148,
    teamRating: 75,
    rewardFunds: 1650,
    rewardReputation: 25,
    rewardPoints: { batting: 24, stamina: 22, tactics: 20 },
    color: '#f97316',
  },
  {
    id: 'ny_crimson_crane',
    name: '丹顶鹤京都名门',
    region: '1月新年杯·半决赛',
    tier: 'new_year',
    difficulty: 8,
    style: '精准控球优雅配球',
    aceName: '鹤见雅人',
    aceVelocity: 154,
    teamRating: 84,
    rewardFunds: 2350,
    rewardReputation: 36,
    rewardPoints: { pitching: 30, tactics: 30, batting: 26 },
    color: '#be123c',
  },
  {
    id: 'ny_shogun',
    name: '新年霸主·富士神鹰',
    region: '1月新年杯·冠军决赛',
    tier: 'new_year',
    difficulty: 9,
    style: '全国冬季王者之师',
    aceName: '鹰司天翔',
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

const SLUGGER_SURNAMES = ['高桥', '中村', '山本', '伊藤', '加藤', '吉田', '山田', '松本', '井上', '木村', '林田', '斋藤'];
const SLUGGER_GIVEN = ['雷太', '刚志', '大辅', '健司', '烈火', '雄马', '俊介', '豪腕', '拓真', '泰山', '诚治', '龙也'];
const SPEED_SURNAMES = ['青木', '藤井', '西村', '福田', '太田', '三浦', '冈田', '长谷川', '村上', '近藤', '石井', '原田'];
const SPEED_GIVEN = ['疾风', '隼人', '快斗', '翔平', '阳太', '悠人', '翼', '瑞树', '骏', '飒太', '光希', '航平'];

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
    name: rival.aceName,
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
      velocity: Math.min(163, Math.max(124, rival.aceVelocity)),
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
    activityText: '新加盟王牌',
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
