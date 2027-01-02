import { useEffect, useRef, type CSSProperties } from 'react';
import { PAIR_COMBOS, type PairCombo } from '../engine/teammateBondEngine';
import type { MatchCutinEvent } from '../engine/animationV4';
import { audioEngine } from '../engine/audioEngine';
import type { Player } from '../engine/types';
import { PlayerAvatar } from '../renderer/animeArt';
import { Portrait } from './GalgameStage';
import './matchCutin.css';

export function PairBanner({ pairs, roster, reduced }: { pairs: PairCombo[]; roster: Player[]; reduced: boolean }) {
  return <div className={'pair-banner' + (reduced ? '' : ' pair-slide')} role="status">
    {pairs.map(pair => {
      const a = roster.find(p => p.id === pair.playerAId);
      const b = roster.find(p => p.id === pair.playerBId);
      if (!a || !b) return null;
      const portrait = (p: Player) => <PlayerAvatar appearance={p.appearance} position={p.position} name=""
        portraitId={p.portraitId} edition={p.portraitEdition} isSSR={p.isEasterEggSSR} size={32} />;
      return <div key={pair.id}>{portrait(a)}
        <span>{PAIR_COMBOS[pair.id]}<small>{a.name} × {b.name}</small></span>{portrait(b)}
      </div>;
    })}
  </div>;
}

const flight = 'M 25 155 Q 107 -66 288 78';
const pitch = 'M 22 48 C 218 18 63 168 273 124';
const relay = 'M 26 149 L 158 68 L 286 102';
const hitstopMs = 90;
const flightMs = 1040;

function BallTrail({ kind }: Pick<MatchCutinEvent, 'kind'>) {
  const path = kind === 'homerun_arc' ? flight : kind === 'magic_pitch' ? pitch : relay;
  const begin = kind === 'homerun_arc' ? hitstopMs + 'ms' : '240ms';
  const dur = kind === 'homerun_arc' ? flightMs + 'ms' : '730ms';
  return <svg className="mc-trail" viewBox="0 0 320 180" aria-hidden="true">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke="currentColor" strokeWidth="7" opacity=".32" />
      <path d={path} stroke="white" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1">
        <animate attributeName="stroke-dashoffset" from="1" to="0" begin={begin} dur={dur} fill="freeze" />
      </path>
    </g>
    <g>
      <animateMotion path={path} begin={begin} dur={dur} fill="freeze" />
      <g opacity="0">
        <set attributeName="opacity" to="1" begin={begin} fill="freeze" />
        <animateTransform attributeName="transform" type="scale" begin={begin} dur={dur}
          values={kind === 'homerun_arc' ? '1.4;0.72;0.36' : '0.4;0.85;1.45'} fill="freeze" />
        <circle r="10" fill="#d6e7ff" />
        <circle cx="-1" cy="-1.5" r="8.4" fill="#fff" />
        <path d="M-5 -8 Q2 0 -5 8 M5 -8 Q-2 0 5 8" fill="none" stroke="#e03940" strokeDasharray="2 1" />
      </g>
    </g>
  </svg>;
}

function Telemetry({ exitVelocityKmh, distanceMeters = 0 }: MatchCutinEvent) {
  const distance = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const start = performance.now() + hitstopMs;
    let frame: number;
    function tick(now: number) {
      const fraction = Math.min(1, Math.max(0, (now - start) / flightMs));
      if (distance.current) distance.current.textContent = String(Math.round(distanceMeters * fraction));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [distanceMeters]);
  return <span className="mc-stat">{exitVelocityKmh} km/h　<span ref={distance}>0</span> m</span>;
}

function Burst({ dust }: { dust: boolean }) {
  return <span className={dust ? 'mc-burst mc-dust' : 'mc-burst'} aria-hidden="true">
    {Array.from({ length: 24 }, (_, i) => (
      <i key={i} style={{
        '--dx': ((i * 37) % 97 - 48) + 'cqw',
        '--dy': -(15 + (i * 23) % 57) + 'cqh',
        animationDelay: (dust ? 160 : hitstopMs) + (i % 6) * 40 + 'ms',
      } as CSSProperties} />
    ))}
  </span>;
}

interface Props {
  event: MatchCutinEvent;
  pitcher?: Player;
  onDone: () => void;
}

export function MatchCutinOverlay({ event, pitcher, onDone }: Props) {
  const { kind, title, subtitle, accentColor, heroineId } = event;
  const homeRun = kind === 'homerun_arc';
  const duration = homeRun || heroineId ? 1950 : 1550;
  useEffect(() => {
    if (kind === 'heroine_cheer' && heroineId) void audioEngine.playVoice(`${heroineId}_cheer`);
  }, [kind, heroineId]);
  useEffect(() => {
    const timer = window.setTimeout(onDone, duration);
    const skip = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(); };
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [duration, onDone]);

  return <button type="button" className={'match-cutin mc-' + kind} onClick={onDone}
    aria-label={title + '，点击跳过'} style={{ '--accent': accentColor, '--duration': duration + 'ms' } as CSSProperties}>
    <span className="mc-strip">
      <span className="mc-lines" />
      {heroineId && <span className="mc-portrait"><Portrait id={heroineId} emotion="happy" /></span>}
      {kind === 'magic_pitch' && pitcher && <span className="mc-portrait mc-ace">
        <PlayerAvatar appearance={pitcher.appearance} position={pitcher.position} name={pitcher.name}
          portraitId={pitcher.portraitId} edition={pitcher.portraitEdition} isSSR={pitcher.isEasterEggSSR} size={230} />
      </span>}
      {!heroineId && <BallTrail kind={kind} />}
      {(homeRun || kind === 'diving_catch') && <Burst dust={!homeRun} />}
      <span className="mc-copy">
        <strong>{title}</strong>
        <span className="mc-sub">{subtitle}</span>
        {homeRun && <Telemetry {...event} />}
        {heroineId && <span className="mc-stat">全队士气 ↑ 100</span>}
      </span>
    </span>
    {homeRun && <span className="mc-impact" />}
  </button>;
}
