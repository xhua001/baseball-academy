import { scenarioOpponent, adjustIncome } from '../engine/scenarioEngine';
import { RivalBadge } from './RivalBadge';
import React, { useMemo, useRef, useState } from 'react';
import { GameState } from '../engine/types';
import { getTeamRating } from '../engine/protagonist';
import { recordNewspaperIssue } from '../engine/v4GameplayEngine';
import {
  RIVAL_CHARACTERS,
  U18_WORLD_OPPONENTS,
  computeDreamTeamBonus,
  simulateU18Round,
  unlockMemorialCg,
} from '../engine/v3MinigamesEngine';
import { audioEngine } from '../engine/audioEngine';

interface Props {
  state: GameState;
  onUpdateState: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const ROUND_LABELS = ['八强赛（Quarterfinal）', '半决赛（Semifinal）', '世界总决赛（World Final）'];

export const WorldCupDreamTeamModal: React.FC<Props> = ({
  state,
  onUpdateState,
  onNotify,
  onClose,
}) => {
  const [selectedRivals, setSelectedRivals] = useState<string[]>([
    'r01_amagi',
    'r03_kurosawa',
    'r04_mikage',
  ]);
  const [phase, setPhase] = useState<'draft' | 'tournament' | 'champion' | 'eliminated'>(
    state.u18WorldCupWon ? 'champion' : 'draft'
  );
  const [roundIdx, setRoundIdx] = useState(0);
  React.useEffect(() => {
    audioEngine.startBgm(phase === 'champion' ? 'victory' :
      phase === 'tournament' && roundIdx === 2 ? 'clutch' : 'match');
  }, [phase, roundIdx]);
  const [roundLogs, setRoundLogs] = useState<
    { round: string; opp: string; score: string; won: boolean; highlight: string }[]
  >([]);
  const roundLockRef = useRef(false);
  React.useEffect(() => {
    roundLockRef.current = false;
  }, [roundIdx, phase]);

  const baseRating = getTeamRating(state.roster, state.equipmentStars, state);
  const bonus = computeDreamTeamBonus(selectedRivals);
  // Randomly pair QF (Australia or Korea) & SF (Cuba or Japan) -> Final (USA) so all 5 nations are reachable!
  const roundOpponents = useMemo(() => {
    const qf = U18_WORLD_OPPONENTS[Math.random() < 0.5 ? 0 : 1];
    const sf = U18_WORLD_OPPONENTS[Math.random() < 0.5 ? 2 : 3];
    const fn = U18_WORLD_OPPONENTS[4];
    return [qf, sf, fn].map(team => scenarioOpponent(state, team));
  }, []);

  const toggleRival = (id: string) => {
    setSelectedRivals((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const playNextRound = () => {
    if (roundLockRef.current || phase !== 'tournament') return;
    const opp = roundOpponents[roundIdx];
    if (!opp) return;
    roundLockRef.current = true;
    const res = simulateU18Round(baseRating, bonus, opp);
    const entry = {
      round: ROUND_LABELS[roundIdx],
      opp: `${opp.countryFlag} ${opp.name}`,
      score: `中国队 ${res.playerScore} : ${res.oppScore} ${opp.countryName}`,
      won: res.won,
      highlight: res.highlight,
    };
    setRoundLogs((prev) => [entry, ...prev]);

    if (res.won) {
      audioEngine.playSfx('levelup');
      if (roundIdx >= roundOpponents.length - 1) {
        if (!state.u18WorldCupWon) {
          state.u18WorldCupWon = true;
          state.v4Gameplay = recordNewspaperIssue(state, 'championship', '中国梦之队夺得 U18 世界冠军',
            `${state.schoolName}领衔出征，决赛 ${entry.score}。`).v4Gameplay;
          state.funds += adjustIncome(state, 6000);
          state.reputation += 120;
          state.championshipsCount = (state.championshipsCount ?? 0) + 1;
          state.trophies.push({
            year: state.year,
            tournament: 'U18世界中学生棒球大赛',
            title: `中国梦之队世界总冠军（力克${opp.name}）`,
          });
          state.newsTicker.unshift(
            `🏆🇨🇳 举国欢腾！${state.schoolName}领衔中国梦之队勇夺【U18 世界中学生棒球大赛总冠军】！`
          );
          state.newsTicker = state.newsTicker.slice(0, 12);
          unlockMemorialCg('cg_u18_champions');
          onUpdateState();
          onNotify('🏆🇨🇳 恭喜夺得 U18 世界中学生棒球总冠军！已解锁纪念 CG！');
        }
        setPhase('champion');
      } else {
        setRoundIdx((r) => r + 1);
      }
    } else {
      audioEngine.playSfx('click');
      if (!state.u18ConsolationAwarded) {
        state.u18ConsolationAwarded = true;
        state.reputation += 35;
        onUpdateState();
      }
      setPhase('eliminated');
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 105 }} onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 860 }} onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{ background: 'linear-gradient(90deg, #b91c1c, #ca8a04)' }}
        >
          <h2>🌍 高三终章 · U18 世界中学生棒球大赛（中国梦之队）</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {phase === 'draft' && (
            <>
              <div
                style={{
                  background: 'linear-gradient(135deg, #fef2f2 0%, #fefce8 100%)',
                  border: '2px solid #dc2626',
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <div style={{ fontWeight: 900, fontSize: 15, color: '#991b1b' }}>
                  🇨🇳 国家队征召令：联合宿敌，出征世界之巅！
                </div>
                <div style={{ fontSize: 12, color: '#334155', marginTop: 4 }}>
                  以 <strong>{state.schoolName}</strong> 主力为班底（当前战力 {baseRating}），可额外征召最多{' '}
                  <strong>3 位四大「一生之敌」</strong>并肩作战，共战日、美、韩、古巴世界劲旅！
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                {RIVAL_CHARACTERS.map((r) => {
                  const picked = selectedRivals.includes(r.id);
                  const src = r.portraitUrl.startsWith('./')
                    ? `${import.meta.env.BASE_URL}${r.portraitUrl.slice(2)}`
                    : r.portraitUrl;
                  return (
                    <div
                      key={r.id}
                      onClick={() => toggleRival(r.id)}
                      style={{
                        cursor: 'pointer',
                        borderRadius: 12,
                        padding: 10,
                        border: picked ? `2.5px solid ${r.accentColor}` : '1.5px solid #cbd5e1',
                        background: picked ? '#fffbeb' : '#f8fafc',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                        textAlign: 'center',
                      }}
                    >
                      <img
                        src={src}
                        alt={r.name}
                        style={{ width: 76, height: 76, borderRadius: 12, objectFit: 'cover' }}
                      />
                      <div style={{ fontWeight: 900, fontSize: 14 }}>{r.name}</div><RivalBadge mode="u18" />
                      <div style={{ fontSize: 11, color: '#475569' }}>{r.schoolName}</div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: r.accentColor }}>
                        {r.positionLabel}
                      </div>
                      <span className={`badge ${picked ? 'badge-ssr' : 'badge-r'}`}>
                        {picked ? '✅ 已入选梦之队' : '点击征召'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  background: '#0f172a',
                  color: '#fde047',
                  borderRadius: 10,
                  padding: '10px 14px',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 900, marginBottom: 4 }}>
                  🔥 中国梦之队综合战力：{baseRating + bonus.teamRatingBonus}（含宿敌联手 +{bonus.teamRatingBonus}）
                </div>
                {bonus.synergyNames.map((s, i) => (
                  <div key={i} style={{ color: '#e2e8f0' }}>
                    {s}
                  </div>
                ))}
              </div>

              <button
                className="btn btn-gold"
                style={{ fontSize: 15, padding: '10px 18px' }}
                onClick={() => {
                  audioEngine.playSfx('levelup');
                  setPhase('tournament');
                }}
              >
                🇨🇳 集结完毕！身披红白战袍出征 U18 世界大赛！
              </button>
            </>
          )}

          {phase === 'tournament' && roundOpponents[roundIdx] && (
            <>
              <div
                style={{
                  background: '#0f172a',
                  color: '#fff',
                  borderRadius: 12,
                  padding: 16,
                  border: '2px solid #facc15',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 13, color: '#fde047', fontWeight: 800 }}>
                  {ROUND_LABELS[roundIdx]}
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, margin: '8px 0' }}>
                  🇨🇳 中国梦之队（战力 {baseRating + bonus.teamRatingBonus}） VS{' '}
                  {roundOpponents[roundIdx].countryFlag} {roundOpponents[roundIdx].name}（战力{' '}
                  {roundOpponents[roundIdx].teamRating}）
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14 }}>
                  对手王牌：{roundOpponents[roundIdx].aceName}（{roundOpponents[roundIdx].aceVelocity}km/h） ·{' '}
                  {roundOpponents[roundIdx].style}
                </div>
                <button className="btn btn-accent" onClick={event => { if (event.detail <= 1) playNextRound(); }}>
                  ⚾ 吹响开赛号角！迎战世界劲旅！
                </button>
              </div>

              {roundLogs.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {roundLogs.map((l, i) => (
                    <div
                      key={i}
                      style={{
                        background: l.won ? '#f0fdf4' : '#fef2f2',
                        border: `1.5px solid ${l.won ? '#22c55e' : '#ef4444'}`,
                        borderRadius: 10,
                        padding: '8px 12px',
                        fontSize: 12.5,
                      }}
                    >
                      <div style={{ fontWeight: 900 }}>
                        {l.round} · {l.score}
                      </div>
                      <div style={{ color: '#334155', marginTop: 2 }}>{l.highlight}</div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {phase === 'champion' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
              <img
                src={`${import.meta.env.BASE_URL}assets/manga/cg/cg_u18_champions.webp`}
                alt="中国梦之队世界总冠军纪念CG"
                style={{
                  width: '100%',
                  maxHeight: 360,
                  objectFit: 'cover',
                  borderRadius: 14,
                  border: '3px solid #facc15',
                  boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
                }}
              />
              <div style={{ fontWeight: 900, fontSize: 18, color: '#b91c1c' }}>
                🏆🇨🇳 中国梦之队 · U18 世界中学生棒球大赛总冠军！
              </div>
              <div style={{ fontSize: 13, color: '#334155', textAlign: 'center' }}>
                从{state.schoolName}出发，携手一生之敌站上世界棒球之巅！纪念 CG 已永久收录进「📸 青春相册」。
              </div>
              <button className="btn btn-gold" onClick={onClose}>
                ✨ 载誉归国，迎接毕业盛典
              </button>
            </div>
          )}

          {phase === 'eliminated' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', padding: 12 }}>
              <div style={{ fontWeight: 900, fontSize: 17, color: '#991b1b' }}>
                💪 虽败犹荣！世界舞台的历练让全队收获声望 +35！
              </div>
              {roundLogs[0] && <div style={{ fontSize: 13, color: '#475569' }}>{roundLogs[0].highlight}</div>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setRoundIdx(0);
                    setRoundLogs([]);
                    setPhase('draft');
                  }}
                >
                  🔁 调整宿敌阵容再战一次
                </button>
                <button className="btn btn-light" onClick={onClose}>
                  返回校园
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
