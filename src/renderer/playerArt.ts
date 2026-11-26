import { UNIFORMS } from '../data/traits';
import type { AppearanceConfig, Gender } from '../engine/types';

const ink = '#273248';
const skin = '#ffdfc0';
const skinShade = '#efaf91';
const coral = '#dc675a';
const cream = '#fff4df';
const paths = new Map<string, Path2D>();

function path(shape: string): Path2D {
  let p = paths.get(shape);
  if (!p) {
    p = new Path2D(shape);
    paths.set(shape, p);
  }
  return p;
}

// The same locks of hair and bangs are visible under the cap and in the player card.
const hairstyles = [
  { top: 'M24 39 Q19 13 43 10 Q70 5 76 27 L75 45 L66 36 L66 29 L57 37 L59 28 L45 38 L47 30 L34 37 L28 45Z', back: '' },
  { top: 'M23 42 L17 29 L23 30 L21 19 L32 22 L31 12 L39 16 L45 6 L50 12 L61 6 L61 13 L71 12 L70 18 L81 22 L75 27 L78 38 L70 43 L65 32 L61 37 L61 25 L50 34 L52 26 L39 35 L38 29 L28 38Z', back: '' },
  { top: 'M24 43 Q15 12 44 8 Q69 5 77 26 L76 43 L68 36 Q67 24 62 21 Q51 36 31 39 L35 33 L27 37Z', back: '' },
  { top: 'M21 43 Q11 34 20 26 Q14 18 27 17 Q25 8 39 10 Q45 2 54 9 Q68 4 72 15 Q85 16 79 27 Q86 32 76 42 L69 37 Q71 29 63 28 Q60 35 54 31 Q49 38 41 32 Q34 38 28 34 L26 42Z', back: '' },
  { top: 'M24 42 Q14 10 44 8 Q70 4 77 25 L75 45 L66 34 L67 27 L54 36 L55 29 L41 35 L44 26 L31 36 L27 44Z', back: 'M64 17 Q77 -2 87 9 Q94 18 87 32 Q83 42 92 43 Q75 51 74 31 Q73 21 64 26Z' },
  { top: 'M23 44 Q14 13 43 8 Q71 5 78 28 L74 50 L67 42 L65 27 L61 34 L42 34 L41 29 L37 35 L28 37 L27 47Z', back: 'M27 22 Q15 32 22 57 L17 61 Q26 67 37 59 L67 62 Q79 66 86 58 L81 57 L78 26Z' },
  { top: 'M24 43 Q18 16 38 9 Q66 0 76 22 L77 42 L69 37 L69 29 Q59 32 52 38 L54 31 L39 37 L45 28 L30 37 L27 45Z', back: 'M27 33 Q17 43 15 53 Q12 61 8 62 Q24 66 29 54 L37 41Z M73 31 Q81 40 85 50 Q87 57 94 59 Q78 65 73 53 L65 42Z' },
  { top: 'M22 45 Q12 10 42 7 Q68 6 78 26 L76 48 L67 37 L66 25 Q56 24 49 19 Q44 31 32 36 L28 48Z', back: 'M32 19 Q14 29 20 51 Q23 64 17 75 Q30 77 39 61 L69 64 Q78 70 83 70 Q78 60 80 45 Q86 24 68 19Z' },
];

function hairHighlight(hex: string): string {
  const color = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#273248';
  const shade = [1, 3, 5].map((offset) => Math.round(parseInt(color.slice(offset, offset + 2), 16) * .70 + 255 * .30));
  return 'rgb(' + shade.join(',') + ')';
}

// Coordinates are a character sheet of 100 × 108, with both soles on y=105.
// step -1 / 0 / 1 changes the feet and hands while keeping the ground anchor fixed.
export function paintPlayer(
  ctx: CanvasRenderingContext2D, appearance: AppearanceConfig, gender: Gender, ssr: boolean, step = 0
) {
  const uniform = UNIFORMS.find((u) => u.id === appearance.uniformId) ?? UNIFORMS[0];
  const classic = uniform.id === 'classic_stripe';
  const jersey = classic ? cream : uniform.primary;
  const under = classic ? '#344965' : uniform.secondary;
  const trim = classic ? coral : uniform.accent;
  const hair = appearance.hairColor || ink;
  const hairIndex = ((Math.trunc(appearance.hairStyle || 0) % hairstyles.length) + hairstyles.length) % hairstyles.length;
  const cut = hairstyles[hairIndex];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const shape = (d: string, color: string, outline: number = 1.9) => {
    const p = path(d);
    ctx.fillStyle = color;
    ctx.fill(p);
    if (outline) {
      ctx.lineWidth = outline;
      ctx.strokeStyle = ink;
      ctx.stroke(p);
    }
  };
  const line = (d: string, color = ink, width = 1.4) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(path(d));
  };
  const dot = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  // Navy stirrups, broken white shoe highlights and separated feet read at map scale.
  const leg = (x: number, stride: number) => {
    ctx.save();
    ctx.translate(x + stride * 2.4, stride < 0 ? -2 : 0);
    shape('M-5 85 L5 85 L4 99 L-3 100Z', under);
    line('M-4 94 L4 93', trim, 1.6);
    shape('M-3 98 Q3 96 6 99 L9 101 Q12 105 7 105 L-4 105 Q-8 104 -6 100Z', ink);
    line('M-3 103 L7 103', '#cbd9d5', 1.1);
    ctx.restore();
  };
  leg(42, -step);
  leg(57, step);
  ctx.translate(0, step === 0 ? 0 : -1.6);
  if (ssr) {
    shape('M23 82 L12 25 Q11 18 16 18 Q20 18 21 24 L29 80 L31 83 L25 86Z', '#c7915f');
    line('M15 23 L18 41', '#ffe1ab', 1.8);
  }
  if (cut.back) shape(cut.back, hair);

  shape('M34 80 Q49 76 65 80 L65 92 Q60 96 53 93 L50 88 L47 93 Q39 95 33 92Z', jersey);
  shape('M58 82 L64 82 L64 92 L59 93Z', '#bbc8c6', 0);
  line('M36 86 L35 91 M57 86 L58 89', under, 1);
  // Back arm and the leather fielding glove.
  ctx.save();
  ctx.translate(step * 1.5, -step * 1.3);
  shape('M65 63 L75 67 L74 77 Q70 82 66 76 L62 68Z', under);
  shape('M71 73 Q74 70 77 73 L78 70 Q83 67 82 75 Q88 72 86 79 Q88 85 81 88 Q73 89 69 83 L68 78Z', '#ad6949');
  line('M73 77 Q77 76 80 83 M78 74 L81 78 M74 85 L78 84', '#713f39', 1.3);
  ctx.restore();
  shape('M36 61 Q48 58 61 60 Q67 59 75 66 L70 74 L65 71 L66 82 Q51 87 34 82 L34 72 L29 75 L24 69Z', jersey);
  shape('M61 62 L68 64 L74 67 L70 73 L64 70 L65 81 L60 82 Q62 70 61 62Z', under, 0);
  if (classic) line('M38 66 L37 80 M43 68 L42 81 M56 67 L56 82', '#a8b6bc', .9);
  if (uniform.id === 'crimson_flame') line('M36 70 L48 75 L60 69', under, 2.4);
  if (uniform.id === 'emerald_ivy') line('M35 69 L40 65 M56 65 L63 70', under, 3);
  if (uniform.id === 'royal_gold') line('M36 69 L43 64 M54 65 L61 69 M35 80 L63 80', trim, 1);
  shape('M40 61 L48 63 L54 61 L48 69Z', under, 1);
  line('M48 69 L47 81', under, 1.5);
  dot(49, 73, .9, .9, ink);
  dot(49, 78, .9, .9, ink);
  shape('M34 81 Q49 84 65 81 L65 84 Q48 88 34 84Z', under, 1);
  shape('M47 82 L52 82 L52 85 L47 85Z', '#e9b65e', .8);
  // Stitched sleeve badge varies with the uniform.
  if (uniform.id === 'sakura_sky') {
    dot(56, 70, 2, 3, trim);
    dot(56, 70, 3, 1.5, trim);
  } else if (uniform.id === 'violet_star') {
    shape('M58 66 L59 69 L62 69 L60 71 L60 74 L57 72 L54 73 L55 70 L53 68 L56 68Z', trim, .6);
  } else {
    shape('M55 68 L60 68 L59 72 L56 73 L54 71Z', under, .5);
    line('M56 70 L58 70', trim, 1);
  }
  ctx.save();
  ctx.translate(-step * 1.5, step * 1.3);
  shape('M25 70 L32 73 L30 80 Q28 83 24 80 L23 76Z', under);
  shape('M24 77 Q27 76 30 79 L30 82 Q29 86 26 85 L22 83 Q20 80 24 77Z', skin);
  line('M25 82 L27 84', skinShade, .9);
  ctx.restore();
  shape('M42 54 L54 54 L54 61 Q49 67 43 61Z', skinShade, 1.2);

  // A low hair knot is only visible on this cut, leaving other silhouettes independent of gender.
  if (gender === 'female' && hairIndex === 0) {
    shape('M28 37 Q15 35 16 47 Q18 53 12 57 Q23 59 29 48Z', hair);
    line('M22 39 L26 42', trim, 2);
  }
  shape('M24 39 Q18 36 18 42 Q18 48 25 48 M72 38 Q80 34 80 41 Q80 47 73 48', skin);
  shape('M24 34 Q26 16 48 16 Q74 16 74 38 L73 46 Q71 55 58 59 Q43 65 31 56 Q22 50 24 34Z', skin, 2.15);
  shape('M70 34 L74 35 L73 46 Q71 55 58 59 Q48 62 40 60 Q60 59 67 48Z', skinShade, 0);
  dot(34, 49, 4.3, 1.9, '#efa99a');
  dot(66, 48.5, 3.7, 1.8, '#efa99a');
  const eyes = appearance.eyeStyle ?? 0;
  if (eyes === 2) {
    line('M34 45 Q39 38 44 44 M55 44 Q60 38 65 43', ink, 2.8);
  } else {
    for (const x of [39, 60]) {
      const height = eyes === 1 ? 4.5 : 5.7;
      dot(x, 43.3, 3.9, height, ink);
      dot(x, 45.2, 2.5, 2.4, '#74574a');
      if (eyes === 3) {
        ctx.save(); ctx.translate(x, 42);
        shape('M0 -3 L1 -1 L2.6 0 L1 1 L0 3 L-1 1 L-2.6 0 L-1 -1Z', '#fff7d6', 0);
        ctx.restore();
      } else dot(x - .9, 41.4, 1.5, 1.65, '#fff8ec');
    }
    line(eyes === 1 ? 'M34 36 L43 39 M55 39 L64 35' : 'M34 36 Q39 34 43 36 M56 35 Q60 33 64 35', hair, 1.8);
    if (gender === 'female') line('M34.8 41.3 L33 39.6 M63.4 40.4 L65.3 38.2', ink, 1.1);
  }
  line('M48 48 L50 47.8', skinShade, 1);
  if (eyes === 2) shape('M44 51 Q50 54 55 50 Q53 58 48 56 Q45 55 44 51Z', '#b65c58', 1.1);
  else line('M45 53 Q50 56 54 52', ink, 1.35);
  shape(cut.top, hair);
  line(hairIndex === 1 ? 'M32 24 L38 20 L37 23 M42 20 L46 15' : 'M29 24 Q33 16 44 15 M33 25 L37 22', hairHighlight(hair), 1.9);
  if (appearance.accessory === 2) {
    shape('M25 29 Q47 20 73 28 L74 33 Q50 27 26 35Z', coral, 1.1);
    shape('M73 29 Q84 23 85 27 L78 32 L87 35 L80 38 L71 33Z', coral, 1.2);
  }
  if (ssr || hairIndex === 0) {
    shape('M23 27 Q22 11 40 8 Q61 3 72 19 L72 24 Q47 20 23 31Z', ssr ? '#2c3a53' : under, 2);
    line('M33 20 Q36 12 44 11', '#adc3c8', 1.2);
    shape('M22 28 Q44 17 69 20 Q77 19 82 22 Q85 25 79 26 Q61 25 48 28 Q31 33 23 32Z', ssr ? coral : under, 1.7);
    shape('M50 15 L53 10 L57 16 L55 17 L53 14 L52 17Z', '#fff3d8', 0);
  }
  if (appearance.accessory === 1) {
    line('M30 41 L33 41 Q37 38 44 40 Q47 41 45 46 Q43 49 36 48 Q32 47 33 41 M46 42 Q50 40 54 42 M53 41 Q55 38 65 39 Q67 40 65 45 Q63 48 56 47 Q53 46 53 41 M66 40 L71 39', ink, 1.8);
  }
  if (appearance.accessory === 3) {
    shape('M29 50 L38 46 L40 50 L31 54Z', '#fff2ca', 1);
    line('M32 50.4 L33 51.5 M36 48.5 L36.9 49.6', '#ab795a', .9);
  }
  ctx.restore();
}

const sprites = new Map<string, HTMLCanvasElement>();

export function getWalkingSprite(appearance: AppearanceConfig, gender: Gender, ssr: boolean, step: number) {
  const key = [gender, ssr, appearance.hairStyle, appearance.hairColor, appearance.eyeStyle, appearance.accessory, appearance.uniformId, step].join('|');
  const found = sprites.get(key);
  if (found) return found;
  const canvas = document.createElement('canvas');
  canvas.width = 125;
  canvas.height = 135;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(1.25, 1.25);
    paintPlayer(ctx, appearance, gender, ssr, step);
  }
  if (sprites.size >= 120) sprites.delete(sprites.keys().next().value!);
  sprites.set(key, canvas);
  return canvas;
}
