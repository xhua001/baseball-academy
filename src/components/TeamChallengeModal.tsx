import { opponentRatingBonus } from '../engine/scenarioEngine';
import { DailyChallengePanel, type DailyProps } from './DailyChallengeModal';
import { IS_TAPTAP } from '../channel';
import React, { useMemo, useState } from 'react';
import type { GameState } from '../engine/types';
import {
  buildSharedTeamSnapshot,
  exportTeamShareCode,
  getAsyncRewardsRemainingThisMonth,
  loadSavedChallengeBook,
  MAX_ASYNC_REWARDS_PER_MONTH,
  parseTeamShareCode,
  PRESET_CHALLENGE_ENTRIES,
  removeChallengeFromBook,
  saveChallengeToBook,
  type SavedChallengeEntry,
  type SharedTeamSnapshot,
} from '../engine/teamShareCodeEngine';
import './v51Social.css';

interface Props {
  daily: DailyProps;
  state: GameState;
  onChallenge: (snapshot: SharedTeamSnapshot, code: string, useDreamTeam: boolean) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const TeamChallengeModal: React.FC<Props> = ({ state, daily, onChallenge, onNotify, onClose }) => {
  const [tab, setTab] = useState<'challenge' | 'export' | 'daily'>(daily.result ? 'daily' : 'challenge');
  const [exportDream, setExportDream] = useState(false);
  const [useDreamForFight, setUseDreamForFight] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [book, setBook] = useState<SavedChallengeEntry[]>(() => loadSavedChallengeBook());

  const hasAlumni = (state.dynasty?.alumniRoster?.length ?? 0) > 0;
  const mySnapshot = useMemo(
    () => buildSharedTeamSnapshot(state, exportDream && hasAlumni),
    [state, exportDream, hasAlumni]
  );
  const myCode = useMemo(
    () => exportTeamShareCode(state, exportDream && hasAlumni),
    [state, exportDream, hasAlumni]
  );

  const parsedInput = useMemo(() => {
    if (!inputCode.trim()) return null;
    return parseTeamShareCode(inputCode);
  }, [inputCode]);

  const rewardsLeft = getAsyncRewardsRemainingThisMonth(state);

  const copyText = async (text: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        onNotify(IS_TAPTAP ? `已复制${label}，好友可在游戏中粘贴挑战。` : `✅ 已复制${label}！发给好友或贴到 B 站评论区即可约战`);
        return;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      try {
        ta.select();
        if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
      } finally {
        ta.remove();
      }
      onNotify(`✅ 已复制${label}！`);
    } catch {
      onNotify('请手动全选下方文本框内容复制。');
    }
  };

  return (
    <div className="modal-backdrop social-backdrop" onClick={onClose}>
      <section
        className="modal-panel social-panel"
        role="dialog"
        aria-modal="true"
        aria-label="跨校传奇挑战码"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header social-header">
          <h2>🌐 跨校传奇挑战码（异步 PvP）</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <nav className="social-tabs">
          <button
            type="button"
            className={tab === 'challenge' ? 'active' : ''}
            onClick={() => setTab('challenge')}
          >
            ⚔️ 发起挑战（余 {rewardsLeft}/{MAX_ASYNC_REWARDS_PER_MONTH} 次奖赏）
          </button>
          <button
            type="button"
            className={tab === 'export' ? 'active' : ''}
            onClick={() => setTab('export')}
          >
            📤 导出母校挑战码
          </button>
          <button className={tab === 'daily' ? 'active' : ''} onClick={() => setTab('daily')}>📅 每日残局</button>
        </nav>

        <div className="modal-body social-body">
          {tab === 'daily' ? <DailyChallengePanel {...daily} state={state} /> : tab === 'export' ? (
            <div className="social-stack">
              <div className="social-row-between">
                <div>
                  <b>选择导出阵容模式</b>
                  <p className="social-muted">
                    将你的冠军母校打包成一串短码，好友粘贴即可在 9 局传奇友谊赛中挑战你的球队！
                  </p>
                </div>
                <div className="social-pill-group">
                  <button
                    type="button"
                    className={`btn btn-sm ${!exportDream ? 'btn-primary' : 'btn-light'}`}
                    onClick={() => setExportDream(false)}
                  >
                    现役主力
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${exportDream ? 'btn-gold' : 'btn-light'}`}
                    disabled={!hasAlumni}
                    onClick={() => setExportDream(true)}
                  >
                    传奇 18 人梦之队
                  </button>
                </div>
              </div>

              <div className="social-team-card" style={{ borderColor: mySnapshot.color }}>
                <div className="social-team-top">
                  <div>
                    <h3>
                      {mySnapshot.schoolName}
                      {mySnapshot.dreamTeam && <span className="social-tag">梦之队</span>}
                    </h3>
                    <span className="social-muted">
                      第 {mySnapshot.year} 学年 · {mySnapshot.style} · 王牌 {mySnapshot.aceName} ({mySnapshot.aceVelocity}km/h)
                    </span>
                  </div>
                  <div className="social-ovr">战力 {mySnapshot.rating}</div>
                </div>
                <div className="social-stars">
                  {mySnapshot.stars.map((st, idx) => (
                    <span key={idx} className="social-star-chip">
                      {st.pos} {st.name} <b>{st.ovr}</b>
                      {st.signatureMove ? ` · ⚡${st.signatureMove}` : ''}
                    </span>
                  ))}
                </div>
              </div>

              <label className="social-code-box">
                <span>我的球队挑战码（BA51 防伪校验格式）</span>
                <textarea readOnly rows={3} value={myCode} onFocus={(e) => e.currentTarget.select()} />
              </label>

              <div className="social-actions-end">
                <button className="btn btn-gold" onClick={() => copyText(myCode, '母校挑战码')}>
                  📋 一键复制挑战码
                </button>
              </div>
            </div>
          ) : (
            <div className="social-stack">
              <div className="social-row-between">
                <span className="social-muted">
                  累计跨校挑战胜场：<b>{state.asyncChallengeWins ?? 0}</b> · 友谊赛不消耗本月正式赛程与日程额度
                </span>
                {hasAlumni && (
                  <label className="social-check">
                    <input
                      type="checkbox"
                      checked={useDreamForFight}
                      onChange={(e) => setUseDreamForFight(e.currentTarget.checked)}
                    />
                    使用校史传奇梦之队迎战
                  </label>
                )}
              </div>

              <div className="social-import-box">
                <input
                  type="text"
                  placeholder="粘贴好友的 BA51-... 挑战码"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                />
                {parsedInput && !parsedInput.ok && (
                  <div className="social-error">⚠️ {parsedInput.error}</div>
                )}
                {parsedInput && parsedInput.ok && (
                  <div className="social-team-card" style={{ borderColor: parsedInput.snapshot.color }}>
                    <div className="social-team-top">
                      <div>
                        <h4>
                          {parsedInput.snapshot.schoolName}
                          {parsedInput.snapshot.dreamTeam && <span className="social-tag">梦之队</span>}
                        </h4>
                        <span className="social-muted">
                          第 {parsedInput.snapshot.year} 学年 · {parsedInput.snapshot.style} · 王牌 {parsedInput.snapshot.aceName} ({parsedInput.snapshot.aceVelocity}km/h)
                        </span>
                      </div>
                      <div className="social-ovr">战力 {parsedInput.snapshot.rating + opponentRatingBonus(state)}</div>
                    </div>
                    <div className="social-stars">
                      {parsedInput.snapshot.stars.map((st, idx) => (
                        <span key={idx} className="social-star-chip">
                          {st.pos} {st.name} <b>{st.ovr}</b>
                          {st.signatureMove ? ` · ⚡${st.signatureMove}` : ''}
                        </span>
                      ))}
                    </div>
                    <div className="social-actions-end">
                      <button
                        className="btn btn-sm btn-light"
                        onClick={() => {
                          const res = saveChallengeToBook(parsedInput.code);
                          if (res.ok) {
                            setBook(res.entries);
                            onNotify(`📌 已将【${parsedInput.snapshot.schoolName}】收入宿敌通讯录`);
                          }
                        }}
                      >
                        📌 收藏到通讯录
                      </button>
                      <button
                        className="btn btn-sm btn-accent"
                        onClick={() => onChallenge(parsedInput.snapshot, parsedInput.code, useDreamForFight && hasAlumni)}
                      >
                        ⚾ 立即开战（9 局）
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {book.length > 0 && (
                <div>
                  <h4 className="social-sec-title">📌 收藏的宿敌通讯录（{book.length}）</h4>
                  <div className="social-grid">
                    {book.map((entry) => (
                      <article key={entry.code} className="social-mini-card">
                        <div>
                          <b>{entry.snapshot.schoolName}</b>
                          <small>
                            战力 {entry.snapshot.rating + opponentRatingBonus(state)} · {entry.snapshot.aceName} {entry.snapshot.aceVelocity}km
                          </small>
                        </div>
                        <div className="social-mini-btns">
                          <button
                            className="btn btn-sm btn-accent"
                            onClick={() => onChallenge(entry.snapshot, entry.code, useDreamForFight && hasAlumni)}
                          >
                            挑战
                          </button>
                          <button
                            className="btn btn-sm btn-light"
                            onClick={() => setBook(removeChallengeFromBook(entry.code))}
                            aria-label="删除收藏"
                          >
                            ×
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="social-sec-title">🏆 官方传奇预设挑战码（单人可随时一键试炼）</h4>
                <div className="social-grid">
                  {PRESET_CHALLENGE_ENTRIES.map((entry) => (
                    <article key={entry.code} className="social-mini-card">
                      <div>
                        <b>
                          {entry.snapshot.schoolName}
                          {entry.snapshot.dreamTeam && <span className="social-tag">梦之队</span>}
                        </b>
                        <small>
                          战力 {entry.snapshot.rating + opponentRatingBonus(state)} · {entry.snapshot.style} · {entry.snapshot.aceName} {entry.snapshot.aceVelocity}km
                        </small>
                      </div>
                      <div className="social-mini-btns">
                        <button
                          className="btn btn-sm btn-light"
                          onClick={() => copyText(entry.code, `${entry.snapshot.schoolName}挑战码`)}
                        >
                          复制
                        </button>
                        <button
                          className="btn btn-sm btn-gold"
                          onClick={() => onChallenge(entry.snapshot, entry.code, useDreamForFight && hasAlumni)}
                        >
                          ⚾ 挑战
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
