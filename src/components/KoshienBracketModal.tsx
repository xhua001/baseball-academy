import { scenarioOpponent } from '../engine/scenarioEngine';
import { RivalBadge } from './RivalBadge';
import React, { useState } from 'react';
import { GameState, MatchTournamentType, RivalSchoolDef } from '../engine/types';
import { getCurrentKoshienRival, KOSHIEN_ROUND_NAMES } from '../engine/seasonEngine';

interface Props {
  state: GameState;
  onStartRound: (rival: RivalSchoolDef, tournament: MatchTournamentType, roundName: string) => void;
  onOpenLineup: () => void;
  onSwitchPreset?: (idx: 0 | 1 | 2) => void;
  onClose: () => void;
}

export const KoshienBracketModal: React.FC<Props> = ({
  state,
  onStartRound,
  onOpenLineup,
  onSwitchPreset,
  onClose,
}) => {
  const bracket = state.activeBracket;
  const [viewTab, setViewTab] = useState<'top' | 'bottom' | 'finals'>(() =>
    bracket && bracket.currentRound >= 3 ? 'finals' : 'top'
  );
  if (!bracket) return null;

  const nextMatch = getCurrentKoshienRival(bracket);
  const r1Top = bracket.nodes.filter((n) => n.round === 1 && n.slotIndex < 8);
  const r2Top = bracket.nodes.filter((n) => n.round === 2 && n.slotIndex < 4);
  const r1Bot = bracket.nodes.filter((n) => n.round === 1 && n.slotIndex >= 8);
  const r2Bot = bracket.nodes.filter((n) => n.round === 2 && n.slotIndex >= 4);
  const r3Nodes = bracket.nodes.filter((n) => n.round === 3);
  const r4Nodes = bracket.nodes.filter((n) => n.round === 4);
  const r5Node = bracket.nodes.find((n) => n.round === 5);

  const headerBg =
    bracket.tournament === 'summer'
      ? 'linear-gradient(90deg, #b91c1c, #ea580c)'
      : bracket.tournament === 'spring'
        ? 'linear-gradient(90deg, #db2777, #7c3aed)'
        : bracket.tournament === 'new_year'
          ? 'linear-gradient(90deg, #1d4ed8, #0284c7)'
          : 'linear-gradient(90deg, #b45309, #dc2626)';

  const renderNode = (n: (typeof bracket.nodes)[number]) => (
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
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ background: headerBg }}>
          <h2>
            🏟️ {bracket.title} · 32进1 全国赛会（当前：{KOSHIEN_ROUND_NAMES[bracket.currentRound]}）
          </h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {bracket.status === 'champion' && (
            <div className="item-card ssr" style={{ textAlign: 'center', fontWeight: 900, fontSize: 15 }}>
              🏆🏆 恭喜！【{state.schoolName}】连克五关（32进1），勇夺 {bracket.title} 全国总冠军！！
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
              ⚾ 本届赛会止步第 {bracket.eliminatedAtRound} 轮（
              {bracket.eliminatedAtRound ? KOSHIEN_ROUND_NAMES[bracket.eliminatedAtRound] : ''}
              ），继续特训下次大赛卷土重来！
            </div>
          )}

          {/* View Tabs + Quick Lineup Preset Switch */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${viewTab === 'top' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => setViewTab('top')}
              >
                上半区（32强→16强 · 本校所在）
              </button>
              <button
                type="button"
                className={`btn btn-sm ${viewTab === 'bottom' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => setViewTab('bottom')}
              >
                下半区（32强→16强）
              </button>
              <button
                type="button"
                className={`btn btn-sm ${viewTab === 'finals' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => setViewTab('finals')}
              >
                🏆 八强 → 半决赛 → 总决赛
              </button>
            </div>
            {onSwitchPreset && state.lineupPresets && (
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                {([0, 1, 2] as const).map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`btn btn-sm ${
                      (state.activeLineupPresetIdx ?? 0) === idx ? 'btn-gold' : 'btn-light'
                    }`}
                    style={{ fontSize: 11, padding: '2px 7px' }}
                    onClick={() => onSwitchPreset(idx)}
                  >
                    {state.lineupPresets?.[idx]?.name ?? `阵型${idx + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {viewTab === 'finals' ? (
            <div className="koshien-bracket-tree">
              <div className="bracket-col">
                <div className="bracket-col-title">第 3 轮 · 八强赛</div>
                {r3Nodes.map(renderNode)}
              </div>
              <div className="bracket-col bracket-col-mid">
                <div className="bracket-col-title">第 4 轮 · 半决赛</div>
                {r4Nodes.map(renderNode)}
              </div>
              <div className="bracket-col bracket-col-final">
                <div className="bracket-col-title">🏆 第 5 轮 · 总决赛</div>
                {r5Node && renderNode(r5Node)}
              </div>
            </div>
          ) : (
            <div className="koshien-bracket-tree" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="bracket-col">
                <div className="bracket-col-title">
                  第 1 轮 · 32强（{viewTab === 'top' ? '上半区' : '下半区'}）
                </div>
                {(viewTab === 'top' ? r1Top : r1Bot).map(renderNode)}
              </div>
              <div className="bracket-col bracket-col-mid">
                <div className="bracket-col-title">
                  第 2 轮 · 16强（{viewTab === 'top' ? '上半区' : '下半区'}）
                </div>
                {(viewTab === 'top' ? r2Top : r2Bot).map(renderNode)}
              </div>
            </div>
          )}

          {/* Action Bar */}
          {nextMatch && (
            <div
              className="item-card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                background: '#fffbeb',
                borderColor: '#f59e0b',
              }}
            >
              <div>
                <div style={{ fontWeight: 900, fontSize: 13.5, color: '#92400e' }}>
                  🔥 下一战：{nextMatch.roundLabel} vs {nextMatch.rival.name}（战力 {scenarioOpponent(state, nextMatch.rival).teamRating}）
                </div>
                <div style={{ fontSize: 11.5, color: '#78350f', marginTop: 2 }}>
                  王牌：{nextMatch.rival.aceName}（{scenarioOpponent(state, nextMatch.rival).aceVelocity}km/h） · 风格：{nextMatch.rival.style} · 🏆 胜出触发 3 选 1 招揽！<RivalBadge school={nextMatch.rival.id} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm btn-light" onClick={onOpenLineup}>
                  ⚾ 排兵布阵 / 轮换投手
                </button>
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() =>
                    onStartRound(nextMatch.rival, bracket.tournament, nextMatch.roundLabel)
                  }
                >
                  🔥 率队出战本轮！
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
