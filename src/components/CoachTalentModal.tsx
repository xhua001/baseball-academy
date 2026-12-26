import { useState } from 'react';
import { COACH_BRANCHES, COACH_TALENTS } from '../data/coachTalents';
import { getAvailableCoachTalentPoints, getEarnedCoachTalentPoints, respecCoachTalents, unlockCoachTalent } from '../engine/coachTalentEngine';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onClose: () => void;
  onChange: () => void;
  onNavigate: (page: 'alumni' | 'pro' | 'wall' | 'settings') => void;
  onContinue: () => void;
}

export function CoachTalentModal({ state, onClose, onChange, onNavigate, onContinue }: Props) {
  const [confirm, setConfirm] = useState(false);
  const { unlockedIds, respecUsedYear } = state.coachTalents;
  const available = getAvailableCoachTalentPoints(state);
  return <div className="modal-backdrop dynasty-overlay" onClick={onClose}>
    <section className="modal-panel dynasty-panel" role="dialog" aria-modal="true" aria-label="名帅天赋" onClick={e => e.stopPropagation()}>
      <header className="modal-header"><h2>名帅天赋 · 可用 {available} 点</h2>
        <button className="btn btn-sm btn-light" onClick={onClose}>关闭</button></header>
      <nav className="dynasty-nav">
        <button onClick={() => onNavigate('alumni')}>校友客座教练 · {state.dynasty.guestCoachIds.length}/2</button>
        <button onClick={() => onNavigate('pro')}>职业世界联队 · {state.proChallenge.clearedStageIds.length}/4</button>
        <button onClick={() => onNavigate('wall')}>学院荣誉墙</button>
        {state.dynasty.enabled && <button onClick={() => onNavigate('settings')}>二周目继承</button>}
        {state.freePlayMode && !state.dynasty.enabled && <button disabled={!!state.expedition} onClick={onContinue}>开启百年王朝</button>}
      </nav>
      <div className="modal-body">
        {state.freePlayMode && !state.dynasty.enabled && <p>旧档可在上方开启王朝。进入后本学期结束，高三球员转入校友名册。</p>}
        <p>累计 {getEarnedCoachTalentPoints(state)} 点 · 每 50 声望、全国冠军、本校年度大奖、探险全探索各得 1 点，职业赛首通另有奖励。</p>
        <div className="dynasty-grid talent-tree">
          {Object.entries(COACH_BRANCHES).map(([key, label]) => <section key={key}>
            <h3>{label}</h3>
            {COACH_TALENTS.filter(t => t.branch === key).map(t => {
              const owned = unlockedIds.includes(t.id);
              const locked = t.prerequisite && !unlockedIds.includes(t.prerequisite);
              return <button key={t.id} className="dynasty-choice" aria-pressed={owned}
                disabled={owned || !!locked || !available || confirm}
                onClick={() => { if (unlockCoachTalent(state, t.id).ok) onChange(); }}>
                <b>{t.tier} · {t.name} <em>{owned ? '✓' : locked ? '未解锁' : '1 点'}</em></b>
                <small>{t.description}</small>
              </button>;
            })}
          </section>)}
        </div>
      </div>
      <footer>
        {confirm ? <>返还全部 {unlockedIds.length} 点并消耗本学年洗点机会？
          <button className="btn btn-sm btn-light" onClick={() => setConfirm(false)}>取消</button>
          <button className="btn btn-sm btn-gold" onClick={() => {
            if (respecCoachTalents(state).ok) onChange();
            setConfirm(false);
          }}>确认洗点</button></> : <>依次点选同一流派，每阶消耗 1 点
          <button className="btn btn-sm btn-light" disabled={!unlockedIds.length || respecUsedYear === state.year}
            onClick={() => setConfirm(true)}>{respecUsedYear === state.year ? '本学年已洗点' : '免费洗点 · 1/年'}</button></>}
      </footer>
    </section>
  </div>;
}
