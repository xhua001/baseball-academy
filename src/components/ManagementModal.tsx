import React, { useRef, useState } from 'react';
import { GameState } from '../engine/types';
import { CLUB_ACTIVITIES, SPONSORS } from '../data/sponsors';
import {
  MAX_ACTIVITIES_PER_MONTH,
  cancelSponsor,
  computeMonthlySponsorSummary,
  getMaxSponsorSlots,
  getSignedSponsors,
  getSponsorLevelMultiplier,
  isSponsorUnlocked,
  runClubActivity,
  signSponsor,
} from '../engine/managementEngine';
import { audioEngine } from '../engine/audioEngine';
import {
  CityTourSession,
  NegotiationCardId,
  NegotiationSession,
  applyCityTourRewards,
  createCityTourSession,
  createNegotiationSession,
  isSponsorNegotiationBlocked,
  playNegotiationCard,
  stepCityTour,
} from '../engine/v3MinigamesEngine';

interface Props {
  state: GameState;
  onUpdateState: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const ManagementModal: React.FC<Props> = ({
  state,
  onUpdateState,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'sponsors' | 'activities'>('sponsors');
  const [negotiation, setNegotiation] = useState<NegotiationSession | null>(null);
  const [cityTour, setCityTour] = useState<CityTourSession | null>(null);
  const tourClaimingRef = useRef(false);
  const maxSlots = getMaxSponsorSlots(state);
  const signedList = getSignedSponsors(state);
  const spSummary = computeMonthlySponsorSummary(state);
  const usedActs = state.activitiesUsedThisMonth ?? 0;
  const remainActs = Math.max(0, MAX_ACTIVITIES_PER_MONTH - usedActs);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{ background: 'linear-gradient(90deg, #0f766e, #ca8a04)' }}
        >
          <h2>💼 学院赞助商签约与社团活动</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Top Status Strip */}
          <div className="mgmt-summary-bar">
            <span>💰 资金 ¥{state.funds}</span>
            <span>⭐ 声望 {state.reputation}</span>
            <span>
              🤝 赞助席位 {signedList.length}/{maxSlots}（预计 +¥{spSummary.monthlyFunds}/月）
            </span>
            <span>
              🎪 本月剩余活动 {remainActs}/{MAX_ACTIVITIES_PER_MONTH} 次
            </span>
          </div>

          <div className="tab-row" style={{ marginBottom: 0 }}>
            <button
              className={`tab-btn ${tab === 'sponsors' ? 'active' : ''}`}
              onClick={() => setTab('sponsors')}
            >
              🤝 赞助商签约 ({signedList.length}/{maxSlots})
            </button>
            <button
              className={`tab-btn ${tab === 'activities' ? 'active' : ''}`}
              onClick={() => setTab('activities')}
            >
              🎪 校园社团活动（余 {remainActs} 次）
            </button>
          </div>

          {tab === 'sponsors' ? (
            <div className="grid-cards">
              {SPONSORS.map((def) => {
                const st = state.sponsors?.[def.id];
                const isSigned = Boolean(st?.signed);
                const unlocked = isSponsorUnlocked(state, def);
                const level = st?.level ?? 1;
                const sat = st?.satisfaction ?? 0;
                const mult = getSponsorLevelMultiplier(level);
                const curMonthly = Math.round(def.baseMonthlyFunds * mult);

                return (
                  <div
                    key={def.id}
                    className={`item-card ${isSigned ? 'sponsor-card--signed' : ''}`}
                    style={!unlocked && !isSigned ? { opacity: 0.62 } : undefined}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span style={{ fontWeight: 900, fontSize: 13.5 }}>
                        {def.icon} {def.name}
                      </span>
                      <span className={`badge ${isSigned ? 'badge-ssr' : 'badge-r'}`}>
                        {isSigned ? `已签约 Lv.${level}` : def.tierLabel}
                      </span>
                    </div>

                    <div style={{ fontSize: 11.5, color: '#15803d', fontWeight: 800 }}>
                      月度赞助：¥{curMonthly}/月
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.4 }}>
                      {def.description}
                    </div>

                    {isSigned && (
                      <div className="stat-bar-wrap">
                        <span>满意度</span>
                        <div className="stat-bar-track">
                          <div
                            className="stat-bar-fill"
                            style={{
                              width: `${level >= 3 ? 100 : Math.min(100, sat)}%`,
                              background: 'linear-gradient(90deg, #f59e0b, #16a34a)',
                            }}
                          />
                        </div>
                        <span>{level >= 3 ? 'MAX' : `${sat}/100`}</span>
                      </div>
                    )}

                    {!unlocked && !isSigned && (
                      <div style={{ fontSize: 10.5, color: '#dc2626', fontWeight: 700 }}>
                        🔒 解锁条件：
                        {def.requireChampionship
                          ? '夺得任意 1 次官方大赛冠军'
                          : def.requireKoshienChampionOrRep
                            ? `全国赛夺冠或声望 ≥ ${def.requireKoshienChampionOrRep}`
                            : def.requireKoshienAdvanceOrRep
                              ? `全国赛晋级或声望 ≥ ${def.requireKoshienAdvanceOrRep}`
                              : `学院声望 ≥ ${def.unlockReputation}`}
                      </div>
                    )}

                    {isSigned ? (
                      <button
                        className="btn btn-sm btn-light"
                        onClick={() => {
                          const res = cancelSponsor(state, def.id);
                          if (res.ok) {
                            audioEngine.playSfx('click');
                            onUpdateState();
                            onNotify(`已与【${def.name}】解除合作。`);
                          }
                        }}
                      >
                        解除合作（保留等级）
                      </button>
                    ) : (() => {
                      const blocked = isSponsorNegotiationBlocked(state, def.id);
                      return (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-sm btn-gold"
                          style={{ flex: 1.4 }}
                          disabled={!unlocked || signedList.length >= maxSlots || blocked}
                          onClick={() => {
                            audioEngine.playSfx('click');
                            setNegotiation(createNegotiationSession(state, def.id));
                          }}
                        >
                          {!unlocked
                            ? '未解锁'
                            : blocked
                              ? '本月谈判冷却中'
                              : signedList.length >= maxSlots
                                ? `席位已满 (${signedList.length}/${maxSlots})`
                                : '🃏 谈判签约'}
                        </button>
                        {unlocked && signedList.length < maxSlots && !blocked && (
                          <button
                            className="btn btn-sm btn-light"
                            onClick={() => {
                              const res = signSponsor(state, def.id);
                              if (res.ok) {
                                audioEngine.playSfx('levelup');
                                onUpdateState();
                                onNotify(`🤝 已快速签约赞助商【${def.name}】！`);
                              } else if (res.error) {
                                onNotify(res.error);
                              }
                            }}
                          >
                            ⚡ 快签
                          </button>
                        )}
                      </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Featured Shanghai 4x4 City Tour Exploration Minigame */}
              <div
                className="item-card"
                style={{
                  background: 'linear-gradient(135deg, #ecfeff 0%, #fef9c3 100%)',
                  border: '2px solid #0ea5e9',
                  display: 'flex',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 900, fontSize: 14, color: '#0369a1' }}>
                    🚌 申城巡回拉票 · 4×4 上海地标探索小游戏（v3.0 新增）
                  </div>
                  <div style={{ fontSize: 11.5, color: '#334155', marginTop: 2 }}>
                    带队走遍外滩、南京路、徐家汇体育公园等申城地标（6 步自由探索），赢取丰厚资金、声望、训练点与锻造砥石！
                  </div>
                </div>
                <button
                  className="btn btn-sm btn-primary"
                  disabled={remainActs <= 0}
                  onClick={() => {
                    audioEngine.playSfx('click');
                    tourClaimingRef.current = false;
                    setCityTour(createCityTourSession(Math.random, state.schoolName));
                  }}
                >
                  {remainActs <= 0 ? '本月活动次数已用完' : '🗺️ 出发探索（消耗 1 次活动）'}
                </button>
              </div>

              <div className="grid-cards">
              {CLUB_ACTIVITIES.map((act) => {
                const cd = state.activityCooldowns?.[act.id] ?? 0;
                const lackRep = Boolean(act.minReputation && state.reputation < act.minReputation);
                const lackFunds = state.funds < act.costFunds;
                const lackPts = Boolean(
                  act.costPoints &&
                    Object.entries(act.costPoints).some(
                      ([k, v]) => state.points[k as keyof typeof state.points] < (v ?? 0)
                    )
                );
                const disabled = remainActs <= 0 || cd > 0 || lackRep || lackFunds || lackPts;

                return (
                  <div key={act.id} className="item-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span style={{ fontWeight: 900, fontSize: 13.5 }}>
                        {act.icon} {act.name}
                      </span>
                      <span className="badge badge-r">
                        {act.costFunds > 0
                          ? `¥${act.costFunds}`
                          : act.costPoints?.tactics
                            ? `📚战 ${act.costPoints.tactics}`
                            : '免费'}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#0f766e', fontWeight: 800 }}>
                      {act.effectSummary}
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.4 }}>
                      {act.description}
                    </div>
                    <button
                      className="btn btn-sm btn-green"
                      disabled={disabled}
                      onClick={() => {
                        const res = runClubActivity(state, act.id);
                        if (res.ok) {
                          audioEngine.playSfx('levelup');
                          onUpdateState();
                          onNotify(res.summary || `🎉 已举办【${act.name}】！`);
                        } else if (res.error) {
                          onNotify(res.error);
                        }
                      }}
                    >
                      {cd > 0
                        ? `冷却中（余 ${cd} 月）`
                        : remainActs <= 0
                          ? '本月次数已用完'
                          : lackRep
                            ? `需声望 ≥ ${act.minReputation}`
                            : lackFunds
                              ? '资金不足'
                              : lackPts
                                ? '点数不足'
                                : '🎉 立即举办'}
                    </button>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SPONSOR NEGOTIATION CARD TABLE OVERLAY */}
      {negotiation && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-panel" style={{ maxWidth: 680 }}>
            <div className="modal-header" style={{ background: 'linear-gradient(90deg, #1e3a8a, #ca8a04)' }}>
              <h2>🃏 王牌谈判桌 · {negotiation.sponsorName}</h2>
              <button className="btn btn-sm btn-light" onClick={() => setNegotiation(null)}>
                关闭
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontWeight: 800, fontSize: 13 }}>
                <span className="badge badge-ssr">满意值 {negotiation.satisfaction}/100</span>
                <span className="badge badge-sr">
                  总裁耐心 {'❤️'.repeat(Math.max(0, negotiation.patience))} ({negotiation.patience}/5)
                </span>
                <span className="badge badge-r">
                  签约金倍率 ×{negotiation.bonusMultiplier.toFixed(2)}
                </span>
              </div>

              <div className="stat-bar-track" style={{ height: 12 }}>
                <div
                  className="stat-bar-fill"
                  style={{
                    width: `${Math.min(100, negotiation.satisfaction)}%`,
                    background: 'linear-gradient(90deg, #f59e0b, #16a34a)',
                  }}
                />
              </div>

              {negotiation.status === 'active' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                  {(
                    [
                      ['trophy', '🏆 亮出战绩奖杯', '稳健 +满意值，耐心 -1'],
                      ['manager', '💖 经理人公关微笑', '满意 +22，恢复 +1 耐心（限1次）'],
                      ['jersey', '👕 加码球衣露出', '满意 +30，签约金倍率 +22%'],
                      ['pressure', '🔥 拍桌极限施压', '倍率 +35%，有概率耐心 -2！'],
                      ['close', '🤝 见好就收·落笔签约', '按当前档位立刻锁定签约金'],
                    ] as [NegotiationCardId, string, string][]
                  ).map(([cid, label, desc]) => (
                    <button
                      key={cid}
                      className={`btn btn-sm ${cid === 'close' ? 'btn-green' : cid === 'pressure' ? 'btn-accent' : 'btn-primary'}`}
                      disabled={cid === 'manager' && negotiation.managerSmileUsed}
                      style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '8px 10px', textAlign: 'left' }}
                      onClick={() => {
                        const res = playNegotiationCard(negotiation, cid, state);
                        setNegotiation(res);
                        if (res.status === 'signed') {
                          audioEngine.playSfx('levelup');
                          onUpdateState();
                          onNotify(`🎉 ${res.sponsorName} 达成 ${res.grade} 级合约，签约金 +¥${res.signingBonusFunds}！`);
                        } else {
                          audioEngine.playSfx('click');
                        }
                      }}
                    >
                      <span style={{ fontWeight: 900 }}>{label}</span>
                      <span style={{ fontSize: 11, opacity: 0.9, fontWeight: 600 }}>{desc}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  className="btn btn-gold"
                  onClick={() => {
                    setNegotiation(null);
                    onUpdateState();
                  }}
                >
                  {negotiation.status === 'signed' ? '🎉 签约完成，返回列表' : '返回赞助商列表'}
                </button>
              )}

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: 10,
                  padding: 10,
                  maxHeight: 130,
                  overflowY: 'auto',
                  fontSize: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                {negotiation.logs.map((ln, i) => (
                  <div key={i}>{ln}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SHANGHAI 4x4 CITY TOUR EXPLORATION OVERLAY */}
      {cityTour && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-panel" style={{ maxWidth: 720 }}>
            <div className="modal-header" style={{ background: 'linear-gradient(90deg, #0369a1, #0f766e)' }}>
              <h2>🚌 申城巡回拉票 · 4×4 上海地标探索</h2>
              <span className="badge badge-ssr">剩余步数 {cityTour.stepsLeft}/6</span>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12, fontWeight: 800 }}>
                <span>💰 已获经费 ¥{cityTour.totalFunds}</span>
                <span>⭐ 已获声望 +{cityTour.totalRep}</span>
                <span>📚 训练点 +{cityTour.totalPoints}</span>
                <span>🪨 锻造砥石 +{cityTour.totalMaterials}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {cityTour.tiles.map((t) => {
                  const isMe = t.x === cityTour.playerX && t.y === cityTour.playerY;
                  const adj = Math.abs(t.x - cityTour.playerX) + Math.abs(t.y - cityTour.playerY) === 1;
                  const canMove = !cityTour.finished && adj && cityTour.stepsLeft > 0;
                  return (
                    <button
                      key={`${t.x}-${t.y}`}
                      disabled={!canMove}
                      onClick={() => {
                        audioEngine.playSfx('click');
                        setCityTour(stepCityTour(cityTour, t.x, t.y));
                      }}
                      style={{
                        padding: '10px 6px',
                        borderRadius: 10,
                        border: isMe
                          ? '2.5px solid #f59e0b'
                          : canMove
                            ? '2px solid #0284c7'
                            : '1.5px solid #cbd5e1',
                        background: isMe
                          ? '#fef08a'
                          : t.visited
                            ? '#e2e8f0'
                            : canMove
                              ? '#e0f2fe'
                              : '#f8fafc',
                        cursor: canMove ? 'pointer' : 'default',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      <span style={{ fontSize: 18 }}>{isMe ? '⚾' : t.visited ? '✓' : t.icon}</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#0f172a' }}>{t.landmark}</span>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: 10,
                  padding: 8,
                  maxHeight: 96,
                  overflowY: 'auto',
                  fontSize: 12,
                }}
              >
                {cityTour.logs.map((ln, i) => (
                  <div key={i}>{ln}</div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                {cityTour.stepsLeft === 6 && (
                  <button
                    className="btn btn-sm btn-light"
                    onClick={() => setCityTour(null)}
                  >
                    取消返回（不消耗次数）
                  </button>
                )}
                <button
                  className="btn btn-sm btn-green"
                  onClick={() => {
                    if (tourClaimingRef.current) return;
                    tourClaimingRef.current = true;
                    const summary = applyCityTourRewards(state, cityTour);
                    audioEngine.playSfx('levelup');
                    setCityTour(null);
                    onUpdateState();
                    onNotify(summary);
                  }}
                >
                  {cityTour.finished ? '🎉 满载返校领取奖励' : '提前结束并带回当前收获'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
