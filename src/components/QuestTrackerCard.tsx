import { useEffect, useState } from 'react';
import { activeOnboardingQuest, claimMonthlyCommission, claimMonthlyFullClearChest, claimOnboardingQuest, commissionById } from '../engine/questEngine';
import type { GameState } from '../engine/types';
import type { QuestReward } from '../data/questsAndScenarios';

function rewardText(r: QuestReward) {
  return [r.funds && '¥' + r.funds, r.stones && '锻造石 +' + r.stones, r.rep && '声望 +' + r.rep,
    r.points && '全点 +' + r.points, r.tactics && '战术 +' + r.tactics, r.rest && '疲劳 −' + r.rest].filter(Boolean).join(' · ');
}

export function QuestTrackerCard({ state, onSave, onDaily }: {
  state: GameState; onSave: () => void; onDaily: () => void;
}) {
  const q = state.quests;
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.innerHeight <= 480);
  useEffect(() => {
    const resize = () => setShort(window.innerHeight <= 480);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const collapsed = q.collapsed ?? short;
  const step = activeOnboardingQuest(state);
  const monthly = q.monthlyQuests.map(item => {
    const def = commissionById.get(item.id)!;
    const progress = Math.min(def.target, def.progress(q.monthlyTrackers, state));
    return { ...item, def, progress, ready: progress >= def.target && !item.claimed };
  });
  const chest = monthly.every(m => m.claimed) && !q.monthlyFullClearClaimed;
  const ready = step?.evaluate(state) || monthly.some(m => m.ready) || chest;
  function claim(action: () => boolean) {
    if (action()) onSave();
  }
  return <aside className="hud-card quest-card">
    <div className="quest-head">
      <button className={ready ? 'ready' : ''} aria-expanded={!collapsed}
        onClick={() => { q.collapsed = !collapsed; onSave(); }}>📋 {short ? '备忘录' : '经理人备忘录'} {collapsed ? '＋' : '−'}</button>
      <button onClick={onDaily} title="每日残局" aria-label="每日残局">📅 残局</button>
    </div>
    {!collapsed && <div className="quest-list">
      {step && <div className="quest-row onboarding">
        <span><b>{q.onboardingClaimedIds.length + 1}/7 {step.title}</b><small>{step.goal}</small>
          <small>{rewardText(step.reward)}</small></span>
        {step.evaluate(state) && <button className="ready" onClick={() => claim(() => claimOnboardingQuest(state, step.id))}>领取</button>}
      </div>}
      <strong>{state.month} 月委托 · {monthly.filter(m => m.claimed).length}/3</strong>
      {monthly.map(({ id, def, claimed, progress, ready }) => <div className="quest-row" key={id}>
        <span>{def.title} {progress}/{def.target}<small>{claimed ? '✓ 已领取' : rewardText(def.reward)}</small></span>
        {ready && <button className="ready" onClick={() => claim(() => claimMonthlyCommission(state, id))}>领取</button>}
      </div>)}
      {chest && <button className="ready" onClick={() => claim(() => claimMonthlyFullClearChest(state))}>🎁 全勤 · 锻造石 +2 声望 +5</button>}
      {q.monthlyFullClearClaimed && <small>✓ 全勤宝箱已领取</small>}
    </div>}
  </aside>;
}
