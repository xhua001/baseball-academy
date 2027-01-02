import { getActiveEquipmentSets } from '../data/equipmentSets';
import { adjustIncome } from './scenarioEngine';
import { getCoachTalentBonuses, getTrainingFatigue } from './coachTalentEngine';
import { GameState, SponsorDef, SponsorState, TrainingPointType } from './types';
import { CLUB_ACTIVITY_MAP, SPONSORS, SPONSOR_MAP } from '../data/sponsors';
import { addManagerAffection } from './managerEngine';
import { getStatCapsForPlayer, growStat } from './progressionEngine';

export const MAX_ACTIVITIES_PER_MONTH = 2;

export function getMaxSponsorSlots(state: GameState): number {
  if (state.campusTier >= 3) return 4;
  if (state.campusTier === 2) return 3;
  return 2;
}

export function isSponsorUnlocked(state: GameState, def: SponsorDef): boolean {
  if (def.requireChampionship) {
    return state.championshipsCount >= 1;
  }
  if (def.requireKoshienChampionOrRep !== undefined) {
    const wonKoshien = state.trophies.some(
    (t) =>
      t.tournament.includes('总决赛') ||
      t.tournament.includes('锦标赛') ||
      t.tournament.includes('全国') ||
      t.tournament.includes('甲子园')
  );
    return wonKoshien || state.reputation >= def.requireKoshienChampionOrRep;
  }
  if (def.requireKoshienAdvanceOrRep !== undefined) {
    const koshienInProgressOrWon =
      Boolean(state.hasAdvancedKoshien) ||
      (state.activeBracket !== null && state.activeBracket.currentRound >= 2) ||
      state.championshipsCount >= 1;
    return koshienInProgressOrWon || state.reputation >= def.requireKoshienAdvanceOrRep;
  }
  return state.reputation >= def.unlockReputation;
}

export function getSignedSponsors(state: GameState): { def: SponsorDef; st: SponsorState }[] {
  const map = state.sponsors || {};
  const list: { def: SponsorDef; st: SponsorState }[] = [];
  for (const s of Object.values(map)) {
    if (!s.signed) continue;
    const def = SPONSOR_MAP[s.sponsorId];
    if (def) list.push({ def, st: s });
  }
  return list;
}

export function getSponsorLevelMultiplier(level: 1 | 2 | 3): number {
  return level === 3 ? 1.5 : level === 2 ? 1.25 : 1.0;
}

export function signSponsor(
  state: GameState,
  sponsorId: string
): { ok: boolean; error?: string } {
  const def = SPONSOR_MAP[sponsorId];
  if (!def) return { ok: false, error: '未找到该赞助商' };
  if (!isSponsorUnlocked(state, def)) {
    return { ok: false, error: '尚未满足该赞助商的解锁条件' };
  }
  if (!state.sponsors) state.sponsors = {};
  const cur = state.sponsors[sponsorId];
  if (cur?.signed) return { ok: false, error: '已签约该赞助商' };

  const signedCount = getSignedSponsors(state).length;
  const maxSlots = getMaxSponsorSlots(state);
  if (signedCount >= maxSlots) {
    return {
      ok: false,
      error: `当前赞助席位已满（${signedCount}/${maxSlots}），请先解约 1 家赞助商或扩建校园解锁更多席位！`,
    };
  }

  state.sponsors[sponsorId] = {
    sponsorId,
    signed: true,
    level: cur?.level ?? 1,
    satisfaction: cur?.satisfaction ?? 20,
  };
  state.newsTicker.unshift(`🤝 成功签约赞助商【${def.name}】（每月赞助 ¥${adjustIncome(state, def.baseMonthlyFunds)} 起）！`);
  return { ok: true };
}

export function cancelSponsor(
  state: GameState,
  sponsorId: string
): { ok: boolean; error?: string } {
  const st = state.sponsors?.[sponsorId];
  if (!st || !st.signed) return { ok: false, error: '尚未签约该赞助商' };
  st.signed = false;
  const def = SPONSOR_MAP[sponsorId];
  if (def) {
    state.newsTicker.unshift(`已与赞助商【${def.name}】解除合作，腾出 1 个赞助席位。`);
  }
  return { ok: true };
}

export function sponsorshipMultiplier(state: GameState) {
  const boost = Math.max(0, ...state.roster.filter(p => p.equipmentIds.includes('heirloom_yuzhi'))
    .map(p => 1 + getActiveEquipmentSets(p).heirloomAmplifyPct));
  return 1 + 0.25 * getCoachTalentBonuses(state).heirloomMultiplier * boost;
}

export function computeMonthlySponsorSummary(state: GameState): {
  monthlyFunds: number;
  points: Record<TrainingPointType, number>;
  fatigueRelief: number;
  studyBonus: number;
  matchFundsMult: number;
  matchReputationMult: number;
} {
  let monthlyFunds = 0;
  const points: Record<TrainingPointType, number> = {
    batting: 0,
    pitching: 0,
    stamina: 0,
    tactics: 0,
  };
  let fatigueRelief = 0;
  let studyBonus = 0;
  let matchFundsPct = 0;
  let matchRepPct = 0;

  for (const { def, st } of getSignedSponsors(state)) {
    const mult = getSponsorLevelMultiplier(st.level);
    monthlyFunds += Math.round(def.baseMonthlyFunds * mult);
    if (def.monthlyPoints) {
      for (const pt of ['batting', 'pitching', 'stamina', 'tactics'] as TrainingPointType[]) {
        const val = def.monthlyPoints[pt] ?? 0;
        if (val > 0) points[pt] += Math.round(val * mult);
      }
    }
    fatigueRelief += def.fatigueReliefBonus ?? 0;
    studyBonus += def.studyGrowthBonus ?? 0;
    matchFundsPct += def.matchFundsBonusPct ?? 0;
    matchRepPct += def.matchReputationBonusPct ?? 0;
  }

  return {
    monthlyFunds: adjustIncome(state, monthlyFunds * sponsorshipMultiplier(state)),
    points,
    fatigueRelief,
    studyBonus,
    matchFundsMult: 1 + matchFundsPct / 100,
    matchReputationMult: 1 + matchRepPct / 100,
  };
}

export function addSponsorSatisfaction(
  state: GameState,
  delta: number
): { leveledUp: { name: string; level: number; bonusFunds: number }[] } {
  const leveledUp: { name: string; level: number; bonusFunds: number }[] = [];
  for (const { def, st } of getSignedSponsors(state)) {
    if (st.level >= 3) {
      st.satisfaction = 100;
      continue;
    }
    st.satisfaction += delta;
    while (st.satisfaction >= 100 && st.level < 3) {
      st.satisfaction -= 100;
      st.level = (st.level + 1) as 2 | 3;
      const bonusFunds = adjustIncome(state, def.baseMonthlyFunds * 1.5 * sponsorshipMultiplier(state));
      state.funds += bonusFunds;
      leveledUp.push({ name: def.name, level: st.level, bonusFunds });
      state.newsTicker.unshift(
        `🎉 赞助商【${def.name}】升至 Lv.${st.level}！赠送庆贺奖金 ¥${bonusFunds}，月费与点数加成提升！`
      );
    }
    if (st.level >= 3) st.satisfaction = 100;
  }
  return { leveledUp };
}

export function tickActivityCooldowns(state: GameState): void {
  state.activitiesUsedThisMonth = 0;
  if (!state.activityCooldowns) {
    state.activityCooldowns = {};
    return;
  }
  for (const key of Object.keys(state.activityCooldowns)) {
    const next = (state.activityCooldowns[key] ?? 0) - 1;
    if (next <= 0) delete state.activityCooldowns[key];
    else state.activityCooldowns[key] = next;
  }
}

export function runClubActivity(
  state: GameState,
  activityId: string
): {
  ok: boolean;
  error?: string;
  summary?: string;
  sponsorLevelUps?: { name: string; level: number; bonusFunds: number }[];
} {
  const def = CLUB_ACTIVITY_MAP[activityId];
  if (!def) return { ok: false, error: '未找到该社团活动' };

  const used = state.activitiesUsedThisMonth ?? 0;
  if (used >= MAX_ACTIVITIES_PER_MONTH) {
    return { ok: false, error: `本月社团活动次数已用完（${used}/${MAX_ACTIVITIES_PER_MONTH}），下个月可继续举办！` };
  }
  const cd = state.activityCooldowns?.[activityId] ?? 0;
  if (cd > 0) {
    return { ok: false, error: `该活动冷却中，还需等待 ${cd} 个月` };
  }
  if (def.minReputation && state.reputation < def.minReputation) {
    return { ok: false, error: `需要学院声望达到 ${def.minReputation}` };
  }
  if (state.funds < def.costFunds) {
    return { ok: false, error: `资金不足（需要 ¥${def.costFunds}）` };
  }
  if (def.costPoints) {
    for (const [k, v] of Object.entries(def.costPoints)) {
      const pt = k as TrainingPointType;
      if (typeof v === 'number' && state.points[pt] < v) {
        return { ok: false, error: `所需点数不足（需要 ${v} 点）` };
      }
    }
  }

  // Deduct costs
  state.funds -= def.costFunds;
  if (def.costPoints) {
    for (const [k, v] of Object.entries(def.costPoints)) {
      const pt = k as TrainingPointType;
      if (typeof v === 'number') state.points[pt] -= v;
    }
  }

  let sponsorLevelUps: { name: string; level: number; bonusFunds: number }[] = [];
  let summary = '';

  // Apply fatigue delta across roster
  if (def.fatigueDelta !== 0) {
    const fatigue = activityId === 'act_beach_camp' ? getTrainingFatigue(state, def.fatigueDelta) : def.fatigueDelta;
    for (const p of state.roster) {
      p.fatigue = Math.max(0, Math.min(100, p.fatigue + fatigue));
    }
  }

  if (activityId === 'act_parade') {
    state.reputation += 6;
    sponsorLevelUps = addSponsorSatisfaction(state, 18).leveledUp;
    summary = '📣 商店街游行大获好评！声望 +6，所有签约赞助商满意度 +18！';
  } else if (activityId === 'act_youth_clinic') {
    state.reputation += 5;
    state.points.tactics += 12;
    state.points.batting += 8;
    addManagerAffection(state, state.activeManagerId, 4);
    summary = '⚾ 少年棒球教室圆满成功！声望 +5，战术点 +12，打击点 +8，经理好感 +4！';
  } else if (activityId === 'act_intrasquad') {
    state.points.batting += 10;
    state.points.pitching += 10;
    state.points.stamina += 10;
    state.points.tactics += 10;
    for (const p of state.roster) p.morale = Math.min(100, p.morale + 5);
    summary = '🔥 校内红白对抗赛热火朝天！四类点数各 +10，全员士气 +5！';
  } else if (activityId === 'act_bbq') {
    for (const p of state.roster) p.morale = Math.min(100, p.morale + 15);
    addManagerAffection(state, state.activeManagerId, 5);
    summary = '🍖 河畔烤肉聚餐超治愈！全队疲劳 -28%，士气 +15，经理好感 +5！';
  } else if (activityId === 'act_study_group') {
    for (const p of state.roster) p.stats.study = Math.min(100, p.stats.study + 8);
    state.points.tactics += 10;
    summary = '📖 学霸互助会效率拉满！全队学力 +8，战术点 +10！';
  } else if (activityId === 'act_beach_camp') {
    for (const p of state.roster) {
      const { statCap: cap } = getStatCapsForPlayer(p, state);
      p.stats.power = growStat(p.stats.power, 2, cap);
      p.stats.contact = growStat(p.stats.contact, 2, cap);
      p.stats.control = growStat(p.stats.control, 2, cap);
      p.stats.stamina = growStat(p.stats.stamina, 2, cap);
    }
    state.points.stamina += 20;
    summary = '⛺ 海滨强化合宿突破极限！全员力量/巧打/控球/体力 +2，体能点 +20！';
  } else if (activityId === 'act_bazaar') {
    const earned = Math.min(1200, 350 + state.reputation * 4);
    state.funds += earned;
    sponsorLevelUps = addSponsorSatisfaction(state, 12).leveledUp;
    summary = `🎪 棒球部义卖嘉年华大卖！筹得经费 +¥${earned}，赞助商满意度 +12！`;
  } else if (activityId === 'act_tv_interview') {
    state.reputation += 10;
    sponsorLevelUps = addSponsorSatisfaction(state, 25).leveledUp;
    addManagerAffection(state, state.activeManagerId, 4);
    summary = '🎙️ 地方电视台专访反响热烈！声望 +10，赞助商满意度 +25，经理好感 +4！';
  }

  state.activitiesUsedThisMonth = used + 1;
  if (def.cooldownMonths > 0) {
    if (!state.activityCooldowns) state.activityCooldowns = {};
    state.activityCooldowns[activityId] = def.cooldownMonths;
  }
  state.newsTicker.unshift(summary);
  if (state.newsTicker.length > 12) state.newsTicker.length = 12;

  return { ok: true, summary, sponsorLevelUps };
}

/**
 * Returns unfinished official/scheduled matches in the current month for the End-of-Month Guard.
 */
export function isU18Pending(state: GameState): boolean {
  return !state.freePlayMode && state.year === 3 && state.month === 8 && !state.u18WorldCupWon;
}

export function canDeferGraduationAwards(state: GameState): boolean {
  return !state.freePlayMode && state.year === 3 && state.month === 8 &&
    (isU18Pending(state) || state.activeBracket?.status === 'in_progress' || !state.matchThisMonthDone);
}

export function getPendingMatchesForCurrentMonth(state: GameState): string[] {
  const pending: string[] = [];
  if (state.activeBracket && state.activeBracket.status === 'in_progress') {
    pending.push(`${state.activeBracket.title}（第 ${state.activeBracket.currentRound} 轮待出战）`);
  } else if (
    (state.month === 10 || state.month === 1 || state.month === 5 || state.month === 8) &&
    !state.matchThisMonthDone
  ) {
    const label =
      state.month === 10
        ? '10月全国国庆杯'
        : state.month === 1
          ? '1月全国新年杯'
          : state.month === 5
            ? '5月全国春季锦标赛'
            : '8月全国夏季总决赛';
    pending.push(`第${state.year}学年 ${label}`);
  }
  if (isU18Pending(state)) pending.push('U18 世界大赛（尚未夺冠 · 可争取隐藏合照）');
  const monthScheduled = (state.scheduledMatches || []).filter(
    (m) => m.year === state.year && m.month === state.month && m.status === 'scheduled'
  );
  for (const sm of monthScheduled) {
    pending.push(`预约练习赛（${sm.period === 'early' ? '上旬' : sm.period === 'mid' ? '中旬' : '下旬'}）`);
  }
  return pending;
}

export { SPONSORS };
