import React, { useEffect, useRef, useState } from 'react';
import { PLAYER_ARTWORK, playerArtworkUrl } from '../data/playerArtwork';
import type { Position } from '../engine/types';
import { ArrowLeft, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import './playerGallery.css';

const positionNames: Record<Position, string> = {
  P: '投手', C: '捕手', '1B': '一垒手', '2B': '二垒手', '3B': '三垒手', SS: '游击手',
  LF: '左外野手', CF: '中外野手', RF: '右外野手',
};

export function PlayerGallery({ onBack }: { onBack: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const imagePane = useRef<HTMLDivElement>(null);
  const detailBack = useRef<HTMLButtonElement>(null);
  const lastCard = useRef<HTMLButtonElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const active = activeIndex === null ? null : PLAYER_ARTWORK[activeIndex];
  const total = PLAYER_ARTWORK.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { dialog?.close(); };
  }, []);

  useEffect(() => {
    if (activeIndex === null) {
      lastCard.current?.focus({ preventScroll: true });
      lastCard.current?.scrollIntoView({ block: 'nearest' });
      return;
    }
    imagePane.current?.scrollTo(0, 0);
  }, [activeIndex, zoomed]);

  function openCard(index: number, button: HTMLButtonElement) {
    lastCard.current = button;
    setZoomed(false);
    setActiveIndex(index);
    requestAnimationFrame(() => detailBack.current?.focus({ preventScroll: true }));
  }

  function back() {
    if (activeIndex !== null) {
      setZoomed(false);
      setActiveIndex(null);
    } else {
      onBack();
    }
  }

  function move(direction: number) {
    if (activeIndex === null) return;
    const next = (activeIndex + direction + total) % total;
    lastCard.current = gridRef.current?.querySelector<HTMLButtonElement>(`[data-art-id="${PLAYER_ARTWORK[next].id}"]`) ?? null;
    setActiveIndex(next);
    setZoomed(false);
  }

  return (
    <dialog
      ref={dialogRef}
      className="player-gallery"
      aria-labelledby="gallery-title"
      onCancel={(e) => { e.preventDefault(); back(); }}
      onClose={(e) => { if (!e.currentTarget.open) onBack(); }}
      onClick={(e) => { if (e.target === e.currentTarget) back(); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          back();
          return;
        }
        if (!active || zoomed || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        e.preventDefault();
        move(e.key === 'ArrowLeft' ? -1 : 1);
      }}
    >
      <div className="player-gallery-sheet">
        <header className="player-gallery-header">
          <div className="player-gallery-heading">
            <h2 id="gallery-title">球员原画图鉴</h2>
            <span>{total} 款造型</span>
          </div>
          {active ? (
            <button ref={detailBack} className="player-gallery-back" onClick={back}>
              <ArrowLeft size={16} aria-hidden="true" /> 返回图鉴
            </button>
          ) : (
            <button className="player-gallery-back" onClick={onBack} autoFocus>
              <ArrowLeft size={16} aria-hidden="true" /> 返回球队
            </button>
          )}
        </header>

        <div className="player-gallery-scroll" ref={gridRef} hidden={!!active}>
          <div className="player-gallery-grid">
            {PLAYER_ARTWORK.map((art, index) => (
              <button key={art.id} data-art-id={art.id} className="player-gallery-card"
                aria-label={`查看${art.title}原画`} onClick={(e) => openCard(index, e.currentTarget)}>
                <img src={playerArtworkUrl(art.id)} alt="" loading="lazy" decoding="async" />
                <span className="player-gallery-caption">
                  <strong>{art.title}</strong>
                  <span>{positionNames[art.position]}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {active && activeIndex !== null && (
          <section className="player-gallery-reader" aria-label="原画大图">
            <div ref={imagePane} className={`player-gallery-image${zoomed ? ' is-zoomed' : ''}`} tabIndex={zoomed ? 0 : undefined}>
              <img key={active.id} alt={active.title} src={playerArtworkUrl(active.id)} />
            </div>
            <div className="player-gallery-info">
              <div aria-live="polite" aria-atomic="true">
                <p className="player-gallery-page">{String(activeIndex + 1).padStart(2, '0')} / {total}</p>
                <h3>{active.title}</h3>
                <p className="player-gallery-position">{positionNames[active.position]} · {active.position}
                  {active.ssr && ' · 彩蛋造型'}</p>
              </div>
              <div className="player-gallery-tools">
                <button aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
                  {zoomed ? <ZoomOut size={17} aria-hidden="true"/> : <ZoomIn size={17} aria-hidden="true"/>}
                  {zoomed ? '适应画幅' : '放大细看'}
                </button>
                <nav aria-label="翻阅原画">
                  <button onClick={() => move(-1)} aria-label="上一幅原画"><ChevronLeft size={20} /></button>
                  <button onClick={() => move(1)} aria-label="下一幅原画"><ChevronRight size={20} /></button>
                </nav>
              </div>
            </div>
          </section>
        )}
      </div>
    </dialog>
  );
}
