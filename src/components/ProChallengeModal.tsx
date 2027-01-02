import { scenarioOpponent, adjustIncome } from '../engine/scenarioEngine';
import { useMemo, useState } from 'react';
import { PRO_WORLD_TEAMS, proRewardLabel, type ProWorldTeam } from '../data/proWorldTeams';
import { buildLegendDreamTeamRoster, isProChallengeUnlocked } from '../engine/dynastyEngine';
import { getTeamRating } from '../engine/protagonist';
import type { GameState } from '../engine/types';

interface Props { state: GameState; onBack: () => void; onLaunch: (team: ProWorldTeam, dream: boolean) => void }

export function ProChallengeModal({ state, onBack, onLaunch }: Props) {
  const [dream, setDream] = useState(false);
  const allTime = useMemo(() => buildLegendDreamTeamRoster(state), [state]);
  const squad = dream ? allTime : state.roster;
  const eligible = isProChallengeUnlocked(state, 'pro_cpbl');
  return <div className="modal-backdrop dynasty-overlay" onClick={onBack}>
    <section className="modal-panel dynasty-panel" role="dialog" aria-modal="true" aria-label="职业世界联队" onClick={e => e.stopPropagation()}>
      <header className="modal-header"><h2>💎 职业世界联队{state.proChallenge.legendTitleUnlocked && ' · 世界棒球传奇名校'}</h2>
        <button className="btn btn-sm btn-light" onClick={onBack}>返回</button></header>
      <div className="modal-body">
        <div className="dynasty-nav">
          <button aria-pressed={!dream} onClick={() => setDream(false)}>现役主力</button>
          <button aria-pressed={dream} onClick={() => setDream(true)}>校史传奇 18 人梦之队</button>
          <b>OVR {getTeamRating(squad, state.equipmentStars, state)} · {squad.length} 人</b>
        </div>
        {dream && <p>校友可临时借用库存中的闲置装备，赛后自动归还。</p>}
        <details><summary>查看出战名单 · 先发投手 {squad.find(p => p.isStartingPitcher)?.name}</summary>
          <p>{squad.map(p => (p.battingOrder ?? '替补') + ' ' + p.name + ' ' + (p.assignedPosition ?? p.position)).join('　')}</p>
        </details>
        <p>{!eligible ? '毕业且至少获得一次全国大赛冠军后解锁。' : state.expedition ? '请先结束探险。' :
          '九局正式赛 · 不占用校内赛程，不改变在校阵容。首通后可再次切磋。'}</p>
        <div className="dynasty-grid">
          {PRO_WORLD_TEAMS.map((team, index) => {
            const cleared = state.proChallenge.clearedStageIds.includes(team.id);
            const unlocked = isProChallengeUnlocked(state, team.id);
            return <article key={team.id} className="pro-stage" style={{ borderTopColor: team.color }}>
              <strong>第 {index + 1} 关 · OVR {scenarioOpponent(state, team).teamRating}</strong>
              <h3>{team.name}</h3>
              <span>{team.aceName} · {team.aceVelocity} km/h</span>
              <small>{team.style}</small>
              <p>{proRewardLabel({ ...team, rewardFunds: adjustIncome(state, team.rewardFunds) })}</p>
              <button className="btn btn-sm btn-gold" disabled={!unlocked || !!state.expedition || squad.length < 9}
                onClick={() => onLaunch(team, dream)}>{cleared ? '💎 再战' : unlocked ? '出战' : eligible ? '需先通过上一关' : '未解锁'}</button>
            </article>;
          })}
        </div>
      </div>
    </section>
  </div>;
}
