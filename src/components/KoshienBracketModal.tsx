import React from 'react';
import { GameState, MatchTournamentType, RivalSchoolDef } from '../engine/types';
import { getCurrentKoshienRival } from '../engine/seasonEngine';

interface Props {
  state: GameState;
  onStartRound: (rival: RivalSchoolDef, tournament: MatchTournamentType, roundName: string) => void;
  onOpenLineup: () => void;
  onClose: () => void;
}

export const KoshienBracketModal: React.FC<Props> = ({
  state,
  onStartRound,
  onOpenLineup,
  onClose,
}) => {
  const bracket = state.activeBracket;
  if (!bracket) return null;

  const r1Nodes = bracket.nodes.filter((n) => n.round === 1);
  const r2Nodes = bracket.nodes.filter((n) => n.round === 2);
  const r3Node = bracket.nodes.find((n) => n.round === 3);
  const nextMatch = getCurrentKoshienRival(bracket);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{
            background:
              bracket.tournament === 'summer'
                ? 'linear-gradient(90deg, #b91c1c, #ea580c)'
                : 'linear-gradient(90deg, #db2777, #7c3aed)',
          }}
        >
          <h2>
            🏟️ {bracket.title} · 8强单月淘汰赛对阵图
          </h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {bracket.status === 'champion' && (
            <div className="item-card ssr" style={{ textAlign: 'center', fontWeight: 900, fontSize: 15 }}>
              🏆🏆 恭喜！【{state.schoolName}】连克三关，勇夺 {bracket.title} 全国总冠军！！
            </div>
          )}
          {bracket.status === 'eliminated' && (
            <div
              className="item-card"
              style={{
                background: '#fef2f2',
                borderColor: '#fca5a5',
                textAlign: 'center',
                fontWeight: 800,
                color: '#991b1b',
              }}
            >
              ⚾ 本届甲子园止步第 {bracket.eliminatedAtRound} 轮（
              {bracket.eliminatedAtRound === 1
                ? '八强'
                : bracket.eliminatedAtRound === 2
                  ? '四强'
                  : '亚军'}
              ），继续特训来年卷土重来！
            </div>
          )}

          {/* 3-Column Visual Bracket Tree */}
          <div className="koshien-bracket-tree">
            <div className="bracket-col">
              <div className="bracket-col-title">第一轮 · 八强初战（上旬）</div>
              {r1Nodes.map((n) => (
                <div
                  key={n.id}
                  className={`bracket-node ${n.isPlayerMatch ? 'is-player' : ''} ${
                    n.played ? 'is-played' : ''
                  }`}
                >
                  <div className={`bracket-team ${n.winnerName === n.homeName ? 'is-winner' : ''}`}>
                    <span>{n.homeName}</span>
                    <b>{n.played ? n.homeScore : '-'}</b>
                  </div>
                  <div className={`bracket-team ${n.winnerName === n.awayName ? 'is-winner' : ''}`}>
                    <span>{n.awayName}</span>
                    <b>{n.played ? n.awayScore : '-'}</b>
                  </div>
                </div>
              ))}
            </div>

            <div className="bracket-col bracket-col-mid">
              <div className="bracket-col-title">第二轮 · 半决赛（中旬）</div>
              {r2Nodes.map((n) => (
                <div
                  key={n.id}
                  className={`bracket-node ${n.isPlayerMatch ? 'is-player' : ''} ${
                    n.played ? 'is-played' : ''
                  }`}
                >
                  <div className={`bracket-team ${n.winnerName === n.homeName ? 'is-winner' : ''}`}>
                    <span>{n.homeName}</span>
                    <b>{n.played ? n.homeScore : '-'}</b>
                  </div>
                  <div className={`bracket-team ${n.winnerName === n.awayName ? 'is-winner' : ''}`}>
                    <span>{n.awayName}</span>
                    <b>{n.played ? n.awayScore : '-'}</b>
                  </div>
                </div>
              ))}
            </div>

            <div className="bracket-col bracket-col-final">
              <div className="bracket-col-title">🏆 甲子园总决赛（下旬）</div>
              {r3Node && (
                <div
                  className={`bracket-node is-final ${r3Node.isPlayerMatch ? 'is-player' : ''} ${
                    r3Node.played ? 'is-played' : ''
                  }`}
                >
                  <div
                    className={`bracket-team ${r3Node.winnerName === r3Node.homeName ? 'is-winner' : ''}`}
                  >
                    <span>{r3Node.homeName}</span>
                    <b>{r3Node.played ? r3Node.homeScore : '-'}</b>
                  </div>
                  <div
                    className={`bracket-team ${r3Node.winnerName === r3Node.awayName ? 'is-winner' : ''}`}
                  >
                    <span>{r3Node.awayName}</span>
                    <b>{r3Node.played ? r3Node.awayScore : '-'}</b>
                  </div>
                </div>
              )}
            </div>
          </div>

          {nextMatch && (
            <div
              className="item-card"
              style={{
                background: '#fffbeb',
                borderColor: '#f59e0b',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 900, fontSize: 14, color: '#92400e' }}>
                  下一战：{nextMatch.roundLabel} · VS {nextMatch.rival.name}
                </div>
                <div style={{ fontSize: 11.5, color: '#78350f' }}>
                  {nextMatch.rival.style} · 战力 {nextMatch.rival.teamRating} · 王牌{' '}
                  {nextMatch.rival.aceName} ({nextMatch.rival.aceVelocity}km/h)
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-sm btn-primary" onClick={onOpenLineup}>
                  ⚾ 轮换投手 / 调阵
                </button>
                <button
                  className="btn btn-accent"
                  onClick={() =>
                    onStartRound(nextMatch.rival, bracket.tournament, nextMatch.roundLabel)
                  }
                >
                  🔥 出战本轮甲子园！
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
