import React, { useEffect } from 'react';
import { Player } from '../engine/types';
import { PlayerAvatar } from '../renderer/animeArt';

interface Props {
  batter?: Player | null;
  batterName: string;
  runsScored: number;
  isPlayerHit: boolean;
  isGrandSlam?: boolean;
  onDone: () => void;
}

export const HomeRunOverlay: React.FC<Props> = ({
  batter,
  batterName,
  runsScored,
  isPlayerHit,
  isGrandSlam,
  onDone,
}) => {
  useEffect(() => {
    const duration = isPlayerHit ? 2200 : 1200;
    const timer = window.setTimeout(onDone, duration);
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
  }, [isPlayerHit, onDone]);

  if (!isPlayerHit) {
    return (
      <div
        className="hr-rival-banner"
        role="status"
        aria-live="assertive"
        onClick={onDone}
      >
        ⚠️ 对手强棒轰出 {runsScored} 分全垒打！
      </div>
    );
  }

  const isLegendary = Boolean(batter?.isEasterEggSSR || batter?.isProtagonist);
  const subTitle = isGrandSlam
    ? '💥 满贯全垒打！！全场沸腾！'
    : runsScored > 1
      ? `🔥 ${runsScored} 分本垒打！一发入魂！`
      : '⚾ 阳春全垒打！直飞看台！';

  return (
    <div
      className={`hr-fullscreen-overlay ${isLegendary ? 'is-legendary' : ''}`}
      role="dialog"
      aria-label={`${batterName} 击出全垒打`}
      onClick={onDone}
    >
      {/* Initial white impact flash */}
      <div className="hr-impact-flash" aria-hidden="true" />
      {/* Spinning comic speed lines */}
      <div className="hr-speed-lines" aria-hidden="true" />
      {/* Fireworks bursts */}
      <div className="hr-firework hr-fw-1" aria-hidden="true" />
      <div className="hr-firework hr-fw-2" aria-hidden="true" />
      <div className="hr-firework hr-fw-3" aria-hidden="true" />

      {/* Flying comet baseball */}
      <div className="hr-flying-ball" aria-hidden="true">
        <span className="hr-ball-tail" />
        <span className="hr-ball-core">⚾</span>
      </div>

      {/* Main Cut-in Stage */}
      <div className="hr-stage">
        {batter && (
          <div className="hr-portrait-wrap">
            <PlayerAvatar
              appearance={batter.appearance}
              position={batter.position}
              portraitId={batter.portraitId}
              edition={batter.portraitEdition}
              name={batter.name}
              isSSR={batter.isEasterEggSSR}
              size={156}
            />
            <div className="hr-batter-plate">
              {batter.isEasterEggSSR ? '🌟 SSR · ' : ''}
              {batterName}
              {batter.battingOrder ? ` · 第${batter.battingOrder}棒` : ''}
            </div>
          </div>
        )}

        <div className="hr-headline-wrap">
          <div className="hr-kicker">
            {isLegendary ? '★ LEGENDARY SLUGGER ★' : '🔥 BIG FLY!'}
          </div>
          <div className="hr-main-title">HOME RUN!</div>
          <div className="hr-sub-title">{subTitle}</div>
          <div className="hr-runs-pill">+{runsScored} RUNS</div>
        </div>
      </div>

      <div className="hr-skip-hint">点击任意位置或按空格跳过</div>
    </div>
  );
};
