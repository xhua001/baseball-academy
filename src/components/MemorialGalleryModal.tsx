import React, { useState } from 'react';
import { MEMORIAL_CGS, MemorialCgDef, getUnlockedCgIds } from '../engine/v3MinigamesEngine';

interface Props {
  onClose: () => void;
  previewAllUnlocked?: boolean;
}

export const MemorialGalleryModal: React.FC<Props> = ({ onClose, previewAllUnlocked = false }) => {
  const unlocked = new Set(getUnlockedCgIds());
  const [viewing, setViewing] = useState<MemorialCgDef | null>(null);

  return (
    <div className="modal-backdrop" style={{ zIndex: 108 }} onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 860 }} onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{ background: 'linear-gradient(90deg, #be185d, #1d4ed8)' }}
        >
          <h2>📸 青春回忆相册 · 告白与夺冠纪念 CG 馆</h2>
          <button className="btn btn-sm btn-light" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: '#475569' }}>
            达成经理人 Lv.5 满级毕业告白或夺得 U18 世界中学生棒球总冠军即可永久收藏对应高清纪念 CG（已解锁{' '}
            <strong>{unlocked.size}/{MEMORIAL_CGS.length}</strong>）。
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12 }}>
            {MEMORIAL_CGS.map((cg) => {
              const isOpen = previewAllUnlocked || unlocked.has(cg.id);
              const src = cg.imageUrl.startsWith('./')
                ? `${import.meta.env.BASE_URL}${cg.imageUrl.slice(2)}`
                : cg.imageUrl;
              return (
                <div
                  key={cg.id}
                  onClick={() => isOpen && setViewing(cg)}
                  style={{
                    borderRadius: 14,
                    overflow: 'hidden',
                    border: isOpen ? '2px solid #f59e0b' : '1.5px solid #cbd5e1',
                    background: '#0f172a',
                    cursor: isOpen ? 'pointer' : 'default',
                  }}
                >
                  <div style={{ position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden' }}>
                    <img
                      src={src}
                      alt={cg.title}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        filter: isOpen ? 'none' : 'blur(10px) brightness(0.35)',
                        transform: isOpen ? 'scale(1)' : 'scale(1.06)',
                      }}
                    />
                    {!isOpen && (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 14,
                          textAlign: 'center',
                          color: '#f8fafc',
                        }}
                      >
                        <span style={{ fontSize: 24 }}>🔒</span>
                        <span style={{ fontSize: 12, fontWeight: 800, marginTop: 4 }}>{cg.unlockHint}</span>
                      </div>
                    )}
                  </div>
                  <div style={{ padding: '10px 12px', color: '#f8fafc' }}>
                    <div style={{ fontWeight: 900, fontSize: 14, color: '#fde047' }}>
                      {isOpen ? '✨ ' : '🔒 '}
                      {cg.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#cbd5e1', marginTop: 2 }}>{cg.subtitle}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {viewing && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 120, background: 'rgba(5, 8, 18, 0.94)' }}
          onClick={() => setViewing(null)}
        >
          <div
            style={{
              maxWidth: 960,
              width: '94vw',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              alignItems: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={
                viewing.imageUrl.startsWith('./')
                  ? `${import.meta.env.BASE_URL}${viewing.imageUrl.slice(2)}`
                  : viewing.imageUrl
              }
              alt={viewing.title}
              style={{
                width: '100%',
                borderRadius: 16,
                border: '3px solid #facc15',
                boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
              }}
            />
            <div style={{ textAlign: 'center', color: '#fff' }}>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#fde047' }}>{viewing.title}</div>
              <div style={{ fontSize: 14, color: '#e2e8f0', marginTop: 4 }}>{viewing.quote}</div>
            </div>
            <button className="btn btn-light" onClick={() => setViewing(null)}>
              返回相册
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
