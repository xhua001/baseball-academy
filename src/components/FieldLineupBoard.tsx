import React, { useMemo, useState } from 'react';
import { Player, Position } from '../engine/types';
import {
  FIELD_POSITIONS,
  assignFieldPositionPlayer,
  buildFieldDiamondSlots,
  getEffectiveStats,
  getPlayerOverall,
  swapBattingOrder,
} from '../engine/protagonist';
import { PlayerAvatar } from '../renderer/animeArt';
import { audioEngine } from '../engine/audioEngine';

interface Props {
  roster: Player[];
  onUpdateRoster?: () => void;
}

const POSITION_COORDS: Record<Position, { left: number; top: number; label: string }> = {
  CF: { left: 50, top: 13, label: '中外' },
  LF: { left: 17, top: 21, label: '左外' },
  RF: { left: 83, top: 21, label: '右外' },
  SS: { left: 34, top: 39, label: '游击' },
  '2B': { left: 66, top: 39, label: '二垒' },
  '3B': { left: 19, top: 62, label: '三垒' },
  P: { left: 50, top: 60, label: '投手' },
  '1B': { left: 81, top: 62, label: '一垒' },
  C: { left: 50, top: 87, label: '捕手' },
};

export const FieldLineupBoard: React.FC<Props> = ({ roster, onUpdateRoster }) => {
  const [selectedPos, setSelectedPos] = useState<Position>('P');

  const slots = useMemo(() => buildFieldDiamondSlots(roster), [roster]);
  const selectedOccupant = slots[selectedPos];

  const lineupBatters = useMemo(
    () =>
      roster
        .filter((p) => p.battingOrder !== null)
        .sort((a, b) => (a.battingOrder ?? 99) - (b.battingOrder ?? 99)),
    [roster]
  );

  // Build reverse lookup so the batting-order panel shows where each batter fields
  const fieldingPosByPlayerId = useMemo(() => {
    const map: Record<string, Position> = {};
    for (const pos of FIELD_POSITIONS) {
      const p = slots[pos];
      if (p) map[p.id] = pos;
    }
    return map;
  }, [slots]);

  const candidates = useMemo(() => {
    const active = roster.filter((p) => p.suspendedMonths === 0);
    if (selectedPos === 'P') {
      return active
        .filter((p) => p.position === 'P' || p.isTwoWay)
        .sort((a, b) => {
          if (a.isStartingPitcher !== b.isStartingPitcher) return a.isStartingPitcher ? -1 : 1;
          return getPlayerOverall(b) - getPlayerOverall(a);
        });
    }

    return active
      .filter((p) => !p.isStartingPitcher)
      .sort((a, b) => {
        const aIsBench = a.battingOrder === null ? 0 : 1;
        const bIsBench = b.battingOrder === null ? 0 : 1;
        if (aIsBench !== bIsBench) return aIsBench - bIsBench;
        const aNat = a.position === selectedPos ? 0 : 1;
        const bNat = b.position === selectedPos ? 0 : 1;
        if (aNat !== bNat) return aNat - bNat;
        return getPlayerOverall(b) - getPlayerOverall(a);
      });
  }, [roster, selectedPos]);

  const handleSelectCandidate = (candidateId: string) => {
    audioEngine.playSfx('click');
    assignFieldPositionPlayer(roster, selectedPos, candidateId);
    onUpdateRoster?.();
  };

  return (
    <div className="field-lineup-layout">
      {/* Left: Baseball Field Diamond Diagram + Slot Replacement Selector */}
      <div className="field-diamond-wrap">
        <div className="field-diamond-board" aria-label="棒球场 9 守位阵型图">
          <svg
            viewBox="0 0 420 310"
            preserveAspectRatio="none"
            className="field-diamond-svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="stadiumOutfieldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#15803d" />
                <stop offset="65%" stopColor="#16a34a" />
                <stop offset="100%" stopColor="#15803d" />
              </linearGradient>
              <linearGradient id="stadiumWallGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0f2942" />
                <stop offset="50%" stopColor="#1e3a5f" />
                <stop offset="100%" stopColor="#0f2942" />
              </linearGradient>
            </defs>

            {/* Foul territory dark grass backdrop */}
            <rect x="0" y="0" width="420" height="310" rx="12" fill="url(#stadiumWallGrad)" />

            {/* Outfield fan grass + warning track */}
            <path
              d="M 210 278 L 22 92 Q 210 -6 398 92 Z"
              fill="#b45309"
              opacity="0.72"
            />
            <path
              d="M 210 276 L 34 102 Q 210 10 386 102 Z"
              fill="url(#stadiumOutfieldGrad)"
            />

            {/* Subtle mowing arcs */}
            <path
              d="M 85 150 Q 210 72 335 150"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="12"
            />
            <path
              d="M 122 188 Q 210 128 298 188"
              fill="none"
              stroke="rgba(255,255,255,0.07)"
              strokeWidth="10"
            />

            {/* Clay infield diamond */}
            <polygon
              points="210,126 306,196 210,272 114,196"
              fill="#d97706"
              stroke="#fef3c7"
              strokeWidth="2"
              opacity="0.95"
            />

            {/* Inner infield grass diamond */}
            <polygon points="210,145 278,196 210,248 142,196" fill="#22c55e" />

            {/* Foul lines */}
            <line x1="210" y1="274" x2="26" y2="94" stroke="#ffffff" strokeWidth="2.2" opacity="0.9" />
            <line x1="210" y1="274" x2="394" y2="94" stroke="#ffffff" strokeWidth="2.2" opacity="0.9" />

            {/* Pitcher mound */}
            <circle cx="210" cy="196" r="14" fill="#b45309" stroke="#fde68a" strokeWidth="1.5" />
            <rect x="204" y="194" width="12" height="3.5" rx="1" fill="#ffffff" />

            {/* 2B, 3B, 1B, Home bases */}
            <polygon points="210,121 217,128 210,135 203,128" fill="#ffffff" />
            <polygon points="113,190 120,197 113,204 106,197" fill="#ffffff" />
            <polygon points="307,190 314,197 307,204 300,197" fill="#ffffff" />
            <polygon points="210,264 217,270 215,277 205,277 203,270" fill="#ffffff" />
          </svg>

          {FIELD_POSITIONS.map((pos) => {
            const p = slots[pos];
            const meta = POSITION_COORDS[pos];
            const isSelected = selectedPos === pos;
            const orderText = p?.battingOrder ? `${p.battingOrder}棒` : '待定';
            return (
              <button
                key={pos}
                type="button"
                className={`field-pos-node ${isSelected ? 'is-selected' : ''} ${
                  p?.isEasterEggSSR ? 'is-ssr' : ''
                }`}
                style={{ left: `${meta.left}%`, top: `${meta.top}%` }}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setSelectedPos(pos);
                }}
                aria-label={`守位 ${pos} ${meta.label} ${p ? p.name : '空缺'}`}
              >
                <div className="field-pos-avatar">
                  {p ? (
                    <PlayerAvatar
                      appearance={p.appearance}
                      position={p.position}
                      portraitId={p.portraitId}
                      edition={p.portraitEdition}
                      name=""
                      isSSR={p.isEasterEggSSR}
                      size={26}
                    />
                  ) : (
                    <span className="field-pos-empty">?</span>
                  )}
                </div>
                <div className="field-pos-info">
                  <div className="field-pos-badges">
                    <span className="field-pos-tag">{pos}</span>
                    <span className="field-order-tag">
                      {pos === 'P' ? '★先发' : orderText}
                    </span>
                  </div>
                  <div className="field-pos-name">
                    {p ? p.name : `空缺(${meta.label})`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Slot Replacement Selector */}
        <div className="item-card field-swap-panel">
          <div className="field-swap-header">
            <span>
              <b>
                {selectedPos}（{POSITION_COORDS[selectedPos].label}）
              </b>{' '}
              当前：{selectedOccupant ? `${selectedOccupant.name} (战力${getPlayerOverall(selectedOccupant)})` : '空缺'}
            </span>
            <span className="field-swap-tip">
              {selectedPos === 'P' ? '点击投手切换先发' : '点击可替换替补或互换守位'}
            </span>
          </div>

          <div className="field-candidate-row">
            {candidates.map((cand) => {
              const isCurrent = selectedOccupant?.id === cand.id;
              const isBench = cand.battingOrder === null;
              const isNatFit =
                selectedPos === 'P'
                  ? cand.position === 'P' || cand.isTwoWay
                  : cand.position === selectedPos;
              const currentField = fieldingPosByPlayerId[cand.id];
              return (
                <button
                  key={cand.id}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => handleSelectCandidate(cand.id)}
                  className={`field-cand-btn ${isCurrent ? 'is-current' : ''} ${
                    isBench ? 'is-bench' : ''
                  } ${isNatFit ? 'is-fit' : ''}`}
                >
                  <span className="field-cand-main">
                    {cand.name}
                    <small>
                      {' '}
                      ({cand.position}·{getPlayerOverall(cand)})
                    </small>
                  </span>
                  <span className="field-cand-meta">
                    {isCurrent
                      ? '当前驻守'
                      : isBench
                        ? '替补上场'
                        : `调自 ${currentField ?? cand.position}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: 1~9 Batting Order Control */}
      <div className="item-card field-order-panel">
        <div className="field-order-header">
          <span>🏏 1~9 棒打击顺序</span>
          <small>{lineupBatters.length} 名先发</small>
        </div>
        <div className="field-order-list">
          {lineupBatters.map((p) => {
            const order = p.battingOrder ?? 1;
            const s = getEffectiveStats(p);
            const fieldPos = fieldingPosByPlayerId[p.id] ?? p.position;
            const isHighlighted = selectedOccupant?.id === p.id;
            return (
              <div
                key={p.id}
                className={`field-order-row ${p.isEasterEggSSR ? 'is-ssr' : ''} ${
                  isHighlighted ? 'is-active' : ''
                }`}
                onClick={() => setSelectedPos(fieldPos)}
              >
                <div className="field-order-text">
                  <b>{order}棒</b> · {p.name}{' '}
                  <span className="field-order-pos">[{fieldPos}]</span>
                  <span className="field-order-stats">
                    {' '}
                    力{s.power}/巧{s.contact}
                  </span>
                </div>
                <div
                  className="field-order-arrows"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="btn btn-sm btn-light"
                    disabled={order <= 1}
                    onClick={() => {
                      audioEngine.playSfx('click');
                      swapBattingOrder(roster, order, order - 1);
                      onUpdateRoster?.();
                    }}
                    aria-label={`将${p.name}打序上移`}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-light"
                    disabled={order >= lineupBatters.length}
                    onClick={() => {
                      audioEngine.playSfx('click');
                      swapBattingOrder(roster, order, order + 1);
                      onUpdateRoster?.();
                    }}
                    aria-label={`将${p.name}打序下移`}
                  >
                    ▼
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
