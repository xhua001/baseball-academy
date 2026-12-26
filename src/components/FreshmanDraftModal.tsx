import { useState } from 'react';
import type { GameState } from '../engine/types';
import { MAX_ROSTER_SIZE } from '../engine/dynastyEngine';
import { ALL_POSITIONS, getPlayerOverall } from '../engine/protagonist';
import { TRAITS } from '../data/traits';
import { PlayerAvatar } from '../renderer/animeArt';

export function FreshmanDraftModal({ state, onSign }: { state: GameState; onSign: (ids: string[]) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const spots = Math.max(0, Math.min(3, state.dynasty.pendingDraftProspects.length, MAX_ROSTER_SIZE - state.roster.length));
  const missing = ALL_POSITIONS.filter(pos => !state.roster.some(p => p.position === pos));
  const reserves = Math.max(0, 9 - state.roster.length - spots);
  return <div className="modal-backdrop dynasty-overlay">
    <section className="modal-panel dynasty-panel" role="dialog" aria-modal="true" aria-label="全国新生选秀会">
      <header className="modal-header"><h2>⚾ 全国新生选秀会 · 第 {state.year} 学年</h2>
        <b>已选 {selected.length} / {spots}</b></header>
      <div className="modal-body">
        <p>留校 {state.roster.length} 人 · {missing.length ? '待补守位 ' + missing.join(' / ') : '九个守位齐备'}
          {reserves > 0 && ` · 签约后将从校内补充 ${reserves} 人凑齐九人阵容`}</p>
        <div className="dynasty-grid draft-pool">
          {state.dynasty.pendingDraftProspects.map(({ player: p, id, region, rarity }) => {
            const picked = selected.includes(id);
            return <button key={id} className="dynasty-choice" aria-pressed={picked}
              disabled={!picked && selected.length >= spots}
              onClick={() => setSelected(picked ? selected.filter(x => x !== id) : [...selected, id])}>
              <span className="draft-player">
                <PlayerAvatar appearance={p.appearance} position={p.position} name={p.name} portraitId={p.portraitId}
                  size={44} isSSR={rarity === 'SSR'} />
                <b>{p.name} <em className={'draft-' + rarity}>{rarity}</em><br/>{p.position} · OVR {getPlayerOverall(p, state.equipmentStars, state)}</b>
              </span>
              <span>{region}</span>
              <small>适性 {Object.entries(p.positionAptitudes ?? {}).filter(([, grade]) => grade !== 'B')
                .map(([pos, grade]) => pos + ' ' + grade).join(' / ')}</small>
              <small>{p.traits.map(t => TRAITS.find(a => a.id === t)?.name ?? t).join(' · ')}</small>
            </button>;
          })}
        </div>
      </div>
      <footer>{spots ? '点击已选球员可取消选择' : '大名单已满，保留全部现役球员'}
        <button className="btn btn-gold" disabled={selected.length !== spots} onClick={() => onSign(selected)}>
          {spots ? '确认签约' : '结束选秀'}</button></footer>
    </section>
  </div>;
}
