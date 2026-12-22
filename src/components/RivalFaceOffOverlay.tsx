import { RivalBadge } from './RivalBadge';
import React, { useEffect } from 'react';
import { Player, RivalCharacterDef } from '../engine/types';
import { PlayerAvatar } from '../renderer/animeArt';

interface RivalFaceOffOverlayProps {
  protagonist: Player | undefined;
  schoolName: string;
  rival: RivalCharacterDef;
  onDone: () => void;
}

export const RivalFaceOffOverlay: React.FC<RivalFaceOffOverlayProps> = ({
  protagonist,
  schoolName,
  rival,
  onDone,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2500);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  const rivalImg = rival.portraitUrl.startsWith('./')
    ? `${import.meta.env.BASE_URL}${rival.portraitUrl.slice(2)}`
    : rival.portraitUrl;

  return (
    <div
      className="rival-faceoff-overlay"
      onClick={onDone}
      role="button"
      tabIndex={0}
      aria-label="宿敌赛前对峙，点击跳过"
    >
      <div className="rival-faceoff-card" style={{ borderColor: rival.accentColor }}>
        <div className="rival-faceoff-tag">🔥 宿命对决 · LIFELONG RIVAL</div>
        <div className="rival-faceoff-row">
          <div className="rival-faceoff-side rival-faceoff-side--left">
            {protagonist && (
              <PlayerAvatar
                appearance={protagonist.appearance}
                position={protagonist.position}
                portraitId={protagonist.portraitId}
                name={protagonist.name}
                isSSR={protagonist.isEasterEggSSR}
                size={96}
              />
            )}
            <div className="rival-faceoff-name">{protagonist?.name ?? '主角'}</div>
            <div className="rival-faceoff-sub">{schoolName}</div>
          </div>

          <div className="rival-faceoff-vs">VS</div>

          <div className="rival-faceoff-side rival-faceoff-side--right">
            <span
              className="rival-faceoff-avatar"
              style={{ borderColor: rival.accentColor }}
            >
              <img src={rivalImg} alt={rival.name} draggable={false} />
            </span>
            <div className="rival-faceoff-name">{rival.name}</div><RivalBadge />
            <div className="rival-faceoff-sub">
              {rival.schoolName} · {rival.epithet}
            </div>
          </div>
        </div>

        <div
          className="rival-faceoff-quote"
          style={{ borderLeftColor: rival.accentColor }}
        >
          「{rival.faceOffQuote}」
        </div>
        <div className="rival-faceoff-hint">点击任意处立即开赛</div>
      </div>
    </div>
  );
};
