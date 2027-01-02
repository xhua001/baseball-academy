import type { GameState, LockerRoomSkit, Player, Position, TeammatePersonality, TrainingPointType } from './types';
import { fnv1a, mulberry32 } from './seededRandom';
import { buildFieldDiamondSlots, getPlayerOverall } from './protagonist';
import { ensureHonorIdentity, loadSchoolJerseys, syncHonorWall } from './honorWallStore';
import { AWARDS } from './awardsEngine';

export const PERSONALITY_META = {
  hotblood: { label: '🔥 热血笨蛋', quips: ['再来一百球！', '最后一棒，拼了！'] },
  scholar: { label: '📚 沉稳学霸', quips: ['先看配球表。', '这题我会！'] },
  foodie: { label: '🍜 吃货重炮', quips: ['加个煎蛋吧！', '赢了吃双份！'] },
  genius: { label: '⚡ 孤高天才', quips: ['慢了半拍。', '下一球，外角。'] },
  moodmaker: { label: '🎺 气氛担当', quips: ['一起喊，加油！', '应援团就位！'] },
} satisfies Record<TeammatePersonality, { label: string; quips: string[] }>;
const personalities = Object.keys(PERSONALITY_META) as TeammatePersonality[];

export function personalityForId(id: string) {
  return personalities[fnv1a(id) % personalities.length];
}

export function pairKey(a: string, b: string) {
  return 'pair:' + [a, b].sort().join(':');
}

export const PAIR_COMBOS = {
  battery_resonance: '黄金投捕共鸣',
  middle_infield_dp: '零秒二游双杀',
  twin_towers_hr: '核心双塔连轰',
};
export interface PairCombo {
  id: keyof typeof PAIR_COMBOS;
  playerAId: string;
  playerBId: string;
  chemistry: number;
}

function lineupPairs(state: GameState, lineup: Player[], pitcher: Player) {
  const positions = buildFieldDiamondSlots(lineup);
  const bat = (n: number) => lineup.find(p => p.battingOrder === n);
  const result: PairCombo[] = [];
  function add(id: PairCombo['id'], a: Player | null | undefined, b: Player | null | undefined, legacy: string) {
    if (!a || !b || a.id === b.id || a.suspendedMonths || b.suspendedMonths) return;
    const pairs = state.chemistryPairs ?? {};
    result.push({ id, playerAId: a.id, playerBId: b.id,
      chemistry: Math.max(pairs[pairKey(a.id, b.id)] ?? 0, pairs[legacy] ?? 0) });
  }
  if (pitcher.isStartingPitcher && (pitcher.position === 'P' || pitcher.isTwoWay || pitcher.assignedPosition === 'P')) {
    add('battery_resonance', pitcher, positions.C, 'battery:' + pitcher.id + ':' + positions.C?.id);
  }
  add('middle_infield_dp', positions.SS, positions['2B'], 'keystone:' + positions['2B']?.id + ':' + positions.SS?.id);
  add('twin_towers_hr', bat(3), bat(4), 'cleanup:' + [3,4,5].map(n => bat(n)?.id).join(':'));
  // A battery or middle infield may also occupy both cleanup slots.
  const best = new Map<string, number>();
  for (const p of result) {
    const key = pairKey(p.playerAId, p.playerBId);
    best.set(key, Math.max(best.get(key) ?? 0, p.chemistry));
  }
  for (const p of result) p.chemistry = best.get(pairKey(p.playerAId, p.playerBId))!;
  return result;
}

export function evaluateActivePairCombos(state: GameState, lineup: Player[], pitcher: Player) {
  return lineupPairs(state, lineup, pitcher).filter(pair => pair.chemistry >= 60);
}

export function currentPairs(state: GameState) {
  const lineup = state.roster.filter(p => p.battingOrder !== null);
  const pitcher = lineup.find(p => p.isStartingPitcher);
  return pitcher ? lineupPairs(state, lineup, pitcher) : [];
}

// Called before the existing positional counters advance. Never double-count one game.
export function advancePairChemistry(state: GameState) {
  const pairs = state.chemistryPairs ??= {};
  for (const pair of currentPairs(state)) {
    pairs[pairKey(pair.playerAId, pair.playerBId)] = pair.chemistry + 1;
  }
}

function makeSkit(state: GameState, a: Player, b: Player): LockerRoomSkit {
  const scenes = [
    ['最后一筐球', '天快黑了，角落里还剩一筐球。', '一起留下加练', '围坐复盘今天的训练'],
    ['雨天的暗号', '大雨封场，两人争着当教练。', '搭档练传接球', '教大家一套新暗号'],
    ['决胜一球', '两人盯着战术板，比分还差一分。', '模拟最后一个打席', '请两人讲解逆转方案'],
  ];
  const seed = fnv1a(state.honorRunId + ':scene:' + state.totalMonthsElapsed);
  const [title, intro, practice, share] = scenes[seed % scenes.length];
  const lines = PERSONALITY_META[a.personality ?? personalityForId(a.id)].quips;
  return {
    id: 'locker_' + state.totalMonthsElapsed, title: '更衣室 · ' + title,
    playerAId: a.id, playerBId: b.id,
    text: intro + a.name + '拍了拍' + b.name + '的肩膀「' + lines[seed % lines.length] + '」',
    choices: [
      { label: practice, chemistryGain: 30, moraleNote: '互相陪练，全队心情 +2', pointBonus: { stamina: 3 } },
      { label: share, chemistryGain: 18, moraleNote: '全队听得入神，心情 +5', pointBonus: { tactics: 6 } },
    ],
  };
}

export function maybeTriggerLockerSkit(state: GameState) {
  const month = state.totalMonthsElapsed;
  if (!month || month % 2 || state.lastLockerMonth === month || state.pendingLockerSkit || state.graduated) return null;
  const pool = state.roster.filter(p => !p.isProtagonist);
  if (pool.length < 2) return null;
  const random = mulberry32(fnv1a(state.honorRunId + ':locker:' + month));
  const a = pool.splice(Math.floor(random() * pool.length), 1)[0];
  const b = pool[Math.floor(random() * pool.length)];
  state.lastLockerMonth = month;
  return state.pendingLockerSkit = makeSkit(state, a, b);
}

export function hydrateBonds(state: GameState) {
  for (const p of [...state.roster, ...state.dynasty.alumniRoster.map(a => a.player),
      ...state.dynasty.pendingDraftProspects.map(a => a.player)]) {
    if (!p.isProtagonist && (!p.personality || !personalities.includes(p.personality))) p.personality = personalityForId(p.id);
  }
  state.retiredJerseys = loadSchoolJerseys(state);
  const skit = state.pendingLockerSkit;
  const find = (id?: string) => state.roster.find(p => p.id === id && !p.isProtagonist);
  const a = find(skit?.playerAId), b = find(skit?.playerBId);
  state.pendingLockerSkit = skit && state.totalMonthsElapsed > 0 && state.totalMonthsElapsed % 2 === 0 &&
    a && b && a !== b && skit.id === 'locker_' + state.totalMonthsElapsed
    ? makeSkit(state, a, b) : null;
  if (state.pendingLockerSkit) state.lastLockerMonth = state.totalMonthsElapsed;
}

export function resolveLockerSkit(state: GameState, choiceIdx: number) {
  const skit = state.pendingLockerSkit;
  if (!skit || (choiceIdx !== 0 && choiceIdx !== 1)) return false;
  state.pendingLockerSkit = null;
  const a = state.roster.find(p => p.id === skit.playerAId);
  const b = state.roster.find(p => p.id === skit.playerBId);
  if (!a || !b) return false;
  const choice = skit.choices[choiceIdx];
  const key = pairKey(a.id, b.id);
  const legacy = currentPairs(state).find(p => pairKey(p.playerAId, p.playerBId) === key);
  const pairs = state.chemistryPairs ??= {};
  pairs[key] = (legacy?.chemistry ?? pairs[key] ?? 0) + choice.chemistryGain;
  for (const p of state.roster) p.morale = Math.min(100, p.morale + (choiceIdx ? 5 : 2));
  for (const [pt, n] of Object.entries(choice.pointBonus ?? {})) state.points[pt as TrainingPointType] += n;
  state.newsTicker.unshift(a.name + ' × ' + b.name + ' 默契 +' + choice.chemistryGain + ' · ' + choice.moraleNote);
  state.newsTicker.splice(12);
  return true;
}

export function canRetireJersey(state: GameState, playerId: string, jerseyNumber?: number) {
  const p = state.dynasty.alumniRoster.find(a => a.player.id === playerId)?.player;
  const records = state.retiredJerseys ?? [];
  if (!p || records.length >= 6 || records.some(j => j.playerId === playerId && (!j.run || j.run === state.honorRunId))) return false;
  if (jerseyNumber !== undefined && (!Number.isInteger(jerseyNumber) || jerseyNumber < 1 ||
      jerseyNumber > 99 || records.some(j => j.jerseyNumber === jerseyNumber))) return false;
  return !!p.awards?.length || getPlayerOverall(p, state.equipmentStars, state) >= 90;
}

export function retireAlumniJersey(state: GameState, playerId: string, jerseyNumber: number) {
  const run = ensureHonorIdentity(state);
  state.retiredJerseys = loadSchoolJerseys(state);
  const p = state.dynasty.alumniRoster.find(a => a.player.id === playerId)?.player;
  if (!p || !Number.isInteger(jerseyNumber) || !canRetireJersey(state, playerId, jerseyNumber)) {
    return { ok: false, message: '请检查校友资格、背号和剩余名额。' };
  }
  const ovr = getPlayerOverall(p, state.equipmentStars, state);
  const titles = p.awards?.map(a => AWARDS[a.id]?.label).filter(Boolean);
  state.retiredJerseys.push({ run, playerId, jerseyNumber, playerName: p.name, ovr, position: p.position,
    retiredYear: state.year, titleSummary: [...new Set(titles)].join(' · ') || '传奇校友' });
  const message = '🏅 ' + p.name + ' 的 #' + jerseyNumber + ' 球衣永久退役！';
  state.newsTicker.unshift(message);
  state.newsTicker.splice(12);
  return { ok: true, message: message + (syncHonorWall(state) ? '' : ' 荣誉墙写入失败，请手动存档。') };
}

export function getRetiredJerseyBonuses(state: GameState, position: Position) {
  const count = Math.min(6, state.retiredJerseys?.filter(j => j.position === position).length ?? 0);
  return { expBonusPct: count * .08, statCapBonus: count };
}
