import { useEffect } from 'react';
import { audioEngine } from '../engine/audioEngine';
import { AWARDS, AWARD_IDS, evaluateAnnualAwards, isGrandSlam, isHomeAward } from '../engine/awardsEngine';
import { RIVAL_CHARACTER_MAP } from '../data/storyline';
import type { GameState, Player } from '../engine/types';
import { PlayerAvatar } from '../renderer/animeArt';
import './honors.css';

export function AwardBadges({ player }: { player: Player }) {
  if (!player.awards?.length) return null;
  return <div className="honor-badges" aria-label="生涯奖章">
    {isGrandSlam(player) && <strong>传奇满贯状元</strong>}
    {AWARD_IDS.map(id => {
      const count = player.awards!.filter(a => a.id === id).length;
      return count ? <span key={id}>{AWARDS[id].label} ×{count}</span> : null;
    })}
  </div>;
}

const speeches = {
  r01_amagi: '看清今天这座奖杯。下一次，试着从我的直球下把它抢走！',
  r02_shiratori: '我最满意的，还是决胜时贴着外角的那一球。',
  r03_kurosawa: '这一棒，送给从第一场就为我加油的你们！',
  r04_mikage: '战术本上还空着一页。下一个对手会怎么出招呢？',
};

export function AnnualAwardsModal({ state, onClaim, canDefer, onDefer }: {
  state: GameState;
  onClaim: () => void;
  canDefer: boolean;
  onDefer: (openCup: boolean) => void;
}) {
  useEffect(() => {
    void audioEngine.playVoice('award_ceremony');
    return () => audioEngine.stopVoice();
  }, []);
  const records = evaluateAnnualAwards(state);
  const won = records.filter(isHomeAward);
  return <div className="modal-backdrop honors-backdrop">
    <section className="modal-panel honors-panel honors-ceremony" role="dialog" aria-modal="true" aria-label="全国年度大赏">
      <header>
        <h2>全国年度大赏</h2>
        <b>第 {state.year} 届 · 八月颁奖典礼</b>
      </header>
      <div className="modal-body">
        {state.year === 3 && <p>
          {state.u18WorldCupWon ? '🏆 U18 世界冠军' : <>
            U18 世界大赛尚未夺冠，领奖后将毕业，可能错过隐藏合照。
            <button className="btn btn-sm" onClick={() => onDefer(true)}>前往 U18 世界大赛</button>
          </>}
        </p>}
        {records.map((a, i) => {
          const rival = a.rivalId && RIVAL_CHARACTER_MAP[a.rivalId];
          const player = state.roster.find(p => p.id === a.playerId);
          return <article key={a.id} className="honors-winner" style={{ animationDelay: i * 180 + 'ms' }}>
            <div className="honors-award">{AWARDS[a.id].label}</div>
            {rival ? <img width={52} height={52} src={rival.portraitUrl} alt={a.name} /> :
              player ? <PlayerAvatar appearance={player.appearance} position={player.position}
                portraitId={player.portraitId} name={player.name} isSSR={player.rarity === 'SSR'} size={52} /> : <span />}
            <div>
              <strong>{a.name}</strong> {a.score > 0 && <b>· {a.score} 分</b>}
              <small>{a.data}</small>
            </div>
            <div>{rival ? <>
              <strong className="honors-rival">⚔️ 一生之敌 · 不可挖角</strong>
              <small>「{speeches[rival.id]}」</small>
            </> : isHomeAward(a) && <span>{AWARDS[a.id].perk}</span>}</div>
          </article>;
        })}
      </div>
      <footer>
        <b>本校 {won.length} 项 · 奖金 ¥{won.reduce((n, a) => n + AWARDS[a.id].cash, 0)} · 声望 +{won.reduce((n, a) => n + AWARDS[a.id].reputation, 0)}</b>
        {canDefer && <button className="btn" onClick={() => onDefer(false)}>暂缓领奖 · 返回备战大赛</button>}
        <button className="btn" onClick={onClaim}>{state.year === 3 ? '领奖并参加毕业典礼' : '领奖并迈入新学年'}</button>
      </footer>
    </section>
  </div>;
}
