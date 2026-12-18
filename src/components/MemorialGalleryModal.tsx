import { useState } from 'react';
import { type MemorialCgDef, getUnlockedCgIds } from '../engine/v3MinigamesEngine';
import type { HeroineExpression, HeroineId } from '../engine/types';
import { ALL_MEMORIALS, secretCg } from '../data/romanceGallery';
import { EXPRESSIONS, HEROINES, HEROINE_IDS } from '../data/heroinesV4';
import { emotionNames, GalgameStage, SafeArt } from './GalgameStage';

interface Props {
  onClose: () => void;
  previewAllUnlocked?: boolean;
  reduced?: boolean;
  earned?: string[];
  showSecret?: boolean;
}

function picture(cg: MemorialCgDef) {
  const legacy = cg.id === secretCg ? 'cg/cg_u18_champions' : 'ballpark-sunset';
  return <SafeArt sources={[cg.imageUrl, `./assets/manga/${legacy}.webp`]} alt={cg.title}/>;
}

export function MemorialGalleryModal({ onClose, previewAllUnlocked, reduced, earned = [], showSecret }: Props) {
  const unlocked = new Set([...getUnlockedCgIds(), ...earned]);
  const [portraits, setPortraits] = useState(false);
  const [id, setId] = useState<HeroineId>('xiaoxia');
  const [expression, setExpression] = useState<HeroineExpression>('normal');
  const [viewing, setViewing] = useState(() => showSecret && unlocked.has(secretCg)
    ? ALL_MEMORIALS.find(c => c.id === secretCg) : undefined);
  const count = ALL_MEMORIALS.filter(cg => previewAllUnlocked || unlocked.has(cg.id)).length;

  return <div className="modal-backdrop vn-gallery" onClick={onClose}>
    <div className="modal-panel" onClick={e => e.stopPropagation()}>
      <div className="modal-header">
        <h2>📸 青春回忆相册</h2>
        <button className="btn btn-sm btn-light" onClick={onClose}>关闭</button>
      </div>
      <div className="modal-body">
        <div className="tab-row">
          <button className={`tab-btn ${portraits ? '' : 'active'}`} onClick={() => setPortraits(false)}>
            纪念 CG · {count}/{ALL_MEMORIALS.length}</button>
          <button className={`tab-btn ${portraits ? 'active' : ''}`} onClick={() => setPortraits(true)}>立绘鉴赏</button>
        </div>
        {portraits ? <div className="vn-viewer">
          <div>{HEROINE_IDS.map(h => <button className={`tab-btn ${id === h ? 'active' : ''}`} key={h}
            onClick={() => setId(h)}>{HEROINES[h].name}</button>)}</div>
          <GalgameStage id={id} emotion={expression} bg="v4_bg_riverside_sunset" weather="petals" reduced={reduced}/>
          <div>{EXPRESSIONS.map(exp => <button key={exp} className={`tab-btn ${expression === exp ? 'active' : ''}`}
            onClick={() => setExpression(exp)}>{emotionNames[exp]}</button>)}</div>
        </div> : <div className="vn-album">{ALL_MEMORIALS.map(cg => {
          const open = previewAllUnlocked || unlocked.has(cg.id);
          return <button key={cg.id} disabled={!open} onClick={() => setViewing(cg)}>
            <div>{open ? picture(cg) : <span>🔒 {cg.unlockHint}</span>}</div>
            <strong>{cg.title}</strong><small>{cg.subtitle}</small>
          </button>;
        })}</div>}
      </div>
    </div>
    {viewing && <div className="modal-backdrop vn-zoom" onClick={e => { e.stopPropagation(); setViewing(undefined); }}>
      <section onClick={e => e.stopPropagation()}>
        <div>{picture(viewing)}</div>
        <h3>{viewing.title}</h3>
        <p>{viewing.quote}</p>
        <button className="btn btn-light" onClick={() => setViewing(undefined)}>返回相册</button>
      </section>
    </div>}
  </div>;
}
