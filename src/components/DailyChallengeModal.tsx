import { useEffect, useState } from 'react';
import { IS_TAPTAP as IS_TAPTAP_TRIAL } from '../channel';
import { DAILY_TITLES, dailySupplyMultiplier, dailyTemplate, getLocalDateKey, loadDailyChallengeStore, streakThrough } from '../engine/dailyChallengeEngine';
import type { GameState } from '../engine/types';

export interface DailyProps {
  state?: GameState;
  onStart: () => void;
  onClaim?: () => void;
  result?: string;
}

const goals = {
  ninth_comeback: '九局下 · 两出局满垒，落后 2～3 分。迎战 160 km/h 以上的终结者，完成逆转。',
  one_run_save: '九局上 · 一出局，二三垒有人。守住一分领先，被追平即失败。',
  rival_extras: '十局上 · 平分，每半局二垒放置一名跑者。击败一生之敌。',
  slugfest_blitz: '七局上 · 落后四分。用重炮打线在九局结束前反超。',
};

export function DailyChallengePanel({ state, onStart, onClaim, result }: DailyProps) {
  const [key, setKey] = useState(() => getLocalDateKey());
  const [copy, setCopy] = useState('');
  useEffect(() => {
    const refresh = () => setKey(getLocalDateKey());
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  const store = loadDailyChallengeStore();
  const template = dailyTemplate(key);
  const best = store.bestRuns[key];
  const done = store.completedDates.includes(key);
  const claimed = state?.dailySupplyClaimedDates?.includes(key);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = streakThrough(store.completedDates, done ? key : getLocalDateKey(yesterday));
  const mult = dailySupplyMultiplier(store.completedDates, key);
  const share = best && ['青春全垒打', IS_TAPTAP_TRIAL ? '免费试玩' : '棒球学院物语', key, DAILY_TITLES[template],
    best.playerScore + '∶' + best.rivalScore + ' 通关', best.appearances + ' 打席', '连续 ' + streak + ' 天'].join(' · ');
  return <section className="daily-board">
    <header><span>{key}　连续 {streak} 天</span><h3>{DAILY_TITLES[template]}</h3>
      <p>{goals[template]}</p></header>
    <p>使用今日选拔队，不占用校园赛程。连续打卡第 3、7 天补给翻倍。</p>
    {result && <strong role="status">{result}</strong>}
    <div className="daily-actions">
      <button className="btn btn-primary" onClick={onStart}>{done ? '再战一次' : '开始挑战'}</button>
      {state && <button className="btn btn-gold" disabled={!done || claimed} onClick={onClaim}>
        🎁 {claimed ? '本档已领取' : '今日残局补给箱'}{mult === 2 && ' ×2'}
      </button>}
    </div>
    <small>锻造石 +{2 * mult}　资金 +¥{500 * mult}　全训练点 +{10 * mult} · {state ? '每档每日限领一次' : '通关后进入校园领取'}</small>
    {share && <div className="daily-share"><p>{share}</p>
      <button className="btn btn-sm btn-light" onClick={async () => {
        try { await navigator.clipboard.writeText(share); setCopy('已复制'); }
        catch { setCopy('请长按战绩文字手动复制'); }
      }}>复制战绩</button> {copy}</div>}
  </section>;
}

export function DailyChallengeModal({ onClose, ...props }: DailyProps & { onClose: () => void }) {
  return <div className="modal-backdrop social-backdrop" onClick={onClose}>
    <section className="modal-panel daily-modal" role="dialog" aria-modal="true" aria-label="每日残局" onClick={e => e.stopPropagation()}>
      <header className="modal-header"><h2>📅 每日残局</h2><button className="btn btn-sm btn-light" onClick={onClose}>关闭</button></header>
      <div className="modal-body"><DailyChallengePanel {...props} /></div>
    </section>
  </div>;
}
