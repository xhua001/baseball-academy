import { getTrainingFatigue } from '../engine/coachTalentEngine';
import React, { useRef, useState } from 'react';
import { GameState } from '../engine/types';
import { ExtractionCampSession } from '../data/breakthroughs';
import {
  createExtractionCampSession,
  finishExtractionCamp,
  moveCampCell,
  resolveCampBattle,
} from '../engine/depthProgressionEngine';
import { getTeamRating } from '../engine/protagonist';
import { audioEngine } from '../engine/audioEngine';

interface TrainingCampModalProps {
  state: GameState;
  season: 'winter' | 'summer';
  onComplete: (summary: string) => void;
  onClose: () => void;
}

export const TrainingCampModal: React.FC<TrainingCampModalProps> = ({
  state,
  season,
  onComplete,
  onClose,
}) => {
  const [session, setSession] = useState<ExtractionCampSession>(() =>
    createExtractionCampSession(state.year, season, state)
  );
  const teamRating = getTeamRating(state.roster, state.equipmentStars, state);

  const currentCell = session.cells.find(
    (c) => c.gx === session.playerX && c.gy === session.playerY
  );
  const pendingBoss = session.pendingBossCell
    ? session.cells.find(
        (c) =>
          c.gx === session.pendingBossCell!.gx && c.gy === session.pendingBossCell!.gy
      )
    : null;

  const canExtractNow =
    session.status === 'exploring' &&
    !session.pendingBossCell &&
    currentCell?.kind === 'extract';

  const handleCellClick = (gx: number, gy: number) => {
    if (session.status !== 'exploring' || session.pendingBossCell) return;
    const dist = Math.abs(gx - session.playerX) + Math.abs(gy - session.playerY);
    if (dist !== 1) return;
    audioEngine.playSfx('click');
    setSession((prev) => moveCampCell(prev, gx, gy));
  };

  const handleBossAction = (tactic: 'fight' | 'retreat') => {
    audioEngine.playSfx(tactic === 'fight' ? 'bat' : 'click');
    setSession((prev) => resolveCampBattle(prev, teamRating, tactic));
  };

  const claimingRef = useRef(false);

  const handleCommitExit = (extractedSafely: boolean) => {
    if (claimingRef.current) return;
    claimingRef.current = true;
    audioEngine.playSfx(extractedSafely ? 'levelup' : 'mitt');
    const res = finishExtractionCamp(state, session, extractedSafely);
    onComplete(res.summary);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel camp-modal" style={{ maxWidth: 840 }}>
        <div
          className="modal-header"
          style={{
            background:
              season === 'winter'
                ? 'linear-gradient(90deg, #0f172a, #1d4ed8)'
                : 'linear-gradient(90deg, #b45309, #ea580c)',
          }}
        >
          <div>
            <h2>{session.title}</h2>
            <div style={{ fontSize: 11.5, opacity: 0.92 }}>
              点击相邻格子移动（1 体力/格）· 搜刮稀有资源 · 击退守关强敌 · 走到 🚌 撤离大巴安全带回 100% 战利品！
            </div>
          </div>
          {session.bag.length === 0 && session.ap === session.maxAp && (
            <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
              稍后再去
            </button>
          )}
        </div>

        <div className="modal-body camp-body">
          <div className="camp-top-stats">
            <span className="badge badge-ssr">
              ⚡ 行动体力：{session.ap} / {session.maxAp}
            </span>
            <span className="badge badge-sr">⚾ 本队战力：{teamRating}</span>
            <span className="badge badge-r">
              🎒 战利品：{session.bag.length} 件（前 {session.safePocketSlots} 格保险箱必保）
            </span>
            {canExtractNow && (
              <button
                type="button"
                className="btn btn-sm btn-gold"
                onClick={() => handleCommitExit(true)}
              >
                🚌 安全撤离并带回全部战利品！
              </button>
            )}
          </div>

          <div className="camp-layout">
            {/* 6x5 Extraction Grid */}
            <div className="camp-grid">
              {session.cells.map((cell) => {
                const isPlayer = cell.gx === session.playerX && cell.gy === session.playerY;
                const isAdjacent =
                  session.status === 'exploring' &&
                  !session.pendingBossCell &&
                  Math.abs(cell.gx - session.playerX) + Math.abs(cell.gy - session.playerY) === 1;
                return (
                  <button
                    key={`${cell.gx}_${cell.gy}`}
                    type="button"
                    className={`camp-cell camp-zone-${cell.zone} ${isPlayer ? 'is-player' : ''} ${
                      isAdjacent ? 'is-reachable' : ''
                    } ${cell.cleared ? 'is-cleared' : ''}`}
                    disabled={!isAdjacent}
                    onClick={() => handleCellClick(cell.gx, cell.gy)}
                    title={cell.revealed ? cell.label : '未探索迷雾区'}
                  >
                    <span className="camp-cell-icon">
                      {isPlayer
                        ? '🏃'
                        : !cell.revealed
                          ? '❓'
                          : cell.cleared && cell.kind !== 'extract' && cell.kind !== 'start'
                            ? '✓'
                            : cell.icon}
                    </span>
                    <span className="camp-cell-label">
                      {isPlayer
                        ? '我方'
                        : !cell.revealed
                          ? cell.zone === 'danger'
                            ? '高危'
                            : cell.zone === 'mid'
                              ? '进阶'
                              : '安全'
                          : cell.kind === 'extract'
                            ? '撤离点'
                            : cell.cleared
                              ? '已清空'
                              : cell.kind === 'boss'
                                ? `BOSS ${cell.bossPower}`
                                : '物资'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Panel: Boss Prompt / Loot Bag / Logs */}
            <div className="camp-side">
              {pendingBoss && (
                <div className="camp-boss-box">
                  <div style={{ fontWeight: 800, color: '#991b1b', fontSize: 13.5 }}>
                    ⚔️ 遭遇守关强敌：{pendingBoss.bossName}
                  </div>
                  <div style={{ fontSize: 12, color: '#334155', margin: '4px 0' }}>
                    敌方战力 <b>{pendingBoss.bossPower}</b> vs 我方 <b>{teamRating}</b>
                    {pendingBoss.loot ? ` · 守关宝箱：${pendingBoss.loot.label}` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-accent"
                      onClick={() => handleBossAction('fight')}
                    >
                      🔥 正面决胜夺宝
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-light"
                      onClick={() => handleBossAction('retreat')}
                    >
                      🏃 消耗1体力避战
                    </button>
                  </div>
                </div>
              )}

              {session.status === 'collapsed' && (
                <div className="camp-collapse-box">
                  <div style={{ fontWeight: 800, color: '#991b1b', fontSize: 14 }}>
                    💫 体力耗尽 · 紧急抬回营地
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', margin: '4px 0 8px' }}>
                    仅保留保险箱前 {session.safePocketSlots} 件及 40% 其余战利品，全队疲劳 +{getTrainingFatigue(state, 20)}%。
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => handleCommitExit(false)}
                  >
                    结算并结束合宿
                  </button>
                </div>
              )}

              <div className="camp-bag-box">
                <div className="camp-box-title">🎒 临时合宿背包（{session.bag.length}）</div>
                {session.bag.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>
                    尚未搜刮到物资，向右侧高危区深入可获得高星装备与觉醒料理！
                  </div>
                ) : (
                  <div className="camp-bag-list">
                    {session.bag.map((item, idx) => (
                      <div key={`${item.id}_${idx}`} className="camp-bag-item">
                        <span>
                          {idx < session.safePocketSlots ? '🔒' : '📦'} {item.icon} {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="camp-log-box">
                <div className="camp-box-title">📋 合宿动态</div>
                {session.logs.slice(0, 5).map((line, i) => (
                  <div key={i} className="camp-log-line">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
