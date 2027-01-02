import { personalityForId } from './teammateBondEngine';
import { getActiveEquipmentSets } from '../data/equipmentSets';
import { getCoachTalentBonuses } from './coachTalentEngine';
import {
  AppearanceConfig,
  GameState,
  Player,
  PlayerStats,
  Position,
  ProtagonistConfig,
} from './types';
import { EQUIPMENT_MAP, HAIR_COLORS, UNIFORMS } from '../data/traits';
import { PLAYER_ARTWORK } from '../data/playerArtwork';
import { assignRosterArtwork, protagonistArtworkId } from './portraitAssignment';
import { getStatCapsForPlayer } from './progressionEngine';
import {
  ROOKIE_GIVEN_NAMES_MALE,
  ROOKIE_SURNAMES,
} from '../data/events';
import {
  getAptitudeDefenseMultiplier,
  getEquipmentStarMultiplier,
} from './depthProgressionEngine';

export const ALL_POSITIONS: Position[] = [
  'P',
  'C',
  '1B',
  '2B',
  '3B',
  'SS',
  'LF',
  'CF',
  'RF',
];

export const FIELD_POSITIONS: Position[] = [...ALL_POSITIONS];

const FIELD_ONLY_POSITIONS: Position[] = [
  'C',
  '1B',
  '2B',
  '3B',
  'SS',
  'LF',
  'CF',
  'RF',
];

export const EASTER_EGG_NAME = '华堂堂';
export const DEFAULT_SCHOOL_NAME = '上海申江中学';
export const DEFAULT_PROTAGONIST_NAME = '陆明轩';
export const EASTER_EGG_BONUS_FUNDS = 5000;
export const EASTER_EGG_EQUIPMENT_SET: readonly string[] = [
  'titanium_bat',
  'ace_glove',
  'light_cleats',
  'victory_charm',
];

export function isEasterEggName(name: string): boolean {
  return name.trim() === EASTER_EGG_NAME;
}

export function createProtagonist(config: ProtagonistConfig): Player {
  const cleanName = config.name.trim() || DEFAULT_PROTAGONIST_NAME;
  const easterEgg = isEasterEggName(cleanName);
  const explicitPortrait =
    config.portraitId && PLAYER_ARTWORK.some((a) => a.id === config.portraitId)
      ? config.portraitId
      : undefined;
  const portraitId =
    explicitPortrait ??
    protagonistArtworkId(config.appearance.hairStyle, config.position, easterEgg);

  if (easterEgg) {
    // 隐藏 SSR 传奇角色：华堂堂（Ace 顶级投手 + 双刀流强打）
    return {
      id: 'player_protagonist',
      portraitId,
      name: EASTER_EGG_NAME,
      gender: 'male',
      grade: 1,
      isProtagonist: true,
      isEasterEggSSR: true,
      isTwoWay: true,
      rarity: 'SSR',
      level: 1,
      exp: 0,
      growthPoints: 0,
      position: 'P',
      secondaryPositions: ['CF', '1B', '3B', 'RF'],
      appearance: { ...config.appearance },
      stats: {
        power: 94,
        contact: 92,
        speed: 88,
        defense: 86,
        arm: 95,
        velocity: 155, // 155km/h 初始，满级可达 168km/h
        control: 92,
        breaking: 94,
        stamina: 95,
        study: 88,
      },
      fatigue: 0,
      morale: 100,
      traits: ['dual_legend', 'absolute_ace', 'power_hitter'],
      equipmentIds: [...EASTER_EGG_EQUIPMENT_SET],
      suspendedMonths: 0,
      battingOrder: 4, // 四棒核心强打 + 先发王牌投手双刀流！
      isStartingPitcher: true,
      careerHR: 0,
      careerHits: 0,
      careerStrikeouts: 0,
      x: 6,
      y: 6,
      targetX: 8,
      targetY: 6,
      activityText: '传奇双刀流热身中',
    };
  }

  const isPitcher = config.position === 'P';
  return {
    id: 'player_protagonist',
    portraitId,
    name: cleanName,
    gender: 'male',
    grade: 1,
    isProtagonist: true,
    isEasterEggSSR: false,
    isTwoWay: false,
    rarity: 'SR',
    level: 1,
    exp: 0,
    growthPoints: 0,
    position: config.position,
    secondaryPositions: isPitcher ? ['RF'] : ['LF'],
    appearance: { ...config.appearance },
    stats: {
      power: isPitcher ? 46 : 62,
      contact: isPitcher ? 48 : 64,
      speed: 60,
      defense: 58,
      arm: isPitcher ? 66 : 58,
      velocity: isPitcher ? 137 : 122,
      control: isPitcher ? 62 : 42,
      breaking: isPitcher ? 60 : 38,
      stamina: 65,
      study: 66,
    },
    fatigue: 0,
    morale: 85,
    traits: [isPitcher ? 'doctor_k' : 'clutch_soul'],
    equipmentIds: [],
    suspendedMonths: 0,
    battingOrder: isPitcher ? 5 : 3,
    isStartingPitcher: isPitcher,
    careerHR: 0,
    careerHits: 0,
    careerStrikeouts: 0,
    x: 6,
    y: 6,
    targetX: 8,
    targetY: 6,
    activityText: '挥棒热身中',
  };
}

export function generateTeammate(
  id: string,
  position: Position,
  grade: 1 | 2 | 3,
  reputation: number,
  uniformId: string,
  random = Math.random
): Player {
  const randomInt = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
  const surname = ROOKIE_SURNAMES[randomInt(0, ROOKIE_SURNAMES.length - 1)];
  const given = ROOKIE_GIVEN_NAMES_MALE[randomInt(0, ROOKIE_GIVEN_NAMES_MALE.length - 1)];

  const repBonus = Math.min(24, Math.floor(reputation / 7));
  const gradeBonus = (grade - 1) * 5;
  const isSR = random() < 0.2 + reputation / 350;
  const rarity = isSR ? 'SR' : 'R';
  const rarityBonus = isSR ? 8 : 0;
  const base = 36 + repBonus + gradeBonus + rarityBonus;
  const isP = position === 'P';

  const appearance: AppearanceConfig = {
    hairStyle: randomInt(0, 7),
    hairColor: HAIR_COLORS[randomInt(0, HAIR_COLORS.length - 1)],
    eyeStyle: randomInt(0, 3),
    accessory: random() < 0.22 ? randomInt(1, 3) : 0,
    uniformId: uniformId || UNIFORMS[0].id,
  };

  return {
    id,
    personality: personalityForId(id),
    name: `${surname}${given}`,
    gender: 'male',
    grade,
    isProtagonist: false,
    isEasterEggSSR: false,
    isTwoWay: false,
    rarity,
    level: 1,
    exp: 0,
    growthPoints: 0,
    position,
    secondaryPositions: [],
    appearance,
    stats: {
      power: Math.min(95, (isP ? base - 10 : base) + randomInt(-6, 10)),
      contact: Math.min(95, (isP ? base - 8 : base + 2) + randomInt(-6, 10)),
      speed: Math.min(95, base + randomInt(-8, 10)),
      defense: Math.min(95, base + randomInt(-6, 10)),
      arm: Math.min(95, base + randomInt(-6, 10)),
      velocity: isP
        ? Math.min(156, 126 + Math.floor(repBonus * 0.6) + gradeBonus + randomInt(0, 8))
        : 118 + randomInt(0, 8),
      control: Math.min(95, (isP ? base + 4 : 35) + randomInt(-5, 8)),
      breaking: Math.min(95, (isP ? base + 2 : 30) + randomInt(-5, 8)),
      stamina: Math.min(95, base + 4 + randomInt(-5, 10)),
      study: Math.min(95, 48 + randomInt(-10, 26)),
    },
    fatigue: randomInt(0, 12),
    morale: randomInt(70, 90),
    traits: isSR ? [isP ? 'iron_arm' : 'spray_hitter'] : [],
    equipmentIds: [],
    suspendedMonths: 0,
    battingOrder: null,
    isStartingPitcher: false,
    careerHR: 0,
    careerHits: 0,
    careerStrikeouts: 0,
    x: randomInt(2, 16),
    y: randomInt(2, 11),
    targetX: randomInt(2, 16),
    targetY: randomInt(2, 11),
    activityText: '自主训练中',
  };
}

export function createInitialRoster(protagonist: Player, random = Math.random): Player[] {
  const roster: Player[] = [protagonist];
  const remainingPositions = ALL_POSITIONS.filter(
    (p) => p !== protagonist.position
  );

  // Fill remaining 8 starting positions (all grade 1 or 2 so they grow with protagonist!)
  remainingPositions.forEach((pos, idx) => {
    const grade: 1 | 2 = idx < 4 ? 1 : 2;
    const p = generateTeammate(
      `player_init_${idx + 1}`,
      pos,
      grade,
      0,
      protagonist.appearance.uniformId, random
    );
    roster.push(p);
  });

  // Add 2 bench players (1 relief pitcher + 1 utility batter)
  roster.push(
    generateTeammate(
      'player_bench_p',
      'P',
      1,
      0,
      protagonist.appearance.uniformId, random
    )
  );
  roster.push(
    generateTeammate(
      'player_bench_b',
      'LF',
      1,
      0,
      protagonist.appearance.uniformId, random
    )
  );

  assignRosterArtwork(roster);
  assignDefaultLineup(roster);
  return roster;
}

export function assignDefaultLineup(roster: Player[]): void {
  const eligible = roster.filter((p) => p.suspendedMonths === 0);
  const pool = eligible.length >= 9 ? eligible : roster;

  // Reset
  roster.forEach((p) => {
    p.battingOrder = null;
    p.isStartingPitcher = false;
  });

  // Choose starting pitcher (prioritize protagonist if P or two-way, else highest pitching score)
  const pitchers = [...pool].sort((a, b) => {
    const scoreA =
      (a.isProtagonist && (a.position === 'P' || a.isTwoWay) ? 1000 : 0) +
      (a.position === 'P' ? 200 : 0) +
      a.stats.velocity +
      a.stats.control +
      a.stats.breaking;
    const scoreB =
      (b.isProtagonist && (b.position === 'P' || b.isTwoWay) ? 1000 : 0) +
      (b.position === 'P' ? 200 : 0) +
      b.stats.velocity +
      b.stats.control +
      b.stats.breaking;
    return scoreB - scoreA;
  });

  const ace = pitchers[0];
  if (ace) {
    ace.isStartingPitcher = true;
  }

  // Pick top 9 batters (always include ace & protagonist)
  const sortedBatters = [...pool].sort((a, b) => {
    const prioA = a.isProtagonist || a.isStartingPitcher ? 500 : 0;
    const prioB = b.isProtagonist || b.isStartingPitcher ? 500 : 0;
    const batA = a.stats.power * 1.2 + a.stats.contact * 1.2 + a.stats.speed * 0.6;
    const batB = b.stats.power * 1.2 + b.stats.contact * 1.2 + b.stats.speed * 0.6;
    return prioB + batB - (prioA + batA);
  });

  const starters = sortedBatters.slice(0, 9);
  // Order batters smartly: 4th = highest power, 1st = highest speed, etc.
  const ordered = [...starters].sort(
    (a, b) => b.stats.power + b.stats.contact - (a.stats.power + a.stats.contact)
  );
  // Put strongest hitter at cleanup (4th), fastest at 1st
  if (ordered.length === 9) {
    const cleanup = ordered[0];
    const rest = ordered.slice(1);
    rest.sort((a, b) => b.stats.speed - a.stats.speed);
    const leadoff = rest[0];
    const others = rest.slice(1);
    const finalOrder = [
      leadoff,
      others[0],
      others[1],
      cleanup,
      others[2],
      others[3],
      others[4],
      others[5],
      others[6],
    ];
    finalOrder.forEach((p, idx) => {
      p.battingOrder = idx + 1;
    });
  } else {
    starters.forEach((p, idx) => {
      p.battingOrder = idx + 1;
    });
  }
}

export function getEffectiveStats(
  player: Player,
  equipmentStars?: Record<string, number>,
  state?: GameState,
  physicalVelocity = false
): PlayerStats {
  const s: PlayerStats = { ...player.stats };
  for (const eqId of new Set(player.equipmentIds)) {
    const eq = EQUIPMENT_MAP.get(eqId);
    if (!eq) continue;
    const star = equipmentStars?.[eqId] ?? 1;
    const heirloom = state && eqId.startsWith('heirloom_') ? getCoachTalentBonuses(state).heirloomMultiplier : 1;
    const mult = getEquipmentStarMultiplier(star) * heirloom;
    for (const [k, v] of Object.entries(eq.statBonus)) {
      const key = k as keyof PlayerStats;
      if (typeof v === 'number') {
        s[key] += Math.round(v * mult);
      }
    }
    // ★5 max-star bonus perk (+4 to primary stat)
    if (star >= 5) {
      if (eq.slot === 'bat') s.power += 4;
      else if (eq.slot === 'glove') s.control += 4;
      else if (eq.slot === 'cleats') s.speed += 4;
      else if (eq.slot === 'charm') s.stamina += 4;
    }
  }
  const sets = getActiveEquipmentSets(player);
  for (const [key, value] of Object.entries(sets.statBonus)) {
    if (physicalVelocity && key === 'velocity') continue; // Radar excludes temporary resonance.
    s[key as keyof PlayerStats] += value;
  }
  const aptGrade = player.positionAptitudes?.[player.position] ?? 'S';
  const aptMult = getAptitudeDefenseMultiplier(aptGrade);
  if (aptMult !== 1) {
    s.defense = Math.round(s.defense * aptMult);
  }
  // Keep fractional gains from forging above the training cap, even for small bonuses.
  const { statCap, velCap } = getStatCapsForPlayer(player, state);
  for (const key of Object.keys(s) as (keyof PlayerStats)[]) {
    if (key === 'study') continue;
    const cap = key === 'velocity' ? velCap : statCap;
    if (s[key] > cap) {
      const overflow = Math.min(20, (s[key] - cap) * 0.35);
      s[key] = Math.round((cap + overflow) * 100) / 100;
    }
  }
  s.study = Math.min(100, s.study);
  s.velocity = Math.min(168, s.velocity);
  return s;
}

export function getPlayerOverall(
  player: Player,
  equipmentStars?: Record<string, number>,
  state?: GameState
): number {
  const s = getEffectiveStats(player, equipmentStars, state);
  const batScore = (s.power + s.contact + s.speed + s.defense + s.arm) / 5;
  const pitchScore =
    ((s.velocity - 105) * 1.5 + s.control + s.breaking + s.stamina) / 4;
  if (player.isTwoWay) {
    return Math.round(Math.max(batScore, pitchScore) * 0.65 + Math.min(batScore, pitchScore) * 0.45);
  }
  if (player.position === 'P') {
    return Math.round(pitchScore);
  }
  return Math.round(batScore);
}

export function getTeamRating(
  roster: Player[],
  equipmentStars?: Record<string, number>,
  state?: GameState
): number {
  const active = roster.filter((p) => p.battingOrder !== null || p.isStartingPitcher);
  const list = active.length > 0 ? active : roster;
  if (list.length === 0) return 40;
  const avg =
    list.reduce((sum, p) => sum + getPlayerOverall(p, equipmentStars, state), 0) / list.length;
  return Math.round(avg);
}

export function setStartingPitcher(roster: Player[], playerId: string): void {
  const target = roster.find((p) => p.id === playerId && p.suspendedMonths === 0);
  if (!target) return;
  const prevStarter = roster.find((p) => p.isStartingPitcher);
  roster.forEach((p) => {
    p.isStartingPitcher = p.id === target.id;
  });
  if (target.battingOrder === null) {
    if (prevStarter && prevStarter.battingOrder !== null && prevStarter.id !== target.id) {
      target.battingOrder = prevStarter.battingOrder;
      prevStarter.battingOrder = null;
    } else {
      const slot9 = roster.find((p) => p.battingOrder === 9);
      if (slot9) slot9.battingOrder = null;
      target.battingOrder = 9;
    }
  }
}

export function swapBattingOrder(
  roster: Player[],
  orderA: number,
  orderB: number
): void {
  if (orderA === orderB || orderA < 1 || orderA > 9 || orderB < 1 || orderB > 9) {
    return;
  }
  const playerA = roster.find((p) => p.battingOrder === orderA);
  const playerB = roster.find((p) => p.battingOrder === orderB);
  if (!playerA || !playerB) return;
  playerA.battingOrder = orderB;
  playerB.battingOrder = orderA;
}

export function buildFieldDiamondSlots(
  roster: Player[]
): Record<Position, Player | null> {
  const slots: Record<Position, Player | null> = {
    P: null,
    C: null,
    '1B': null,
    '2B': null,
    '3B': null,
    SS: null,
    LF: null,
    CF: null,
    RF: null,
  };

  const active = roster.filter((p) => p.suspendedMonths === 0);
  const pitcher =
    active.find((p) => p.isStartingPitcher) ||
    active.find((p) => p.battingOrder !== null && (p.position === 'P' || p.isTwoWay)) ||
    active.find((p) => p.battingOrder !== null) ||
    null;

  slots.P = pitcher;

  const pool = active
    .filter((p) => p.battingOrder !== null && p.id !== pitcher?.id)
    .sort((a, b) => (a.battingOrder ?? 99) - (b.battingOrder ?? 99));
  const placedIds = new Set<string>();

  // Pass 1: exact match on explicit assignedPosition (falling back to natural position)
  for (const pos of FIELD_ONLY_POSITIONS) {
    const match = pool.find(
      (p) => !placedIds.has(p.id) && (p.assignedPosition ?? p.position) === pos
    );
    if (match) {
      slots[pos] = match;
      placedIds.add(match.id);
    }
  }

  // Pass 2: secondary position affinity when no explicit override was set
  for (const pos of FIELD_ONLY_POSITIONS) {
    if (slots[pos]) continue;
    const match = pool.find(
      (p) =>
        !placedIds.has(p.id) &&
        !p.assignedPosition &&
        p.secondaryPositions.includes(pos)
    );
    if (match) {
      slots[pos] = match;
      placedIds.add(match.id);
    }
  }

  // Pass 3: fill any remaining empty slots so all active starters appear on the field
  for (const pos of FIELD_ONLY_POSITIONS) {
    if (slots[pos]) continue;
    const next = pool.find((p) => !placedIds.has(p.id));
    if (next) {
      slots[pos] = next;
      placedIds.add(next.id);
    }
  }

  return slots;
}

export function assignFieldPositionPlayer(
  roster: Player[],
  slotPosition: Position,
  playerId: string
): void {
  const target = roster.find((p) => p.id === playerId && p.suspendedMonths === 0);
  if (!target) return;

  if (slotPosition === 'P') {
    const prevStarter = roster.find((p) => p.isStartingPitcher);
    setStartingPitcher(roster, playerId);
    target.assignedPosition = 'P';
    if (prevStarter && prevStarter.id !== target.id) {
      if (prevStarter.battingOrder === null || prevStarter.assignedPosition === 'P') {
        prevStarter.assignedPosition = undefined;
      }
    }
    return;
  }

  // Starting pitcher cannot be moved to another slot without first selecting a replacement pitcher at P
  if (target.isStartingPitcher) return;

  const slots = buildFieldDiamondSlots(roster);
  const occupant = slots[slotPosition];
  if (occupant?.id === target.id) return;

  if (target.battingOrder === null) {
    const usedOrders = new Set(
      roster.map((p) => p.battingOrder).filter((n): n is number => n !== null)
    );
    const openOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => !usedOrders.has(n));
    const orderToUse = occupant ? (occupant.battingOrder ?? openOrder ?? 9) : (openOrder ?? 9);
    if (occupant) {
      occupant.battingOrder = null;
      occupant.assignedPosition = undefined;
    }
    target.battingOrder = orderToUse;
    target.assignedPosition = slotPosition;
    return;
  }

  const targetSlot = FIELD_POSITIONS.find(
    (pos) => pos !== 'P' && slots[pos]?.id === target.id
  );
  target.assignedPosition = slotPosition;
  if (occupant && targetSlot) {
    occupant.assignedPosition = targetSlot;
  }
}
