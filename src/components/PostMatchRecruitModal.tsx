import { RivalBadge } from './RivalBadge';
import React, { useState } from 'react';
import { GameState, Player, RivalSchoolDef } from '../engine/types';
import { MAX_ROSTER_SIZE } from '../engine/seasonEngine';
import { getPlayerOverall } from '../engine/protagonist';
import { TRAITS } from '../data/traits';
import { PlayerAvatar } from '../renderer/animeArt';

import type { getLockedRivalAce } from '../data/rivals';

interface Props {
  lockedRivalAce?: ReturnType<typeof getLockedRivalAce>;
  state: GameState;
  rival: RivalSchoolDef;
  candidates: Player[];
  onRecruit: (candidate: Player, replacePlayerId?: string) => void;
  onSkip: () => void;
}

export const PostMatchRecruitModal: React.FC<Props> = ({
  state,
  rival,
  candidates,
  lockedRivalAce: ace,
  onRecruit,
  onSkip,
}) => {
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id || '');
  const [replaceId, setReplaceId] = useState<string>('');
  const isFull = state.roster.length >= MAX_ROSTER_SIZE;

  const selectedCandidate = candidates.find((c) => c.id === selectedId) || candidates[0];
  const replaceablePlayers = state.roster.filter(
    (p) => !p.isProtagonist && !p.isStartingPitcher
  );

  return (
    <div className="modal-backdrop">
      <div className="modal-panel" style={{ maxWidth: 840 }} onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{ background: 'linear-gradient(90deg, #b45309, #eab308)' }}
        >
          <h2>
            🏆 大赛星探招揽 · 击败【{rival.name}】后挑选 1 名名门强援加盟！
          </h2>
          <button className="btn btn-sm btn-light" onClick={onSkip}>
            暂不招揽
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: '#475569', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span>
              🏆 <b>{rival.name}</b> 已被制霸！对方 3 位主力对你校实力心服口服，可任选 1 位免费邀请转校加盟：
            </span>
            <span style={{ fontWeight: 800, color: isFull ? '#dc2626' : '#0f766e' }}>
              当前阵容：{state.roster.length} / {MAX_ROSTER_SIZE} 人
            </span>
          </div>

          {ace && <aside style={{ display: 'flex', alignItems: 'center', background: '#401628',
            color: '#fff8d5', padding: 10, gap: 12, borderRadius: 12 }}>
            <img src={ace.portraitUrl} width={58} height={64} style={{ objectFit: 'cover' }} alt={ace.name} />
            <div><strong>{ace.name} · {ace.velocity} km/h</strong> <RivalBadge />
              <div style={{ fontSize: 12 }}>「{ace.signatureQuote}」</div></div>
          </aside>}
          <div className="recruit-candidates-grid">
            {candidates.map((cand) => {
              const isSel = cand.id === selectedCandidate?.id;
              const ovr = getPlayerOverall(cand, state.equipmentStars, state);
              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => setSelectedId(cand.id)}
                  className={`item-card recruit-card ${cand.rarity === 'SSR' ? 'ssr' : ''} ${
                    isSel ? 'is-selected' : ''
                  }`}
                >
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%' }}>
                    <PlayerAvatar
                      appearance={cand.appearance}
                      position={cand.position}
                      portraitId={cand.portraitId}
                      name={cand.name}
                      isSSR={cand.rarity === 'SSR'}
                      size={66}
                    />
                    <div style={{ textAlign: 'left', flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                        <b style={{ fontSize: 14 }}>{cand.name}</b>{ace && <small>{['二号王牌投手', '强打核心', '快腿守备'][candidates.indexOf(cand)]}</small>}
                        <span className={`badge badge-${cand.rarity.toLowerCase()}`}>
                          {cand.rarity} · {ovr}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                        高{cand.grade} · 守位 <b>{cand.position}(S)</b>
                        {cand.isTwoWay ? ' · 双刀流' : ''}
                      </div>
                      {cand.positionAptitudes && (
                        <div style={{ fontSize: 10, color: '#0f766e', marginTop: 2 }}>
                          适任：
                          {Object.entries(cand.positionAptitudes)
                            .map(([pos, g]) => `${pos}(${g})`)
                            .join(' ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="recruit-stat-grid">
                    <span>力量 {cand.stats.power}</span>
                    <span>巧打 {cand.stats.contact}</span>
                    <span>跑垒 {cand.stats.speed}</span>
                    <span>守备 {cand.stats.defense}</span>
                    <span>球速 {cand.stats.velocity}km</span>
                    <span>体力 {cand.stats.stamina}</span>
                  </div>

                  <div style={{ fontSize: 10.5, color: '#6d28d9', textAlign: 'left', width: '100%' }}>
                    特技：
                    {cand.traits.length > 0
                      ? cand.traits
                          .map((tid) => `【${TRAITS.find((t) => t.id === tid)?.name || tid}】`)
                          .join('')
                      : '潜力成长型'}
                  </div>
                </button>
              );
            })}
          </div>

          {isFull && (
            <div className="item-card" style={{ background: '#fef2f2', borderColor: '#fca5a5' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#991b1b' }}>
                ⚠️ 球队已满 {MAX_ROSTER_SIZE} 人，请选择 1 名现役替补转入二军（主角与当前先发投手受保护）：
              </div>
              <select
                value={replaceId}
                onChange={(e) => setReplaceId(e.target.value)}
                style={{ padding: 6, borderRadius: 8, fontSize: 12, fontWeight: 700 }}
              >
                <option value="">-- 请选择要转入二军的球员 --</option>
                {replaceablePlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}（高{p.grade} · {p.position} · 综合 {getPlayerOverall(p, state.equipmentStars, state)} ·{' '}
                    {p.battingOrder ? `${p.battingOrder}棒` : '替补'}）
                  </option>
                ))}
              </select>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-sm btn-light" onClick={onSkip}>
              放弃招揽
            </button>
            <button
              className="btn btn-gold"
              disabled={!selectedCandidate || (isFull && !replaceId)}
              onClick={() => {
                if (selectedCandidate) {
                  onRecruit(selectedCandidate, isFull ? replaceId : undefined);
                }
              }}
            >
              ✅ 邀请【{selectedCandidate?.name}】加盟本校！
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
