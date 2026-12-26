import { useEffect, useRef, useState } from 'react';
import type { ClutchDuelContext, ClutchDuelOutcome, GameState, MatchState } from '../engine/types';
import { computeDuelWindows, duelAccuracy, isCorner, pitchChoices,
  resolveClutchBattingResult, resolveClutchPitchingResult } from '../engine/clutchDuelEngine';
import './clutchDuel.css';

interface Props {
  state: GameState;
  match: MatchState;
  duel: ClutchDuelContext;
  onResolve: (outcome?: ClutchDuelOutcome) => void;
}

export function ClutchDuelMinigame({ state, match, duel, onResolve }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const needle = useRef<HTMLSpanElement>(null);
  const error = useRef(1);
  const locked = useRef(false);
  const timer = useRef<number>();
  const [grade, setGrade] = useState<ClutchDuelOutcome['grade']>();
  const batting = duel.mode === 'batting';
  const [zone, setZone] = useState(batting ? duel.focusZone : 4);
  const [pitchId, setPitch] = useState('fastball');
  const player = state.roster.find(p => p.id === duel.playerId)!;
  const pitches = batting ? [] : pitchChoices(player, state);
  const windows = computeDuelWindows(player, {
    ...state, zone: duel.zoneActive ? { ...match.zone, activePlayerIds: [player.id] } : match.zone,
  }, duel.mode, zone);
  const { perfectRadius, goodRadius, speedFactor } = windows;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    action.current?.focus();
    return () => { element.close(); window.clearTimeout(timer.current); };
  }, []);

  // The painted frame is also the sampled input. No React state updates per frame.
  useEffect(() => {
    if (grade) return;
    let frame = 0;
    const start = performance.now();
    const draw = (now: number) => {
      if (locked.current) return;
      const elapsed = Math.max(0, now - start) * speedFactor;
      if (batting) {
        error.current = 1 - (elapsed % 1500) / 1500;
        ring.current?.setAttribute('r', String(28 + 72 * error.current));
      } else {
        const offset = -Math.cos(elapsed * Math.PI / 1080);
        error.current = Math.abs(offset);
        if (needle.current) needle.current.style.left = (50 + offset * 50) + '%';
      }
      frame = requestAnimationFrame(draw);
    };
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [batting, speedFactor, grade]);

  function commit(auto = false) {
    if (locked.current) return;
    locked.current = true;
    if (auto) return onResolve();
    const accuracy = duelAccuracy(error.current, windows);
    const result = batting ? resolveClutchBattingResult(accuracy, zone === duel.targetZone)
      : resolveClutchPitchingResult(accuracy, pitchId, isCorner(zone));
    setGrade(result);
    timer.current = window.setTimeout(() => onResolve({
      grade: result, targetZone: batting ? duel.targetZone : zone, pitchId: batting ? undefined : pitchId,
    }), batting && result === 'perfect' ? 90 : 380);
  }

  const timingInput = {
    onPointerDown: (event: React.PointerEvent) => {
      if (event.isPrimary && event.button === 0) commit();
    },
    onClick: () => commit(),
  };

  return <dialog className="ba-panel ba-duel" ref={dialog} aria-label="一球决胜"
    onCancel={e => { e.preventDefault(); commit(true); }}
    onKeyDown={e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (e.target !== action.current && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (!e.repeat) commit();
    }}>
    <header>
      <h2>一球决胜 <small>{match.clutchDuelCount} / 3</small></h2>
      <button className="btn btn-light" disabled={!!grade} onClick={() => commit(true)}>🤖 本打席自动托管</button>
    </header>
    <div className="ba-duel-body">
      <section>
        <h3>{batting ? '预判落点' : '选择球路与落点'}</h3>
        {!batting && <div className="ba-pitches">{pitches.map(p =>
          <button key={p.id} disabled={!!grade} aria-pressed={pitchId === p.id}
            onClick={() => { setPitch(p.id); action.current?.focus(); }}>{p.name}</button>)}</div>}
        <div className="ba-target">
          {Array.from({ length: 9 }, (_, i) =>
            <button key={i} disabled={!!grade} aria-label={`第 ${i + 1} 格`} aria-pressed={zone === i}
              className={batting && i === (grade ? duel.targetZone : duel.focusZone) ? 'focus' : ''}
              onClick={() => { setZone(i); action.current?.focus(); }}>
              {batting && grade && i === duel.targetZone ? '⚾' : batting && i === duel.focusZone ? '◎' : !batting && isCorner(i) ? '◆' : i + 1}
            </button>)}
        </div>
        <p>{batting && grade ? (zone === duel.targetZone ? '预判命中' : '来球落在第 ' + (duel.targetZone + 1) + ' 格')
          : batting ? duel.insight ? '知秋洞察 · 已锁定落点' : '◎ 为预判提示，猜对可打出完美一击'
          : isCorner(zone) ? '边角 · 控球更难，三振率更高' : zone === 4 ? '正中 · 控球最稳' : '边线 · 均衡控球'}</p>
      </section>
      <section>
        <h3>{player.name} · {batting ? '打击' : '投球'} {duel.zoneActive && <b>极意</b>}</h3>
        {batting ? <svg {...timingInput} className="ba-ring" viewBox="-106 -106 212 212" aria-label="挥棒时机环">
          <circle r={28 + 72 * goodRadius} fill="#199a7b" />
          <circle r={28 + 72 * perfectRadius} fill="#f7b32b" />
          <circle r="28" fill="#fff9e9" />
          <path d="M-17 -21 Q0 0 -17 21 M17 -21 Q0 0 17 21" fill="none" stroke="#c74538" strokeWidth="3" strokeDasharray="3 2" />
          <circle ref={ring} r="100" fill="none" stroke="#ffeb8a" strokeWidth="4" />
        </svg> : <div {...timingInput} className="ba-gauge" aria-label="控球精准条">
          <span style={{ width: goodRadius * 100 + '%' }} />
          <span style={{ width: perfectRadius * 100 + '%' }} />
          <span ref={needle} className="ba-needle" />
        </div>}
        <p>{batting ? '光环收至金区时挥棒' : '指针进入金区时投球'} · 绿区为扎实</p>
        <button className="btn btn-gold ba-action" ref={action} disabled={!!grade}
          {...timingInput}>
          {grade ? { perfect: '完美！', good: '扎实！', miss: batting ? '擦棒' : '失投' }[grade]
            : (batting ? '挥棒' : '投球') + '  ·  空格 / Enter'}
        </button>
      </section>
    </div>
  </dialog>;
}
