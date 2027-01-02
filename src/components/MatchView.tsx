import { RivalBadge } from './RivalBadge';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { shouldShowHomeRunPortrait, type MatchCutinEvent } from '../engine/animationV4';
import { MatchCutinOverlay, PairBanner } from './MatchCutinOverlay';
import { getCoachTalentBonuses } from '../engine/coachTalentEngine';
import { ClutchDuelMinigame } from './ClutchDuelMinigame';
import { MatchBoxScoreModal } from './MatchBoxScoreModal';
import { ClutchDuelOutcome, GameState, MatchState, MatchTactic } from '../engine/types';
import {
  hasSummerGuard,
  stepMatchPlateAppearance,
  TACTIC_META,
} from '../engine/matchEngine';
import { renderMatchDiamond } from '../renderer/matchCanvas';
import { matchMusic } from '../engine/matchMusic';
import { audioEngine } from '../engine/audioEngine';
import { HomeRunOverlay } from './HomeRunOverlay';
import { FastballOverlay } from './FastballOverlay';
import { RivalFaceOffOverlay } from './RivalFaceOffOverlay';
import { getRivalForSchool } from '../engine/storyEngine';

interface Props {
  gameState: GameState;
  initialMatch: MatchState;
  reducedMotion?: boolean;
  clutchManualEnabled?: boolean;
  onFinishMatch: (finalMatch: MatchState) => void;
}

interface HrAnimPayload {
  key: number;
  batterId?: string;
  batterName: string;
  runsScored: number;
  isPlayerHit: boolean;
  isGrandSlam?: boolean;
}

interface FastballAnimPayload {
  key: number;
  pitcherId?: string;
  pitcherName: string;
  velocity: number;
  isSonicAce: boolean;
}

export const MatchView: React.FC<Props> = ({
  gameState,
  initialMatch,
  reducedMotion = false,
  clutchManualEnabled = true,
  onFinishMatch,
}) => {
  const [match, setMatch] = useState<MatchState>(() => ({ ...initialMatch }));
  const [showBox, setShowBox] = useState(false);
  const [showLogInClutch, setShowLogInClutch] = useState(false);
  const [hrOverlay, setHrOverlay] = useState<HrAnimPayload | null>(null);
  const [fastballOverlay, setFastballOverlay] = useState<FastballAnimPayload | null>(null);
  const rivalChar = getRivalForSchool(initialMatch.rival.id);
  const rivalMusic = !!rivalChar || !!initialMatch.rival.proWorldAce;
  const { zoneTurns, cheerMaxTriggers } = getCoachTalentBonuses(gameState);
  const [showRivalFaceOff, setShowRivalFaceOff] = useState(!reducedMotion && !!rivalChar);
  const [cutin, setCutin] = useState<MatchCutinEvent | null>(null);
  const [pairs, setPairs] = useState(initialMatch.pairCallouts);
  const pairHidden = !!(cutin || showRivalFaceOff || hrOverlay || fastballOverlay || match.pausedForClutch || match.clutchDuel);
  useEffect(() => {
    if (!pairs?.length || pairHidden) return;
    const timer = window.setTimeout(() => setPairs(undefined), 1700);
    return () => window.clearTimeout(timer);
  }, [pairs, pairHidden]);
  const dismissCutin = useCallback(() => setCutin(null), []);
  const cutinKey = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const matchRef = useRef<MatchState>(match);
  matchRef.current = match;

  const presentPlay = (next: MatchState) => {
    if (next.pairCallouts?.length) setPairs(next.pairCallouts);
    const anim = next.lastPlayAnim;
    // Prompts and intentional walks can retain the previous play's animation.
    const newPlay = anim !== matchRef.current.lastPlayAnim && !next.pausedForClutch && !next.clutchDuel;
    const win = next.finished && next.playerWon;
    const ending = win ? (matchMusic(next, rivalMusic, gameState.activeBracket?.currentRound) === 'victory'
      ? 'champion' : 'victory') : undefined;
    if (next.lastVoiceCue) void audioEngine.playVoice(next.lastVoiceCue, ending ?? (next.zoneAwakened ? 'zone_awake' : undefined));
    else if (ending) void audioEngine.playVoice(ending);
    else if (next.zoneAwakened) void audioEngine.playVoice('zone_awake');
    if (newPlay) {
      if (anim.type === 'hr') audioEngine.playSfx('hr');
      else if (anim.type === 'hit') audioEngine.playSfx('bat');
      else if (anim.type === 'out') audioEngine.playSfx('mitt');
    }
    if (reducedMotion) return;
    // Keep the signature v3 portrait sequences, with one presentation per play.
    const starBatter = anim.type === 'hr' &&
      gameState.roster.some(p => p.id === anim.batterId && (p.isProtagonist || p.isEasterEggSSR));
    if (next.lastCutin && !(newPlay && shouldShowHomeRunPortrait(anim, starBatter))) {
      cutinKey.current++;
      setCutin(next.lastCutin);
      if (next.lastCutin.kind === 'magic_pitch') audioEngine.playSfx('fastball');
      return;
    }
    if (next.pausedForClutch || matchRef.current.pausedForClutch) dismissCutin();
    if (!newPlay) return;
    if (anim.type === 'hr') {
      dismissCutin();
      setFastballOverlay(null);
      setHrOverlay({
        key: anim.timestamp,
        batterId: anim.batterId,
        batterName: anim.batterName || '强打者',
        runsScored: anim.runsScored ?? 1,
        isPlayerHit: anim.isPlayerHit ?? true,
        isGrandSlam: anim.isGrandSlam || anim.runsScored === 4,
      });
    } else if (anim.isPowerFastball && (anim.pitchVelocity ?? 0) >= 150) {
      dismissCutin();
      setHrOverlay(null);
      audioEngine.playSfx('fastball');
      setFastballOverlay({
        key: anim.timestamp,
        pitcherId: anim.pitcherId,
        pitcherName: anim.pitcherName || '王牌投手',
        velocity: anim.pitchVelocity ?? 150,
        isSonicAce: Boolean(anim.isSonicAce),
      });
    }
  };

  // Reset mobile right-panel view back to tactical console whenever a new clutch moment fires
  useEffect(() => {
    if (match.pausedForClutch) {
      setShowLogInClutch(false);
    }
  }, [match.pausedForClutch]);

  // Play stadium cheer once when player wins the match
  useEffect(() => {
    if (match.finished && match.playerWon) {
      audioEngine.playSfx('cheer');
    }
  }, [match.finished, match.playerWon]);

  useEffect(() => {
    if (rivalChar) {
      audioEngine.playSfx('rival_sting');
      void audioEngine.playVoice('rival_duel', 'play_ball');
    } else void audioEngine.playVoice('play_ball');
    return () => audioEngine.stopVoice();
  }, [rivalChar]);

  useEffect(() => {
    if (match.clutchDuel) void audioEngine.playVoice('clutch_time');
  }, [match.clutchDuel]);

  const music = match.clutchDuel ? 'clutch' : matchMusic(match, rivalMusic, gameState.activeBracket?.currentRound);
  useEffect(() => { audioEngine.startBgm(music); }, [music]);

  // Canvas render loop
  useEffect(() => {
    if (showBox || match.clutchDuel) return;
    let raf = 0;
    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const width = Math.max(1, Math.round(rect.width * dpr));
          const height = Math.max(1, Math.round(rect.height * dpr));
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderMatchDiamond(ctx, width / dpr, height / dpr, matchRef.current, now / 1000, reducedMotion);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion, match.clutchDuel, showBox]);

  // Let each presentation finish before advancing the score.
  useEffect(() => {
    if (
      showBox || match.clutchDuel || match.finished ||
      match.pausedForClutch ||
      cutin ||
      hrOverlay ||
      fastballOverlay ||
      showRivalFaceOff
    ) {
      return;
    }
    const delay = match.speed === 4 ? 220 : match.speed === 2 ? 480 : 900;
    const timer = window.setTimeout(() => {
      const next = stepMatchPlateAppearance({ ...matchRef.current }, gameState, null, false, reducedMotion, undefined, { clutchManualEnabled });
      presentPlay(next);
      setMatch({ ...next });
    }, delay);
    return () => clearTimeout(timer);
  }, [match, gameState, cutin, hrOverlay, fastballOverlay, showRivalFaceOff, reducedMotion, showBox, clutchManualEnabled]);

  const handleChooseTactic = (tactic: MatchTactic) => {
    audioEngine.playSfx('click');
    const next = stepMatchPlateAppearance({ ...matchRef.current }, gameState, tactic, true, reducedMotion, undefined, { clutchManualEnabled });
    presentPlay(next);
    setMatch({ ...next });
  };

  const handleDuel = (result?: ClutchDuelOutcome) => {
    if (!matchRef.current.clutchDuel) return;
    audioEngine.stopVoice();
    const next = stepMatchPlateAppearance({ ...matchRef.current }, gameState, null, true, reducedMotion, result);
    presentPlay(next);
    setMatch(next);
  };

  const handleSkipToClutchOrEnd = () => {
    audioEngine.playSfx('click');
    let cur = { ...matchRef.current };
    let safety = 0;
    while (!cur.finished && !cur.pausedForClutch && !cur.clutchDuel && safety < 140) {
      cur = stepMatchPlateAppearance(cur, gameState, null, false, reducedMotion, undefined, { clutchManualEnabled });
      safety++;
    }
    dismissCutin();
    if (cur.lastCutin || cur.finished) presentPlay(cur);
    setMatch({ ...cur });
  };

  const clutch = match.pausedForClutch;
  const proMatch = match.rival.proWorldAce;
  const firstClear = proMatch && match.playerWon &&
    !gameState.proChallenge.clearedStageIds.some(id => id === match.rival.id);
  const resultMessage = match.rival.dailyChallengeDate
    ? match.playerWon ? '每日残局通关！结算后可在校园领取今日补给。' : '本次未通关，返回后可再次挑战。'
    : proMatch
    ? firstClear ? '💎 首次制霸！领取职业殿堂奖励。'
      : match.playerWon ? '再次获胜！首通奖励已领取。' : '本次挑战未过关，可以再次挑战。'
    : match.playerWon ? '🎉 胜利属于我们！点击右侧结算奖励！' : '💪 虽败犹荣，积累经验回去继续特训！';
  const showingTacticsMobile = Boolean(clutch && !showLogInClutch);
  const totalInnings = Math.max(
    9,
    match.inning,
    match.playerInningScores.length,
    match.rivalInningScores.length
  );
  const inningNumbers = Array.from({ length: totalInnings }, (_, i) => i + 1);
  const activePitcher =
    gameState.roster.find((p) => p.id === match.pitcherId) || gameState.roster[0];
  const hrBatter = hrOverlay?.batterId
    ? gameState.roster.find((p) => p.id === hrOverlay.batterId) ?? null
    : null;

  return (
    <div
      className="app-root match-screen-root"
      style={{
        display: 'grid',
        gridTemplateRows: 'auto 1fr auto',
        background: '#0f172a',
        paddingLeft: 'var(--safe-left)',
        paddingRight: 'var(--safe-right)',
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
      }}
    >
      {/* Top Classic Inning Scoreboard */}
      <div className="match-top">
        <div className="match-status-col">
          <div className="match-round-label">{match.roundName}</div>
          <div className="match-inning-label">
            第 {match.inning} 局{match.isTop ? '上(守)' : '下(攻)'}
            <span className="match-outs-dots" aria-label={`${match.outs}出局`}>
              {[0, 1, 2].map((o) => (
                <span key={o} className={`out-dot ${o < match.outs ? 'is-on' : ''}`} />
              ))}
            </span>
          </div>
        </div>

        {/* Classic 1..9+ R/H Inning Scoreboard */}
        <div className="inning-scoreboard-wrap" aria-label="每局记分牌">
          <table className="inning-scoreboard">
            <thead>
              <tr>
                <th className="sb-team-col">球队</th>
                {inningNumbers.map((n) => (
                  <th key={n} className={n === match.inning && !match.finished ? 'is-cur-inn' : ''}>
                    {n}
                  </th>
                ))}
                <th className="sb-stat-col">R</th>
                <th className="sb-stat-col">H</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="sb-team-col sb-rival">{match.rival.name}</td>
                {inningNumbers.map((n) => {
                  const hasPlayed = n < match.inning || (n === match.inning && match.isTop) || (n === match.inning && !match.isTop) || match.finished;
                  const isActive = n === match.inning && match.isTop && !match.finished;
                  const val = hasPlayed ? (match.rivalInningScores[n - 1] ?? 0) : '-';
                  return (
                    <td key={n} className={isActive ? 'is-active-cell' : ''}>
                      {val}
                    </td>
                  );
                })}
                <td className="sb-stat-col sb-rival-r">{match.rivalScore}</td>
                <td className="sb-stat-col">{match.rivalHits}</td>
              </tr>
              <tr>
                <td className="sb-team-col sb-home">{gameState.schoolName}</td>
                {inningNumbers.map((n) => {
                  const hasPlayed =
                    n < match.inning ||
                    (n === match.inning && !match.isTop) ||
                    (match.finished && match.playerInningScores[n - 1] !== undefined);
                  const isActive = n === match.inning && !match.isTop && !match.finished;
                  const val = hasPlayed ? (match.playerInningScores[n - 1] ?? 0) : '-';
                  return (
                    <td key={n} className={isActive ? 'is-active-cell' : ''}>
                      {val}
                    </td>
                  );
                })}
                <td className="sb-stat-col sb-home-r">{match.playerScore}</td>
                <td className="sb-stat-col">{match.playerHits}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Spirit Gauge & Speed */}
        <div className="match-tools">
          <button className="btn btn-sm btn-light" onClick={() => setShowBox(true)}>📊 技术统计</button>
          <div className="match-spirit-box">
            {hasSummerGuard(gameState) && (
              <div style={{ fontSize: 9, color: '#bef264', whiteSpace: 'nowrap' }}
                title="换边士气保底 45，落后再回 8（至 59）">🍋 盛夏永动庇佑</div>
            )}
            <div style={{ fontSize: 10, color: '#fde047', fontWeight: 700 }}>
              🔥 士气 {match.spiritGauge}%
            </div>
            <div className="stat-bar-track" style={{ background: '#334155' }}>
              <div
                className="stat-bar-fill"
                style={{
                  width: `${match.spiritGauge}%`,
                  background: 'linear-gradient(90deg, #f59e0b, #ef4444)',
                }}
              />
            </div>
          </div>

          <div className="match-speed-group">
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                className={`btn btn-sm ${match.speed === sp ? 'btn-gold' : 'btn-light'}`}
                onClick={() => setMatch({ ...match, speed: sp })}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Arena:
          Desktop Web (tall viewport): Top 2/3 Stadium Canvas + Bottom 1/3 (Tactics/Controls + Process Log)
          Mobile Landscape (short viewport): Left Stadium Canvas + Right Tactical Console / Log Toggle */}
      <div className="match-arena">
        <div className="match-field-pane">
          <canvas
            ref={canvasRef}
            aria-label="比赛球场，显示投打双方、守备位置和垒上跑者"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
          />
          {!!pairs?.length && !pairHidden && <PairBanner pairs={pairs} roster={gameState.roster} reduced={reducedMotion} />}
          {match.duelDisplay && !cutin && !hrOverlay && !fastballOverlay && (
            <div key={match.duelDisplay.sequence} className={`duel-flash${reducedMotion ? '' : ' animate'}`}>
              {match.duelDisplay.player}
              {!!match.duelDisplay.turns && <b>⚡ 极意 +20% · 第 {zoneTurns + 1 - match.duelDisplay.turns}/{zoneTurns} 回合</b>}
              {match.duelDisplay.move && <strong>「{match.duelDisplay.move}」</strong>}
              {match.duelDisplay.combo && <strong>合体技 · {match.duelDisplay.combo}</strong>}
            </div>
          )}
          {cutin && !reducedMotion && (
            <MatchCutinOverlay key={cutinKey.current} event={cutin} pitcher={activePitcher} onDone={dismissCutin} />
          )}
          {hrOverlay && !hrOverlay.isPlayerHit && !fastballOverlay && (
            <HomeRunOverlay
              key={hrOverlay.key}
              batter={null}
              batterName={hrOverlay.batterName}
              runsScored={hrOverlay.runsScored}
              isPlayerHit={false}
              isGrandSlam={hrOverlay.isGrandSlam}
              onDone={() => setHrOverlay(null)}
            />
          )}
        </div>

        <div
          className={`match-info-dock ${showingTacticsMobile ? 'mobile-show-tactics' : 'mobile-show-log'}`}
        >
          {/* Left on Desktop (1/3 height) / Toggled on Mobile: Tactics & Active Choices */}
          <aside className="match-tactics-slot" aria-label="监督战术与临场操作区">
            {clutch ? (
              <div className="clutch-console">
                <div className="clutch-head-row">
                  <span className="badge badge-ssr">⚡ 监督关键微操</span>
                  <span style={{ fontSize: 10.5, color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                    投:{clutch.pitcherName} ({clutch.pitcherStaminaPct}%)
                  </span>
                  <button
                    className="btn btn-sm btn-light mobile-only-toggle"
                    style={{ minHeight: 24, padding: '2px 7px', fontSize: 10.5 }}
                    onClick={() => setShowLogInClutch(true)}
                  >
                    📜 战报
                  </button>
                </div>

                <div className="clutch-situation">{clutch.situationText}</div>
                {rivalChar && (
                  <div
                    className="rival-clutch-bubble"
                    style={{ borderLeftColor: rivalChar.accentColor }}
                  >
                    <img
                      src={
                        rivalChar.portraitUrl.startsWith('./')
                          ? `${import.meta.env.BASE_URL}${rivalChar.portraitUrl.slice(2)}`
                          : rivalChar.portraitUrl
                      }
                      alt={rivalChar.name}
                      className="rival-clutch-avatar"
                      draggable={false}
                    />
                    <div className="rival-clutch-text">
                      <strong>{rivalChar.name}</strong> <RivalBadge />：「
                      {
                        rivalChar.clutchQuotes[
                          (match.inning + match.outs) % rivalChar.clutchQuotes.length
                        ]
                      }
                      」
                    </div>
                  </div>
                )}
                <div className="clutch-hint">💡 {clutch.beginnerHint}</div>

                <div className="clutch-tactic-grid">
                  {clutch.availableTactics.map((t) => {
                    const meta = TACTIC_META[t];
                    const isRec = t === clutch.recommendedTactic;
                    return (
                      <button
                        key={t}
                        className={`btn btn-sm clutch-tactic-btn ${
                          meta.isSpecial ? 'btn-gold' : isRec ? 'btn-accent' : 'btn-light'
                        }`}
                        onClick={() => handleChooseTactic(t)}
                      >
                        <div className="clutch-tactic-title">
                          {isRec ? '⭐ ' : ''}
                          {meta.name}
                          {t === 'manager_cheer' && <> · 剩 {cheerMaxTriggers - (match.managerCheerCount ?? 0)} 次</>}
                        </div>
                        <div className="clutch-tactic-desc">{meta.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="match-standby-console">
                <div className="match-standby-title">
                  {match.finished
                    ? match.playerWon
                      ? '🏆 比赛结束 · 我方获胜！'
                      : '🏁 比赛结束 · 虽败犹荣'
                    : match.isTop
                      ? '🧤 防守半局进行中'
                      : '🏏 进攻半局进行中'}
                </div>
                <div className="match-standby-meta">
                  <span>
                    当前投手：<b>{activePitcher?.name ?? '先发'}</b>（体能余量{' '}
                    {Math.max(0, Math.round(match.pitcherStaminaLeft))}）
                  </span>
                  <span>
                    垒包情况：
                    {match.bases.some(Boolean)
                      ? `${match.bases[0] ? '一垒 ' : ''}${match.bases[1] ? '二垒 ' : ''}${match.bases[2] ? '三垒' : ''}`
                      : '空垒'}
                  </span>
                </div>
                <div className="match-standby-desc">
                  常规打席将按当前倍速自动推进，遇到得点圈攻防或后半局危机时，战术指令按钮会自动在此区域弹出。
                </div>
                {!match.finished && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                    <button className="btn btn-sm btn-primary" onClick={handleSkipToClutchOrEnd}>
                      ⏩ 快进至关键局 / 结束
                    </button>
                  </div>
                )}
              </div>
            )}
          </aside>

          {/* Right on Desktop (1/3 height) / Toggled on Mobile: Live Play-by-Play Process Log */}
          <section className="match-log-slot" aria-label="比赛过程战报">
            <div className="match-log-head">
              <span>
                🎙️ 现场过程实况（安打 {match.playerHits} : {match.rivalHits}）
              </span>
              {clutch && (
                <button
                  className="btn btn-sm btn-gold mobile-only-toggle"
                  style={{ minHeight: 24, padding: '2px 8px', fontSize: 10.5 }}
                  onClick={() => setShowLogInClutch(false)}
                >
                  ⚡ 返回下达战术
                </button>
              )}
            </div>
            <div className="match-log-list">
              {[...match.logs].reverse().map((log, idx) => (
                <div
                  key={idx}
                  className={`match-log-item ${
                    log.highlight === 'hr'
                      ? 'is-hr'
                      : log.highlight === 'special'
                        ? 'is-special'
                        : log.highlight === 'score'
                          ? 'is-score'
                          : ''
                  }`}
                >
                  <span style={{ opacity: 0.65, marginRight: 5 }}>
                    [{log.inning}{log.isTop ? '上' : '下'}]
                  </span>
                  {log.text}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="match-foot">
        <div
          style={{
            fontSize: 11.5,
            color: '#cbd5e1',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {match.finished
            ? resultMessage
            : clutch
              ? '⚡ 请在战术指令区选择本打席策略（球场视野全程保留）'
              : '常规回合自动推进，关键局数将自动暂停交由你指挥'}
        </div>
        <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
          {!match.finished && !clutch && (
            <button className="btn btn-sm btn-primary" onClick={handleSkipToClutchOrEnd}>
              ⏩ 快进至关键局 / 结束
            </button>
          )}
          {match.finished && (
            <button className="btn btn-light" onClick={() => setShowBox(true)}>📊 技术统计</button>
          )}
          {match.finished && (
            <button className="btn btn-gold" onClick={() => onFinishMatch(match)}>
              {match.rival.dailyChallengeDate ? '结算每日残局' : proMatch ? firstClear ? '💎 领取首通奖励' : '结束挑战' : '🏆 结算比赛奖励并返回校园'}
            </button>
          )}
        </div>
      </div>

      {match.clutchDuel && <ClutchDuelMinigame state={gameState} match={match}
        duel={match.clutchDuel} onResolve={handleDuel} />}
      {showBox && <MatchBoxScoreModal match={match} schoolName={gameState.schoolName}
        onClose={() => setShowBox(false)} />}

      {/* Pre-Match Lifelong Rival Face-Off Overlay */}
      {showRivalFaceOff && rivalChar && (
        <RivalFaceOffOverlay
          protagonist={gameState.roster.find((p) => p.isProtagonist)}
          schoolName={gameState.schoolName}
          rival={rivalChar}
          onDone={() => setShowRivalFaceOff(false)}
        />
      )}

      {/* Full-Screen Player Home Run Animation */}
      {hrOverlay && hrOverlay.isPlayerHit && (
        <HomeRunOverlay
          key={hrOverlay.key}
          batter={hrBatter}
          batterName={hrOverlay.batterName}
          runsScored={hrOverlay.runsScored}
          isPlayerHit={true}
          isGrandSlam={hrOverlay.isGrandSlam}
          onDone={() => setHrOverlay(null)}
        />
      )}

      {/* Full-Screen High-Velocity (>=150km/h) Fastball Animation */}
      {fastballOverlay && (
        <FastballOverlay
          key={fastballOverlay.key}
          pitcher={
            fastballOverlay.pitcherId
              ? gameState.roster.find((p) => p.id === fastballOverlay.pitcherId) ?? null
              : activePitcher
          }
          pitcherName={fastballOverlay.pitcherName}
          velocity={fastballOverlay.velocity}
          isSonicAce={fastballOverlay.isSonicAce}
          onDone={() => setFastballOverlay(null)}
        />
      )}
    </div>
  );
};
