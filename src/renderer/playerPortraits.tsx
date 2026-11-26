import { useLayoutEffect, useRef } from 'react';
import type { AppearanceConfig, Gender, Position } from '../engine/types';
import { playerArtworkUrl } from '../data/playerArtwork';
import { protagonistArtworkId } from '../engine/portraitAssignment';
import { paintPlayer } from './playerArt';

const managers = {
  xiaoxia: { name: '林小夏', color: '#ffdc86', upgrade: '夏日柠檬应援' },
  zhiqiu: { name: '苏知秋', color: '#b4e2df', upgrade: '战术眼镜' },
  yuzhi: { name: '白羽织', color: '#efc9dc', upgrade: '星光应援' },
};

export function ManagerPortrait({ managerId, level = 1, size = 140, className = '' }: {
  managerId: string; level?: number; size?: number; className?: string;
}) {
  const id = Object.hasOwn(managers, managerId) ? managerId as keyof typeof managers : 'xiaoxia';
  const { name, color, upgrade } = managers[id];
  const upgraded = level >= 3;
  return (
    <span className={className} style={{
      width: size, height: size, flex: '0 0 auto', position: 'relative', overflow: 'hidden',
      display: 'inline-block', borderRadius: Math.round(size * .11), background: color,
      boxShadow: 'inset 0 0 0 1px #31405455',
    }}>
      <img src={import.meta.env.BASE_URL + 'assets/manga/manager-' + id + (upgraded ? '-level3' : '') + '.webp'}
        alt={name} title={upgraded ? name + ' · ' + upgrade : name} draggable={false}
        style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }} />
    </span>
  );
}

export function PlayerAvatar({ appearance, position = 'P', portraitId, edition = 0, name, isSSR = false, size = 84 }: {
  appearance: AppearanceConfig; position?: Position; portraitId?: string; edition?: number;
  name?: string; isSSR?: boolean; size?: number;
}) {
  const artId = portraitId ?? protagonistArtworkId(appearance.hairStyle, position, isSSR);
  return <span className={'player-illustration' + (isSSR ? ' player-illustration-ace' : '')}
    style={{ width: size, height: size }}>
    <img src={playerArtworkUrl(artId)} data-artwork={artId} data-edition={edition} draggable={false}
      alt={name === '' ? '' : (name || '自定义球员') + (isSSR ? ' · 双刀流王牌立绘' : ' · 球员立绘')}
      width={size} height={size} />
  </span>;
}

export function CampusLook({ gender, appearance, isSSR = false, size = 68 }: {
  gender: Gender; appearance: AppearanceConfig; isSSR?: boolean; size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { hairStyle, hairColor, eyeStyle, accessory, uniformId } = appearance;
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const density = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const px = Math.round(size * density);
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(px / 100, px / 100);
    ctx.fillStyle = isSSR ? '#fae8b8' : '#daebdf';
    ctx.fillRect(0, 0, 100, 100);
    ctx.fillStyle = isSSR ? '#efd29a' : '#bedbd2';
    ctx.beginPath();
    ctx.moveTo(0, 73); ctx.lineTo(100, 45); ctx.lineTo(100, 100); ctx.lineTo(0, 100);
    ctx.fill();
    ctx.strokeStyle = '#fff7df';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(54, 50, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(44,60,73,.15)';
    for (let x = 3; x < 26; x += 4) {
      for (let y = 4; y < 24 - x * .55; y += 4) ctx.fillRect(x, y, .95, .95);
    }
    ctx.translate(4, 0);
    ctx.scale(.92, .92);
    paintPlayer(ctx, { hairStyle, hairColor, eyeStyle, accessory, uniformId }, gender, isSSR);
  }, [size, gender, isSSR, hairStyle, hairColor, eyeStyle, accessory, uniformId]);
  return <figure className="player-campus-look">
    <canvas ref={ref} role="img" aria-label="校园造型预览" style={{ width: size, height: size }} />
    <figcaption>校园造型</figcaption>
  </figure>;
}
