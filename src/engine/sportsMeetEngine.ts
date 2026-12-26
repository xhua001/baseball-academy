import { GameState, SportsMeetResult } from './types';
import { getEffectiveStats } from './protagonist';
import { addManagerAffection, getManagerPassiveBonuses } from './managerEngine';
import { getStatCapsForPlayer, growStat } from './progressionEngine';

export function runAprilSportsMeet(state: GameState): SportsMeetResult {
  const bonuses = getManagerPassiveBonuses(state);
  const roster = state.roster;

  const avgSpeed =
    roster.reduce((s, p) => s + getEffectiveStats(p, state.equipmentStars, state).speed, 0) / Math.max(1, roster.length);
  const avgStamina =
    roster.reduce((s, p) => s + getEffectiveStats(p, state.equipmentStars, state).stamina, 0) / Math.max(1, roster.length);
  const avgArm =
    roster.reduce((s, p) => s + getEffectiveStats(p, state.equipmentStars, state).arm, 0) / Math.max(1, roster.length);

  // Threshold scales lightly by year
  const threshold1 = 52 + (Math.min(state.year, 3) - 1) * 8;
  const threshold2 = 42 + (Math.min(state.year, 3) - 1) * 6;

  const relayScore = avgSpeed * 0.7 + avgStamina * 0.3 + Math.random() * 14;
  const baseRunScore = avgSpeed * 0.85 + Math.random() * 14;
  const pitchTargetScore = avgArm * 0.8 + Math.random() * 16;

  const toRank = (score: number): 1 | 2 | 3 =>
    score >= threshold1 ? 1 : score >= threshold2 ? 2 : 3;

  const relayRank = toRank(relayScore);
  const baseRunRank = toRank(baseRunScore);
  const pitchTargetRank = toRank(pitchTargetScore);

  const rankSum = relayRank + baseRunRank + pitchTargetRank;
  const totalRank: 1 | 2 | 3 = rankSum <= 4 ? 1 : rankSum <= 6 ? 2 : 3;

  const repBase = totalRank === 1 ? 14 : totalRank === 2 ? 9 : 5;
  const fundsBase = totalRank === 1 ? 450 : totalRank === 2 ? 300 : 180;
  const stamBase = totalRank === 1 ? 26 : totalRank === 2 ? 18 : 12;

  const reputationGain = Math.round(repBase * bonuses.reputationMult);
  const fundsGain = Math.round(fundsBase * bonuses.incomeMult);
  const staminaPointsGain = Math.round(stamBase * bonuses.sportsMeetBonusMult);
  const affectionGain = totalRank === 1 ? 10 : 6;

  state.reputation += reputationGain;
  state.funds += fundsGain;
  state.points.stamina += staminaPointsGain;

  // Boost players' speed & stamina
  const statGain = totalRank === 1 ? 3 : 2;
  for (const p of state.roster) {
    const { statCap: cap } = getStatCapsForPlayer(p, state);
    p.stats.speed = growStat(p.stats.speed, statGain, cap);
    p.stats.stamina = growStat(p.stats.stamina, statGain, cap);
    p.morale = Math.min(100, p.morale + 10);
  }

  // Manager affection & Lin Xiaoxia wish check
  addManagerAffection(state, state.activeManagerId, affectionGain);
  if (totalRank === 1 && state.managers['xiaoxia'] && !state.managers['xiaoxia'].wishCompleted) {
    state.managers['xiaoxia'].wishCompleted = true;
    addManagerAffection(state, 'xiaoxia', 15);
  }

  if (totalRank === 1) {
    state.trophies.push({
      year: state.year,
      tournament: '校运会',
      title: `第${state.year}学年 4月校运会团体冠军`,
    });
  }

  const mvp = [...roster].sort(
    (a, b) =>
      getEffectiveStats(b, state.equipmentStars, state).speed +
      getEffectiveStats(b, state.equipmentStars, state).arm -
      (getEffectiveStats(a, state.equipmentStars, state).speed + getEffectiveStats(a, state.equipmentStars, state).arm)
  )[0];

  return {
    year: state.year,
    relayRank,
    baseRunRank,
    pitchTargetRank,
    totalRank,
    reputationGain,
    fundsGain,
    staminaPointsGain,
    affectionGain,
    mvpName: mvp ? mvp.name : '全体队员',
    summary:
      totalRank === 1
        ? `棒球队在4月校运会横扫田径与投准赛场，勇夺全校团体第1名！全场欢呼雷动！`
        : totalRank === 2
          ? `棒球队在校运会表现亮眼，拿下团体亚军，校园人气大涨！`
          : `全员挥洒汗水完成了4月校运会各项比赛，体能与默契更上一层楼！`,
  };
}
