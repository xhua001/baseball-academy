import { adjustIncome } from './scenarioEngine';
import { getCoachTalentBonuses } from './coachTalentEngine';
import { GameState, Player, RivalSchoolDef } from './types';
import { SPONSORS } from '../data/sponsors';
import { RIVAL_CHARACTERS, RIVAL_CHARACTER_MAP } from '../data/storyline';
import { MAX_ACTIVITIES_PER_MONTH, signSponsor, sponsorshipMultiplier } from './managementEngine';
import { getEffectiveStats } from './protagonist';
import { isGrandSlam } from './awardsEngine';

export function getMonthKey(state: GameState): string {
  return `Y${state.year}M${state.month}`;
}

export function isSponsorNegotiationBlocked(state: GameState, sponsorId: string): boolean {
  return state.negotiationBlockedMonths?.[sponsorId] === getMonthKey(state);
}

// ============================================================================
// 1. SPONSOR NEGOTIATION CARD TABLE MINIGAME (王牌谈判桌)
// ============================================================================

export type NegotiationCardId = 'trophy' | 'manager' | 'jersey' | 'pressure' | 'close';

export interface NegotiationSession {
  sponsorId: string;
  sponsorName: string;
  baseMonthlyFunds: number;
  satisfaction: number; // 0..100
  patience: number; // 0..5
  bonusMultiplier: number; // starts 1.0, can reach 1.8+
  managerSmileUsed: boolean;
  round: number;
  status: 'active' | 'signed' | 'failed';
  grade?: 'S' | 'A' | 'B' | 'C';
  signingBonusFunds: number;
  logs: string[];
}

import { getHeroineActivePerks } from './romanceEngine';

export function createNegotiationSession(state: GameState, sponsorId: string): NegotiationSession {
  const def = SPONSORS.find((s) => s.id === sponsorId);
  return {
    sponsorId,
    sponsorName: def?.name ?? '赞助企业',
    baseMonthlyFunds: def?.baseMonthlyFunds ?? 400,
    satisfaction: getCoachTalentBonuses(state).sponsorSatisfactionBonus +
      Math.round(25 * getHeroineActivePerks(state, 'shuyao').multiplier) + Math.min(15, Math.floor(state.reputation / 20)),
    patience: 4,
    bonusMultiplier: 1.0,
    managerSmileUsed: false,
    round: 1,
    status: 'active',
    signingBonusFunds: 0,
    logs: [`🤝 谈判开始！${def?.name ?? '赞助方'}代表正在审阅${state.schoolName}的企划书。`],
  };
}

export function playNegotiationCard(
  session: NegotiationSession,
  cardId: NegotiationCardId,
  state: GameState,
  rng: () => number = Math.random
): NegotiationSession {
  if (session.status !== 'active') return session;
  const next: NegotiationSession = {
    ...session,
    logs: [...session.logs],
  };

  const finalizeDeal = () => {
    const sat = Math.min(100, Math.max(0, next.satisfaction));
    const grade: 'S' | 'A' | 'B' | 'C' =
      sat >= 90 ? 'S' : sat >= 70 ? 'A' : sat >= 50 ? 'B' : 'C';
    const gradeFactor = grade === 'S' ? 1.5 : grade === 'A' ? 1.25 : grade === 'B' ? 1.0 : 0.7;
    if (!Array.isArray(state.negotiationBonusClaimedIds)) {
      state.negotiationBonusClaimedIds = [];
    }
    const alreadyClaimedBonus = state.negotiationBonusClaimedIds.includes(next.sponsorId);
    const bonus = alreadyClaimedBonus
      ? 0
      : adjustIncome(state, next.baseMonthlyFunds * gradeFactor * next.bonusMultiplier *
          sponsorshipMultiplier(state) * getCoachTalentBonuses(state).signingBonusMultiplier);
    const res = signSponsor(state, next.sponsorId);
    if (res.ok) {
      if (bonus > 0) {
        state.funds += bonus;
        state.negotiationBonusClaimedIds.push(next.sponsorId);
      }
      const sp = state.sponsors[next.sponsorId];
      if (sp) {
        if (grade === 'S' && sp.level < 2) {
          sp.level = 2;
          sp.satisfaction = 40;
        } else {
          sp.satisfaction = Math.min(95, sp.satisfaction + Math.round(sat * 0.45));
        }
      }
      next.status = 'signed';
      next.grade = grade;
      next.signingBonusFunds = bonus;
      next.logs.unshift(
        bonus > 0
          ? `🎉 达成【${grade} 级合约】！额外获得首次签约金 +¥${bonus}${grade === 'S' ? '，并直接升至 Lv.2 合作等级！' : '！'}`
          : `🎉 达成【${grade} 级续约】！（首次签约金已领取，本次仅恢复合作与等级加成）`
      );
    } else {
      next.status = 'failed';
      next.logs.unshift(`⚠️ 签约受阻：${res.error ?? '席位不足'}`);
    }
  };

  if (cardId === 'close') {
    finalizeDeal();
    return next;
  }

  if (cardId === 'trophy') {
    const gain = 24 + Math.min(20, state.championshipsCount * 8 + Math.floor(state.reputation / 18));
    next.satisfaction = Math.min(100, next.satisfaction + gain);
    next.patience -= 1;
    next.logs.unshift(`🏆 亮出战绩奖杯！对方眼前一亮，满意值 +${gain}。`);
  } else if (cardId === 'manager') {
    if (next.managerSmileUsed) {
      next.logs.unshift('⚠️ 本轮谈判已使用过经理人公关。');
      return next;
    }
    next.managerSmileUsed = true;
    next.satisfaction = Math.min(100, next.satisfaction + 22);
    next.patience = Math.min(5, next.patience + 1);
    next.logs.unshift('💖 经理人送上微笑与热茶，会场气氛缓和！满意值 +22，耐心 +1！');
  } else if (cardId === 'jersey') {
    next.satisfaction = Math.min(100, next.satisfaction + 30);
    next.bonusMultiplier = Number((next.bonusMultiplier + 0.22).toFixed(2));
    next.patience -= 1;
    next.logs.unshift('👕 承诺加码球衣胸前露出！满意值 +30，签约金倍率 +22%。');
  } else if (cardId === 'pressure') {
    const harsh = rng() < 0.48;
    next.bonusMultiplier = Number((next.bonusMultiplier + 0.35).toFixed(2));
    next.satisfaction = Math.min(100, next.satisfaction + (harsh ? 8 : 18));
    next.patience -= harsh ? 2 : 1;
    next.logs.unshift(
      harsh
        ? '🔥 拍桌极限施压！签约金倍率 +35%，但对方略显不悦（耐心 -2）！'
        : '🔥 强势议价奏效！签约金倍率 +35%，满意值 +18，耐心仅 -1！'
    );
  }

  next.round += 1;

  if (next.satisfaction >= 100) {
    finalizeDeal();
  } else if (next.patience <= 0) {
    next.status = 'failed';
    if (!state.negotiationBlockedMonths) state.negotiationBlockedMonths = {};
    state.negotiationBlockedMonths[next.sponsorId] = getMonthKey(state);
    next.logs.unshift('💢 对方耐心耗尽，本次谈判遗憾流局，下个月调整策略再来吧！');
  }

  return next;
}

// ============================================================================
// 2. SHANGHAI CITY TOUR 4x4 EXPLORATION MINIGAME (申城巡回拉票)
// ============================================================================

export type CityTileKind = 'start' | 'interview' | 'fans' | 'food' | 'scout' | 'park';

export interface CityTourTile {
  x: number;
  y: number;
  landmark: string;
  icon: string;
  kind: CityTileKind;
  visited: boolean;
}

export interface CityTourSession {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  stepsLeft: number;
  tiles: CityTourTile[];
  totalFunds: number;
  totalRep: number;
  totalPoints: number;
  totalMaterials: number;
  finished: boolean;
  logs: string[];
}

const SHANGHAI_LANDMARKS: { landmark: string; icon: string; kind: CityTileKind }[] = [
  { landmark: '外滩观景台', icon: '🎤', kind: 'interview' },
  { landmark: '南京路步行街', icon: '📸', kind: 'fans' },
  { landmark: '豫园老字号', icon: '🍜', kind: 'food' },
  { landmark: '东方演播厅', icon: '🎤', kind: 'interview' },
  { landmark: '徐家汇体育公园', icon: '🕵️', kind: 'scout' },
  { landmark: '陆家嘴中心广场', icon: '📸', kind: 'fans' },
  { landmark: '静安梧桐街区', icon: '🌳', kind: 'park' },
  { landmark: '城隍庙美食坊', icon: '🍜', kind: 'food' },
  { landmark: '世纪公园球场', icon: '🕵️', kind: 'scout' },
  { landmark: '滨江棒球角', icon: '📸', kind: 'fans' },
  { landmark: '五角场大学城', icon: '🎤', kind: 'interview' },
  { landmark: '人民广场市集', icon: '🍜', kind: 'food' },
  { landmark: '申江电视台', icon: '🎤', kind: 'interview' },
  { landmark: '虹口体育场', icon: '🕵️', kind: 'scout' },
  { landmark: '思南公馆绿地', icon: '🌳', kind: 'park' },
];

export function createCityTourSession(
  rng: () => number = Math.random,
  schoolName = '上海申江中学'
): CityTourSession {
  const pool = [...SHANGHAI_LANDMARKS].sort(() => rng() - 0.5);
  const tiles: CityTourTile[] = [];
  let idx = 0;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      if (x === 0 && y === 0) {
        tiles.push({
          x,
          y,
          landmark: `${schoolName}校门`,
          icon: '🏫',
          kind: 'start',
          visited: true,
        });
      } else {
        const lm = pool[idx++ % pool.length];
        tiles.push({ x, y, ...lm, visited: false });
      }
    }
  }
  return {
    width: 4,
    height: 4,
    playerX: 0,
    playerY: 0,
    stepsLeft: 6,
    tiles,
    totalFunds: 0,
    totalRep: 0,
    totalPoints: 0,
    totalMaterials: 0,
    finished: false,
    logs: [`🚌 从${schoolName}校门出发！共有 6 步行动，点击相邻地标展开申城巡回拉票！`],
  };
}

export function stepCityTour(session: CityTourSession, tx: number, ty: number): CityTourSession {
  if (session.finished || session.stepsLeft <= 0) return session;
  const dist = Math.abs(tx - session.playerX) + Math.abs(ty - session.playerY);
  if (dist !== 1) return session;
  const tile = session.tiles.find((t) => t.x === tx && t.y === ty);
  if (!tile) return session;

  const next: CityTourSession = {
    ...session,
    playerX: tx,
    playerY: ty,
    stepsLeft: session.stepsLeft - 1,
    tiles: session.tiles.map((t) => (t.x === tx && t.y === ty ? { ...t, visited: true } : t)),
    logs: [...session.logs],
  };

  if (!tile.visited) {
    if (tile.kind === 'interview') {
      next.totalFunds += 360;
      next.totalRep += 8;
      next.logs.unshift(`🎤 【${tile.landmark}】接受体育专访！声望 +8，活动经费 +¥360。`);
    } else if (tile.kind === 'fans') {
      next.totalRep += 10;
      next.totalPoints += 8;
      next.logs.unshift(`📸 【${tile.landmark}】球迷签售合影火爆！声望 +10，全队训练点 +8。`);
    } else if (tile.kind === 'food') {
      next.totalPoints += 14;
      next.logs.unshift(`🍜 【${tile.landmark}】享用地道沪上美食补给！全队四维训练点 +14。`);
    } else if (tile.kind === 'scout') {
      next.totalMaterials += 2;
      next.totalPoints += 10;
      next.logs.unshift(`🕵️ 【${tile.landmark}】偶遇资深球探指点！锻造砥石 +2，训练点 +10。`);
    } else {
      next.totalRep += 4;
      next.totalFunds += 180;
      next.logs.unshift(`🌳 【${tile.landmark}】林荫道热身拉票，声望 +4，经费 +¥180。`);
    }
  } else {
    next.logs.unshift(`🚶 路过已打卡地标【${tile.landmark}】。`);
  }

  if (next.stepsLeft <= 0) {
    next.finished = true;
    next.logs.unshift('🏁 申城巡回拉票圆满结束！点击下方按钮带回全部收获！');
  }
  return next;
}

export function applyCityTourRewards(state: GameState, session: CityTourSession): string {
  if ((state.activitiesUsedThisMonth ?? 0) >= MAX_ACTIVITIES_PER_MONTH) {
    return '⚠️ 本月活动次数已用完，无法再次领取巡回奖励。';
  }
  state.funds += session.totalFunds;
  const rep = Math.ceil(session.totalRep * getHeroineActivePerks(state, 'wen_zhixia').multiplier);
  state.reputation += rep;
  state.forgeMaterials = (state.forgeMaterials ?? 0) + session.totalMaterials;
  if (session.totalPoints > 0) {
    const each = Math.max(1, Math.round(session.totalPoints / 4));
    state.points.batting += each;
    state.points.pitching += each;
    state.points.stamina += each;
    state.points.tactics += each;
  }
  for (const p of state.roster) {
    p.morale = Math.min(100, p.morale + 10);
  }
  state.activitiesUsedThisMonth = (state.activitiesUsedThisMonth ?? 0) + 1;
  return `🚌 申城巡回收获：资金 +¥${session.totalFunds}、声望 +${rep}、总训练点 +${session.totalPoints}（四维均分）、锻造砥石 +${session.totalMaterials}！`;
}

// ============================================================================
// 3. U18 WORLD CUP CHINA DREAM TEAM (高三终章·世界中学生棒球大赛)
// ============================================================================

export interface U18WorldOpponent extends RivalSchoolDef {
  countryFlag: string;
  countryName: string;
}

export const U18_WORLD_OPPONENTS: U18WorldOpponent[] = [
  {
    id: 'u18_australia',
    name: '澳大利亚南十字星队',
    countryFlag: '🇦🇺',
    countryName: '澳大利亚',
    region: 'U18世界大赛·八强赛',
    tier: 'summer',
    difficulty: 8,
    style: '强壮体格重型长打',
    aceName: '利亚姆·沃克',
    aceVelocity: 155,
    teamRating: 85,
    rewardFunds: 2500,
    rewardReputation: 45,
    rewardPoints: { batting: 35, pitching: 35, stamina: 35, tactics: 35 },
    color: '#0f766e',
  },
  {
    id: 'u18_korea',
    name: '韩国首尔青龙联队',
    countryFlag: '🇰🇷',
    countryName: '韩国',
    region: 'U18世界大赛·八强赛',
    tier: 'summer',
    difficulty: 9,
    style: '犀利滑球顽强缠斗',
    aceName: '姜 泰宇',
    aceVelocity: 159,
    teamRating: 88,
    rewardFunds: 3000,
    rewardReputation: 55,
    rewardPoints: { batting: 40, pitching: 40, stamina: 35, tactics: 40 },
    color: '#2563eb',
  },
  {
    id: 'u18_cuba',
    name: '古巴哈瓦那重炮队',
    countryFlag: '🇨🇺',
    countryName: '古巴',
    region: 'U18世界大赛·半决赛',
    tier: 'summer',
    difficulty: 9,
    style: '野性爆发全垒打炮火',
    aceName: '迭戈·莫拉莱斯',
    aceVelocity: 161,
    teamRating: 91,
    rewardFunds: 3600,
    rewardReputation: 65,
    rewardPoints: { batting: 45, pitching: 42, stamina: 45, tactics: 40 },
    color: '#dc2626',
  },
  {
    id: 'u18_japan',
    name: '日本甲子园全明星队',
    countryFlag: '🇯🇵',
    countryName: '日本',
    region: 'U18世界大赛·半决赛',
    tier: 'summer',
    difficulty: 10,
    style: '极致精密短打与双王牌',
    aceName: '橘 龙马',
    aceVelocity: 162,
    teamRating: 93,
    rewardFunds: 4200,
    rewardReputation: 75,
    rewardPoints: { batting: 48, pitching: 48, stamina: 45, tactics: 50 },
    color: '#1e40af',
  },
  {
    id: 'u18_usa',
    name: '美国全美高中联队',
    countryFlag: '🇺🇸',
    countryName: '美国',
    region: 'U18世界大赛·世界总决赛',
    tier: 'summer',
    difficulty: 10,
    style: '164km暴力速球与恐怖长打',
    aceName: '卢卡斯·卡特',
    aceVelocity: 164,
    teamRating: 95,
    rewardFunds: 6000,
    rewardReputation: 120,
    rewardPoints: { batting: 60, pitching: 60, stamina: 60, tactics: 60 },
    color: '#b91c1c',
  },
];

export interface U18DreamTeamBonus {
  recruitedRivalIds: string[];
  teamRatingBonus: number;
  synergyNames: string[];
}

export function computeDreamTeamBonus(selectedRivalIds: string[]): U18DreamTeamBonus {
  const valid = [...new Set(selectedRivalIds)]
    .filter((id) => Object.hasOwn(RIVAL_CHARACTER_MAP, id))
    .slice(0, 3);
  const synergyNames: string[] = [];
  if (valid.includes('r01_amagi')) synergyNames.push('⚡ 沈凌云 · 161km 国家队双王牌压制（投球+12）');
  if (valid.includes('r02_shiratori')) synergyNames.push('❄️ 顾清寒 · 冰封魔球中继锁死（控球+12）');
  if (valid.includes('r03_kurosawa')) synergyNames.push('🔥 秦烈阳 · 挚友重炮中心打线（长打+14）');
  if (valid.includes('r04_mikage')) synergyNames.push('📊 谢知行 · 世界赛情报破译（战术+12）');
  return {
    recruitedRivalIds: valid,
    teamRatingBonus: valid.length * 6,
    synergyNames,
  };
}

export function simulateU18Round(
  playerTeamRating: number,
  bonus: U18DreamTeamBonus,
  opponent: U18WorldOpponent,
  rng: () => number = Math.random
): { won: boolean; playerScore: number; oppScore: number; mvpName: string; highlight: string } {
  const effPower = playerTeamRating + bonus.teamRatingBonus;
  const diff = effPower - opponent.teamRating;
  const winProb = Math.max(0.28, Math.min(0.88, 0.55 + diff * 0.025));
  const won = rng() < winProb;
  const baseRuns = Math.floor(rng() * 5) + 2;
  const playerScore = won ? baseRuns + Math.floor(rng() * 3) + 1 : Math.max(1, baseRuns - 1);
  const oppScore = won ? Math.max(0, playerScore - (Math.floor(rng() * 3) + 1)) : playerScore + Math.floor(rng() * 3) + 1;
  const partner =
    bonus.recruitedRivalIds.length > 0
      ? RIVAL_CHARACTER_MAP[bonus.recruitedRivalIds[Math.floor(rng() * bonus.recruitedRivalIds.length)] as keyof typeof RIVAL_CHARACTER_MAP]?.name
      : '主角王牌';
  const highlight = won
    ? `九局下两出局！${partner}与中国队打出教科书级连打，力克${opponent.countryFlag} ${opponent.name}！`
    : `苦战九局惜败于${opponent.countryFlag} ${opponent.name}（${opponent.aceName} 投出 ${opponent.aceVelocity}km 封锁）。`;
  return { won, playerScore, oppScore, mvpName: partner || '主角王牌', highlight };
}

// ============================================================================
// 4. MEMORIAL CG GALLERY & PRO DRAFT REPORT (告白纪念 CG 收藏馆 + 毕业职棒选秀)
// ============================================================================

export interface MemorialCgDef {
  id: 'cg_xiaoxia' | 'cg_zhiqiu' | 'cg_yuzhi' | 'cg_u18_champions' | `v4_${string}`;
  title: string;
  subtitle: string;
  imageUrl: string;
  unlockHint: string;
  quote: string;
  managerId?: 'xiaoxia' | 'zhiqiu' | 'yuzhi';
}

export const MEMORIAL_CGS: MemorialCgDef[] = [
  {
    id: 'cg_xiaoxia',
    title: '夕阳下的柠檬汽水',
    subtitle: '林小夏 · 满级毕业告白纪念 CG',
    imageUrl: './assets/manga/cg/cg_xiaoxia.webp',
    unlockHint: '将体能经理「林小夏」好感度提升至 Lv.5 并迎来毕业',
    quote: '“高中三年只是序章哦，未来的每一个赛季，我都要继续站在你身旁！”',
    managerId: 'xiaoxia',
  },
  {
    id: 'cg_zhiqiu',
    title: '写满你名字的战术本',
    subtitle: '苏知秋 · 满级毕业告白纪念 CG',
    imageUrl: './assets/manga/cg/cg_zhiqiu.webp',
    unlockHint: '将战术经理「苏知秋」好感度提升至 Lv.5 并迎来毕业',
    quote: '“我算准了全国 64 支球队的弱点，唯独算不准……每次看到你时加快的心跳。”',
    managerId: 'zhiqiu',
  },
  {
    id: 'cg_yuzhi',
    title: '锦绣烟火的终身合约',
    subtitle: '白书瑶 · 满级毕业告白纪念 CG',
    imageUrl: './assets/manga/cg/cg_yuzhi.webp',
    unlockHint: '将应援经理「白书瑶」好感度提升至 Lv.5 并迎来毕业',
    quote: '“商业赞助我都谈妥啦——甲方是我，乙方是你，违约金是陪我看一辈子的棒球赛！”',
    managerId: 'yuzhi',
  },
  {
    id: 'cg_u18_champions',
    title: '中国梦之队 · 世界之巅',
    subtitle: 'U18 世界中学生棒球大赛总冠军纪念 CG',
    imageUrl: './assets/manga/cg/cg_u18_champions.webp',
    unlockHint: '高三终章率领「中国梦之队」夺得 U18 世界中学生棒球总冠军',
    quote: '“从上海申江出发，携手一生之敌，我们把中国高中棒球的名字刻上了世界之巅！”',
  },
];

const CG_UNLOCK_STORAGE_KEY = 'baseball_academy_unlocked_cgs_v3';

export function getUnlockedCgIds(): string[] {
  try {
    const raw = localStorage.getItem(CG_UNLOCK_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function unlockMemorialCg(cgId: MemorialCgDef['id']): string[] {
  const cur = new Set(getUnlockedCgIds());
  cur.add(cgId);
  const next = Array.from(cur);
  try {
    localStorage.setItem(CG_UNLOCK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors in headless/test envs
  }
  return next;
}

export interface ProDraftEntry {
  playerName: string;
  position: string;
  destination: string;
  pickLabel: string;
}

export function generateProDraftReport(
  roster: Player[],
  equipmentStars?: Record<string, number>,
  state?: GameState
): ProDraftEntry[] {
  const ranked = [...roster]
    .map((p) => {
      const s = getEffectiveStats(p, equipmentStars, state);
      // Balanced 5-tool scale for both pitchers and fielders (comparable ~300..460 range)
      const score =
        p.position === 'P'
          ? (s.velocity - 55) + s.control + s.breaking + s.stamina + Math.round((s.power + s.contact) * 0.35)
          : s.power + s.contact + s.speed + s.defense + s.arm;
      return { p, score: score + 35 * (p.awards?.length ?? 0) };
    })
    .sort((a, b) => Number(isGrandSlam(b.p)) - Number(isGrandSlam(a.p)) || b.score - a.score)
    .slice(0, 4);

  return ranked.map(({ p, score }, idx) => {
    if (isGrandSlam(p) || score >= 420 || p.isEasterEggSSR) {
      return {
        playerName: p.name,
        position: p.position,
        destination: '海外顶级职业棒球大联盟（MLB / 日职特邀）',
        pickLabel: isGrandSlam(p) ? '👑 传奇满贯状元' : idx === 0 ? '🏆 第一轮状元签！' : '🌟 第一轮首轮指名',
      };
    }
    if (score >= 340) {
      return {
        playerName: p.name,
        position: p.position,
        destination: '中国职业棒球联赛（上海金鹰 / 北京猛虎）',
        pickLabel: '🔥 第一轮主力指名',
      };
    }
    return {
      playerName: p.name,
      position: p.position,
      destination: '全国顶尖高校特招（复旦/燕园体育特长生）',
      pickLabel: '🎓 名校全额奖学金录取',
    };
  });
}

export { RIVAL_CHARACTERS };
