import { useState, type CSSProperties, type ReactNode } from 'react';
import { EXPRESSIONS, HEROINES, HEROINE_IDS } from '../data/heroinesV4';
import { cgPath } from '../data/romanceGallery';
import { legacyManager } from '../engine/romanceEngine';
import type { HeroineExpression, HeroineId } from '../engine/types';
import './romance.css';

export const emotionNames = { normal: '平静', happy: '欢笑', blush: '脸红', surprised: '惊讶', tearful: '含泪' };

interface ArtProps { sources: string[]; alt: string; fallback?: ReactNode }
function ArtChain({ sources, alt, fallback }: ArtProps) {
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const source = sources[index];
  return <>
    {!ready && (fallback ?? <span className="vn-blank" role="img" aria-label={alt}>✦ {alt}</span>)}
    {source && <img key={source} src={source} alt={alt} draggable={false}
      style={{ visibility: ready ? 'visible' : 'hidden' }}
      onLoad={() => setReady(true)} onError={() => { setReady(false); setIndex(i => i + 1); }} />}
  </>;
}

export function SafeArt(props: ArtProps) {
  const sources = [...new Set(props.sources)];
  return <span className="vn-art"><ArtChain {...props} key={sources.join('|')} sources={sources} /></span>;
}

function Silhouette({ id, emotion }: { id: HeroineId; emotion: HeroineExpression }) {
  const longHair = id === 'lu_zhaoning';
  return <svg viewBox="0 0 300 450" role="img" aria-label={HEROINES[id].name + emotionNames[emotion]}>
    <g fill={longHair ? '#232543' : '#603b41'} stroke="#fff8" strokeWidth="3">
      <path d={longHair ? 'M36 408 Q69 325 57 138 Q57 36 150 36 Q248 36 246 142 L278 408Z' :
        'M54 205 Q30 32 150 36 Q273 36 246 205 Q226 244 150 232 Q65 235 54 205Z'} />
      <path fill="#ffdfcb" d="M77 142 Q80 209 132 225 L130 266 H170 L168 225 Q223 210 225 126 Q156 124 127 90 Q113 130 77 142Z" />
      <path fill={longHair ? '#283556' : '#fff4de'} d="M16 450 L39 300 Q47 265 127 246 L150 284 L174 246 Q250 264 261 300 L284 450Z" />
      <path fill={HEROINES[id].color} d="M92 252 L144 286 L110 302 L150 368 L191 302 L158 286 L208 252 L187 246 L150 280 L113 246Z M193 81 l43 -17 3 17 -39 13Z" />
    </g>
    {emotion === 'happy' ? <path stroke="#593846" strokeWidth="6" fill="none" d="M97 161 q14 -18 27 0 M176 161 q14 -18 27 0"/> :
      [112,188].map(x => <ellipse key={x} cx={x} cy="155" rx="7" ry={emotion === 'surprised' ? 15 : 10} fill="#593846"/>)}
    {emotion === 'surprised' ? <circle cx="150" cy="191" r="8" fill="#a34957"/> :
      <path d={emotion === 'tearful' ? 'M137 198 Q150 187 163 198' : 'M137 191 Q150 204 163 191'} fill="none" stroke="#a34957" strokeWidth="3"/>}
    {[101,199].map(x => <ellipse key={x} cx={x} cy="178" rx={emotion === 'tearful' ? 4 : 15} ry="7"
      fill={emotion === 'tearful' ? '#80ceff' : emotion === 'blush' ? '#ff8585' : '#ffbbae'}/>)}
    {!longHair && <g fill="#38415a"><rect x="105" y="344" width="90" height="55" rx="9"/><circle cx="150" cy="371" r="22" stroke="#cbd5e1" strokeWidth="6"/></g>}
  </svg>;
}

export function Portrait({ id, emotion, special }: { id: HeroineId; emotion: HeroineExpression; special?: boolean }) {
  const root = `./assets/manga/heroines/${id}/`;
  const old = legacyManager[id];
  return <SafeArt alt={HEROINES[id].name + ' · ' + emotionNames[emotion]}
    sources={[`${root}${emotion}.webp`, root + 'normal.webp',
      ...(old ? [`./assets/manga/manager-${old}${special ? '-level3' : ''}.webp`, `./assets/manga/manager-${old}.webp`] : [])]}
    fallback={<Silhouette id={id} emotion={emotion}/>} />;
}

type Weather = 'petals' | 'leaves' | 'rain' | 'fireflies' | 'fireworks';
interface StageProps {
  id: HeroineId; emotion: HeroineExpression; bg: string; weather: Weather;
  speaking?: boolean; reduced?: boolean; special?: boolean; cg?: boolean;
}

export function GalgameStage({ id, emotion, bg, weather, speaking = true, reduced, special, cg }: StageProps) {
  const profile = HEROINES[id];
  const duration = [2.8, 3.4, 3.2, 3, 3.3][HEROINE_IDS.indexOf(id)];
  return <div className={`vn-stage ${reduced ? 'vn-still' : ''}`}
    style={{ '--accent': profile.color, '--breath': duration + 's' } as CSSProperties}
    onPointerMove={e => {
      if (reduced) return;
      const rect = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--drift', (e.clientX - rect.left) / rect.width * 16 - 8 + 'px');
    }}>
    <div className="vn-back"><SafeArt alt={cg ? profile.name + ' · 纪念画面' : '申城暮色'}
      sources={[cgPath(bg), './assets/manga/ballpark-sunset.webp']} /></div>
    {!reduced && <div aria-hidden className={`vn-air ${weather}`}>{Array.from({ length: 22 }, (_, i) =>
      <i key={i} style={{ left: (i * 37 % 100) + '%', top: (i * 17 % 90) + '%', animationDelay: -i * .67 + 's' }} />)}</div>}
    {!cg && <div className={`vn-actor ${speaking ? 'speaking' : ''}`}>
      <div className="vn-breathe"><div className={`vn-pose pose-${emotion}`}>
        {EXPRESSIONS.map(expr => <div key={id + expr} className="vn-layer" aria-hidden={emotion !== expr}
          style={{ opacity: expr === emotion ? 1 : 0 }}><Portrait id={id} emotion={expr} special={special}/></div>)}
        {emotion === 'blush' && <b className="vn-heart">♥</b>}
        {special && <small className="vn-ribbon">✦ {profile.outfit}</small>}
      </div></div>
    </div>}
  </div>;
}
