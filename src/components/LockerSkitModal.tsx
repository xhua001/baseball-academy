import { useEffect, useRef, useState } from 'react';
import type { GameState, Player } from '../engine/types';
import { PERSONALITY_META, resolveLockerSkit } from '../engine/teammateBondEngine';
import { PlayerAvatar } from '../renderer/animeArt';

export function PersonalityBadge({ player }: { player: Player }) {
  if (!player.personality || player.isProtagonist) return null;
  return <span className="persona-tag">{PERSONALITY_META[player.personality].label}</span>;
}

export function LockerSkitModal({ state, onChange }: { state: GameState; onChange: () => void }) {
  const skit = state.pendingLockerSkit;
  const [seconds, setSeconds] = useState(5);
  const choose = useRef((i: number) => {});
  choose.current = i => {
    if (resolveLockerSkit(state, i)) onChange();
  };
  useEffect(() => {
    const clock = window.setInterval(() => setSeconds(n => Math.max(0, n - 1)), 1000);
    const timeout = window.setTimeout(() => choose.current(0), 5000);
    return () => { window.clearTimeout(timeout); window.clearInterval(clock); };
  }, [skit?.id]);
  if (!skit) return null;
  return <div className="modal-backdrop">
    <section className="modal-panel bonds-panel" role="dialog" aria-modal="true" aria-label={skit.title}>
      <header className="modal-header"><strong>{skit.title}</strong><small>{seconds} 秒后自动加练</small></header>
      <div className="modal-body">
        <div className="locker-pair">{[skit.playerAId, skit.playerBId].map(id => {
          const p = state.roster.find(p => p.id === id);
          return p && <div key={id}><PlayerAvatar appearance={p.appearance} position={p.position}
            portraitId={p.portraitId} edition={p.portraitEdition} name="" size={48} isSSR={p.isEasterEggSSR} />
            <b>{p.name}</b><PersonalityBadge player={p} /></div>;
        })}</div>
        <p>{skit.text}</p>
        <div className="locker-pair">{skit.choices.map((choice, i) =>
          <button key={choice.label} className={'btn ' + (i ? 'btn-light' : 'btn-primary')} onClick={() => choose.current(i)}>
            {choice.label} · 默契 +{choice.chemistryGain}
            <small>{choice.moraleNote} · {i ? '战术' : '体能'} +{choice.pointBonus?.tactics ?? choice.pointBonus?.stamina}</small>
          </button>)}</div>
      </div>
    </section>
  </div>;
}
