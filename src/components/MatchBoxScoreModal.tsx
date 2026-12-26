import { useEffect, useRef, useState } from 'react';
import type { MatchState } from '../engine/types';
import './clutchDuel.css';

interface Props {
  match: MatchState;
  schoolName: string;
  onClose: () => void;
}

function Columns({ labels }: { labels: string[] }) {
  return <thead><tr>{labels.map(label => <th key={label}>{label}</th>)}</tr></thead>;
}

export function MatchBoxScoreModal({ match, schoolName, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [side, setSide] = useState<'battingGrid' | 'pitchingGrid' | 'strikeZoneGrid'>('battingGrid');
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const box = match.boxScore;
  const innings = Array.from({ length: Math.max(9, match.inning) }, (_, i) => String(i + 1));
  function teamRow(home: boolean) {
    const scores = home ? box.inningRunsPlayer : box.inningRunsRival;
    return <tr>
      <th>{home ? schoolName : match.rival.name}</th>
      {innings.map((n, i) => {
        const unplayed = Number(n) === match.inning && home && match.isTop;
        return <td key={n}>{Number(n) > match.inning ? '–' : unplayed ? match.finished ? '×' : '–' : scores[i] ?? 0}</td>;
      })}
      <td><strong>{home ? match.playerScore : match.rivalScore}</strong></td>
      <td>{home ? box.playerHits : box.rivalHits}</td>
      <td>{home ? box.playerErrors : box.rivalErrors}</td>
    </tr>;
  }
  return <dialog className="ba-panel ba-box" ref={dialog} aria-label="技术统计" onCancel={onClose}>
    <header><h2>技术统计 <small>{match.finished ? '终场' : '比赛暂停'} · 第 {match.inning} 局</small></h2>
      <button className="btn btn-light" onClick={onClose}>{match.finished ? '返回赛果' : '返回比赛'}</button>
    </header>
    <div className="ba-box-body">
      <div className="ba-scroll"><table>
        <Columns labels={['球队', ...innings, 'R', 'H', 'E']} />
        <tbody>{teamRow(false)}{teamRow(true)}</tbody>
      </table></div>
      <div className="ba-breakdown">
        <section>
          <h3>我方打线</h3>
          <div className="ba-scroll"><table>
            <Columns labels={['打者', 'AB', 'H', '2B', '3B', 'HR', 'RBI', 'BB', 'SO', 'SB', 'AVG']} />
            <tbody>{Object.entries(box.batters).map(([id, b]) =>
              <tr key={id}><th>{b.name}</th><td>{b.ab}</td><td>{b.hits}</td><td>{b.doubles}</td>
                <td>{b.triples}</td><td>{b.hr}</td><td>{b.rbi}</td><td>{b.bb}</td><td>{b.strikeouts}</td>
                <td>{b.sb}</td><td>{b.ab ? (b.hits / b.ab).toFixed(3).replace(/^0/, '') : '–'}</td></tr>)}</tbody>
          </table></div>
          <h3>我方投手</h3>
          <div className="ba-scroll"><table>
            <Columns labels={['投手', 'IP', 'PC', 'H', 'ER', 'BB', 'K', 'ERA']} />
            <tbody>{Object.entries(box.pitchers).map(([id, p]) =>
              <tr key={id}><th>{p.name}</th><td>{Math.floor(p.outs / 3)}.{p.outs % 3}</td>
                <td>{p.pitches}</td><td>{p.hits}</td><td>{p.er}</td><td>{p.bb}</td><td>{p.strikeouts}</td>
                <td>{p.outs ? (27 * p.er / p.outs).toFixed(2) : '–'}</td></tr>)}</tbody>
          </table></div>
        </section>
        <section>
          <h3>好球带热区</h3>
          <div className="ba-pitches">
            {([['battingGrid', '打击'], ['pitchingGrid', '投球'], ['strikeZoneGrid', '合计']] as const)
              .map(([key, label]) => <button key={key} aria-pressed={side === key} onClick={() => setSide(key)}>{label}</button>)}
          </div>
          <div className="ba-heat">
            {box[side].map((cell, i) => {
              const rate = cell.total ? cell.hits / cell.total : 0;
              return <div key={i} style={{ background: cell.total ? `hsl(${210 - rate * 205}, 62%, 33%)` : undefined }}>
                <strong>{cell.total ? cell.hits + ' / ' + cell.total : '–'}</strong>
                <small>{cell.outs} 出局 · {cell.strikeouts} K</small>
              </div>;
            })}
          </div>
          <p>安打 / 打席 · 蓝低红高，灰色无记录</p>
          <p>自动落点与用球数为模拟值。每打席记一格，敬远不计球数，双杀按一次出局打席统计。</p>
        </section>
      </div>
    </div>
  </dialog>;
}
