import { useEffect, useRef, useState } from 'react';
import { EXPEDITIONS, LEADER_PERKS, ROUTE, type ExpeditionArea } from '../data/expeditions';
import { HEROINE_IDS, HEROINES } from '../data/heroinesV4';
import {
  advanceExpedition, canExplore, equipmentName, expeditionBlock, expeditionPercent, expeditionStats,
  expeditionUnlocked, explorationGain, recommendExpeditionTeam, startExpedition,
  type ExpeditionAction, type ExpeditionLoot, type ExpeditionResult,
} from '../engine/expeditionEngine';
import { audioEngine } from '../engine/audioEngine';
import type { GameState, HeroineId } from '../engine/types';
import { CampusLook } from '../renderer/playerPortraits';
import { Portrait } from './GalgameStage';
import './expedition.css';

interface Props {
  state: GameState;
  onUpdateState: () => void;
  onNotify: (msg: string) => void;
}

function Bag({ bag, area }: { bag: ExpeditionLoot; area: ExpeditionArea }) {
  const entries = [
    ['资金 ¥', bag.coins], ['声望 +', bag.reputation], ['锻造石 +', bag.stones],
    ['打击 +', bag.training.batting], ['投球 +', bag.training.pitching],
    ['体能 +', bag.training.stamina], ['战术 +', bag.training.tactics],
    ['队员经验 +', bag.exp], ['全队经验 +', bag.teamExp], ['赞助满意度 +', bag.sponsor],
    ['全员成长点 +', bag.growth], [area.tier === 6 ? '全队力量、巧打、守备、控球、体能 +' : '队员巧打、守备 +', bag.statGain],
  ] as const;
  return <div className="exp-bag">
    {entries.filter(([, value]) => value > 0).map(([label, value]) => <span key={label}>{label}{value}</span>)}
    {bag.gear.map((id, i) => <span className="exp-gear" key={i}>🎁 {equipmentName(id)}</span>)}
  </div>;
}

export function ExpeditionPanel({ state, onUpdateState, onNotify }: Props) {
  const run = state.expedition;
  const [area, setArea] = useState<ExpeditionArea>(() => EXPEDITIONS.find(a => a.id === run?.areaId) ?? EXPEDITIONS[0]);
  const [ids, setIds] = useState(() => run?.ids ?? recommendExpeditionTeam(state));
  const [leader, setLeader] = useState<HeroineId>(run?.leader ?? 'xiaoxia');
  const [speed, setSpeed] = useState(1);
  const [result, setResult] = useState<ExpeditionResult>();
  const panel = useRef<HTMLElement>(null);
  const stats = run?.stats ?? expeditionStats(state, ids);
  const blocked = expeditionBlock(state, area, ids, leader);

  function advance(action: ExpeditionAction) {
    const ended = advanceExpedition(state, action);
    if (ended) {
      audioEngine.playSfx(ended.ending === 'complete' ? 'levelup' : 'click');
      setResult(ended);
    }
    onUpdateState();
  }

  useEffect(() => {
    if (!run || run.decision) return;
    const step = run.step;
    const timer = window.setTimeout(() => {
      if (run === state.expedition && run.step === step) advance('step');
    }, 1750 / speed);
    return () => window.clearTimeout(timer);
  }, [run, run?.step, run?.decision, speed, state]);

  useEffect(() => {
    if (run || result) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [run, result]);

  if (result) return <section className="exp-panel exp-summary" ref={panel}>
    <h3>{area.icon} {area.name} · {result.ending === 'exhausted' ? '体力耗尽' : result.ending === 'safe' ? '安全撤离' : '行程 100% · 大成功！'}</h3>
    <b>探索度 {result.progress}%（+{result.gain}%） · 已带回 {result.share * 100}% 战利品
      {result.share < 1 && ' · 探险队疲劳 +18'}</b>
    {result.first && <strong>🏆 首次制霸！已获 {equipmentName(area.treasure)} ×1 · {area.bonus}</strong>}
    {result.report && <strong>《申江青春体坛》探险特刊已收录至剪报目录。</strong>}
    <Bag bag={result.bag} area={area} />
    <button className="btn btn-green" onClick={() => {
      setResult(undefined);
      setIds(recommendExpeditionTeam(state));
    }}>返回秘境地图</button>
    <details><summary>探险日志</summary>{result.logs.map((log, i) => <div key={i}>{log}</div>)}</details>
  </section>;

  if (run) {
    const percent = expeditionPercent(run);
    const members = state.roster.filter(p => run.ids.includes(p.id));
    return <section className="exp-panel exp-active" ref={panel}>
      <div className={'exp-stage exp-zone-' + area.tier}>
        <b>{area.icon} {area.name} · 行程 {percent}%</b>
        <div className="exp-route"><span className="visited">0%</span>{ROUTE.map(n => <span key={n.percent}
          className={n.percent <= percent ? 'visited' : ''}>{n.percent}%</span>)}</div>
        <div className="exp-scenery" aria-hidden>{area.landscape}　{area.landscape}　{area.landscape}</div>
        <div className={'exp-team' + (run.decision ? '' : ' moving')}
          style={{ left: percent + '%', transform: 'translateX(-' + percent + '%)' }}>
          {members.map((player, i) => <span key={player.id} title={player.name} style={{ animationDelay: -i * .11 + 's' }}>
            <CampusLook appearance={player.appearance} gender={player.gender} isSSR={player.rarity === 'SSR'} size={36}/>
          </span>)}
          <span className="exp-portrait"><Portrait id={leader} emotion="happy"/></span>
        </div>
      </div>
      <div className="exp-tools">
        <b>体力 {run.hp}/{stats.maxHp}</b><progress max={stats.maxHp} value={run.hp} />
        <span>本次探索 +{Math.min(100 - (state.expeditionProgress?.[area.id] ?? 0), explorationGain(run))}%</span>
      </div>
      <b aria-live="polite">{run.logs.at(-1)}</b>
      {run.decision ? <>
        <div>{percent === 50 ? '营地休整完毕' : '终极密室近在眼前'}。体力耗尽时，队员疲劳 +18，仅带回 {leader === 'xiaoxia' ? '75%' : '50%'} 战利品。安全撤离可带回全部收获。</div>
        <div className="exp-tools">
          <button className="btn btn-gold" onClick={() => advance('continue')}>🔥 继续深入</button>
          <button className="btn btn-green" onClick={() => advance('return')}>🏕️ 见好就收·安全撤离</button>
        </div>
      </> : <div className="exp-tools">
        {[1, 2].map(value => <button key={value} className="btn btn-sm btn-light"
          aria-pressed={speed === value} onClick={() => setSpeed(value)}>{value}×</button>)}
        <button className="btn btn-sm btn-primary" onClick={() => advance('skip')}>
          {percent >= 80 ? '快进到终点' : '快进到下一抉择'}
        </button>
      </div>}
      <Bag bag={run.bag} area={area}/>
      <small>返校时统一入库。关闭面板可暂停，重新打开「野外探险」即可接续。</small>
    </section>;
  }

  return <section className="exp-panel" ref={panel}>
    <div className="exp-map">
      {EXPEDITIONS.map(a => {
        const locked = !expeditionUnlocked(state, a);
        const progress = state.expeditionProgress?.[a.id] ?? 0;
        return <button key={a.id} disabled={locked} aria-pressed={area === a} onClick={() => setArea(a)}>
          <b>{a.icon} {a.name}</b>
          <span>★{a.tier === 6 ? '5+' : a.tier}　¥{a.cost}　{progress === 100 ? '🏆' : ''}{progress}%</span>
          <progress value={progress} max={100} />
          {locked && <small>🔒 {a.tier === 6 && '高三或'}声望 ≥ {a.reputation}</small>}
        </button>;
      })}
    </div>
    <div className="exp-rewards">{area.loot} · 首次制霸赠 {equipmentName(area.treasure)} ×1、{area.bonus}</div>
    <div className="exp-tools">
      <label>随行领队　<select value={leader} onChange={e => setLeader(e.target.value as HeroineId)}>
        {HEROINE_IDS.map(id => <option key={id} value={id} disabled={!state.romance[id].bondLevel}>
          {HEROINES[id].name}{!state.romance[id].bondLevel && ' · 约会或送礼解锁'}
        </option>)}
      </select></label>
      <span>{LEADER_PERKS[leader]}</span>
    </div>
    <div className="exp-tools">
      <b>探险队 {ids.length}/5 · 至少 3 人</b>
      <button className="btn btn-sm btn-light" onClick={() => setIds(recommendExpeditionTeam(state))}>一键推荐最强探险队</button>
    </div>
    <div className="exp-roster">
      {state.roster.map(p => {
        const checked = ids.includes(p.id);
        return <button key={p.id} aria-pressed={checked} disabled={!canExplore(p) || (!checked && ids.length >= 5)}
          onClick={() => setIds(checked ? ids.filter(id => id !== p.id) : [...ids, p.id])}>
          <span>{checked && '✓ '}{p.name}</span>
          <small>{p.suspendedMonths > 0 ? '禁赛中' : '疲劳 ' + p.fatigue}</small>
        </button>;
      })}
    </div>
    <div className="exp-tools">
      <b>体力 {stats.maxHp}　发现力 {stats.discovery}　突破力 {stats.breakthrough}</b>
      <button className="btn btn-green" disabled={!!blocked} onClick={() => {
        if (!startExpedition(state, area.id, ids, leader)) return onNotify('无法出发，请重新检查编队与活动次数。');
        audioEngine.playSfx('click');
        onUpdateState();
      }}>{blocked || '出发探险 · ¥' + area.cost + ' / 1 次活动'}</button>
    </div>
    <small>疲劳 ≥ 75 或禁赛的球员不能出发。发现力越高越容易找到珍宝，突破力越高越省体力。</small>
  </section>;
}
