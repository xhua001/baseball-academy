import { getCoachTalentBonuses } from '../engine/coachTalentEngine';
import { RivalBadge } from './RivalBadge';
import { useEffect, useRef, useState } from 'react';
import { DERBY_PITCHES, HOME_ID, MVP_SCORE } from '../data/leagueRankings';
import { RIVAL_CHARACTERS } from '../data/storyline';
import { getHeroineActivePerks } from '../engine/romanceEngine';
import type { GameState } from '../engine/types';
import {
  academicYear, CAMP_DRILLS, jointCampsUsed, canRunRivalJointCamp, isAllStarWeekendReady, performRivalJointCamp,
  resolveAllStarDerby, scoreDerbyPitch,
} from '../engine/v4GameplayEngine';
import {
  canCraftSignatureMove, craftSignatureMove, makeSignature, SIGNATURE_STYLES, type SignatureMove,
} from '../engine/zoneAndSignatureEngine';
import './v4Gameplay.css';

interface GameProps {
  state: GameState;
  onChange: (next: GameState) => void;
}

function Rankings({ state, onChange }: GameProps) {
  const [expanded, setExpanded] = useState(false);
  const [rival, selectRival] = useState(RIVAL_CHARACTERS[0]);
  const { rankings, duoBonds } = state.v4Gameplay;
  const home = rankings.findIndex(row => row.id === HOME_ID);
  const available = canRunRivalJointCamp(state);
  const { jointCampExpMultiplier, jointCampMax } = getCoachTalentBonuses(state);
  const perk = getHeroineActivePerks(state, 'lu_zhaoning');
  const drill = CAMP_DRILLS[rival.id];
  return <div className="league-grid">
    <section>
      <h3>全国 64 校排名榜 · 本校第 {home + 1} 名</h3>
      <table className="league-table">
        <thead><tr><th>排名</th><th>学校</th><th>地区 / 赛区</th><th>积分</th></tr></thead>
        <tbody>{rankings.map((row, i) => {
          if (!expanded && i >= 10 && Math.abs(i - home) > 2) return null;
          return <tr key={row.id} className={row.id === HOME_ID ? 'home' : ''}>
            <td>{i + 1}</td><td>{row.name} <RivalBadge school={row.id} /></td><td>{row.region}</td><td>{row.points}</td>
          </tr>;
        })}</tbody>
      </table>
      <button className="btn btn-sm btn-light" onClick={() => setExpanded(!expanded)}>
        {expanded ? '仅看前十与本校附近' : '展开完整 64 校榜单'}
      </button>
    </section>
    <section className="league-camp">
      <h3>宿敌联合合宿</h3>
      <p>本学年已合宿 {jointCampsUsed(state)}/{jointCampMax} 次，9 月刷新。全员经验 +{(100 + perk.percent) * jointCampExpMultiplier}，陆昭宁羁绊 +1、心动 +12。</p>
      <div className="league-rivals">
        {RIVAL_CHARACTERS.map(r => <button key={r.id} aria-pressed={r.id === rival.id} onClick={() => selectRival(r)}>
          <b>{r.name} · {duoBonds[r.id] ?? 0}/100</b><RivalBadge mode="camp" />
          {CAMP_DRILLS[r.id].label}
        </button>)}
      </div>
      <p><b>{rival.schoolName} · 全员{drill.attribute} +2</b></p>
      <p>与{rival.name}的羁绊 +25。再战该校时，主角在关键局发动「{drill.combo}」，每 25 点羁绊增加 5 点投打能力。</p>
      <button className="btn btn-gold" disabled={!available} onClick={() => onChange(performRivalJointCamp(state, rival.id))}>
        {available ? `与${rival.name}合宿` : '本学年已合宿'}
      </button>
      {!available && <p role="status">陆昭宁 · 羁绊 Lv.{state.romance.lu_zhaoning.bondLevel}　心动 {state.romance.lu_zhaoning.heartbeat}</p>}
    </section>
  </div>;
}

function Derby({ state, onChange }: GameProps) {
  const candidates = state.roster.filter(p => !p.suspendedMonths).sort((a, b) => b.stats.power - a.stats.power);
  const [id, select] = useState(candidates[0]?.id ?? '');
  const [scores, setScores] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const marker = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const start = useRef<number | null>(null);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const result = state.v4Gameplay.derbies.find(d => d.year === academicYear(state));
  if (!isAllStarWeekendReady(state)) return <section className="derby">
    <h3>{result ? `${result.name} · ${result.title}` : '每年 6 月，五球定胜负'}</h3>
    {result ? <>
      <strong>{result.score} / 100 分　声望 +{result.reputationGain}　球探关注 +{result.interestGain}</strong>
      <p>{result.exhibition} · 本届头版已收藏</p>
    </> : <p>现在是 {state.month} 月。6 月可派一名未禁赛球员出场，赢取称号、声望和球探关注。</p>}
    {state.v4Gameplay.derbies.map(d => <p key={d.year}>
      第 {d.year} 学年 · {d.name}　{d.score} 分　{d.title}　累计关注 {state.v4Gameplay.scoutInterest[d.playerId]}
    </p>)}
  </section>;

  const pitch = DERBY_PITCHES[scores.length];
  function finish(position: number) {
    if (start.current === null) return;
    cancelAnimationFrame(frame.current);
    start.current = null;
    setRunning(false);
    const next = [...scores, scoreDerbyPitch(position, pitch.target)];
    setScores(next);
    if (next.length === DERBY_PITCHES.length) {
      onChange(resolveAllStarDerby(state, id, next.reduce((a, b) => a + b, 0)));
    }
  }
  function play() {
    if (start.current !== null) {
      finish((performance.now() - start.current) / pitch.duration);
      return;
    }
    setRunning(true);
    start.current = performance.now();
    function tick() {
      if (start.current === null) return;
      const position = (performance.now() - start.current) / pitch.duration;
      if (position >= 1) return finish(1);
      if (marker.current) marker.current.style.left = `${position * 100}%`;
      frame.current = requestAnimationFrame(tick);
    }
    tick();
  }
  return <section className="derby">
    <label>出场球员　<select value={id} disabled={running || !!scores.length} onChange={e => select(e.target.value)}>
      {candidates.map(p => <option key={p.id} value={p.id}>{p.name} · 力量 {p.stats.power}</option>)}
    </select></label>
    <h3>第 {scores.length + 1} / 5 球 · {pitch.label}　{scores.reduce((a, b) => a + b, 0)} 分</h3>
    <div className="derby-track">
      <i style={{ left: `${(pitch.target - 0.18) * 100}%` }} />
      <span ref={marker} key={scores.length} />
    </div>
    <button className="btn btn-gold" disabled={!id} onClick={play}>
      {!id ? '暂无可出场球员' : running ? '挥棒！' : '发球'}
    </button>
    <p aria-live="polite">{scores.map((n, i) => <b key={i}>{n === 20 ? '本垒打！' : ''}+{n}　</b>)}</p>
    <p>发球后，等白球进入彩带再挥棒。金心 20 分，绿色 14 分，外沿 6 分。满 {MVP_SCORE} 分当选 MVP。</p>
    <small>第 5 球后自动结算。中途离开本页将重开挑战。</small>
  </section>;
}

function Lab({ state, onChange }: GameProps) {
  const [id, select] = useState(state.roster.find(p => p.isProtagonist)?.id ?? state.roster[0].id);
  const [saved, setSaved] = useState('');
  const player = state.roster.find(p => p.id === id)!;
  const current = state.v4Gameplay.signatures[id];
  const [kind, setKind] = useState<SignatureMove['kind']>(current?.kind ?? 'batting');
  const [style, setStyle] = useState(current ? SIGNATURE_STYLES[kind].indexOf(current.styleTag) : 0);
  const [name, setName] = useState(current?.name ?? '');
  const input = { kind, name, styleTag: SIGNATURE_STYLES[kind][style] };
  const preview = makeSignature(id, { ...input, name: '预览' })!;
  return <section className="league-lab">
    <h3>绝技实验室 · 每人可装备一项</h3>
    <label>球员<select value={id} onChange={e => {
      const move = state.v4Gameplay.signatures[e.target.value];
      select(e.target.value);
      setKind(move?.kind ?? 'batting');
      setStyle(move ? SIGNATURE_STYLES[move.kind].indexOf(move.styleTag) : 0);
      setName(move?.name ?? '');
      setSaved('');
    }}>
      {state.roster.map(p => <option key={p.id} value={p.id}>{p.name} · Lv.{p.level} {p.isProtagonist ? '主角' : ''}</option>)}
    </select></label>
    <label>类别<select value={kind} onChange={e => setKind(e.target.value === 'pitch' ? 'pitch' : 'batting')}>
      <option value="batting">打击姿势</option><option value="pitch">魔球</option>
    </select></label>
    <label>风格<select value={style} onChange={e => setStyle(Number(e.target.value))}>
      {SIGNATURE_STYLES[kind].map((tag, index) => <option key={tag} value={index}>{tag}</option>)}
    </select></label>
    <label>命名<input maxLength={16} placeholder={kind === 'pitch' ? '申江落叶球' : '外滩烈焰斩'}
      value={name} onChange={e => setName(e.target.value)} /></label>
    <p>{kind === 'pitch' ? '投球' : '力量、打击'} +{preview.powerBonus}，满垒或第 7 局起分差 ≤ 2 时额外 +{preview.clutchBonus}。</p>
    <p>连续两次安打、连续制造两个出局或遇到上述危机时，进入极意。本人三次投打能力 +20%，每场一次。</p>
    <button className="btn btn-gold" disabled={!canCraftSignatureMove(player) || !name.trim()} onClick={() => {
      onChange(craftSignatureMove(state, id, input));
      setSaved(name.trim());
    }}>{!canCraftSignatureMove(player) ? '主角或 Lv.15 解锁' : current ? `替换「${current.name}」` : '装备招牌绝技'}</button>
    <p role="status">{saved && `已装备「${saved}」`}</p>
  </section>;
}

export function AllStarModal({ state, onChange, onClose, onArchive }: GameProps & {
  onClose: () => void; onArchive: () => void;
}) {
  const [tab, setTab] = useState(isAllStarWeekendReady(state) ? 1 : 0);
  return <div className="modal-backdrop">
    <div className="modal-panel league" role="dialog" aria-modal="true" aria-label="全国赛场">
      <div className="modal-header">
        <h2>全国赛场</h2>
        <button className="btn btn-sm btn-light" onClick={onClose}>关闭</button>
      </div>
      <nav>{['全国榜与合宿', '6 月全明星本垒打大赛', '招牌绝技'].map((title, i) =>
        <button key={title} aria-pressed={tab === i} onClick={() => setTab(i)}>{title}</button>)}
        <button onClick={onArchive}>荣誉头版 ({state.v4Gameplay.issues.length})</button>
      </nav>
      <div className="modal-body" key={tab}>
        {tab === 0 ? <Rankings state={state} onChange={onChange} /> :
          tab === 1 ? <Derby state={state} onChange={onChange} /> : <Lab state={state} onChange={onChange} />}
      </div>
    </div>
  </div>;
}
