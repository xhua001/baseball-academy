import { hydrateBonds, maybeTriggerLockerSkit, personalityForId } from './teammateBondEngine';
import { refreshSeasonalMerchant } from './seasonalMerchantEngine';
import { getActiveEquipmentSets } from '../data/equipmentSets';
import { emptyQuestState, recordQuestProgress, refreshMonthlyCommissions } from './questEngine';
import { initializeScenario, inviteComedy, resolveComedy, settleRevivalDeadline, unlockBadge, hasModifier, scenarioOpponent } from './scenarioEngine';
import { applyHonorWallBenefits, createHonorRunId, getHonorWallBenefits } from './honorWallStore';
import { getWeatherForMonth } from './graduationEngine';
export { computeGraduationReport, finishGraduation, getWeatherForMonth } from './graduationEngine';
import { getAlumniMonthlyBonus, MAX_ROSTER_SIZE, rollDynastyYear } from './dynastyEngine';
import { getTrainingFatigue } from './coachTalentEngine';
import { claimAnnualAwards, resetSeasonStats } from './awardsEngine';
import { getEffectiveStats } from './protagonist';
import {
  BracketMatchNode,
  GameState,
  KoshienBracketState,
  MajorTournamentType,
  MonthPeriod,
  NewGamePlusData,
  PendingEventModal,
  Player,
  ProtagonistConfig,
  RivalSchoolDef,
  ScheduledMatch,
  TrainingPointType,
} from './types';
import {
  assignDefaultLineup,
  createInitialRoster,
  createProtagonist,
  generateTeammate,
  ALL_POSITIONS,
  DEFAULT_SCHOOL_NAME,
  EASTER_EGG_BONUS_FUNDS,
  EASTER_EGG_EQUIPMENT_SET,
} from './protagonist';
import {
  computeMonthlyCampusSummary,
  createStarterFacilities,
  recomputeCombos,
} from './campusEngine';
import {
  addManagerAffection,
  checkManagerWishes,
  createInitialManagers,
  getManagerPassiveBonuses,
} from './managerEngine';
import { runAprilSportsMeet } from './sportsMeetEngine';
import {
  computeMonthlySponsorSummary,
  tickActivityCooldowns,
} from './managementEngine';
import { addConsumableToInventory, getStatCapsForPlayer, grantTrainingExp, growStat } from './progressionEngine';
import { assignRosterArtwork } from './portraitAssignment';
import { createInitialStoryState } from './storyEngine';
import {
  createDefaultLineupPresets,
  createInitialBreakthroughs,
  createStarterPitches,
  generatePositionAptitudes,
  syncPlayerBreakthroughProgress,
} from './depthProgressionEngine';
import { isLifelongRivalName, RIVAL_MAP, RIVAL_SCHOOLS } from '../data/rivals';
import { RANDOM_EVENTS } from '../data/events';
import { MANAGER_MAP } from '../data/managers';

export { MAX_ROSTER_SIZE };

import { initialFreeDateState, migrateRomanceFromManagers, refreshMonthlyFreeDateActions } from './romanceEngine';
import { createInitialV4GameplayState, isAllStarWeekendReady, recordNewspaperIssue, updateNationalRankings } from './v4GameplayEngine';

export function createNewGameState(
  schoolName: string,
  protagonistConfig: ProtagonistConfig,
  ngPlus?: NewGamePlusData | null,
  random = Math.random
): GameState {
  const protagonist = createProtagonist(protagonistConfig);
  const roster = createInitialRoster(protagonist, random);
  if (protagonistConfig.scenarioId === 'club_revival') {
    roster.splice(10);
    assignDefaultLineup(roster);
  }
  for (const p of roster) {
    p.positionAptitudes = generatePositionAptitudes(p.position, p.secondaryPositions);
    p.pitches = createStarterPitches(p.position);
    p.breakthroughs = createInitialBreakthroughs(p.position);
    p.traitStars = Object.fromEntries(p.traits.map((t) => [t, 1]));
    syncPlayerBreakthroughProgress(p);
  }
  const facilities = createStarterFacilities();

  const inheritedEquipment = ngPlus?.heirloomEquipmentIds
    ? [...ngPlus.heirloomEquipmentIds]
    : [];

  const starterEquipment = protagonist.isEasterEggSSR
    ? Array.from(new Set([...EASTER_EGG_EQUIPMENT_SET, ...inheritedEquipment]))
    : inheritedEquipment;

  // Auto-equip first heirloom on protagonist if available in NG+ (non-easter-egg)
  if (!protagonist.isEasterEggSSR && inheritedEquipment.length > 0 && protagonist.equipmentIds.length < 2) {
    protagonist.equipmentIds.push(inheritedEquipment[0]);
  }

  const resolvedSchoolName = schoolName.trim() || DEFAULT_SCHOOL_NAME;

  const managers = createInitialManagers();
  const state: GameState = {
    version: 4,
    scenarioId: protagonistConfig.scenarioId,
    challengeModifiers: protagonistConfig.challengeModifiers,
    quests: emptyQuestState(), scenarioBadges: [], dailySupplyClaimedDates: [],
    dynasty: { enabled: false, dynastyYear: 0, alumniRoster: [], guestCoachIds: [],
      mentorshipUsedYear: 0, draftCompletedYear: 0, pendingDraftProspects: [] },
    proChallenge: { clearedStageIds: [], legendTitleUnlocked: false },
    coachTalents: { unlockedIds: [], respecUsedYear: 0 },
    v4Gameplay: createInitialV4GameplayState(resolvedSchoolName),
    schoolName: resolvedSchoolName,
    year: 1,
    month: 9, // Academic year starts in September (高一 9月入学)
    totalMonthsElapsed: 0, // August of Year 3 settles at month 36.
    dayProgress: 0,
    weather: 'autumn',
    gameSpeed: 1,
    funds:
      1600 +
      (ngPlus?.playthroughCount ? 400 : 0) +
      (protagonist.isEasterEggSSR ? EASTER_EGG_BONUS_FUNDS : 0),
    reputation: 10,
    points: {
      batting: 25,
      pitching: 25,
      stamina: 25,
      tactics: 25,
    },
    gridWidth: 16,
    gridHeight: 12,
    campusTier: 1,
    facilities,
    activeCombos: [],
    discoveredComboIds: ngPlus?.discoveredComboIds
      ? [...ngPlus.discoveredComboIds]
      : [],
    roster,
    trainingPreset: 'balanced',
    activeManagerId: 'xiaoxia',
    managers,
    romance: migrateRomanceFromManagers(managers),
    freeDateState: initialFreeDateState(1, 9),
    inventoryEquipment: starterEquipment,
    equipmentStock: Object.fromEntries(starterEquipment.map(id => [id, 1])),
    expeditionProgress: {},
    awardHistory: [],
    honorRunId: createHonorRunId(),
    inventoryConsumables: {},
    trophies: [],
    newsTicker: [
      protagonist.isEasterEggSSR
        ? `🌟 传说级 SSR 双刀流王牌【华堂堂】入学 ${resolvedSchoolName}！获赠启动资金 +¥${EASTER_EGG_BONUS_FUNDS} 与巅峰四件套装备！`
        : `🌸 新学期启程！${protagonist.name} 正式加入 ${resolvedSchoolName} 棒球队，向全国夏季总决赛出发！`,
    ],
    graduated: false,
    freePlayMode: false,
    matchThisMonthDone: false,
    completedPeriodsThisMonth: [],
    scheduledMatches: [],
    defeatedPracticeRivalIds: [],
    activeBracket: null,
    sponsors: {},
    activitiesUsedThisMonth: 0,
    activityCooldowns: {},
    championshipsCount: 0,
    hasAdvancedKoshien: false,
    playthroughNumber: (ngPlus?.playthroughCount ?? 0) + 1,
    storyState: createInitialStoryState(),
    equipmentStars: Object.fromEntries(starterEquipment.map((id) => [id, 1])),
    forgeMaterials: 4,
    lineupPresets: createDefaultLineupPresets(roster),
    activeLineupPresetIdx: 0,
    chemistryPairs: {},
    completedCampKeys: [],
  };

  initializeScenario(state);
  hydrateBonds(state);
  state.seasonalMerchant = null;
  if (protagonist.isEasterEggSSR && state.scenarioId !== 'standard' && state.scenarioId !== 'trick_pitch') {
    state.newsTicker[0] = '🌟 传说级 SSR 双刀流王牌【华堂堂】入学，获赠巅峰四件套装备！';
  }
  recomputeCombos(state);
  refreshMonthlyCommissions(state, random);
  return state;
}

export function getTournamentForMonth(
  month: number,
  year: number
): {
  type: MajorTournamentType;
  title: string;
  rival: RivalSchoolDef;
} | null {
  const yearIdx = [0, 2, 3][year - 1] ?? Math.max(0, year - 1);
  if (month === 10) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'national_day');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'national_day', title: `第${year}学年 10月全国国庆杯`, rival };
  }
  if (month === 1) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'new_year');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'new_year', title: `第${year}学年 1月新年全国杯`, rival };
  }
  if (month === 5) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'spring');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'spring', title: `第${year}学年 全国春季高中棒球锦标赛`, rival };
  }
  if (month === 8) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'summer');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'summer', title: `第${year}学年 全国夏季高中棒球总决赛`, rival };
  }
  return null;
}

export function advanceOneMonth(state: GameState): {
  events: PendingEventModal[];
  reachedGraduation: boolean;
} {
  const events: PendingEventModal[] = [];
  if (state.expedition || state.graduated || state.dynasty.pendingDraftProspects.length) return { events, reachedGraduation: false };
  claimAnnualAwards(state);
  applyHonorWallBenefits(state);
  const coaches = getAlumniMonthlyBonus(state);
  const bonuses = getManagerPassiveBonuses(state);

  // 1. Campus monthly economy, sponsors & training point production
  const summary = computeMonthlyCampusSummary(state);
  const sponsorSummary = computeMonthlySponsorSummary(state);
  const netIncome =
    Math.round(summary.income * bonuses.incomeMult) +
    sponsorSummary.monthlyFunds -
    summary.upkeep;
  state.funds = Math.max(0, state.funds + netIncome);

  for (const pt of ['batting', 'pitching', 'stamina', 'tactics'] as TrainingPointType[]) {
    let mult = bonuses.trainingPointsMult;
    if (pt === 'tactics') mult *= bonuses.tacticsPointsMult;
    state.points[pt] += Math.round(summary.points[pt] * mult) + sponsorSummary.points[pt] + coaches.points[pt];
  }

  // 2. Player monthly growth according to trainingPreset & fatigue recovery
  const studyFacilities = state.facilities.filter(
    (f) => f.defId === 'classroom' || f.defId === 'library'
  ).length;

  for (const p of state.roster) {
    if (p.suspendedMonths > 0) p.suspendedMonths -= 1;

    const { statCap: cap, velCap } = getStatCapsForPlayer(p, state);
    const preset = state.trainingPreset;

    const studyBase = (1.5 + studyFacilities * 1.4 + sponsorSummary.studyBonus) * bonuses.studyGrowthMult;
    const studyGain =
      preset === 'study' ? Math.round(studyBase * 2.2) : Math.round(studyBase);
    p.stats.study = Math.min(100, p.stats.study + studyGain);

    if (preset === 'slugger') {
      p.stats.power = growStat(p.stats.power, 2, cap);
      p.stats.contact = growStat(p.stats.contact, 2, cap);
    } else if (preset === 'pitching') {
      if (p.position === 'P' || p.isTwoWay) {
        p.stats.velocity = growStat(p.stats.velocity, 1, velCap);
      }
      p.stats.control = growStat(p.stats.control, 2, cap);
      p.stats.breaking = growStat(p.stats.breaking, 2, cap);
    } else if (preset === 'defense') {
      p.stats.defense = growStat(p.stats.defense, 2, cap);
      p.stats.arm = growStat(p.stats.arm, 2, cap);
      p.stats.speed = growStat(p.stats.speed, 1, cap);
    } else if (preset === 'balanced') {
      p.stats.contact = growStat(p.stats.contact, 1, cap);
      p.stats.stamina = growStat(p.stats.stamina, 1, cap);
      p.stats.defense = growStat(p.stats.defense, 1, cap);
    }

    const recovery = Math.round(
      (summary.fatigueRelief + sponsorSummary.fatigueRelief + (preset === 'study' ? 10 : 0)) *
        bonuses.fatigueRecoveryMult
    );
    p.fatigue = Math.max(0, p.fatigue - recovery);
    grantTrainingExp(state, p, 25 + coaches.exp);
  }

  settleRevivalDeadline(state, events);
  // Reset monthly flags
  state.matchThisMonthDone = false;
  state.completedPeriodsThisMonth = [];
  state.activeBracket = null;
  tickActivityCooldowns(state);
  for (const m of Object.values(state.managers)) {
    m.giftedThisMonth = false;
  }

  // Check manager wishes
  const wished = checkManagerWishes(state);
  for (const mName of wished) {
    state.newsTicker.unshift(`💖 ${mName} 的心愿达成了！好感度大幅提升！`);
  }

  // 3. Advance calendar
  state.pendingLockerSkit = null;
  state.seasonalMerchant = null;
  state.totalMonthsElapsed += 1;
  state.dayProgress = 0;

  // Check 3-Year (36-month) Graduation!
  if (!state.freePlayMode && state.totalMonthsElapsed >= 36) {
    state.graduated = true;
    state.gameSpeed = 0;
    return { events, reachedGraduation: true };
  }

  // Advance month (9..12 -> 1..8 -> next year September)
  if (state.month === 12) {
    state.month = 1;
  } else if (state.month === 8 && state.dynasty.enabled) {
    rollDynastyYear(state);
  } else if (state.month === 8) {
    state.month = 9;
    resetSeasonStats(state);
    if (state.year < 3) state.year++;
    // Promote grades & recruit fresh 1st-year rookies in September
    for (const p of state.roster) {
      if (p.grade < 3) {
        p.grade = (p.grade + 1) as 1 | 2 | 3;
      }
    }
    if (state.roster.length < MAX_ROSTER_SIZE) {
      const uniformId =
        state.roster.find((p) => p.isProtagonist)?.appearance.uniformId ||
        'classic_stripe';
      for (let i = 0; i < 2 && state.roster.length < MAX_ROSTER_SIZE; i++) {
        const pos = ALL_POSITIONS[Math.floor(Math.random() * ALL_POSITIONS.length)];
        const rookie = generateTeammate(
          `rookie_y${state.year}_m${state.totalMonthsElapsed}_${state.roster.length}_${i}`,
          pos,
          1,
          state.reputation,
          uniformId
        );
        rookie.positionAptitudes = generatePositionAptitudes(rookie.position, rookie.secondaryPositions);
        rookie.pitches = createStarterPitches(rookie.position);
        rookie.breakthroughs = createInitialBreakthroughs(rookie.position);
        rookie.traitStars = Object.fromEntries(rookie.traits.map((t) => [t, 1]));
        state.roster.push(rookie);
      }
      assignRosterArtwork(state.roster);
      assignDefaultLineup(state.roster);
    }
  } else {
    state.month += 1;
  }

  state.freeDateState = refreshMonthlyFreeDateActions(state).freeDateState;
  state.weather = getWeatherForMonth(state.month);
  refreshMonthlyCommissions(state);
  inviteComedy(state, events);
  refreshSeasonalMerchant(state);
  maybeTriggerLockerSkit(state);

  // 4. Scheduled Annual Events!
  // 4月：校运会
  if (state.month === 4) {
    const smResult = runAprilSportsMeet(state);
    events.push({
      id: `sports_meet_${state.year}_${state.totalMonthsElapsed}`,
      type: 'sports_meet',
      title: `🏃 第${state.year}学年 4月春季校运会！`,
      subtitle: `综合排名：第 ${smResult.totalRank} 名 · MVP：${smResult.mvpName}`,
      body: [
        smResult.summary,
        `接力赛第${smResult.relayRank}名 | 绕垒速跑第${smResult.baseRunRank}名 | 九宫格投准第${smResult.pitchTargetRank}名`,
        `奖励：声望 +${smResult.reputationGain}、资金 +¥${smResult.fundsGain}、体能点数 +${smResult.staminaPointsGain}、经理人好感 +${smResult.affectionGain}！`,
      ],
      sportsMeetResult: smResult,
      portraitUrl: MANAGER_MAP[state.activeManagerId]?.portraitUrl,
      portraitLevel: state.managers[state.activeManagerId]?.level ?? 1,
    });
  }

  // 11月期中 & 6月期末考试
  if (state.month === 11 || state.month === 6) {
    const passMark = hasModifier(state, 'mod_strict_exam') ? 68 : 45;
    const failedPlayers: Player[] = [];
    for (const p of state.roster) {
      if (getEffectiveStats(p, state.equipmentStars, state).study < passMark && !p.traits.includes('honor_student') && !getActiveEquipmentSets(p).examImmunity) {
        p.suspendedMonths = 1;
        failedPlayers.push(p);
      }
    }
    if (failedPlayers.length === 0) {
      if (state.month === 11) recordQuestProgress(state, {}, 'midterm');
      state.reputation += 8;
      events.push({
        id: `exam_pass_${state.totalMonthsElapsed}`,
        type: 'exam',
        title: `📚 第${state.year}学年 ${state.month}月${state.month === 11 ? '期中' : '期末'}考试 · 全员及格！`,
        subtitle: '文武双全名校风范！',
        body: [
          '棒球队全员顺利通过考试，无一人挂科！',
          '校长在朝会上点名表扬，学院声望 +8！',
        ],
        portraitUrl: MANAGER_MAP['zhiqiu']?.portraitUrl,
        portraitLevel: state.managers['zhiqiu']?.level ?? 1,
      });
    } else {
      assignDefaultLineup(state.roster);
      events.push({
        id: `exam_fail_${state.totalMonthsElapsed}`,
        type: 'exam',
        title: `📝 第${state.year}学年 ${state.month}月${state.month === 11 ? '期中' : '期末'}考试放榜`,
        subtitle: `${failedPlayers.length} 名球员挂科需补习禁赛 1 个月`,
        body: [
          `挂科名单：${failedPlayers.map((p) => `${p.name}(学力${getEffectiveStats(p, state.equipmentStars, state).study})`).join('、')}`,
          '提示：多建造【明窗教室/图书馆】，或提升苏知秋好感度，考前可切换【考前冲刺】方针！',
        ],
        portraitUrl: MANAGER_MAP['zhiqiu']?.portraitUrl,
        portraitLevel: state.managers['zhiqiu']?.level ?? 1,
      });
    }
  }

  // 10月国庆 / 1月新年 / 5月春甲 / 8月夏甲 均自动生成 32 进 1 单月赛会对阵树
  const tour = getTournamentForMonth(state.month, state.year);
  if (tour) {
    state.activeBracket = createKoshienBracket(state, tour.type);
    const firstRival =
      scenarioOpponent(state, getCurrentKoshienRival(state.activeBracket)?.rival || tour.rival);
    events.push({
      id: `tour_invite_${state.totalMonthsElapsed}`,
      type: 'tournament_invite',
      title: `🏆 ${tour.title} 正式开幕！`,
      subtitle: `32 进 1 全国赛会（5 轮淘汰制）· 首战：${firstRival.name}（战力 ${firstRival.teamRating}）`,
      body: [
        `赛事风格：${firstRival.style} · 对手王牌：${firstRival.aceName}（${firstRival.aceVelocity}km/h）`,
        `点击【比赛】查看 32 强对阵树并率队出征！大型赛事每赢 1 轮均可触发【🏆 3 选 1 招揽对方强援】，轮间自动冰敷恢复疲劳！`,
      ],
      badgeText: '32进1 大型赛会 · 胜出可招揽',
    });
  } else if (state.month !== 4 && state.month !== 6 && state.month !== 11 && Math.random() < 0.55) {
    // Random campus event on non-major months
    const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    events.push({
      id: `rand_${ev.id}_${state.totalMonthsElapsed}`,
      type: 'random',
      title: `✨ ${ev.title}`,
      body: ev.body,
      choices: ev.choices.map((c, idx) => ({
        label: c.label,
        effectHint: c.effectHint,
        actionId: `${ev.id}:${idx}`,
      })),
    });
  }

  state.v4Gameplay = updateNationalRankings(state).v4Gameplay;
  if (isAllStarWeekendReady(state)) {
    const invite = '全明星周末开幕！本月点击「全明星」选派一名球员挑战五球本垒打大赛。';
    state.newsTicker.unshift(invite);
    events.find(event => event.type === 'exam')?.body.push(invite);
  }
  state.newsTicker.splice(12);
  return { events, reachedGraduation: false };
}

export function applyRandomEventChoice(
  state: GameState,
  actionId: string
): { leveledUpManager?: { id: string; level: 2 | 3 | 4 | 5 } } {
  const [evId, idxStr] = actionId.split(':');
  if (evId === 'comedy') {
    resolveComedy(state, Number(idxStr));
    return {};
  }
  const ev = RANDOM_EVENTS.find((e) => e.id === evId);
  const choice = ev?.choices[Number(idxStr)];
  if (!choice) return {};

  if (choice.fundsDelta) state.funds = Math.max(0, state.funds + choice.fundsDelta);
  if (choice.reputationDelta) state.reputation += choice.reputationDelta;
  if (choice.pointsDelta) {
    for (const [k, v] of Object.entries(choice.pointsDelta)) {
      const pt = k as TrainingPointType;
      if (typeof v === 'number') state.points[pt] += v;
    }
  }
  if (choice.fatigueDelta) {
    for (const p of state.roster) {
      p.fatigue = Math.max(0, Math.min(100, p.fatigue + choice.fatigueDelta));
    }
  }
  if (choice.studyDelta) {
    for (const p of state.roster) {
      p.stats.study = Math.min(100, p.stats.study + choice.studyDelta);
    }
  }
  if (choice.affectionDelta) {
    const { leveledUpTo } = addManagerAffection(
      state,
      state.activeManagerId,
      choice.affectionDelta
    );
    if (leveledUpTo) {
      return { leveledUpManager: { id: state.activeManagerId, level: leveledUpTo } };
    }
  }
  return {};
}

export function trainPlayerWithPoints(
  state: GameState,
  playerId: string,
  ptType: TrainingPointType
): { ok: boolean; error?: string; gainedText?: string } {
  const p = state.roster.find((pl) => pl.id === playerId);
  if (!p) return { ok: false, error: '球员不存在' };
  const cost = 15;
  if (state.points[ptType] < cost) {
    return { ok: false, error: `需要 ${cost} 点对应训练点数` };
  }
  if (p.fatigue >= 85) {
    return { ok: false, error: '该球员过于疲劳，请先休息或建造恢复设施' };
  }

  state.points[ptType] -= cost;
  p.fatigue = Math.min(100, p.fatigue + getTrainingFatigue(state, 12));
  const { statCap: cap, velCap } = getStatCapsForPlayer(p, state);

  const expRes = grantTrainingExp(state, p, 35);
  const lvNote =
    expRes.levelsGained > 0
      ? ` · 升级至 Lv.${p.level}（+${expRes.growthPointsGained}成长点）`
      : ' · EXP +' + expRes.exp;

  if (ptType === 'batting') {
    p.stats.power = growStat(p.stats.power, 4, cap);
    p.stats.contact = growStat(p.stats.contact, 4, cap);
    return { ok: true, gainedText: `力量 +4，巧打 +4${lvNote}` };
  } else if (ptType === 'pitching') {
    p.stats.velocity = growStat(p.stats.velocity, 2, velCap);
    p.stats.control = growStat(p.stats.control, 4, cap);
    p.stats.breaking = growStat(p.stats.breaking, 4, cap);
    return { ok: true, gainedText: `球速 +2km/h，控球 +4，变化球 +4${lvNote}` };
  } else if (ptType === 'stamina') {
    p.stats.stamina = growStat(p.stats.stamina, 5, cap);
    p.stats.speed = growStat(p.stats.speed, 4, cap);
    return { ok: true, gainedText: `体力 +5，跑垒 +4${lvNote}` };
  } else {
    p.stats.defense = growStat(p.stats.defense, 4, cap);
    p.stats.arm = growStat(p.stats.arm, 3, cap);
    p.stats.study = Math.min(100, p.stats.study + 5);
    return { ok: true, gainedText: `守备 +4，肩力 +3，学力 +5${lvNote}` };
  }
}

export function expandCampus(state: GameState): { ok: boolean; error?: string } {
  if (state.campusTier >= 3) return { ok: false, error: '校园已扩建至最大规模！' };
  const cost = state.campusTier === 1 ? 1500 : 2800;
  const reqRep = state.campusTier === 1 ? 35 : 85;
  if (state.reputation < reqRep) {
    return { ok: false, error: `需要学院声望达到 ${reqRep}` };
  }
  if (state.funds < cost) {
    return { ok: false, error: `需要资金 ¥${cost}` };
  }
  state.funds -= cost;
  state.campusTier = (state.campusTier + 1) as 2 | 3;
  state.gridWidth += 2;
  state.gridHeight += 2;
  state.newsTicker.unshift(`🏗️ 校园土地扩建成功！现在可建造更多豪华棒球设施！`);
  return { ok: true };
}

export const PERIOD_META: Record<
  MonthPeriod,
  { label: string; dayLabel: string; triggerProgress: number }
> = {
  early: { label: '上旬', dayLabel: '10日', triggerProgress: 15 },
  mid: { label: '中旬', dayLabel: '20日', triggerProgress: 50 },
  late: { label: '下旬', dayLabel: '28日', triggerProgress: 82 },
};

export function academicMonthIndex(year: number, month: number): number {
  const offset = month >= 9 ? month - 9 : month + 3;
  return (year - 1) * 12 + offset;
}

export function estimateMonthlyPoints(
  state: GameState
): Record<TrainingPointType, number> {
  const bonuses = getManagerPassiveBonuses(state);
  const summary = computeMonthlyCampusSummary(state);
  const sp = computeMonthlySponsorSummary(state);
  const { points } = getAlumniMonthlyBonus(state);
  return {
    batting: Math.round(summary.points.batting * bonuses.trainingPointsMult) + sp.points.batting + points.batting,
    pitching: Math.round(summary.points.pitching * bonuses.trainingPointsMult) + sp.points.pitching + points.pitching,
    stamina: Math.round(summary.points.stamina * bonuses.trainingPointsMult) + sp.points.stamina + points.stamina,
    tactics:
      Math.round(
        summary.points.tactics * bonuses.trainingPointsMult * bonuses.tacticsPointsMult
      ) + sp.points.tactics + points.tactics + getHonorWallBenefits(state).tactics,
  };
}

export function getScheduledMatchesForMonth(
  state: GameState,
  year: number,
  month: number
): ScheduledMatch[] {
  return (state.scheduledMatches || []).filter(
    (m) => m.year === year && m.month === month
  );
}

export function getScheduledMatchForSlot(
  state: GameState,
  year: number,
  month: number,
  period: MonthPeriod
): ScheduledMatch | undefined {
  return (state.scheduledMatches || []).find(
    (m) => m.year === year && m.month === month && m.period === period
  );
}

export function getScheduledMatchForMonth(
  state: GameState,
  year: number,
  month: number
): ScheduledMatch | undefined {
  const list = getScheduledMatchesForMonth(state, year, month);
  return list.find((m) => m.status === 'scheduled') || list[0];
}

export function isSlotBlockedByOfficialEvent(
  month: number,
  period: MonthPeriod
): string | null {
  if (month === 10) return '10 月为全国国庆杯（32 进 1 专属月），请预约其他月份！';
  if (month === 1) return '1 月为新年全国杯（32 进 1 专属月），请预约其他月份！';
  if (month === 5) return '5 月为全国春季锦标赛（32 进 1 专属月），请预约其他月份！';
  if (month === 8) return '8 月为全国夏季总决赛（32 进 1 专属月），请预约其他月份！';
  if (month === 4 && period === 'early') {
    return '4 月上旬已安排校运会，可预约 4 月中旬或下旬练习赛！';
  }
  return null;
}

export function schedulePracticeMatch(
  state: GameState,
  year: number,
  month: number,
  period: MonthPeriod,
  rivalId: string
): { ok: boolean; error?: string; entry?: ScheduledMatch } {
  if (!Array.isArray(state.scheduledMatches)) {
    state.scheduledMatches = [];
  }
  if (!Array.isArray(state.completedPeriodsThisMonth)) {
    state.completedPeriodsThisMonth = [];
  }
  if (!Array.isArray(state.defeatedPracticeRivalIds)) {
    state.defeatedPracticeRivalIds = [];
  }

  const curIdx = academicMonthIndex(state.year, state.month);
  const targetIdx = academicMonthIndex(year, month);
  if (targetIdx < curIdx) {
    return { ok: false, error: '无法预约已经过去的月份！' };
  }
  if (targetIdx === curIdx && state.completedPeriodsThisMonth.includes(period)) {
    return { ok: false, error: `本月${PERIOD_META[period].label}已完成比赛，请选择其他旬位！` };
  }
  const officialBlock = isSlotBlockedByOfficialEvent(month, period);
  if (officialBlock) {
    return { ok: false, error: officialBlock };
  }
  const rival = RIVAL_SCHOOLS.find((r) => r.id === rivalId && r.tier === 'practice');
  if (!rival) {
    return { ok: false, error: '请选择有效的校际练习赛对手！' };
  }
  if (state.defeatedPracticeRivalIds.includes(rivalId)) {
    return { ok: false, error: `【${rival.name}】已被制霸，请选择尚未击败的学校！` };
  }

  // Prevent booking the exact same rival twice in different unplayed slots
  const duplicateOtherSlot = state.scheduledMatches.find(
    (m) =>
      m.status === 'scheduled' &&
      m.rivalId === rivalId &&
      !(m.year === year && m.month === month && m.period === period)
  );
  if (duplicateOtherSlot) {
    return {
      ok: false,
      error: `【${rival.name}】已预约在第${duplicateOtherSlot.year}学年 ${duplicateOtherSlot.month}月${PERIOD_META[duplicateOtherSlot.period].label}，无需重复预约！`,
    };
  }

  const existing = state.scheduledMatches.find(
    (m) => m.year === year && m.month === month && m.period === period
  );
  if (existing) {
    existing.rivalId = rivalId;
    existing.status = 'scheduled';
    existing.triggered = false;
    return { ok: true, entry: existing };
  }

  const entry: ScheduledMatch = {
    id: `sched_y${year}_m${month}_${period}`,
    year,
    month,
    period,
    rivalId,
    status: 'scheduled',
    triggered: false,
  };
  state.scheduledMatches.push(entry);
  return { ok: true, entry };
}

export function cancelScheduledMatch(
  state: GameState,
  year: number,
  month: number,
  period?: MonthPeriod
): boolean {
  if (!Array.isArray(state.scheduledMatches)) return false;
  const before = state.scheduledMatches.length;
  state.scheduledMatches = state.scheduledMatches.filter(
    (m) =>
      !(
        m.year === year &&
        m.month === month &&
        m.status === 'scheduled' &&
        (period === undefined || m.period === period)
      )
  );
  return state.scheduledMatches.length < before;
}

export function markScheduledMatchStatus(
  state: GameState,
  year: number,
  month: number,
  status: ScheduledMatch['status'],
  period?: MonthPeriod
): void {
  if (!period) return;
  const found = getScheduledMatchForSlot(state, year, month, period);
  if (found) {
    found.status = status;
    found.triggered = true;
  }
}

/* ===================== 32-TEAM 5-ROUND ELIMINATION BRACKET ===================== */
export const KOSHIEN_ROUND_NAMES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '32强（第一轮）',
  2: '16强（第二轮）',
  3: '八强（1/4决赛）',
  4: '半决赛（四强）',
  5: '全国总决赛',
};

const TOURNAMENT_MONTH_MAP: Record<MajorTournamentType, 10 | 1 | 5 | 8> = {
  national_day: 10,
  new_year: 1,
  spring: 5,
  summer: 8,
};

const TOURNAMENT_TITLE_MAP: Record<MajorTournamentType, string> = {
  national_day: '10月全国国庆杯',
  new_year: '1月新年全国杯',
  spring: '全国春季锦标赛',
  summer: '全国夏季总决赛',
};

export function createKoshienBracket(
  state: GameState,
  tournament: MajorTournamentType
): KoshienBracketState {
  const officialPool = RIVAL_SCHOOLS.filter((r) => r.tier === tournament).sort(
    (a, b) => a.teamRating - b.teamRating
  );
  const practicePool = RIVAL_SCHOOLS.filter((r) => r.tier === 'practice').sort(
    (a, b) => a.teamRating - b.teamRating
  );

  const off0 = officialPool[0] || practicePool[10];
  const off1 = officialPool[1] || practicePool[16];
  const off2 = officialPool[2] || practicePool[22];
  const off3 = officialPool[3] || officialPool[officialPool.length - 1] || practicePool[30];

  const baseIdx = tournament === 'summer' ? 12 : tournament === 'spring' ? 8 : 4;
  const pickPractice = (idx: number): RivalSchoolDef =>
    practicePool[(baseIdx + idx) % practicePool.length];

  const r1Pairs: Array<{ home: RivalSchoolDef | null; away: RivalSchoolDef }> = [
    { home: null, away: pickPractice(0) }, // slot 0: Player match
    { home: pickPractice(4), away: pickPractice(1) }, // slot 1 -> R2 vs Player
    { home: off0, away: pickPractice(2) }, // slot 2 -> R3 QF vs Player
    { home: pickPractice(6), away: pickPractice(3) },
    { home: off2, away: pickPractice(5) }, // slot 4 -> R4 SF vs Player (e.g. summer_dragon)
    { home: pickPractice(8), away: pickPractice(7) },
    { home: pickPractice(10), away: pickPractice(9) },
    { home: pickPractice(12), away: pickPractice(11) },
    { home: off1, away: pickPractice(13) }, // slot 8 -> bottom half
    { home: pickPractice(15), away: pickPractice(14) },
    { home: pickPractice(17), away: pickPractice(16) },
    { home: pickPractice(19), away: pickPractice(18) },
    { home: off3, away: pickPractice(20) }, // slot 12 -> R5 Finals vs Player (e.g. summer_emperor)
    { home: pickPractice(22), away: pickPractice(21) },
    { home: pickPractice(24), away: pickPractice(23) },
    { home: pickPractice(26), away: pickPractice(25) },
  ];

  if (state.scenarioId === 'dynasty_target') {
    // Swap the seed into our first round without duplicating it in the bracket.
    const opponent = r1Pairs[12].home!;
    r1Pairs[12].home = r1Pairs[0].away;
    r1Pairs[0].away = opponent;
  }
  const nodes: BracketMatchNode[] = [];
  for (let i = 0; i < 16; i++) {
    const pair = r1Pairs[i];
    if (i === 0) {
      nodes.push({
        id: 'r1_0',
        round: 1,
        slotIndex: 0,
        homeName: state.schoolName,
        awayName: pair.away.name,
        awayRivalId: pair.away.id,
        rivalId: pair.away.id,
        isPlayerMatch: true,
        played: false,
      });
    } else {
      const home = pair.home!;
      nodes.push({
        id: `r1_${i}`,
        round: 1,
        slotIndex: i,
        homeName: home.name,
        awayName: pair.away.name,
        homeRivalId: home.id,
        awayRivalId: pair.away.id,
        rivalId: home.id,
        isPlayerMatch: false,
        played: false,
      });
    }
  }

  const roundCounts: Array<{ round: 2 | 3 | 4 | 5; count: number }> = [
    { round: 2, count: 8 },
    { round: 3, count: 4 },
    { round: 4, count: 2 },
    { round: 5, count: 1 },
  ];
  for (const rc of roundCounts) {
    for (let s = 0; s < rc.count; s++) {
      nodes.push({
        id: `r${rc.round}_${s}`,
        round: rc.round,
        slotIndex: s,
        homeName: '待定',
        awayName: '待定',
        isPlayerMatch: s === 0,
        played: false,
      });
    }
  }

  return {
    year: state.year,
    month: TOURNAMENT_MONTH_MAP[tournament],
    tournament,
    title: `第${state.year}学年 ${TOURNAMENT_TITLE_MAP[tournament]}`,
    bracketSize: 32,
    currentRound: 1,
    status: 'in_progress',
    nodes,
  };
}

export function getCurrentKoshienRival(
  bracket: KoshienBracketState
): { rival: RivalSchoolDef; roundLabel: string } | null {
  if (bracket.status !== 'in_progress') return null;
  const node = bracket.nodes.find(
    (n) => n.round === bracket.currentRound && n.isPlayerMatch && !n.played
  );
  if (!node?.rivalId) return null;
  const rival = RIVAL_MAP[node.rivalId];
  if (!rival) return null;
  return {
    rival,
    roundLabel: `${bracket.title} · ${KOSHIEN_ROUND_NAMES[bracket.currentRound]}`,
  };
}

export function advanceKoshienBracket(
  state: GameState,
  playerWon: boolean,
  playerScore: number,
  rivalScore: number
): {
  finished: boolean;
  champion: boolean;
  roundName: string;
  fatigueRecovered: number;
} {
  const bracket = state.activeBracket;
  if (!bracket || bracket.status !== 'in_progress') {
    return { finished: true, champion: false, roundName: '', fatigueRecovered: 0 };
  }

  const curRound = bracket.currentRound;
  const roundName = KOSHIEN_ROUND_NAMES[curRound];
  const playerNode = bracket.nodes.find((n) => n.round === curRound && n.isPlayerMatch);
  if (playerNode) {
    playerNode.homeScore = playerScore;
    playerNode.awayScore = rivalScore;
    playerNode.winnerName = playerWon ? playerNode.homeName : playerNode.awayName;
    playerNode.winnerRivalId = playerWon ? undefined : playerNode.rivalId;
    playerNode.played = true;
  }

  for (const n of bracket.nodes) {
    if (n.round === curRound && !n.isPlayerMatch && !n.played) {
      const wScore = 3 + Math.floor(Math.random() * 5);
      const lScore = Math.max(0, wScore - 1 - Math.floor(Math.random() * 3));
      n.homeScore = wScore;
      n.awayScore = lScore;
      n.winnerName = n.homeName;
      n.winnerRivalId = n.homeRivalId || n.rivalId;
      n.played = true;
    }
  }

  if (!playerWon) {
    bracket.status = 'eliminated';
    bracket.eliminatedAtRound = curRound;
    state.matchThisMonthDone = true;
    state.newsTicker.unshift(
      `⚾ ${bracket.title}：本校止步${roundName}，擦干泪水下次大赛再战！`
    );
    return { finished: true, champion: false, roundName, fatigueRecovered: 0 };
  }

  state.hasAdvancedKoshien = true;
  if (curRound === 2) recordQuestProgress(state, {}, 'quarterfinal');

  if (curRound === 5) {
    bracket.status = 'champion';
    if (state.scenarioId === 'dynasty_target') unlockBadge(state, '豪门卫冕');
    if (state.scenarioId === 'club_revival') unlockBadge(state, '废部奇迹');
    state.matchThisMonthDone = true;
    state.championshipsCount += 1;
    const finalOpp = playerNode?.awayName || '全国强敌';
    state.v4Gameplay = recordNewspaperIssue(state, 'championship', `${state.schoolName}问鼎${bracket.title}`,
      `32 强一路突围，决赛 ${playerScore}∶${rivalScore} 击败${finalOpp}。`).v4Gameplay;
    state.trophies.push({
      year: state.year,
      tournament: TOURNAMENT_TITLE_MAP[bracket.tournament],
      title: `${bracket.title} 32强总冠军！（决赛击败 ${finalOpp}）`,
    });
    addConsumableToInventory(state, 'rarity_ssr_banquet', 1);
    state.newsTicker.unshift(
      `🏆🏆 历史时刻！${state.schoolName} 过关斩将勇夺【${bracket.title}】32强总冠军！！获赠【👑 全国冠军庆功圣宴】×1！`
    );
    return { finished: true, champion: true, roundName, fatigueRecovered: 0 };
  }

  const nextRound = (curRound + 1) as 2 | 3 | 4 | 5;
  bracket.currentRound = nextRound;
  const nextNodes = bracket.nodes
    .filter((n) => n.round === nextRound)
    .sort((a, b) => a.slotIndex - b.slotIndex);

  for (const nextNode of nextNodes) {
    const k = nextNode.slotIndex;
    const left = bracket.nodes.find((n) => n.round === curRound && n.slotIndex === k * 2);
    const right = bracket.nodes.find((n) => n.round === curRound && n.slotIndex === k * 2 + 1);
    if (!left || !right) continue;

    if (k === 0) {
      nextNode.homeName = state.schoolName;
      nextNode.awayName = right.winnerName || right.homeName;
      nextNode.awayRivalId = right.winnerRivalId || right.rivalId;
      nextNode.rivalId = nextNode.awayRivalId;
    } else {
      const leftId = left.winnerRivalId || left.rivalId;
      const rightId = right.winnerRivalId || right.rivalId;
      const leftRating = leftId ? (RIVAL_MAP[leftId]?.teamRating ?? 50) : 50;
      const rightRating = rightId ? (RIVAL_MAP[rightId]?.teamRating ?? 50) : 50;
      if (rightRating > leftRating) {
        nextNode.homeName = right.winnerName || right.homeName;
        nextNode.homeRivalId = rightId;
        nextNode.awayName = left.winnerName || left.homeName;
        nextNode.awayRivalId = leftId;
        nextNode.rivalId = rightId;
      } else {
        nextNode.homeName = left.winnerName || left.homeName;
        nextNode.homeRivalId = leftId;
        nextNode.awayName = right.winnerName || right.homeName;
        nextNode.awayRivalId = rightId;
        nextNode.rivalId = leftId;
      }
    }
  }

  const bonuses = getManagerPassiveBonuses(state);
  const fatigueRecovered = Math.round(15 * bonuses.fatigueRecoveryMult);
  for (const p of state.roster) {
    p.fatigue = Math.max(0, p.fatigue - fatigueRecovered);
  }
  state.newsTicker.unshift(
    `🔥 ${bracket.title}晋级！全队赛后冰敷恢复疲劳 -${fatigueRecovered}%，准备出战${KOSHIEN_ROUND_NAMES[nextRound]}！`
  );

  return { finished: false, champion: false, roundName, fatigueRecovered };
}

/* ===================== KAIROSOFT POST-MATCH RECRUITMENT ===================== */
export function recruitPlayerFromRival(
  state: GameState,
  candidate: Player,
  replacePlayerId?: string
): { ok: boolean; error?: string; recruitedName?: string } {
  if (candidate.isLifelongRival || candidate.recruitable === false || isLifelongRivalName(candidate.name)) {
    return { ok: false, error: '该球员为一生之敌，拥有独立宿命线，不可挖角转校！' };
  }
  const uniformId =
    state.roster.find((p) => p.isProtagonist)?.appearance.uniformId || 'classic_stripe';

  let inheritedOrder: number | null = null;
  if (state.roster.length >= MAX_ROSTER_SIZE) {
    if (!replacePlayerId) {
      return {
        ok: false,
        error: `球队大名单已满 ${MAX_ROSTER_SIZE} 人，请选择 1 名现役替补转入二军后再招揽！`,
      };
    }
    const idx = state.roster.findIndex((p) => p.id === replacePlayerId);
    if (idx === -1) return { ok: false, error: '未找到要替换离队的球员！' };
    const leaving = state.roster[idx];
    if (leaving.isProtagonist || leaving.isStartingPitcher) {
      return { ok: false, error: '主角与当前先发投手不可被替换离队！' };
    }
    inheritedOrder = leaving.battingOrder;
    state.roster.splice(idx, 1);
  }

  const recruited: Player = {
    ...candidate,
    id: `${candidate.id}_${state.totalMonthsElapsed}_${state.roster.length}`,
    appearance: { ...candidate.appearance, uniformId },
    stats: { ...candidate.stats },
    traits: [...candidate.traits],
    equipmentIds: [],
    battingOrder: inheritedOrder,
    isStartingPitcher: false,
  };
  if (state.proChallenge.clearedStageIds.includes('pro_mlb')) {
    recruited.statCapBonus = (recruited.statCapBonus ?? 0) + 3;
  }
  recruited.personality = personalityForId(recruited.id);
  state.roster.push(recruited);
  assignRosterArtwork(state.roster);
  state.newsTicker.unshift(
    `🌟 重磅转校加盟！【${recruited.name}】(${recruited.position}·${recruited.rarity}) 正式加入 ${state.schoolName}！`
  );
  return { ok: true, recruitedName: recruited.name };
}
