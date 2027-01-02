import { getActiveEquipmentSets } from '../data/equipmentSets';
import { advancePairChemistry, evaluateActivePairCombos } from './teammateBondEngine';
import { recordQuestProgress } from './questEngine';
import { adjustIncome, hasModifier, scenarioOpponent } from './scenarioEngine';
import { mulberry32 } from './seededRandom';
import {
  ClutchPrompt,
  ClutchDuelOutcome,
  EquipmentDef,
  GameState,
  MatchState,
  MatchTactic,
  MatchTournamentType,
  Player,
  RivalSchoolDef,
  TrainingPointType,
} from './types';
import { isCorner, pitchChoices, shouldTriggerClutchDuel, type DuelSettings } from './clutchDuelEngine';
import { createBoxScore, enterPitcher, moveRunners, pitchSample, recordAppearance } from './matchBoxScore';
import { getCoachTalentBonuses } from './coachTalentEngine';
import { PITCH_MAP } from '../data/pitches';
import { seasonOf } from './awardsEngine';
import { EQUIPMENT_MAP } from '../data/traits';
import { getEffectiveStats } from './protagonist';
import { addManagerAffection, getManagerPassiveBonuses } from './managerEngine';
import {
  addSponsorSatisfaction,
  computeMonthlySponsorSummary,
  sponsorshipMultiplier,
} from './managementEngine';
import { addConsumableToInventory, grantPlayerExp } from './progressionEngine';
import {
  computeActiveChemistry,
  computePitchArsenalMatchBonus,
  getTraitStarMultiplier,
  incrementMatchChemistry,
  syncPlayerBreakthroughProgress,
} from './depthProgressionEngine';
import { CONSUMABLE_MAP, rollPostMatchConsumables } from '../data/consumables';
import { MANAGER_MAP } from '../data/managers';

import { applyMatchHighlight, getHeroineActivePerks, heroineForManager } from './romanceEngine';
import { evaluateMatchCutin } from './animationV4';
import { HEROINE_IDS } from '../data/heroinesV4';
import { getRivalForSchool } from './storyEngine';
import { beginDuel, createZone, finishDuel } from './zoneAndSignatureEngine';
import { CAMP_DRILLS, recordNewspaperIssue, updateNationalRankings } from './v4GameplayEngine';

export const TACTIC_META: Record<
  MatchTactic,
  { name: string; desc: string; isOffense: boolean; isSpecial?: boolean }
> = {
  power_swing: {
    name: '全力强振',
    desc: '本垒打与长打概率大幅上升，但三振风险略增',
    isOffense: true,
  },
  contact_hit: {
    name: '巧打安打',
    desc: '稳健击中球心，安打率高、不易双杀',
    isOffense: true,
  },
  bunt: {
    name: '牺牲触击',
    desc: '牺牲自己把垒上跑者推进一垒，稳步得分',
    isOffense: true,
  },
  steal: {
    name: '果断盗垒',
    desc: '利用跑垒速度推进垒包，打乱对方投手节奏',
    isOffense: true,
  },
  pitch_challenge: {
    name: '正面决胜',
    desc: '全力直球压制，高三振率，略有长打风险',
    isOffense: false,
  },
  pitch_corner: {
    name: '边角吊打',
    desc: '精密控球与变化球诱敌，有效降低长打率',
    isOffense: false,
  },
  intentional_walk: {
    name: '敬远保送',
    desc: '避开对方重炮手，抓下一棒制造双杀机会',
    isOffense: false,
  },
  infield_in: {
    name: '趋前防守',
    desc: '防止三垒跑者轻松回本垒得分，压制滚地球',
    isOffense: false,
  },
  change_pitcher: {
    name: '更换投手',
    desc: '派上体力充沛的后援投手稳住局面',
    isOffense: false,
  },
  youth_spirit: {
    name: '青春魂·必杀',
    desc: '消耗60点士气！全属性爆发，触发王牌必杀演出！',
    isOffense: true,
    isSpecial: true,
  },
  manager_cheer: {
    name: '经理人应援',
    desc: '经理人 Lv.4 可发动专属强力应援！',
    isOffense: true,
    isSpecial: true,
  },
};

function getLineup(roster: Player[]): Player[] {
  const starters = roster
    .filter((p) => p.battingOrder !== null)
    .sort((a, b) => (a.battingOrder ?? 99) - (b.battingOrder ?? 99));
  if (starters.length >= 9) return starters.slice(0, 9);
  return roster.slice(0, 9);
}

function getStartingPitcher(roster: Player[]): Player {
  return (
    roster.find((p) => p.isStartingPitcher) ||
    roster.find((p) => p.position === 'P') ||
    roster[0]
  );
}

export function hasSummerGuard(state: GameState) {
  return state.roster.some(p => p.equipmentIds.includes('heirloom_xiaoxia'));
}

function summerMultiplier(state: GameState) {
  return getCoachTalentBonuses(state).heirloomMultiplier * Math.max(0, ...state.roster
    .filter(p => p.equipmentIds.includes('heirloom_xiaoxia'))
    .map(p => 1 + getActiveEquipmentSets(p).heirloomAmplifyPct));
}

export function createMatchState(
  state: GameState,
  rival: RivalSchoolDef,
  tournament: MatchTournamentType,
  roundName: string
): MatchState {
  rival = scenarioOpponent(state, rival);
  const pitcher = getStartingPitcher(state.roster);
  const pStats = getEffectiveStats(pitcher, state.equipmentStars, state);
  const lineup = getLineup(state.roster);

  return {
    rival,
    tournament,
    roundName,
    zone: createZone(),
    boxScore: createBoxScore(lineup, pitcher),
    pairCallouts: evaluateActivePairCombos(state, lineup, pitcher),
    clutchDuelCount: 0,
    inning: 1,
    isTop: true, // Top = rival bats, Bottom = player bats
    outs: 0,
    bases: [false, false, false],
    playerScore: 0,
    rivalScore: 0,
    playerInningScores: Array(9).fill(0),
    rivalInningScores: Array(9).fill(0),
    playerHits: 0,
    rivalHits: 0,
    playerBatterIdx: 0,
    participantIds: Array.from(new Set([...lineup.map(p => p.id), pitcher.id])),
    pitcherId: pitcher.id,
    pitcherStaminaLeft: Math.max(40, pStats.stamina + 25),
    spiritGauge: (HEROINE_IDS.some(id => getHeroineActivePerks(state, id).guard) ? 50 : 35)
      + Math.round(15 * summerMultiplier(state))
      + Math.max(0, ...lineup.map(p => getActiveEquipmentSets(p).initialSpirit)),
    managerCheerUsed: false,
    managerCheerCount: 0,
    crisisCheerCount: 0,
    speed: 1,
    pausedForClutch: null,
    pendingTactic: null,
    finished: false,
    playerWon: false,
    logs: [
      ...(getHeroineActivePerks(state, 'zhiqiu').maxed ? [{
        inning: 1, isTop: true,
        text: `知秋的赛前侦察 · ${rival.style}，王牌球速 ${rival.aceVelocity} km/h。${rival.aceVelocity >= 145 ? '缩短挥棒，优先巧打。' : '看准直球，尝试强振。'}`,
      }] : []),
      {
        inning: 1,
        isTop: true,
        text: `⚾ ${roundName} 正式开球！${state.schoolName} VS ${rival.name}（先发投手：${pitcher.name}${pitcher.isEasterEggSSR ? ' [SSR双刀流ACE]' : ''}）`,
        highlight: 'special',
      },
    ],
    fastballCutinCount: 0,
    sonicAceTriggered: false,
    lastPlayAnim: { type: 'idle', label: '比赛开始', timestamp: Date.now() },
  };
}

function managerCheerCount(match: MatchState) {
  return match.managerCheerCount ?? Number(match.managerCheerUsed);
}

function buildClutchPrompt(
  match: MatchState,
  state: GameState,
  batter: Player | null,
  pitcher: Player
): ClutchPrompt {
  const isPlayerBatting = !match.isTop;
  const pMaxStam = Math.max(40, getEffectiveStats(pitcher, state.equipmentStars, state).stamina + 25);
  const staminaPct = Math.round((match.pitcherStaminaLeft / pMaxStam) * 100);
  const bonuses = getManagerPassiveBonuses(state);
  const canCheer = bonuses.canUseActiveSkill && managerCheerCount(match) < getCoachTalentBonuses(state).cheerMaxTriggers;
  const [b1, b2, b3] = match.bases;
  const basesLoaded = b1 && b2 && b3;
  const runnerInScoring = b2 || b3;

  if (isPlayerBatting) {
    const tactics: MatchTactic[] = ['power_swing', 'contact_hit'];
    if ((b1 || b2 || b3) && match.outs < 2) tactics.push('bunt');
    if ((b1 || b2) && match.outs < 2) tactics.push('steal');
    if (match.spiritGauge >= 60) tactics.push('youth_spirit');
    if (canCheer) {
      tactics.push('manager_cheer');
    }

    let recommended: MatchTactic = 'contact_hit';
    let hint = '推荐【巧打安打】：稳健把球送进外野，串联攻势得分！';
    if (match.spiritGauge >= 60 && (basesLoaded || match.inning >= 7)) {
      recommended = 'youth_spirit';
      hint = '士气已满！强烈推荐发动【青春魂·必杀】一举击溃对手！';
    } else if (b3 && match.outs < 2) {
      recommended = 'contact_hit';
      hint = '三垒有人且不到2出局！推荐【巧打安打】或【牺牲触击】大概率送回1分！';
    } else if (batter && getEffectiveStats(batter, state.equipmentStars, state).power >= 75) {
      recommended = 'power_swing';
      hint = `${batter.name} 力量出众！推荐【全力强振】冲击全垒打！`;
    }

    return {
      inning: match.inning,
      isTop: match.isTop,
      isPlayerBatting: true,
      outs: match.outs,
      bases: [...match.bases] as [boolean, boolean, boolean],
      batterName: batter ? batter.name : '打者',
      pitcherName: match.rival.aceName,
      pitcherStaminaPct: 70,
      situationText: basesLoaded
        ? `第${match.inning}局下半 · ${match.outs}出局满垒绝佳机会！`
        : runnerInScoring
          ? `第${match.inning}局下半 · ${match.outs}出局得点圈有人！`
          : `第${match.inning}局下半 · 关键追分/制胜时刻！`,
      beginnerHint: hint,
      recommendedTactic: recommended,
      availableTactics: tactics,
    };
  } else {
    const tactics: MatchTactic[] = [
      'pitch_challenge',
      'pitch_corner',
      'infield_in',
      'intentional_walk',
      'change_pitcher',
    ];
    if (match.spiritGauge >= 60) tactics.push('youth_spirit');
    if (canCheer) {
      tactics.push('manager_cheer');
    }

    let recommended: MatchTactic = 'pitch_corner';
    let hint = '推荐【边角吊打】：用变化球诱使对手打出软弱滚地球。';
    if (staminaPct <= 28) {
      recommended = 'change_pitcher';
      hint = `投手 ${pitcher.name} 体力仅剩 ${staminaPct}%！推荐【更换投手】避免失分。`;
    } else if (b3 && match.outs < 2) {
      recommended = 'infield_in';
      hint = '对手三垒有人！推荐【趋前防守】封锁本垒得分路线。';
    } else if (pitcher.isEasterEggSSR || getEffectiveStats(pitcher, state.equipmentStars, state).velocity >= 148) {
      recommended = 'pitch_challenge';
      hint = `王牌 ${pitcher.name} 球威惊人！推荐【正面决胜】直接三振对手！`;
    }

    return {
      inning: match.inning,
      isTop: match.isTop,
      isPlayerBatting: false,
      outs: match.outs,
      bases: [...match.bases] as [boolean, boolean, boolean],
      batterName: `${match.rival.name}中心棒次`,
      pitcherName: pitcher.name,
      pitcherStaminaPct: staminaPct,
      situationText:
        staminaPct <= 28
          ? `第${match.inning}局上半 · 投手体力告急！`
          : basesLoaded
            ? `第${match.inning}局上半 · ${match.outs}出局满垒危机！`
            : `第${match.inning}局上半 · 对手得点圈威胁！`,
      beginnerHint: hint,
      recommendedTactic: recommended,
      availableTactics: tactics,
    };
  }
}

export function shouldTriggerClutch(
  match: MatchState,
  pitcher: Player,
  equipmentStars?: Record<string, number>,
  state?: GameState
): boolean {
  if (match.finished || match.pendingTactic) return false;
  const pMaxStam = Math.max(40, getEffectiveStats(pitcher, equipmentStars, state).stamina + 25);
  const staminaPct = (match.pitcherStaminaLeft / pMaxStam) * 100;
  const [b1, b2, b3] = match.bases;
  const basesLoaded = b1 && b2 && b3;
  const scoringPos = b2 || b3;
  const closeGame = Math.abs(match.playerScore - match.rivalScore) <= 2;

  if (!match.isTop && (basesLoaded || (scoringPos && match.inning >= 6))) {
    return true;
  }
  if (!match.isTop && match.inning >= 8 && closeGame && match.outs === 0) {
    return true;
  }
  if (match.isTop && (basesLoaded || (scoringPos && match.inning >= 7 && closeGame))) {
    return true;
  }
  if (match.isTop && staminaPct <= 25 && match.outs === 0) {
    return true;
  }
  return false;
}

function isMaxGear(state: GameState, player: Player, slot: EquipmentDef['slot']) {
  return player.equipmentIds.some(id =>
    EQUIPMENT_MAP.get(id)?.slot === slot && state.equipmentStars?.[id] === 5);
}

function energyCost(state: GameState, player: Player, cost: number) {
  const summer = player.equipmentIds.includes('heirloom_xiaoxia')
    ? 1 - .30 * getCoachTalentBonuses(state).heirloomMultiplier * (1 + getActiveEquipmentSets(player).heirloomAmplifyPct) : 1;
  const wing = player.equipmentIds.includes('sonic_wing_cleats') ? 0.8 : 1;
  const forged = isMaxGear(state, player, 'cleats') ? 0.88 : 1;
  return Math.round(cost * summer * wing * forged * (hasModifier(state, 'mod_heavy_fatigue') ? 1.25 : 1) * 100) / 100;
}

// The engine resolves a plate appearance in one step. Simulate its pitch count
// for the notebook and ace set. Outs are not strikes.
export function duelEquipment(state: GameState, player: Player, match: MatchState, twoStrikes = false) {
  const baseStats = getEffectiveStats(player, state.equipmentStars, state);
  const { defenseBonus, heirloomMultiplier: coachMultiplier } = getCoachTalentBonuses(state);
  const sets = getActiveEquipmentSets(player);
  const heirloomMultiplier = coachMultiplier * (1 + sets.heirloomAmplifyPct);
  const stats = { ...baseStats, defense: baseStats.defense * (1 + defenseBonus) };
  const items = player.equipmentIds;
  const highlight = items.includes('heirloom_zhixia') &&
    (match.inning >= 7 || match.bases.every(Boolean) || match.playerScore === match.rivalScore);
  const tactic = items.includes('heirloom_zhiqiu') && (match.bases[1] || match.bases[2] || twoStrikes);
  const prestige = items.includes('heirloom_zhaoning') &&
    (!!match.rival.proWorldAce || !!getRivalForSchool(match.rival.id) || (match.tournament !== 'practice' && match.rival.teamRating >= 80));
  const highlightMult = 1 + .16 * heirloomMultiplier;
  const prestigeMult = 1 + .18 * heirloomMultiplier;
  if (highlight) {
    for (const key of Object.keys(stats) as (keyof typeof stats)[]) {
      if (key !== 'velocity') stats[key] *= highlightMult;
    }
  }
  if (tactic) {
    stats.control *= 1 + .18 * heirloomMultiplier;
    stats.contact *= 1 + .18 * heirloomMultiplier;
  }
  if (prestige) stats.power *= prestigeMult;
  const velocityMult = (highlight ? highlightMult : 1) * (prestige ? prestigeMult : 1);
  stats.velocity = Math.min(168, 108 + (baseStats.velocity - 108) * velocityMult);
  if ((match.inning >= 7 || match.bases.every(Boolean)) && isMaxGear(state, player, 'charm')) {
    stats.control += 6;
    stats.contact += 6;
  }
  return {
    baseStats, stats, highlight, tactic, prestige, sets,
    opponent: match.rival.teamRating - (prestige ? 6 * heirloomMultiplier : 0),
    slugging: items.includes('heirloom_yuzhi') ? 1 + .15 * heirloomMultiplier : 1,
  };
}

// The outcome roll checks homers first. Always reserve a share of hits for 1B/2B.
export function homeRunProbability(hitProb: number, rawHrProb: number, multiplier: number) {
  return Math.min(0.36, hitProb * 0.65, Math.max(0.02, rawHrProb) * multiplier);
}

// Preserve 27% hits and 4% HR at parity. The tails approach a floor gradually,
// so even a late-game ace can still benefit from a signature move or Zone.
export function pitchingProbabilities(pitchPower: number, opponent: number, tacticMult = 1) {
  const edge = pitchPower - opponent;
  const hitProb = (0.05 + 0.50 / (1 + (0.28 / 0.22) * Math.exp(edge / 30))) / tacticMult;
  const hrProb = 0.003 + 0.157 / (1 + (0.12 / 0.037) * Math.exp(edge / 23));
  return { hitProb, hrProb: Math.min(hitProb * 0.65, hrProb) };
}

export function stepMatchPlateAppearance(
  match: MatchState,
  state: GameState,
  chosenTactic?: MatchTactic | null,
  skipClutchCheck = false,
  reducedMotion = false,
  duelResult?: ClutchDuelOutcome,
  settings?: DuelSettings
): MatchState {
  if (match.finished || match.boxScore.settlement) return match;
  const pending = match.clutchDuel;
  if (pending && !skipClutchCheck && !duelResult) return match;
  match.clutchDuel = undefined;
  match.lastVoiceCue = undefined;
  match.zoneAwakened = false;
  match.lastCutin = null;
  match.duelDisplay = undefined;
  match.pairCallouts = undefined;

  const lineup = getLineup(state.roster);
  const pitcher =
    state.roster.find((p) => p.id === match.pitcherId) ||
    getStartingPitcher(state.roster);
  const batter = lineup[match.playerBatterIdx % lineup.length];

  const talents = getCoachTalentBonuses(state);
  const tactic = chosenTactic ?? match.pendingTactic;
  match.pausedForClutch = null;
  match.pendingTactic = null;

  // Check clutch moment if no tactic already applied
  if (!duelResult && !pending && !tactic && !skipClutchCheck && shouldTriggerClutch(match, pitcher, state.equipmentStars, state)) {
    // The active manager is on the sideline. A passive cheer is separate from her manual skill.
    const heroineId = heroineForManager(state.activeManagerId);
    const crisis = (match.isTop && match.bases.every(Boolean) && match.playerScore - match.rivalScore <= 3)
      || (match.inning >= 7 && match.playerScore < match.rivalScore);
    const cheers = match.crisisCheerCount ?? Number(!!match.crisisCheerUsed);
    if (crisis && heroineId && cheers < talents.cheerMaxTriggers && match.spiritGauge < 100) {
      const cheer = evaluateMatchCutin({
        ...match, play: 'crisis', heroineId, bondLevel: state.romance[heroineId].bondLevel,
      });
      if (cheer) {
        match.crisisCheerCount = cheers + 1;
        match.crisisCheerUsed = true;
        match.spiritGauge = 100;
        match.lastCutin = reducedMotion ? null : cheer;
        match.logs.push({ inning: match.inning, isTop: match.isTop,
          text: cheer.title + '！全队士气升至 100！', highlight: 'special' });
      }
    }
    match.pausedForClutch = buildClutchPrompt(match, state, batter, pitcher);
    return match;
  }

  const relief = tactic === 'change_pitcher' && match.isTop ? state.roster.find(
    p => p.id !== pitcher.id && (p.position === 'P' || p.isTwoWay) && p.suspendedMonths === 0
  ) : undefined;
  const actor = match.isTop ? relief ?? pitcher : batter;
  const crisis = match.bases.every(Boolean) ||
    (match.inning >= 7 && Math.abs(match.playerScore - match.rivalScore) <= 2);
  const signature = state.v4Gameplay.signatures[actor.id];
  const mode = match.isTop ? 'pitching' : 'batting';
  // A tactic prompt comes first. Defer all costs and runner changes until
  // manual input or one-click auto resolves this same plate appearance.
  const specialPlay = tactic === 'intentional_walk' || tactic === 'steal' ||
    (tactic === 'bunt' && match.outs < 2 && match.bases.some(Boolean));
  if (settings && !pending && !duelResult && !specialPlay && !reducedMotion &&
      shouldTriggerClutchDuel(match, { ...state, settings }, !match.isTop)) {
    const preview = beginDuel(match.zone, actor.id, match.isTop ? 'pitch' : 'batting', crisis,
      signature, duelEquipment(state, actor, match).highlight, talents);
    const insight = actor.equipmentIds.includes('heirloom_zhiqiu') || state.romance.zhiqiu.bondLevel >= 3;
    const sample = pitchSample(match);
    match.clutchDuel = {
      mode, playerId: actor.id, targetZone: sample.zone, insight, zoneActive: preview.turns > 0,
      focusZone: insight || sample.hint ? sample.zone : (sample.zone + 1) % 9,
    };
    match.pendingTactic = tactic;
    match.clutchDuelCount++;
    return match;
  }
  // The same daily plate appearance has the same rolls even after a tactic prompt.
  const rand = match.rival.dailyChallengeDate
    ? mulberry32(match.boxScore.sampleSeed + match.playerBatterIdx + match.boxScore.rivalBatterIdx)
    : Math.random;
  const trick = state.scenarioId === 'trick_pitch';
  const grade = duelResult?.grade;
  const perfectBonus = grade === 'perfect' && hasModifier(state, 'mod_clutch_hard') ? 2 : 1;
  const target = duelResult?.targetZone;
  const zone = target !== undefined && Number.isInteger(target) && target >= 0 && target < 9
    ? target : pitchSample(match).zone;
  const corner = isCorner(zone);
  const landingZone = match.isTop && grade === 'miss' ? 4 : zone;
  const pitch = match.isTop && duelResult
    ? pitchChoices(actor, state).find(p => p.id === duelResult.pitchId) : undefined;
  if (grade) {
    const label = { perfect: '完美', good: '扎实', miss: match.isTop ? '失投' : '挥空' }[grade];
    match.logs.push({ inning: match.inning, isTop: match.isTop, highlight: 'special',
      text: `一球决胜 · ${actor.name} ${pitch?.name ?? '挥棒'} · ${label}（第 ${landingZone + 1} 格）` });
  }
  // Handle special tactics before plate appearance resolution
  const tacticMult = tactic ? getHeroineActivePerks(state, 'zhiqiu').multiplier : 1;
  const protectedRival = getHeroineActivePerks(state, 'lu_zhaoning').maxed && !!getRivalForSchool(match.rival.id);
  if (protectedRival) match.spiritGauge = Math.max(30, match.spiritGauge);
  let bonusAttack = 0;
  let bonusHR = 0;
  let bonusDefense = 0;
  let specialLabel = '';

  if (tactic === 'youth_spirit' && match.spiritGauge >= 60) {
    match.spiritGauge -= 60;
    bonusAttack += 26;
    bonusHR += 0.22;
    bonusDefense += 26;
    specialLabel = '🔥【青春魂·必杀】发动！';
  } else if (tactic === 'manager_cheer' && managerCheerCount(match) < talents.cheerMaxTriggers) {
    match.managerCheerCount = managerCheerCount(match) + 1;
    match.managerCheerUsed = true;
    const activeMgr = MANAGER_MAP[state.activeManagerId];
    if (state.activeManagerId === 'xiaoxia') {
      match.pitcherStaminaLeft += 40;
      match.spiritGauge = Math.min(100, match.spiritGauge + 30);
      bonusAttack += 16;
      bonusDefense += 16;
    } else if (state.activeManagerId === 'zhiqiu') {
      bonusAttack += 24;
      bonusDefense += 24;
    } else {
      match.spiritGauge = 100;
      bonusAttack += 20;
      bonusHR += 0.16;
      bonusDefense += 20;
    }
    match.logs.push({
      inning: match.inning,
      isTop: match.isTop,
      text: `💖 ${activeMgr?.name || '经理人'}发动【${activeMgr?.activeSkillName || '应援'}】！全场沸腾！`,
      highlight: 'special',
    });
  } else if (tactic === 'change_pitcher' && match.isTop) {
    if (relief) {
      match.pitcherId = relief.id;
      enterPitcher(match.boxScore, relief);
      if (match.participantIds && !match.participantIds.includes(relief.id)) match.participantIds.push(relief.id);
      match.pitcherStaminaLeft = Math.max(45, getEffectiveStats(relief, state.equipmentStars, state).stamina + 25);
      match.logs.push({
        inning: match.inning,
        isTop: true,
        text: `🔄 监督果断换投！${relief.name} 登板接管投手丘！`,
        highlight: 'special',
      });
    } else {
      match.logs.push({
        inning: match.inning,
        isTop: true,
        text: `⚠️ 牛棚已无可用后援投手，${pitcher.name} 咬牙继续坚守投手丘！`,
        highlight: 'out',
      });
    }
  } else if (tactic === 'intentional_walk' && match.isTop) {
    const runs = moveRunners(match, 1, pitcher.id, true);
    recordAppearance(match, pitcher, 'intentionalWalk', runs);
    match.logs.push({
      inning: match.inning,
      isTop: true,
      text:
        runs > 0
          ? `🛡️ 满垒敬远保送挤回 1 分，准备抓下一棒制造双杀。`
          : `🛡️ 敬远保送对手强打，准备抓下一棒制造双杀。`,
      highlight: runs > 0 ? 'score' : 'out',
    });
    return checkHalfInningEnd(match, state);
  }

  // Only actual duels spend a turn. A paused prompt, walk or baserunning play does not.
  const twoStrikes = actor.equipmentIds.includes('heirloom_zhiqiu') ? rand() < .4 : pitchSample(match).pitches >= 4;
  const pairs = evaluateActivePairCombos(state, lineup, relief ?? pitcher);
  const gear = duelEquipment(state, actor, match, twoStrikes);
  const duel = beginDuel(match.zone, actor.id, match.isTop ? 'pitch' : 'batting', crisis,
    match.isTop && grade && pitch?.id !== signature?.id ? undefined : signature, gear.highlight, talents);
  const rival = getRivalForSchool(match.rival.id);
  const bond = rival && actor.isProtagonist && crisis ? state.v4Gameplay.duoBonds[rival.id] ?? 0 : 0;
  const combo = rival && bond ? CAMP_DRILLS[rival.id].combo : undefined;
  const effective = (base: number) => duel.effective(base) + bond / 5;
  const previousHits = match.isTop ? match.rivalHits : match.playerHits;

  // Resolve plate appearance
  if (!match.isTop) {
    // === PLAYER BATTING ===
    const bStats = gear.stats;
    const activeChem = computeActiveChemistry(state);
    let power = bStats.power + (activeChem.cleanup ? Math.round(activeChem.cleanup.clutchPowerBonus * 0.6) : 0);
    let contact = bStats.contact;

    // Trait modifiers (scaled by trait ★1..★5 star level!)
    const [b1, b2, b3] = match.bases;
    if (batter.traits.includes('bases_loaded_king') && (b2 || b3)) {
      const m = getTraitStarMultiplier(batter.traitStars?.bases_loaded_king ?? 1);
      power += Math.round(15 * m);
      contact += Math.round(15 * m);
    }
    if (batter.traits.includes('clutch_soul') && match.playerScore < match.rivalScore) {
      const m = getTraitStarMultiplier(batter.traitStars?.clutch_soul ?? 1);
      power += Math.round(10 * m);
      contact += Math.round(10 * m);
    }
    if (batter.traits.includes('absolute_ace') && (b2 || b3 || match.inning >= 8)) {
      const m = getTraitStarMultiplier(batter.traitStars?.absolute_ace ?? 1);
      power = Math.round(power * (1 + 0.2 * m));
      contact = Math.round(contact * (1 + 0.2 * m));
    }

    // Tactic modifiers
    if (tactic === 'power_swing') {
      power = (power + 18) * (trick ? .8 : 1);
      contact -= gear.sets.powerHrBonus ? 3 : 6;
      bonusHR += 0.1;
    } else if (tactic === 'contact_hit') {
      contact += 16;
      bonusHR -= 0.04;
    } else if (tactic === 'bunt') {
      if (match.outs < 2 && (b1 || b2 || b3)) {
        // A sacrifice already advances runners unconditionally. A drag bunt can also save the out.
        if (trick && rand() < .35) {
          const runs = moveRunners(match, 1, batter.id);
          recordAppearance(match, batter, 1, runs);
          match.logs.push({ inning: match.inning, isTop: false, text: '魔球奇袭 · 突袭短打安打！', highlight: 'hit' });
          match.lastPlayAnim = { type: 'hit', label: '短打安打', timestamp: Date.now() };
          return checkHalfInningEnd(match, state);
        }
        const runs = moveRunners(match, 1, null);
        match.outs++;
        recordAppearance(match, batter, 'sacrifice', runs);
        match.logs.push({
          inning: match.inning,
          isTop: false,
          text: `⚾ ${batter.name} 精准牺牲触击成功！${runs > 0 ? `跑者冲回本垒得 ${runs} 分！` : '跑者稳步推进！'}`,
          highlight: runs > 0 ? 'score' : 'hit',
        });
        match.lastPlayAnim = { type: 'hit', label: '牺牲触击成功', timestamp: Date.now() };
        return checkHalfInningEnd(match, state);
      }
    } else if (tactic === 'steal' && (b1 || b2)) {
      const runner = lineup.find(p => p.id === match.boxScore.runnerIds[b2 ? 1 : 0]) ?? batter;
      const speed = getEffectiveStats(runner, state.equipmentStars, state).speed;
      const standardSteal = Math.min(.9, (.45 + speed / 160 + (runner.traits.includes('speedster') ? .2 : 0)) * tacticMult);
      const stealSet = getActiveEquipmentSets(runner);
      const stealChance = Math.min(1, standardSteal * (trick ? 1.35 : 1) * (1 + stealSet.stealBonus));
      if (rand() < stealChance) {
        for (const id of match.boxScore.runnerIds) {
          if (id && match.boxScore.batters[id]) match.boxScore.batters[id].sb++;
        }
        const runs = moveRunners(match, 1, null);
        match.logs.push({
          inning: match.inning,
          isTop: false,
          text:
            runs > 0
              ? `⚡ 疾风盗垒成功！三垒跑者趁势冲回本垒得 ${runs} 分！`
              : `⚡ 疾风盗垒成功！对方捕手传球不及！`,
          highlight: runs > 0 ? 'score' : 'hit',
        });
        if (runs > 0 && !match.isTop && match.inning >= 9 && match.playerScore > match.rivalScore) {
          return checkHalfInningEnd(match, state);
        }
      } else {
        match.outs += 1;
        match.boxScore.runnerIds[b2 ? 1 : 0] = null;
        match.bases = b2 ? [b1, false, b3] : [false, b2, b3];
        match.logs.push({
          inning: match.inning,
          isTop: false,
          text: `❌ 盗垒遭对手捕手狙杀出局！`,
          highlight: 'out',
        });
        match.lastPlayAnim = { type: 'out', label: '盗垒出局', timestamp: Date.now() };
        return checkHalfInningEnd(match, state);
      }
    }

    const rivalPitchRating = gear.opponent;
    // A successful steal can bring the third hitter home before the swing.
    const towers = pairs.find(p => p.id === 'twin_towers_hr' && p.playerBId === batter.id &&
      match.boxScore.runnerIds.some((id, i) => match.bases[i] && id === p.playerAId));
    if (towers) {
      match.pairCallouts = [towers];
      specialLabel += '【核心双塔连轰 · 背靠背轰炸】';
      power *= 1.16;
    }
    power = effective(power);
    contact = effective(contact);
    const baseHit = Math.min(
      0.68,
      Math.max(0.14, (0.28 + (contact + bonusAttack - rivalPitchRating) / 165) * tacticMult)
    );
    const hitProb = grade === 'perfect' ? 1 : grade === 'good' ? Math.min(.88, baseHit + .24)
      : grade === 'miss' ? baseHit * .45 : baseHit;
    const hrMult = (1 + gear.sets.powerHrBonus) * (towers ? 1.16 : 1);
    const hrProb = grade === 'perfect' ? Math.min(perfectBonus === 1 ? .82 : .95, (.48 * perfectBonus + power / 400) * hrMult) : homeRunProbability(
      hitProb, 0.05 + (power + bonusAttack - rivalPitchRating) / 260 + bonusHR,
      hrMult * gear.slugging * (isMaxGear(state, batter, 'bat') ? 1.08 : 1)
    );

    const roll = rand();
    // Convert a fraction of ordinary balls in play to infield singles. Walks and Ks stay intact.
    const kThreshold = grade === 'miss' ? .48 : .84;
    const infield = roll >= hitProb + .035 && roll < kThreshold && gear.sets.infieldHitBonus > 0 &&
      rand() < gear.sets.infieldHitBonus;
    if (roll < hrProb) {
      const runs = 1 + match.bases.filter(Boolean).length;
      match.lastCutin = evaluateMatchCutin({
        ...match, play: 'hr', name: batter.name, power: power + bonusAttack, runs, reducedMotion,
      });
      moveRunners(match, 4, batter.id);
      recordAppearance(match, batter, 4, runs, zone);
      match.spiritGauge = Math.min(
        100,
        match.spiritGauge + (batter.traits.includes('dual_legend') ? 30 : 18)
      );
      match.logs.push({
        inning: match.inning,
        isTop: false,
        text: `${specialLabel} 💥 ${batter.name} 轰出惊天 ${runs === 4 ? '满贯全垒打' : runs > 1 ? `${runs}分本垒打` : '阳春全垒打'}！！`,
        highlight: 'hr',
      });
      match.lastPlayAnim = {
        type: 'hr',
        label: `${batter.name} 全垒打 +${runs}分!`,
        timestamp: Date.now(),
        batterId: batter.id,
        batterName: batter.name,
        runsScored: runs,
        isPlayerHit: true,
        isGrandSlam: runs === 4,
      };
    } else if (roll < hitProb || infield) {
      // Stacked traits and Zone must still leave room for singles on a non-HR hit.
      const doubleChance = Math.min(0.9, (0.28 + power / 320) * gear.slugging * (1 + gear.sets.sluggingBonus));
      const distance = rand();
      const basesGain = infield ? 1 : distance < Math.min(.065, bStats.speed / 1600) ? 3 :
        grade === 'perfect' || distance < doubleChance ? 2 : 1;
      const runs = moveRunners(match, basesGain, batter.id);
      recordAppearance(match, batter, basesGain, runs, zone);
      match.spiritGauge = Math.min(100, match.spiritGauge + 10);
      match.logs.push({
        inning: match.inning,
        isTop: false,
        text: `${specialLabel} ✨ ${batter.name} 击出${infield ? '内野安打' : basesGain === 3 ? '三垒长打' : basesGain === 2 ? '二垒长打' : '清脆安打'}！${runs > 0 ? `送回 ${runs} 分！` : ''}`,
        highlight: runs > 0 ? 'score' : 'hit',
      });
      match.lastPlayAnim = {
        type: 'hit',
        label: runs > 0 ? `安打得分 +${runs}` : '安打上垒',
        timestamp: Date.now(),
      };
    } else if (roll < hitProb + .035 && grade !== 'miss') {
      const runs = moveRunners(match, 1, batter.id, true);
      recordAppearance(match, batter, 'walk', runs, zone);
      match.logs.push({ inning: match.inning, isTop: false, text: `${batter.name} 选到四坏保送。` });
      match.lastPlayAnim = { type: 'special', label: '四坏保送', timestamp: Date.now() };
    } else {
      const isK = roll >= kThreshold && !(tactic === 'power_swing' && gear.sets.powerHrBonus && rand() < .5);
      recordAppearance(match, batter, isK ? 'strikeout' : 'out', 0, zone);
      match.outs += 1;
      match.spiritGauge = Math.min(100, match.spiritGauge + 4);
      match.logs.push({
        inning: match.inning,
        isTop: false,
        text: isK ? `⚾ ${batter.name} 三振出局！` : `⚾ ${batter.name} 击球被外野手稳稳接杀（${match.outs}出局）。`,
        highlight: 'out',
      });
      match.lastPlayAnim = { type: 'out', label: isK ? '三振出局' : '接杀出局', timestamp: Date.now() };
    }
  } else {
    // === RIVAL BATTING (PLAYER PITCHING) ===
    const curPitcher = actor;
    const pStats = gear.stats;
    const battery = pairs.find(p => p.id === 'battery_resonance');
    const middle = pairs.find(p => p.id === 'middle_infield_dp');
    const defenseSet = Math.max(gear.sets.defenseDpBonus, ...lineup
      .filter(p => !p.suspendedMonths && (!p.isStartingPitcher || p.id === actor.id))
      .map(p => getActiveEquipmentSets(p).defenseDpBonus));
    const activeChem = computeActiveChemistry(state);
    const arsenalBonus = computePitchArsenalMatchBonus(curPitcher);
    const pMaxStam = Math.max(40, gear.baseStats.stamina + 25);
    const fatiguePenalty = protectedRival && match.inning >= 8 ? 0 :
      match.pitcherStaminaLeft <= pMaxStam * 0.25 ? 16 : 0;

    let pitchPower =
      (pStats.velocity - 108) * 1.35 +
      (pStats.control + (activeChem.battery?.controlBonus ?? 0)) * 0.45 +
      pStats.breaking * (1 + gear.sets.breakingBonus) * 0.45 +
      arsenalBonus.strikeoutBonus * 25 +
      arsenalBonus.sluggingSuppress * 20 +
      (activeChem.keystone ? activeChem.keystone.doublePlayBonus * 0.5 : 0) -
      fatiguePenalty +
      bonusDefense;

    if (curPitcher.traits.includes('absolute_ace') && (match.bases[1] || match.bases[2] || match.inning >= 8)) {
      const m = getTraitStarMultiplier(curPitcher.traitStars?.absolute_ace ?? 1);
      pitchPower *= 1 + 0.22 * m;
    }
    if (curPitcher.traits.includes('doctor_k')) {
      pitchPower += Math.round(8 * getTraitStarMultiplier(curPitcher.traitStars?.doctor_k ?? 1));
    }
    if (curPitcher.traits.includes('intimidator')) {
      pitchPower += Math.round(10 * getTraitStarMultiplier(curPitcher.traitStars?.intimidator ?? 1));
    }

    if (tactic === 'pitch_challenge') pitchPower += 10;
    if (tactic === 'pitch_corner') pitchPower += 12;
    if (tactic === 'infield_in') pitchPower += 8;
    pitchPower = effective(pitchPower);

    const staminaCost = energyCost(state, curPitcher, (curPitcher.traits.includes('iron_arm') ? 4 : 6) * talents.pitcherStaminaMultiplier
      * (battery ? .88 : 1) * (1 - gear.sets.pitchStaminaSave));
    match.pitcherStaminaLeft = Math.max(0, match.pitcherStaminaLeft - staminaCost);

    const base = pitchingProbabilities(pitchPower, gear.opponent, tacticMult);
    const breaking = pitch && PITCH_MAP[pitch.id];
    // Automatic duels sample the arsenal without changing the established outcome RNG.
    const autoPitch = !pitch && battery && pitchSample(match).hint !== 0
      ? curPitcher.pitches?.find(p => PITCH_MAP[p.pitchId]) : undefined;
    const batteryPitch = battery && (breaking || autoPitch);
    const suppression = grade === 'perfect' ? (corner ? .14 : .32) : grade === 'good' ? .68 : 1;
    const rawHitProb = grade === 'miss' ? Math.min(.85, base.hitProb + .28) : base.hitProb * suppression;
    const rivalHrProb = grade === 'miss' ? base.hrProb + .14 :
      base.hrProb * suppression * (1 - (breaking?.sluggingSuppress ?? 0));
    // Fielding can take away a ball in play, never a home run.
    const ordinaryHit = rivalHrProb + (rawHitProb - rivalHrProb) * (1 - talents.defenseBonus);
    const rivalHitProb = middle ? rivalHrProb + (ordinaryHit - rivalHrProb) * .92 : ordinaryHit;
    const kBonus = grade === 'perfect' ? (corner ? .48 : .27) * perfectBonus :
      grade === 'good' ? (corner ? .2 : .12) : grade === 'miss' ? -.25 : 0;

    const roll = rand();
    // The simulator has no spray chart. Only singles can be cut off by the middle infield.
    const basesGain = roll >= rivalHrProb && roll < ordinaryHit && rand() < .24 ? 2 : 1;
    const infieldStop = middle && basesGain === 1 && roll >= rivalHitProb && roll < ordinaryHit;
    if (roll < rivalHrProb) {
      const runs = moveRunners(match, 4, curPitcher.id);
      recordAppearance(match, curPitcher, 4, runs, landingZone);
      match.logs.push({
        inning: match.inning,
        isTop: true,
        text: `⚠️ ${match.rival.name} 强棒抓到失投，轰出 ${runs} 分全垒打！`,
        highlight: 'hr',
      });
      match.lastPlayAnim = {
        type: 'hr',
        label: `对手本垒打 -${runs}`,
        timestamp: Date.now(),
        batterName: `${match.rival.name} 强棒`,
        runsScored: runs,
        isPlayerHit: false,
        isGrandSlam: runs === 4,
      };
    } else if (roll < ordinaryHit && !infieldStop) {
      const runs = moveRunners(match, basesGain, curPitcher.id);
      recordAppearance(match, curPitcher, basesGain, runs, landingZone);
      match.logs.push({
        inning: match.inning,
        isTop: true,
        text: `📢 ${match.rival.name} 敲出安打！${runs > 0 ? `对方拿下 ${runs} 分。` : '跑者上垒。'}`,
        highlight: runs > 0 ? 'score' : 'hit',
      });
      match.lastPlayAnim = { type: 'hit', label: '对手安打', timestamp: Date.now() };
    } else {
      const isK = !infieldStop && rand() < Math.min(0.82, (.45 + (pStats.velocity - 130) / 100 +
        (gear.tactic ? 0.12 : 0) + kBonus + (breaking?.strikeoutBonus ?? 0)) * (trick && breaking ? 1.35 : 1)
        * (batteryPitch ? 1.10 : 1) * (twoStrikes ? 1 + gear.sets.twoStrikeKBonus : 1));
      const canTurnTwo = !isK && match.bases[0] && match.outs < 2;
      const maxGlove = canTurnTwo && (isMaxGear(state, curPitcher, 'glove') ||
        lineup.some(p => p.battingOrder !== null && isMaxGear(state, p, 'glove')));
      const baseDoublePlay = (maxGlove ? .10 : 0) + talents.defenseBonus;
      // Trick teams can turn two before unlocking their first glove or defensive talent.
      const doublePlayChance = (trick ? (baseDoublePlay || .10) * 1.35 : baseDoublePlay)
        + (middle ? .15 : 0) + defenseSet;
      const doublePlay = canTurnTwo && doublePlayChance > 0 && rand() < doublePlayChance;
      // Reuse the existing outcome roll. Only an exceptional play in scoring danger is a dive.
      const greatCatch = !isK && !doublePlay && roll >= 0.9 - defenseSet && (match.bases[1] || match.bases[2] || match.inning >= 9);
      if (middle && (doublePlay || infieldStop)) match.pairCallouts = [middle];
      else if (battery && batteryPitch && isK) match.pairCallouts = [battery];
      if (match.lastDefenseCutinInning !== match.inning) {
        match.lastCutin = evaluateMatchCutin({
          inning: match.inning, outs: match.outs, bases: match.bases, name: curPitcher.name,
          play: isK ? 'strikeout' : doublePlay ? 'double_play' : greatCatch ? 'great_catch' : 'out',
          rivalDuel: match.outs === 2 && !!getRivalForSchool(match.rival.id),
          youthSpirit: tactic === 'youth_spirit', reducedMotion,
        });
        if (match.lastCutin) match.lastDefenseCutinInning = match.inning;
      }
      match.outs += 1;
      recordAppearance(match, curPitcher, isK ? 'strikeout' : doublePlay ? 'doublePlay' : 'out',
        0, landingZone);
      if (greatCatch) match.lastVoiceCue = 'diving_catch';
      if (doublePlay) {
        match.outs++;
        match.bases[0] = false;
        match.boxScore.runnerIds[0] = null;
      }
      match.spiritGauge = Math.min(100, match.spiritGauge + 8);
      // Legendary penetration affects the duel, not the radar gun's physical cap.
      const velocityBoost = tactic === 'youth_spirit' ? 4 : tactic === 'pitch_challenge' ? 2 : 0;
      const radar = gear.sets.statBonus.velocity
        ? getEffectiveStats(curPitcher, state.equipmentStars, state, true).velocity : gear.baseStats.velocity;
      const effectiveVel = Math.min(168, Math.round(radar + velocityBoost));
      const isKeyFastballEvent =
        isK || tactic === 'pitch_challenge' || tactic === 'youth_spirit';
      const isSonic = effectiveVel >= 160;
      const canTriggerFastball =
        !reducedMotion && !match.lastCutin && !autoPitch && (!pitch || pitch.id === 'fastball') &&
        effectiveVel >= 150 &&
        isKeyFastballEvent &&
        (match.fastballCutinCount < 3 || (isSonic && !match.sonicAceTriggered));

      if (canTriggerFastball) {
        match.fastballCutinCount += 1;
        if (isSonic) match.sonicAceTriggered = true;
      }

      const pitchLabel = autoPitch ? PITCH_MAP[autoPitch.pitchId].name : pitch && pitch.id !== 'fastball' ? pitch.name : effectiveVel + 'km/h 直球';
      match.logs.push({
        inning: match.inning,
        isTop: true,
        text: doublePlay ? (maxGlove ? '🧤 满星手套精准传球，完成双杀！' : '🧤 精密布阵，完成双杀！') : greatCatch ? `${specialLabel} 外野手飞扑接杀，迅速回传内野！（${match.outs}出局）`
          : `${specialLabel} 🔥 ${curPitcher.name} ${pitchLabel}${isK ? '霸气三振' : '压制对手出局'}！（${match.outs}出局）`,
        highlight: canTriggerFastball ? 'special' : 'out',
      });
      match.lastPlayAnim = {
        type: 'out',
        label: doublePlay ? '双杀出局' : isK ? `三振出局! ${pitchLabel}` : greatCatch ? '飞扑接杀' : '精彩守备出局',
        timestamp: Date.now(),
        pitcherId: curPitcher.id,
        pitcherName: curPitcher.name,
        pitchVelocity: effectiveVel,
        isPowerFastball: canTriggerFastball,
        isSonicAce: canTriggerFastball && isSonic,
      };
    }
  }

  match.zoneAwakened = duel.awakened;
  match.zone = finishDuel(match.zone, duel,
    match.isTop ? match.rivalHits === previousHits : match.playerHits > previousHits);
  if (duel.turns || duel.move || combo) {
    match.duelDisplay = {
      player: actor.name, turns: duel.turns, move: duel.move?.name, combo,
      sequence: match.lastPlayAnim.timestamp,
    };
    const last = match.logs[match.logs.length - 1];
    const tags = [duel.awakened && '极意觉醒', duel.move?.name, combo].filter(Boolean);
    if (tags.length) last.text = `【${tags.join(' · ')}】${last.text}`;
  }
  const skills = [match.pairCallouts?.[0]?.id === 'middle_infield_dp' && '零秒二游双杀',
    match.pairCallouts?.[0]?.id === 'battery_resonance' && '黄金投捕共鸣',
    gear.tactic && (twoStrikes ? '神算配球 · 两好球' : '神算配球 · 得点圈'), gear.highlight && '高光定格',
    gear.prestige && '名门威压', !match.isTop && gear.slugging > 1 && '璀璨应援',
    match.isTop && actor.equipmentIds.includes('heirloom_xiaoxia') && '盛夏永动'].filter(Boolean);
  if (skills.length) {
    const last = match.logs[match.logs.length - 1];
    last.text = '【' + skills.join(' · ') + '】' + last.text;
  }
  // Keep log size tidy
  if (match.logs.length > 60) {
    match.logs = match.logs.slice(-60);
  }

  return checkHalfInningEnd(match, state);
}

function checkHalfInningEnd(match: MatchState, state: GameState): MatchState {
  const box = match.boxScore;
  box.inningRunsPlayer = [...match.playerInningScores];
  box.inningRunsRival = [...match.rivalInningScores];
  box.playerHits = match.playerHits;
  box.rivalHits = match.rivalHits;
  const summer = hasSummerGuard(state);
  const guard = summer ? summerMultiplier(state) : 1;
  const trailing = match.playerScore < match.rivalScore;
  if (summer && (trailing || match.outs >= 3)) match.spiritGauge = Math.max(Math.min(59, Math.round(45 * guard)), match.spiritGauge);

  const daily = match.rival.dailyTemplate;
  if ((daily === 'one_run_save' && match.playerScore <= match.rivalScore) ||
      (daily === 'slugfest_blitz' && !match.isTop && match.inning === 9 && match.outs >= 3 && match.playerScore <= match.rivalScore)) {
    match.finished = true;
    match.playerWon = false;
    match.logs.push({ inning: match.inning, isTop: match.isTop, text: '残局挑战结束，未能达成目标。' });
    return match;
  }

  // Walk-off win in bottom of 9th+!
  if (!match.isTop && match.inning >= 9 && match.playerScore > match.rivalScore) {
    match.finished = true;
    match.playerWon = true;
    match.logs.push({
      inning: match.inning,
      isTop: false,
      text: `🏆 再见安打！${state.schoolName} ${match.playerScore}:${match.rivalScore} 绝杀击败 ${match.rival.name}！！`,
      highlight: 'special',
    });
    return match;
  }

  if (match.outs >= 3) {
    match.outs = 0;
    match.bases = [false, false, false];
    box.runnerIds.fill(null);

    if (match.isTop) {
      // If top of 9th+ finished and home team already leads -> game over!
      if (match.inning >= 9 && match.playerScore > match.rivalScore) {
        match.finished = true;
        match.playerWon = true;
        match.logs.push({
          inning: match.inning,
          isTop: true,
          text: `🏆 比赛结束！${state.schoolName} ${match.playerScore}:${match.rivalScore} 战胜 ${match.rival.name}！`,
          highlight: 'special',
        });
        return match;
      }
      match.isTop = false;
    } else {
      // End of full inning
      // Dual-legend pitcher recovers stamina between innings
      const p = state.roster.find((pl) => pl.id === match.pitcherId);
      if (p?.traits.includes('dual_legend')) {
        match.pitcherStaminaLeft += 8;
      }

      if (match.inning >= 9 && match.playerScore !== match.rivalScore) {
        match.finished = true;
        match.playerWon = match.playerScore > match.rivalScore;
        match.logs.push({
          inning: match.inning,
          isTop: false,
          text: match.playerWon
            ? `🏆 胜利！${state.schoolName} ${match.playerScore}:${match.rivalScore} 击败 ${match.rival.name}！`
            : `💦 惜败……${state.schoolName} ${match.playerScore}:${match.rivalScore} 不敌 ${match.rival.name}，擦干眼泪继续特训！`,
          highlight: 'special',
        });
        return match;
      }

      // Cap extra innings at 12
      if (match.inning >= 12) {
        match.finished = true;
        match.playerWon = match.playerScore > match.rivalScore || (!daily && match.playerScore === match.rivalScore);
        match.logs.push({
          inning: match.inning,
          isTop: false,
          text:
            match.playerScore === match.rivalScore
              ? daily ? '延长战满 12 局仍然平手，未能完成残局。' : `⚖️ 延长战满 12 局战成 ${match.playerScore}:${match.rivalScore} 平手，依赛会裁定由主场 ${state.schoolName} 晋级获胜！`
              : match.playerWon
                ? `🏆 延长 12 局苦战！${state.schoolName} ${match.playerScore}:${match.rivalScore} 击败 ${match.rival.name}！`
                : `💦 延长 12 局惜败……${state.schoolName} ${match.playerScore}:${match.rivalScore} 不敌 ${match.rival.name}。`,
          highlight: 'special',
        });
        return match;
      }

      match.inning += 1;
      match.isTop = true;
      if (match.playerInningScores.length < match.inning) {
        match.playerInningScores.push(0);
        match.rivalInningScores.push(0);
        box.inningRunsPlayer.push(0);
        box.inningRunsRival.push(0);
      }
    }

    if (daily === 'rival_extras') {
      match.bases[1] = true;
      match.boxScore.runnerIds[1] = match.isTop ? match.pitcherId :
        getLineup(state.roster)[(match.playerBatterIdx + 8) % 9].id;
    }

    // Recover once per change of sides, never on a repeated prompt or every batter.
    if (summer && trailing && match.spiritGauge < 59) {
      match.spiritGauge = Math.min(59, match.spiritGauge + Math.round(8 * guard));
    }
  }
  return match;
}

export interface MatchRewards {
  fundsGain: number;
  reputationGain: number;
  pointsGain: Partial<Record<TrainingPointType, number>>;
  newlyDefeatedPracticeRival: boolean;
  canRecruitFromTournament: boolean;
  forgeMaterialsGain: number;
  droppedConsumables: string[];
}

export function applyMatchRewards(
  state: GameState,
  match: MatchState,
  playedPeriod?: 'early' | 'mid' | 'late'
): MatchRewards {
  if (match.rival.dailyChallengeDate) return {
    fundsGain: 0, reputationGain: 0, pointsGain: {}, newlyDefeatedPracticeRival: false,
    canRecruitFromTournament: false, forgeMaterialsGain: 0, droppedConsumables: [],
  };
  if (match.boxScore.settlement) return match.boxScore.settlement;
  if (match.playerWon) state.v4Gameplay.careerWins = (state.v4Gameplay.careerWins ?? 0) + 1;
  const flags = ['match'];
  if (match.playerWon && match.rivalScore === 0 && match.playerScore > 0) flags.push('shutout');
  if (match.playerWon && match.tournament === 'practice') flags.push('practiceWin');
  recordQuestProgress(state, {
    hits: match.playerHits, hrs: Object.values(match.boxScore.batters).reduce((n, line) => n + line.hr, 0),
    matchesWon: Number(match.playerWon),
  }, ...flags);
  const bonuses = getManagerPassiveBonuses(state);
  const spSummary = computeMonthlySponsorSummary(state);
  const winMult = match.playerWon ? 1.0 : 0.45;
  const headline = getHeroineActivePerks(state, 'wen_zhixia').maxed && match.playerScore - match.rivalScore >= 5;
  if (headline) state.newsTicker.unshift(`《青春体坛》头版特写 · ${state.schoolName}大胜${match.rival.name}！资金 +${adjustIncome(state, 300)}，声望 +5`);
  if ((match.playerWon && !match.rivalScore) || match.logs.some(log => !log.isTop && log.highlight === 'hr')) {
    const next = applyMatchHighlight(state);
    const hearts = (s: GameState) => Object.values(s.romance).reduce((n, route) => n + route.heartbeat, 0);
    recordQuestProgress(state, { heartbeatGain: hearts(next) - hearts(state) });
    state.romance = next.romance;
  }
  const fundsGain = adjustIncome(state, (headline ? 300 : 0) + Math.round(
    match.rival.rewardFunds * winMult * bonuses.incomeMult * spSummary.matchFundsMult *
      (match.playerWon ? sponsorshipMultiplier(state) : 1)
  ));
  const reputationGain = (headline ? 5 : 0) + Math.round(
    match.rival.rewardReputation *
      winMult *
      bonuses.reputationMult *
      spSummary.matchReputationMult
  );
  const pointsGain: Partial<Record<TrainingPointType, number>> = {};

  state.funds += fundsGain;
  state.reputation += reputationGain;
  const margin = match.playerScore - match.rivalScore;
  const points = match.tournament === 'practice' ? 12 : 32;
  state.v4Gameplay = updateNationalRankings(state, match.playerWon ? points + Math.min(8, margin) : -points / 2).v4Gameplay;
  const report = `${match.roundName} · ${state.schoolName} ${match.playerScore}∶${match.rivalScore} ${match.rival.name}，安打 ${match.playerHits}∶${match.rivalHits}。`;
  if (match.playerWon && margin >= 5) {
    state.v4Gameplay = recordNewspaperIssue(state, 'big_win', `${state.schoolName}净胜 ${margin} 分`, report).v4Gameplay;
  }
  if (match.playerWon && match.rivalHits === 0) {
    state.v4Gameplay = recordNewspaperIssue(state, 'no_hitter', `${state.schoolName}投手群联手封锁，零安打！`, report).v4Gameplay;
  }
  if (!Array.isArray(state.completedPeriodsThisMonth)) {
    state.completedPeriodsThisMonth = [];
  }
  if (!Array.isArray(state.defeatedPracticeRivalIds)) {
    state.defeatedPracticeRivalIds = [];
  }

  let newlyDefeatedPracticeRival = false;
  let forgeMaterialsGain = 0;
  const canRecruitFromTournament = match.tournament !== 'practice' && match.playerWon;

  if (match.tournament === 'practice') {
    const slot =
      playedPeriod ||
      (['early', 'mid', 'late'] as const).find(
        (p) => !state.completedPeriodsThisMonth.includes(p)
      ) ||
      'late';
    if (!state.completedPeriodsThisMonth.includes(slot)) {
      state.completedPeriodsThisMonth.push(slot);
    }
    state.matchThisMonthDone = state.completedPeriodsThisMonth.length >= 3;
    if (match.playerWon) {
      forgeMaterialsGain = match.rival.teamRating >= 68 ? 2 : 1;
      state.forgeMaterials = (state.forgeMaterials ?? 0) + forgeMaterialsGain;
      if (!state.defeatedPracticeRivalIds.includes(match.rival.id)) {
        state.defeatedPracticeRivalIds.push(match.rival.id);
        newlyDefeatedPracticeRival = true;
      }
    }
  } else if (!state.activeBracket) {
    state.matchThisMonthDone = true;
  }

  for (const [k, v] of Object.entries(match.rival.rewardPoints)) {
    const pt = k as TrainingPointType;
    if (typeof v === 'number') {
      const gained = Math.round(v * winMult * bonuses.trainingPointsMult);
      pointsGain[pt] = gained;
      state.points[pt] += gained;
    }
  }

  // Player fatigue, morale, EXP (+35% on practice matches), chemistry & breakthroughs
  const practiceExpMult = match.tournament === 'practice' && match.playerWon ? 1.35 : 1.0;
  const moraleFloor = Math.min(100, Math.round(70 * summerMultiplier(state)));
  for (const p of state.roster) {
    const sets = getActiveEquipmentSets(p);
    const expMult = practiceExpMult * (1 + sets.expBonusPct);
    if (match.participantIds?.includes(p.id) ?? (p.battingOrder !== null || p.isStartingPitcher)) {
      const season = seasonOf(p);
      const bat = match.boxScore.batters[p.id];
      const arm = match.boxScore.pitchers[p.id];
      season.hr += bat?.hr ?? 0;
      season.hits += bat?.hits ?? 0;
      season.strikeouts += arm?.strikeouts ?? 0;
      p.careerHR += bat?.hr ?? 0;
      p.careerHits += bat?.hits ?? 0;
      p.careerStrikeouts += arm?.strikeouts ?? 0;
      season.gamesPlayed++;
      if (match.playerWon) season.wins++;
      // The legacy settlement has a single participation cost. Preserve pitching fatigue.
      const ran = bat && (bat.hits + bat.bb + bat.sb > 0);
      if (!(sets.runningFatigueFree && ran && !arm)) {
        p.fatigue = Math.min(100, p.fatigue + Math.round(energyCost(state, p, match.playerWon ? 10 : 14)));
      }
      p.morale = Math.min(100, Math.max(30, p.morale + (match.playerWon ? 8 : -5)));
      grantPlayerExp(p, Math.round((match.playerWon ? 75 : 45) * expMult));
      syncPlayerBreakthroughProgress(p, true);
    } else {
      grantPlayerExp(p, Math.round((match.playerWon ? 25 : 15) * expMult));
    }
    if (moraleFloor) p.morale = Math.max(moraleFloor, p.morale);
  }
  advancePairChemistry(state);
  incrementMatchChemistry(state);

  // Post-match food & drink drops
  const droppedConsumables = rollPostMatchConsumables(
    match.rival,
    match.tournament,
    match.playerWon
  );
  for (const itemId of droppedConsumables) {
    addConsumableToInventory(state, itemId, 1);
  }

  // Manager affection & sponsor satisfaction boost on win
  addManagerAffection(state, state.activeManagerId, match.playerWon ? 6 : 2);
  if (match.playerWon) {
    addSponsorSatisfaction(state, match.tournament === 'practice' ? 12 : 22);
  }

  // Trophy for winning single-match official tournaments (32-team bracket awards trophy on Finals win)
  const isKoshienManaged =
    Boolean(state.activeBracket) && match.tournament !== 'practice';
  if (match.playerWon && match.tournament !== 'practice' && !isKoshienManaged) {
    const labelMap: Record<MatchTournamentType, string> = {
      practice: '练习赛',
      spring: '春季锦标赛',
      summer: '全国夏季总决赛',
      national_day: '10月国庆赛会',
      new_year: '1月新年全国杯',
    };
    state.championshipsCount += 1;
    state.v4Gameplay = recordNewspaperIssue(state, 'championship',
      `${state.schoolName}夺得${labelMap[match.tournament]}冠军`, report).v4Gameplay;
    state.trophies.push({
      year: state.year,
      tournament: labelMap[match.tournament],
      title: `第${state.year}学年 ${labelMap[match.tournament]} · 击败${match.rival.name}`,
    });
  }

  const dropNote =
    droppedConsumables.length > 0
      ? ` 获得食饮：${droppedConsumables.map((id) => CONSUMABLE_MAP[id]?.name || id).join('、')}`
      : '';
  const forgeNote = forgeMaterialsGain > 0 ? ` 锻造素材 +${forgeMaterialsGain}` : '';
  state.newsTicker.unshift(
    match.playerWon
      ? `🏆 ${match.roundName}捷报：本校 ${match.playerScore}:${match.rivalScore} 战胜 ${match.rival.name}！${forgeNote}${dropNote}`
      : `⚾ ${match.roundName}战报：本校 ${match.playerScore}:${match.rivalScore} 惜败 ${match.rival.name}，全队斗志更盛！`
  );
  if (state.newsTicker.length > 12) state.newsTicker.length = 12;

  match.boxScore.settlement = {
    fundsGain,
    reputationGain,
    pointsGain,
    newlyDefeatedPracticeRival,
    canRecruitFromTournament,
    forgeMaterialsGain,
    droppedConsumables,
  };
  return match.boxScore.settlement;
}
