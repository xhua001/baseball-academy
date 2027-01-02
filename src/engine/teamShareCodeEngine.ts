import { recordQuestProgress } from './questEngine';
import { adjustIncome } from './scenarioEngine';
import { buildLegendDreamTeamRoster } from './dynastyEngine';
import { UNIFORMS } from '../data/traits';
import { getEffectiveStats, getPlayerOverall, getTeamRating } from './protagonist';
import { recordAsyncChallengeWin } from './achievementEngine';
import type { GameState, Player, Position, RivalSchoolDef } from './types';

export const CHALLENGE_BOOK_STORAGE_KEY = 'baseball_academy_challenge_book_v51';
export const MAX_ASYNC_REWARDS_PER_MONTH = 3;

export interface SharedTeamStar {
  name: string;
  pos: Position;
  ovr: number;
  signatureMove?: string;
}

export interface SharedTeamSnapshot {
  v: 1;
  schoolName: string;
  year: number;
  uniformId: string;
  rating: number;
  aceName: string;
  aceVelocity: number;
  style: string;
  stars: SharedTeamStar[];
  color: string;
  dreamTeam?: boolean;
}

export interface SavedChallengeEntry {
  code: string;
  snapshot: SharedTeamSnapshot;
  savedAt: string;
}

function fnv1aHex4(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) & 0xffff).toString(16).padStart(4, '0').toUpperCase();
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (b64url.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function encodeSharedTeamSnapshot(snapshot: SharedTeamSnapshot): string {
  const payload = toBase64Url(JSON.stringify(snapshot));
  const check = fnv1aHex4(payload);
  return `BA51-${payload}-${check}`;
}

export function buildSharedTeamSnapshot(
  state: GameState,
  useDreamTeam = false
): SharedTeamSnapshot {
  const roster: Player[] = useDreamTeam ? buildLegendDreamTeamRoster(state) : state.roster;
  const rating = clampNum(getTeamRating(roster, state.equipmentStars), 45, 112);
  const pitcher =
    roster.find((p) => p.isStartingPitcher) ||
    roster.find((p) => p.position === 'P') ||
    roster[0];
  const aceStats = pitcher ? getEffectiveStats(pitcher, state.equipmentStars) : null;
  const aceVelocity = clampNum(aceStats?.velocity ?? 135, 120, 168);
  const uniformId =
    roster.find((p) => p.isProtagonist)?.appearance.uniformId ||
    roster[0]?.appearance.uniformId ||
    'classic_stripe';
  const uniform = UNIFORMS.find((u) => u.id === uniformId) || UNIFORMS[0];

  const signatures = state.v4Gameplay?.signatures ?? {};
  const stars: SharedTeamStar[] = [...roster]
    .sort((a, b) => getPlayerOverall(b, state.equipmentStars) - getPlayerOverall(a, state.equipmentStars))
    .slice(0, 3)
    .map((p) => ({
      name: p.name.slice(0, 8),
      pos: p.position,
      ovr: clampNum(getPlayerOverall(p, state.equipmentStars), 35, 125),
      signatureMove: signatures[p.id]?.name?.slice(0, 12),
    }));

  const style =
    state.trainingPreset === 'slugger'
      ? '重炮强攻打线'
      : state.trainingPreset === 'pitching'
        ? '王牌铁腕压制'
        : state.trainingPreset === 'defense'
          ? '金手套铁壁守备'
          : useDreamTeam
            ? '校史传奇梦之队'
            : '全能青春棒球';

  return {
    v: 1,
    schoolName: (state.schoolName || '申江中学').trim().slice(0, 14),
    year: Math.max(1, Math.min(99, state.year || 1)),
    uniformId: uniform.id,
    rating,
    aceName: (pitcher?.name || '王牌投手').slice(0, 8),
    aceVelocity,
    style,
    stars,
    color: uniform.secondary || '#1d4ed8',
    dreamTeam: useDreamTeam || undefined,
  };
}

export function exportTeamShareCode(state: GameState, useDreamTeam = false): string {
  return encodeSharedTeamSnapshot(buildSharedTeamSnapshot(state, useDreamTeam));
}

export function snapshotToChallengeRival(
  snapshot: SharedTeamSnapshot,
  code: string
): RivalSchoolDef {
  return {
    id: `async_${fnv1aHex4(code)}_${snapshot.rating}`,
    name: `${snapshot.schoolName}${snapshot.dreamTeam ? '·梦之队' : ''}`,
    region: `跨校挑战码 · 第${snapshot.year}学年`,
    tier: 'practice',
    difficulty: clampNum((snapshot.rating - 35) / 7, 1, 10),
    style: snapshot.style,
    aceName: snapshot.aceName,
    aceVelocity: snapshot.aceVelocity,
    teamRating: snapshot.rating,
    rewardFunds: clampNum(260 + snapshot.rating * 6, 350, 980),
    rewardReputation: clampNum(Math.floor(snapshot.rating / 12), 4, 12),
    rewardPoints: {
      batting: 8,
      pitching: 8,
      stamina: 6,
      tactics: 8,
    },
    color: snapshot.color || '#2563eb',
    asyncChallengeCode: code,
  };
}

export function parseTeamShareCode(
  rawCode: string
): { ok: true; code: string; snapshot: SharedTeamSnapshot; rival: RivalSchoolDef } | { ok: false; error: string } {
  const cleaned = rawCode.trim().replace(/\s+/g, '');
  const lastDash = cleaned.lastIndexOf('-');
  if (!cleaned.startsWith('BA51-') || lastDash <= 5) {
    return { ok: false, error: '挑战码格式错误（应以 BA51- 开头并包含校验后缀）' };
  }
  const payload = cleaned.slice(5, lastDash);
  const check = cleaned.slice(lastDash + 1);
  if (!payload || !check || fnv1aHex4(payload) !== check.toUpperCase()) {
    return { ok: false, error: '挑战码校验失败，请检查是否复制完整！' };
  }
  try {
    const parsed = JSON.parse(fromBase64Url(payload)) as Partial<SharedTeamSnapshot>;
    if (!parsed || parsed.v !== 1 || typeof parsed.schoolName !== 'string' || !parsed.schoolName.trim()) {
      return { ok: false, error: '挑战码内容损坏或版本不兼容' };
    }
    const snapshot: SharedTeamSnapshot = {
      v: 1,
      schoolName: parsed.schoolName.trim().slice(0, 14),
      year: clampNum(Number(parsed.year) || 1, 1, 99),
      uniformId: typeof parsed.uniformId === 'string' ? parsed.uniformId : 'classic_stripe',
      rating: clampNum(Number(parsed.rating) || 65, 45, 112),
      aceName: typeof parsed.aceName === 'string' && parsed.aceName.trim() ? parsed.aceName.trim().slice(0, 8) : '王牌投手',
      aceVelocity: clampNum(Number(parsed.aceVelocity) || 140, 120, 168),
      style: typeof parsed.style === 'string' && parsed.style.trim() ? parsed.style.trim().slice(0, 16) : '跨校传奇流',
      stars: Array.isArray(parsed.stars)
        ? parsed.stars
            .filter((s): s is SharedTeamStar => !!s && typeof s.name === 'string')
            .slice(0, 3)
            .map((s) => ({
              name: s.name.slice(0, 8),
              pos: s.pos || 'P',
              ovr: clampNum(Number(s.ovr) || 70, 35, 125),
              signatureMove: typeof s.signatureMove === 'string' ? s.signatureMove.slice(0, 12) : undefined,
            }))
        : [],
      color: typeof parsed.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.color) ? parsed.color : '#2563eb',
      dreamTeam: parsed.dreamTeam === true || undefined,
    };
    const normalizedCode = `BA51-${payload}-${check.toUpperCase()}`;
    return {
      ok: true,
      code: normalizedCode,
      snapshot,
      rival: snapshotToChallengeRival(snapshot, normalizedCode),
    };
  } catch {
    return { ok: false, error: '无法解析该挑战码，请重新复制。' };
  }
}

export const PRESET_CHALLENGE_SNAPSHOTS: SharedTeamSnapshot[] = [
  {
    v: 1,
    schoolName: '申江黄金一代',
    year: 3,
    uniformId: 'classic_stripe',
    rating: 82,
    aceName: '陆明轩',
    aceVelocity: 152,
    style: '均衡青春棒球',
    stars: [
      { name: '陆明轩', pos: 'P', ovr: 86, signatureMove: '申江滑球' },
      { name: '陈思远', pos: 'SS', ovr: 82 },
      { name: '周子昂', pos: 'CF', ovr: 80 },
    ],
    color: '#1d4ed8',
  },
  {
    v: 1,
    schoolName: '岭南全垒打舰队',
    year: 4,
    uniformId: 'crimson_flame',
    rating: 89,
    aceName: '梁烈风',
    aceVelocity: 157,
    style: '重炮强攻打线',
    stars: [
      { name: '秦昊天', pos: '1B', ovr: 93, signatureMove: '南岭焰斩' },
      { name: '梁烈风', pos: 'P', ovr: 90 },
      { name: '林嘉豪', pos: 'RF', ovr: 88 },
    ],
    color: '#dc2626',
  },
  {
    v: 1,
    schoolName: '京华铁腕王朝',
    year: 6,
    uniformId: 'royal_gold',
    rating: 95,
    aceName: '沈凌云·幻影',
    aceVelocity: 162,
    style: '王牌铁腕压制',
    stars: [
      { name: '沈凌云·幻影', pos: 'P', ovr: 98, signatureMove: '苍穹指叉' },
      { name: '叶清澜', pos: 'C', ovr: 94 },
      { name: '顾长风', pos: '3B', ovr: 92 },
    ],
    color: '#b45309',
    dreamTeam: true,
  },
  {
    v: 1,
    schoolName: '华堂堂神话梦之队',
    year: 8,
    uniformId: 'golden_dynasty',
    rating: 104,
    aceName: '华堂堂',
    aceVelocity: 168,
    style: '校史传奇梦之队',
    stars: [
      { name: '华堂堂', pos: 'P', ovr: 112, signatureMove: '绝世星辰爆' },
      { name: '陆明轩', pos: 'SS', ovr: 102 },
      { name: '江云帆', pos: 'CF', ovr: 99 },
    ],
    color: '#d97706',
    dreamTeam: true,
  },
];

export const PRESET_CHALLENGE_ENTRIES: SavedChallengeEntry[] = PRESET_CHALLENGE_SNAPSHOTS.map((snap) => ({
  code: encodeSharedTeamSnapshot(snap),
  snapshot: snap,
  savedAt: 'preset',
}));

export function loadSavedChallengeBook(): SavedChallengeEntry[] {
  try {
    const raw = localStorage.getItem(CHALLENGE_BOOK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const results: SavedChallengeEntry[] = [];
    for (const item of parsed) {
      if (typeof item?.code !== 'string') continue;
      const verified = parseTeamShareCode(item.code);
      if (verified.ok) {
        results.push({
          code: verified.code,
          snapshot: verified.snapshot,
          savedAt: typeof item.savedAt === 'string' ? item.savedAt : new Date().toISOString(),
        });
      }
    }
    return results.slice(0, 20);
  } catch {
    return [];
  }
}

export function saveChallengeToBook(code: string): { ok: boolean; entries: SavedChallengeEntry[]; error?: string } {
  const parsed = parseTeamShareCode(code);
  if (!parsed.ok) return { ok: false, entries: loadSavedChallengeBook(), error: parsed.error };
  const existing = loadSavedChallengeBook().filter((e) => e.code !== parsed.code);
  const next: SavedChallengeEntry[] = [
    { code: parsed.code, snapshot: parsed.snapshot, savedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, 20);
  try {
    localStorage.setItem(CHALLENGE_BOOK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return { ok: true, entries: next };
}

export function removeChallengeFromBook(code: string): SavedChallengeEntry[] {
  const next = loadSavedChallengeBook().filter((e) => e.code !== code);
  try {
    localStorage.setItem(CHALLENGE_BOOK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getAsyncRewardsRemainingThisMonth(state: GameState): number {
  const monthKey = `Y${state.year}M${state.month}`;
  if (state.asyncChallengeRewardedMonthKey !== monthKey) return MAX_ASYNC_REWARDS_PER_MONTH;
  return Math.max(0, MAX_ASYNC_REWARDS_PER_MONTH - (state.asyncChallengeRewardsUsedThisMonth ?? 0));
}

export function applyAsyncChallengeRewards(
  state: GameState,
  snapshot: SharedTeamSnapshot,
  playerWon: boolean
): { summary: string; rewarded: boolean } {
  if (!playerWon) {
    return {
      rewarded: false,
      summary: `⚔️ 与【${snapshot.schoolName}】切磋惜败！调整打线与配球后再来挑战吧！`,
    };
  }
  state.asyncChallengeWins = (state.asyncChallengeWins ?? 0) + 1;
  recordQuestProgress(state, { challengeWins: 1 });
  recordAsyncChallengeWin();

  const monthKey = `Y${state.year}M${state.month}`;
  if (state.asyncChallengeRewardedMonthKey !== monthKey) {
    state.asyncChallengeRewardedMonthKey = monthKey;
    state.asyncChallengeRewardsUsedThisMonth = 0;
  }
  const used = state.asyncChallengeRewardsUsedThisMonth ?? 0;
  if (used >= MAX_ASYNC_REWARDS_PER_MONTH) {
    return {
      rewarded: false,
      summary: `🌐 击败【${snapshot.schoolName}】（累计挑战码胜场 ${state.asyncChallengeWins}）！本月切磋奖励次数已用完。`,
    };
  }

  state.asyncChallengeRewardsUsedThisMonth = used + 1;
  const fundsGain = adjustIncome(state, clampNum(300 + snapshot.rating * 5, 400, 900));
  const forgeGain = snapshot.rating >= 90 ? 2 : 1;
  const ptsGain = snapshot.rating >= 90 ? 12 : 8;
  state.funds += fundsGain;
  state.forgeMaterials = (state.forgeMaterials ?? 0) + forgeGain;
  state.points.batting += ptsGain;
  state.points.pitching += ptsGain;
  state.points.tactics += ptsGain;
  state.newsTicker = [
    `🌐 跨校传奇友谊赛大捷！击败【${snapshot.schoolName}】(战力${snapshot.rating})，获得资金 +¥${fundsGain}、锻造石 +${forgeGain}！`,
    ...state.newsTicker,
  ].slice(0, 12);

  return {
    rewarded: true,
    summary: `🌐 击败【${snapshot.schoolName}】！资金 +¥${fundsGain}、锻造石 +${forgeGain}、投打战点数 +${ptsGain}（本月余 ${MAX_ASYNC_REWARDS_PER_MONTH - state.asyncChallengeRewardsUsedThisMonth} 次奖赏）`,
  };
}
