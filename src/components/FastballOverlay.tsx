import React, { useEffect } from 'react';
import { Player } from '../engine/types';
import { PlayerAvatar } from '../renderer/animeArt';

interface Props {
  pitcher?: Player | null;
  pitcherName: string;
  velocity: number;
  isSonicAce: boolean;
  onDone: () => void;
}

export const FastballOverlay: React.FC<Props> = ({
  pitcher,
  pitcherName,
  velocity,
  isSonicAce,
  onDone,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1800);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  return (
    <div
      className={`fb-fullscreen-overlay ${isSonicAce ? 'is-sonic' : ''}`}
      role="dialog"
      aria-label={`${pitcherName} 投出 ${velocity}km/h 豪速球`}
      onClick={onDone}
    >
      <div className="fb-flash" aria-hidden="true" />
      <div className="fb-streak-lines" aria-hidden="true" />
      <div className="fb-shockwave" aria-hidden="true" />

      {/* Horizontal blazing fastball streaking across screen */}
      <div className="fb-projectile" aria-hidden="true">
        <span className="fb-flame-tail" />
        <span className="fb-ball-core">⚾</span>
      </div>

      <div className="fb-stage">
        {pitcher && (
          <div className="fb-portrait-wrap">
            <PlayerAvatar
              appearance={pitcher.appearance}
              position={pitcher.position}
              portraitId={pitcher.portraitId}
              edition={pitcher.portraitEdition}
              name={pitcher.name}
              isSSR={pitcher.isEasterEggSSR}
              size={146}
            />
            <div className="fb-pitcher-plate">
              {pitcher.isEasterEggSSR ? '⚡ SSR ACE · ' : '🔥 ACE · '}
              {pitcherName}
            </div>
          </div>
        )}

        <div className="fb-radar-wrap">
          <div className="fb-kicker">
            {isSonicAce ? '⚡ SONIC ACE · 超音速雷霆 ⚡' : '🔥 BLAZING FASTBALL · 豪速球 🔥'}
          </div>
          <div className="fb-radar-speed">
            <span className="fb-radar-num">{velocity}</span>
            <span className="fb-radar-unit">km/h</span>
          </div>
          <div className="fb-strikeout-label">STRIKE OUT!!</div>
        </div>
      </div>

      <div className="hr-skip-hint">点击任意位置或按空格跳过</div>
    </div>
  );
};
