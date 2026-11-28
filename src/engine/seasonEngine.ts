import {
  BracketMatchNode,
  GameState,
  KoshienBracketState,
  MonthPeriod,
  NewGamePlusData,
  PendingEventModal,
  Player,
  ProtagonistConfig,
  RivalSchoolDef,
  ScheduledMatch,
  TrainingPointType,
  WeatherType,
} from './types';
import {
  assignDefaultLineup,
  createInitialRoster,
  createProtagonist,
  generateTeammate,
  getTeamRating,
  ALL_POSITIONS,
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
  getBestEndingManager,
  getManagerPassiveBonuses,
} from './managerEngine';
import { runAprilSportsMeet } from './sportsMeetEngine';
import {
  computeMonthlySponsorSummary,
  tickActivityCooldowns,
} from './managementEngine';
import { addConsumableToInventory, getStatCapsForPlayer, grantPlayerExp } from './progressionEngine';
import { assignRosterArtwork } from './portraitAssignment';
import { createInitialStoryState } from './storyEngine';
import { RIVAL_MAP, RIVAL_SCHOOLS } from '../data/rivals';
import { RANDOM_EVENTS } from '../data/events';
import { MANAGER_MAP } from '../data/managers';

export const MAX_ROSTER_SIZE = 24;

export function getWeatherForMonth(month: number): WeatherType {
  if (month === 4) return 'sakura';
  if (month === 6 || month === 9) return Math.random() < 0.55 ? 'rainy' : 'sunny';
  if (month === 10 || month === 11) return 'autumn';
  if (month === 12 || month === 1 || month === 2) return 'snowy';
  return 'sunny';
}

export function createNewGameState(
  schoolName: string,
  protagonistConfig: ProtagonistConfig,
  ngPlus?: NewGamePlusData | null
): GameState {
  const protagonist = createProtagonist(protagonistConfig);
  const roster = createInitialRoster(protagonist);
  const facilities = createStarterFacilities();

  const inheritedEquipment = ngPlus?.heirloomEquipmentIds
    ? [...ngPlus.heirloomEquipmentIds]
    : [];

  // Auto-equip first heirloom on protagonist if available in NG+
  if (inheritedEquipment.length > 0 && protagonist.equipmentIds.length < 2) {
    protagonist.equipmentIds.push(inheritedEquipment[0]);
  }

  const state: GameState = {
    version: 1,
    schoolName: schoolName.trim() || '青空棒球学院',
    year: 1,
    month: 4, // Academic year starts in April (高一 4月)
    totalMonthsElapsed: 0, // 0..35 (36 months = 3 high school years)
    dayProgress: 0,
    weather: 'sakura',
    gameSpeed: 1,
    funds: 1600 + (ngPlus?.playthroughCount ? 400 : 0),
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
    managers: createInitialManagers(),
    inventoryEquipment: inheritedEquipment,
    inventoryConsumables: {},
    trophies: [],
    newsTicker: [
      protagonist.isEasterEggSSR
        ? `🌟 传说级 SSR 双刀流王牌【华堂堂】入学 ${schoolName || '青空棒球学院'}！全国高校震动！`
        : `🌸 新学期樱花盛开！${protagonist.name} 正式加入棒球队，高中三年梦想启程！`,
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
  };

  recomputeCombos(state);
  return state;
}

export function getTournamentForMonth(
  month: number,
  year: 1 | 2 | 3
): {
  type: 'spring' | 'summer' | 'national_day';
  title: string;
  rival: RivalSchoolDef;
} | null {
  const yearIdx = [0, 2, 3][year - 1] ?? Math.max(0, year - 1);
  if (month === 5) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'spring');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'spring', title: `高${year}年 春季大赛`, rival };
  }
  if (month === 8) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'summer');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'summer', title: `高${year}年 夏季全国大赛`, rival };
  }
  if (month === 10) {
    const pool = RIVAL_SCHOOLS.filter((r) => r.tier === 'national_day');
    const rival = pool[Math.min(pool.length - 1, yearIdx)] || pool[0];
    return { type: 'national_day', title: `高${year}年 10月国庆赛会`, rival };
  }
  return null;
}

export function advanceOneMonth(state: GameState): {
  events: PendingEventModal[];
  reachedGraduation: boolean;
} {
  const events: PendingEventModal[] = [];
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
    state.points[pt] += Math.round(summary.points[pt] * mult) + sponsorSummary.points[pt];
  }

  // 2. Player monthly growth according to trainingPreset & fatigue recovery
  const studyFacilities = state.facilities.filter(
    (f) => f.defId === 'classroom' || f.defId === 'library'
  ).length;

  for (const p of state.roster) {
    if (p.suspendedMonths > 0) p.suspendedMonths -= 1;

    const { statCap: cap, velCap } = getStatCapsForPlayer(p);
    const preset = state.trainingPreset;

    const studyBase = (1.5 + studyFacilities * 1.4 + sponsorSummary.studyBonus) * bonuses.studyGrowthMult;
    const studyGain =
      preset === 'study' ? Math.round(studyBase * 2.2) : Math.round(studyBase);
    p.stats.study = Math.min(100, p.stats.study + studyGain);

    if (preset === 'slugger') {
      p.stats.power = Math.min(cap, p.stats.power + 2);
      p.stats.contact = Math.min(cap, p.stats.contact + 2);
    } else if (preset === 'pitching') {
      if (p.position === 'P' || p.isTwoWay) {
        p.stats.velocity = Math.min(velCap, p.stats.velocity + 1);
      }
      p.stats.control = Math.min(cap, p.stats.control + 2);
      p.stats.breaking = Math.min(cap, p.stats.breaking + 2);
    } else if (preset === 'defense') {
      p.stats.defense = Math.min(cap, p.stats.defense + 2);
      p.stats.arm = Math.min(cap, p.stats.arm + 2);
      p.stats.speed = Math.min(cap, p.stats.speed + 1);
    } else if (preset === 'balanced') {
      p.stats.contact = Math.min(cap, p.stats.contact + 1);
      p.stats.stamina = Math.min(cap, p.stats.stamina + 1);
      p.stats.defense = Math.min(cap, p.stats.defense + 1);
    }

    const recovery = Math.round(
      (summary.fatigueRelief + sponsorSummary.fatigueRelief + (preset === 'study' ? 10 : 0)) *
        bonuses.fatigueRecoveryMult
    );
    p.fatigue = Math.max(0, p.fatigue - recovery);
    grantPlayerExp(p, 25);
  }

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
  state.totalMonthsElapsed += 1;
  state.dayProgress = 0;

  // Check 3-Year (36-month) Graduation!
  if (!state.freePlayMode && state.totalMonthsElapsed >= 36) {
    state.graduated = true;
    state.gameSpeed = 0;
    return { events, reachedGraduation: true };
  }

  // Advance month (4..12 -> 1..3 -> next year April)
  if (state.month === 12) {
    state.month = 1;
  } else if (state.month === 3) {
    state.month = 4;
    if (state.year < 3) {
      state.year = (state.year + 1) as 1 | 2 | 3;
    }
    // Promote grades & recruit fresh 1st-year rookies
    for (const p of state.roster) {
      if (p.grade < 3) {
        p.grade = (p.grade + 1) as 1 | 2 | 3;
      }
    }
    // Add 2 promising new 1st-year rookies if roster < MAX_ROSTER_SIZE
    if (state.roster.length < MAX_ROSTER_SIZE) {
      const uniformId =
        state.roster.find((p) => p.isProtagonist)?.appearance.uniformId ||
        'classic_stripe';
      for (let i = 0; i < 2 && state.roster.length < MAX_ROSTER_SIZE; i++) {
        const pos = ALL_POSITIONS[Math.floor(Math.random() * ALL_POSITIONS.length)];
        state.roster.push(
          generateTeammate(
            `rookie_y${state.year}_m${state.totalMonthsElapsed}_${state.roster.length}_${i}`,
            pos,
            1,
            state.reputation,
            uniformId
          )
        );
      }
      assignRosterArtwork(state.roster);
      assignDefaultLineup(state.roster);
    }
  } else {
    state.month += 1;
  }

  state.weather = getWeatherForMonth(state.month);

  // 4. Scheduled Annual Events!
  // 4月：校运会
  if (state.month === 4) {
    const smResult = runAprilSportsMeet(state);
    events.push({
      id: `sports_meet_${state.year}_${state.totalMonthsElapsed}`,
      type: 'sports_meet',
      title: `🏃 高${state.year}年 4月春季校运会！`,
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

  // 7月 & 12月：期末考试
  if (state.month === 7 || state.month === 12) {
    const failedPlayers: Player[] = [];
    for (const p of state.roster) {
      if (p.stats.study < 45 && !p.traits.includes('honor_student')) {
        p.suspendedMonths = 1;
        failedPlayers.push(p);
      }
    }
    if (failedPlayers.length === 0) {
      state.reputation += 8;
      events.push({
        id: `exam_pass_${state.totalMonthsElapsed}`,
        type: 'exam',
        title: `📚 高${state.year}年 ${state.month}月期末考试 · 全员及格！`,
        subtitle: '文武双全名校风范！',
        body: [
          '棒球队全员顺利通过期末考试，无一人挂科！',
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
        title: `📝 高${state.year}年 ${state.month}月期末考试放榜`,
        subtitle: `${failedPlayers.length} 名球员挂科需补习禁赛 1 个月`,
        body: [
          `挂科名单：${failedPlayers.map((p) => `${p.name}(学力${p.stats.study})`).join('、')}`,
          '提示：多建造【明窗教室/图书馆】，或提升苏知秋好感度，考前可切换【考前冲刺】方针！',
        ],
        portraitUrl: MANAGER_MAP['zhiqiu']?.portraitUrl,
        portraitLevel: state.managers['zhiqiu']?.level ?? 1,
      });
    }
  }

  // 5月春甲 / 8月夏甲 自动生成单月 3 轮淘汰赛对阵树；10月国庆赛会保持单月重磅赛会
  const tour = getTournamentForMonth(state.month, state.year);
  if (tour) {
    if (tour.type === 'spring' || tour.type === 'summer') {
      state.activeBracket = createKoshienBracket(state, tour.type);
    }
    const firstRival =
      state.activeBracket ? getCurrentKoshienRival(state.activeBracket)?.rival || tour.rival : tour.rival;
    events.push({
      id: `tour_invite_${state.totalMonthsElapsed}`,
      type: 'tournament_invite',
      title: `🏆 ${tour.title} 正式开幕！`,
      subtitle:
        tour.type === 'spring' || tour.type === 'summer'
          ? `单月 3 轮淘汰赛（八强→半决赛→决赛）· 首战：${firstRival.name}（战力 ${firstRival.teamRating}）`
          : `首战强敌：${tour.rival.name}（综合战力 ${tour.rival.teamRating}）`,
      body: [
        `赛事风格：${firstRival.style} · 对手王牌：${firstRival.aceName}（${firstRival.aceVelocity}km/h）`,
        tour.type === 'spring' || tour.type === 'summer'
          ? `点击【比赛】即可查看甲子园 8 强对阵树并率队出征，赢球晋级、轮间自动恢复体力并可轮换投手！`
          : `点击右下角【比赛】按钮即可率队出征，赢取丰厚奖金与全国冠军奖杯！`,
      ],
      badgeText: tour.type === 'national_day' ? '10月国庆重磅赛会' : '甲子园 3 轮淘汰赛',
    });
  } else if (state.month !== 4 && state.month !== 7 && state.month !== 12 && Math.random() < 0.55) {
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

  return { events, reachedGraduation: false };
}

export function applyRandomEventChoice(
  state: GameState,
  actionId: string
): { leveledUpManager?: { id: string; level: 2 | 3 | 4 | 5 } } {
  const [evId, idxStr] = actionId.split(':');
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

export function computeGraduationReport(state: GameState): {
  totalScore: number;
  finalRank: 'S' | 'A' | 'B' | 'C';
  teamRating: number;
  avgStudy: number;
  protagonistDestination: string;
  endingManagerId: string | null;
} {
  const teamRating = getTeamRating(state.roster);
  const avgStudy = Math.round(
    state.roster.reduce((s, p) => s + p.stats.study, 0) / Math.max(1, state.roster.length)
  );
  const bestMgr = getBestEndingManager(state);
  const totalScore =
    state.reputation * 10 +
    state.championshipsCount * 450 +
    teamRating * 15 +
    state.discoveredComboIds.length * 40 +
    (bestMgr ? bestMgr.affection * 8 : 0);

  const finalRank: 'S' | 'A' | 'B' | 'C' =
    totalScore >= 3200
      ? 'S'
      : totalScore >= 2100
        ? 'A'
        : totalScore >= 1200
          ? 'B'
          : 'C';

  const protag = state.roster.find((p) => p.isProtagonist);
  const protagonistDestination = protag?.isEasterEggSSR
    ? '以状元双刀流传奇身份震撼登陆顶级职业大联盟！'
    : finalRank === 'S'
      ? '以第一轮第一顺位状元签加盟中央职棒豪门！'
      : finalRank === 'A'
        ? '获职棒选秀高顺位指名，正式踏上职业舞台！'
        : finalRank === 'B'
          ? '以体育特长生身份保送全国顶尖名校棒球队！'
          : '带着三年珍贵回忆升入理想大学，继续热爱棒球！';

  return {
    totalScore,
    finalRank,
    teamRating,
    avgStudy,
    protagonistDestination,
    endingManagerId: bestMgr ? bestMgr.id : null,
  };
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
  p.fatigue = Math.min(100, p.fatigue + 12);
  const { statCap: cap, velCap } = getStatCapsForPlayer(p);

  const expRes = grantPlayerExp(p, 35);
  const lvNote =
    expRes.levelsGained > 0
      ? ` · 升级至 Lv.${p.level}（+${expRes.growthPointsGained}成长点）`
      : ' · EXP +35';

  if (ptType === 'batting') {
    p.stats.power = Math.min(cap, p.stats.power + 4);
    p.stats.contact = Math.min(cap, p.stats.contact + 4);
    return { ok: true, gainedText: `力量 +4，巧打 +4${lvNote}` };
  } else if (ptType === 'pitching') {
    p.stats.velocity = Math.min(velCap, p.stats.velocity + 2);
    p.stats.control = Math.min(cap, p.stats.control + 4);
    p.stats.breaking = Math.min(cap, p.stats.breaking + 4);
    return { ok: true, gainedText: `球速 +2km/h，控球 +4，变化球 +4${lvNote}` };
  } else if (ptType === 'stamina') {
    p.stats.stamina = Math.min(cap, p.stats.stamina + 5);
    p.stats.speed = Math.min(cap, p.stats.speed + 4);
    return { ok: true, gainedText: `体力 +5，跑垒 +4${lvNote}` };
  } else {
    p.stats.defense = Math.min(cap, p.stats.defense + 4);
    p.stats.arm = Math.min(cap, p.stats.arm + 3);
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

export function academicMonthIndex(year: 1 | 2 | 3, month: number): number {
  const offset = month >= 4 ? month - 4 : month + 8;
  return (year - 1) * 12 + offset;
}

export function estimateMonthlyPoints(
  state: GameState
): Record<TrainingPointType, number> {
  const bonuses = getManagerPassiveBonuses(state);
  const summary = computeMonthlyCampusSummary(state);
  const sp = computeMonthlySponsorSummary(state);
  return {
    batting: Math.round(summary.points.batting * bonuses.trainingPointsMult) + sp.points.batting,
    pitching: Math.round(summary.points.pitching * bonuses.trainingPointsMult) + sp.points.pitching,
    stamina: Math.round(summary.points.stamina * bonuses.trainingPointsMult) + sp.points.stamina,
    tactics:
      Math.round(
        summary.points.tactics * bonuses.trainingPointsMult * bonuses.tacticsPointsMult
      ) + sp.points.tactics,
  };
}

export function getScheduledMatchesForMonth(
  state: GameState,
  year: 1 | 2 | 3,
  month: number
): ScheduledMatch[] {
  return (state.scheduledMatches || []).filter(
    (m) => m.year === year && m.month === month
  );
}

export function getScheduledMatchForSlot(
  state: GameState,
  year: 1 | 2 | 3,
  month: number,
  period: MonthPeriod
): ScheduledMatch | undefined {
  return (state.scheduledMatches || []).find(
    (m) => m.year === year && m.month === month && m.period === period
  );
}

export function getScheduledMatchForMonth(
  state: GameState,
  year: 1 | 2 | 3,
  month: number
): ScheduledMatch | undefined {
  const list = getScheduledMatchesForMonth(state, year, month);
  return list.find((m) => m.status === 'scheduled') || list[0];
}

export function isSlotBlockedByOfficialEvent(
  month: number,
  period: MonthPeriod
): string | null {
  if (month === 5) return '5 月为春季甲子园（3 轮淘汰赛专属月），请预约其他月份！';
  if (month === 8) return '8 月为夏季全国甲子园（3 轮淘汰赛专属月），请预约其他月份！';
  if (month === 10 && period === 'mid') {
    return '10 月中旬已安排国庆赛会，可预约 10 月上旬或下旬练习赛！';
  }
  if (month === 4 && period === 'early') {
    return '4 月上旬已安排校运会，可预约 4 月中旬或下旬练习赛！';
  }
  return null;
}

export function schedulePracticeMatch(
  state: GameState,
  year: 1 | 2 | 3,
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
      error: `【${rival.name}】已预约在高${duplicateOtherSlot.year}年 ${duplicateOtherSlot.month}月${PERIOD_META[duplicateOtherSlot.period].label}，无需重复预约！`,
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
  year: 1 | 2 | 3,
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
  year: 1 | 2 | 3,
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

/* ===================== KOSHIEN 3-ROUND ELIMINATION BRACKET ===================== */
const KOSHIEN_ROUND_NAMES: Record<1 | 2 | 3, string> = {
  1: '八强初战',
  2: '准决赛（四强）',
  3: '甲子园总决赛',
};

export function createKoshienBracket(
  state: GameState,
  tournament: 'spring' | 'summer'
): KoshienBracketState {
  const officialPool = RIVAL_SCHOOLS.filter((r) => r.tier === tournament).sort(
    (a, b) => a.teamRating - b.teamRating
  );
  const practiceExtras = RIVAL_SCHOOLS.filter(
    (r) => r.tier === 'practice' && r.teamRating >= (tournament === 'summer' ? 62 : 52)
  ).slice(0, 3);

  // 7 NPC teams sorted from lighter QF foe up to Finals boss
  const qfOpp = officialPool[0] || practiceExtras[0];
  const sfTopA = officialPool[2] || practiceExtras[1];
  const sfTopB = practiceExtras[0] || officialPool[0];
  const botA = officialPool[1] || practiceExtras[2];
  const botB = practiceExtras[1] || officialPool[1];
  const botC = officialPool[3] || officialPool[officialPool.length - 1];
  const botD = practiceExtras[2] || officialPool[0];

  const nodes: BracketMatchNode[] = [
    // Round 1 (Quarterfinals - 4 matches)
    {
      id: 'r1_0',
      round: 1,
      slotIndex: 0,
      homeName: state.schoolName,
      awayName: qfOpp.name,
      rivalId: qfOpp.id,
      isPlayerMatch: true,
      played: false,
    },
    {
      id: 'r1_1',
      round: 1,
      slotIndex: 1,
      homeName: sfTopA.name,
      awayName: sfTopB.name,
      rivalId: sfTopA.id,
      isPlayerMatch: false,
      played: false,
    },
    {
      id: 'r1_2',
      round: 1,
      slotIndex: 2,
      homeName: botA.name,
      awayName: botB.name,
      rivalId: botA.id,
      isPlayerMatch: false,
      played: false,
    },
    {
      id: 'r1_3',
      round: 1,
      slotIndex: 3,
      homeName: botC.name,
      awayName: botD.name,
      rivalId: botC.id,
      isPlayerMatch: false,
      played: false,
    },
    // Round 2 (Semifinals - 2 matches)
    {
      id: 'r2_0',
      round: 2,
      slotIndex: 0,
      homeName: '待定',
      awayName: '待定',
      isPlayerMatch: true,
      played: false,
    },
    {
      id: 'r2_1',
      round: 2,
      slotIndex: 1,
      homeName: '待定',
      awayName: '待定',
      isPlayerMatch: false,
      played: false,
    },
    // Round 3 (Finals - 1 match)
    {
      id: 'r3_0',
      round: 3,
      slotIndex: 0,
      homeName: '待定',
      awayName: '待定',
      isPlayerMatch: true,
      played: false,
    },
  ];

  return {
    year: state.year,
    month: tournament === 'spring' ? 5 : 8,
    tournament,
    title:
      tournament === 'spring'
        ? `高${state.year}年 春季选拔甲子园`
        : `高${state.year}年 夏季全国甲子园`,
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
    playerNode.played = true;
  }

  // Simulate all NPC matches in the same round
  for (const n of bracket.nodes) {
    if (n.round === curRound && !n.isPlayerMatch && !n.played) {
      const wScore = 3 + Math.floor(Math.random() * 5);
      const lScore = Math.max(0, wScore - 1 - Math.floor(Math.random() * 3));
      n.homeScore = wScore;
      n.awayScore = lScore;
      n.winnerName = n.homeName; // seeded home team advances
      n.played = true;
    }
  }

  if (!playerWon) {
    bracket.status = 'eliminated';
    bracket.eliminatedAtRound = curRound;
    state.matchThisMonthDone = true;
    state.newsTicker.unshift(
      `⚾ ${bracket.title}：本校止步${roundName}，擦干泪水来年再战甲子园！`
    );
    return { finished: true, champion: false, roundName, fatigueRecovered: 0 };
  }

  state.hasAdvancedKoshien = true;

  if (curRound === 3) {
    bracket.status = 'champion';
    state.matchThisMonthDone = true;
    state.championshipsCount += 1;
    const finalOpp = playerNode?.awayName || '全国强敌';
    state.trophies.push({
      year: state.year,
      tournament: bracket.tournament === 'spring' ? '春季甲子园' : '夏季全国甲子园',
      title: `${bracket.title} 优胜！（决赛击败 ${finalOpp}）`,
    });
    addConsumableToInventory(state, 'rarity_ssr_banquet', 1);
    state.newsTicker.unshift(
      `🏆🏆 历史时刻！${state.schoolName} 勇夺【${bracket.title}】总冠军！！获赠【👑 甲子园传说圣宴】×1！`
    );
    return { finished: true, champion: true, roundName, fatigueRecovered: 0 };
  }

  // Advance to next round & wire next round matchups
  const nextRound = (curRound + 1) as 2 | 3;
  bracket.currentRound = nextRound;

  if (curRound === 1) {
    const r1_1 = bracket.nodes.find((n) => n.id === 'r1_1')!;
    const r1_2 = bracket.nodes.find((n) => n.id === 'r1_2')!;
    const r1_3 = bracket.nodes.find((n) => n.id === 'r1_3')!;
    const r2_0 = bracket.nodes.find((n) => n.id === 'r2_0')!;
    const r2_1 = bracket.nodes.find((n) => n.id === 'r2_1')!;
    r2_0.homeName = state.schoolName;
    r2_0.awayName = r1_1.winnerName || r1_1.homeName;
    r2_0.rivalId = r1_1.rivalId;
    r2_1.homeName = r1_3.winnerName || r1_3.homeName;
    r2_1.awayName = r1_2.winnerName || r1_2.homeName;
    r2_1.rivalId = r1_3.rivalId;
  } else if (curRound === 2) {
    const r2_1 = bracket.nodes.find((n) => n.id === 'r2_1')!;
    const r3_0 = bracket.nodes.find((n) => n.id === 'r3_0')!;
    r3_0.homeName = state.schoolName;
    r3_0.awayName = r2_1.winnerName || r2_1.homeName;
    r3_0.rivalId = r2_1.rivalId;
  }

  // Inter-round ice-pack recovery (-12 fatigue * manager bonus)
  const bonuses = getManagerPassiveBonuses(state);
  const fatigueRecovered = Math.round(12 * bonuses.fatigueRecoveryMult);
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
  state.roster.push(recruited);
  assignRosterArtwork(state.roster);
  state.newsTicker.unshift(
    `🌟 重磅转校加盟！【${recruited.name}】(${recruited.position}·${recruited.rarity}) 正式加入 ${state.schoolName}！`
  );
  return { ok: true, recruitedName: recruited.name };
}
