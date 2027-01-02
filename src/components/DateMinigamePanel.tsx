import { useEffect, useRef, useState } from 'react';
import { HEROINES, LOCATIONS } from '../data/heroinesV4';
import { audioEngine } from '../engine/audioEngine';
import type { GameSettings, GameState, HeroineId } from '../engine/types';
import { clawPosition, dateReaction, evaluateClaw, getDateMinigame } from '../engine/yearbookAndDateEngine';
import { GalgameStage } from './GalgameStage';
import './v6Yearbook.css';

interface Props {
  state: GameState;
  id: HeroineId;
  place: typeof LOCATIONS[number];
  settings: GameSettings;
  onFinish: (won: boolean, skipped: boolean) => void;
}

const titles = { riddle: '🏮 猜灯谜', quiz: '☕ 心有灵犀', claw: '🧸 精准夹娃娃' };

export function DateMinigamePanel({ state, id, place, settings, onFinish }: Props) {
  const [game] = useState(() => getDateMinigame(state, id, place.id));
  const [won, setWon] = useState<boolean>();
  const [seconds, setSeconds] = useState(10);
  const answered = useRef(false);
  const hook = useRef<HTMLSpanElement>(null);
  const position = useRef(0);
  const reduced = !!settings.reducedMotion;
  const moving = game.mode === 'claw' && !reduced;
  const reaction = dateReaction(id, !!won);

  function answer(success: boolean) {
    if (answered.current) return;
    answered.current = true;
    setWon(success);
  }

  useEffect(() => {
    if (won !== undefined || reduced) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const left = Math.max(0, 10 - Math.floor((performance.now() - start) / 1000));
      setSeconds(left);
      if (!left) answer(false);
    }, 100);
    let frame = 0;
    function move(now: number) {
      if (!hook.current || answered.current) return;
      position.current = clawPosition(Math.max(0, now - start));
      hook.current.style.left = position.current + '%';
      frame = requestAnimationFrame(move);
    }
    if (moving) frame = requestAnimationFrame(move);
    return () => { window.clearInterval(timer); if (frame) cancelAnimationFrame(frame); };
  }, [won, moving, reduced]);

  useEffect(() => {
    if (won === undefined || !settings.voiceEnabled || !settings.voiceVolume) return;
    void audioEngine.playVoice(`${id}_${reaction.voiceCue}`);
    return () => audioEngine.stopVoice();
  }, [id, won, reaction.voiceCue, settings.voiceEnabled, settings.voiceVolume]);

  return <div className="date-play" role="dialog" aria-modal="true" aria-label={titles[game.mode]}>
    <div className="date-card">
      <GalgameStage id={id} special={state.romance[id].outfit === 'special'} bg={place.bg}
        emotion={won === undefined ? 'normal' : reaction.expression} reduced={reduced}
        weather={game.mode === 'riddle' ? 'fireworks' : 'petals'} />
      <section>
        <header><strong>{place.name} · {HEROINES[id].name}</strong>
          {won === undefined && <button className="btn btn-light" onClick={() => {
            if (answered.current) return;
            answered.current = true;
            onFinish(false, true);
          }}>⏭ 跳过互动</button>}
        </header>
        <h2>{titles[game.mode]} {won === undefined && !reduced && <small>{seconds} 秒</small>}</h2>
        {won !== undefined ? <>
          <div role="status">
            <b>{won ? game.mode === 'claw' ? '夹中了！送出限定玩偶' : '答对了！' : '下次再试'}
              {!won && game.mode !== 'claw' && ' · 答案是' + game.question.choices[game.question.answer]}</b>
            <p>{reaction.text}</p>
          </div>
          <button className="btn btn-pink" onClick={() => onFinish(won, false)}>
            继续约会 · 额外心动 +{won ? 10 : 2}（上限 100）
          </button>
        </> : <>
          {game.mode === 'claw' ? <>
            <p>{moving ? '抓钩进入金色区域时，按下抓取！' : '选一个对准金色区域的抓钩位置。'}</p>
            <div className="date-track" aria-label={`玩偶位于 ${game.targetCenter}%`}>
              <i style={{ left: game.targetCenter - game.sweetHalfWidth + '%', width: 2 * game.sweetHalfWidth + '%' }} />
              {moving && <span ref={hook}>▼</span>}
            </div>
            {moving ? <button className="btn btn-gold" onClick={() =>
              answer(evaluateClaw(position.current, game.targetCenter, game.sweetHalfWidth))}>抓取玩偶</button>
              : <div className="date-options">{[25, 50, 75].map((x, i) => <button key={x} className="btn btn-gold"
                onClick={() => answer(evaluateClaw(x, game.targetCenter, game.sweetHalfWidth))}>
                {['左侧', '正中', '右侧'][i]} {x}%</button>)}</div>}
          </> : <>
            <p>{game.question.prompt}</p>
            <div className="date-options">{game.question.choices.map((choice, i) =>
              <button key={choice} className="btn btn-gold" onClick={() => answer(i === game.question.answer)}>
                {choice}</button>)}</div>
          </>}
          <small>约会完成时结算 · 成功 +10 心动，参与或跳过 +2</small>
        </>}
      </section>
    </div>
  </div>;
}
