import type { MatchState } from '../engine/types';

type Brush = string | CanvasGradient;
type Ctx = CanvasRenderingContext2D;
type Role = 'pitcher' | 'batter' | 'runner' | 'fielder' | 'catcher';

const INK = '#273248';
const CREAM = '#fff4df';
const CORAL = '#dc675a';
const FIELD_W = 800;
const FIELD_H = 540;
const TAU = Math.PI * 2;
const BASES = [[552, 338], [400, 224], [248, 338]] as const;
const FIELDERS = [
  [214, 222], [400, 180], [586, 222], // left, centre and right field
  [304, 282], [487, 272], [227, 319], [569, 323], // shortstop, second, third, first
] as const;
const parks = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

function shape(c: Ctx, d: string, fill?: Brush, stroke?: string, width = 1) {
  const path = new Path2D(d);
  if (fill) { c.fillStyle = fill; c.fill(path); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path); }
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke?: string, width = 1) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

function paintSkyline(c: Ctx) {
  const sky = c.createLinearGradient(0, 0, 0, 140);
  sky.addColorStop(0, '#7bbbd7');
  sky.addColorStop(1, '#f1e5c8');
  c.fillStyle = sky;
  c.fillRect(0, 0, 800, 220);
  shape(c, 'M18 49 Q43 41 62 44 Q64 33 79 36 Q90 19 110 30 Q124 30 130 41 Q146 40 161 50 Q91 47 18 54 Z M493 36 Q511 25 532 26 Q543 10 561 17 Q572 9 587 17 Q598 24 599 27 Q616 22 641 35 Z M664 69 Q679 60 693 62 Q707 45 724 54 Q737 53 751 65 L773 70 Z', '#fff4d9');
  shape(c, 'M0 104 L39 91 68 96 124 70 156 83 213 61 258 79 289 74 337 91 391 65 428 80 500 53 539 76 564 68 619 86 679 61 719 76 751 71 800 91 V152 H0 Z', '#89afad');
  shape(c, 'M0 118 L59 97 91 104 135 91 177 104 226 82 261 96 310 85 346 97 394 88 437 103 486 84 533 93 564 81 619 98 652 85 699 100 760 79 800 94 V158 H0 Z', '#65968c');

  // Low school buildings peek through the trees behind the bleachers.
  const schoolWing = (x: number, y: number, columns: number) => {
    const width = columns * 9 + 6;
    c.fillStyle = '#dbcdac'; c.fillRect(x, y, width, 30);
    c.fillStyle = '#637e85'; c.fillRect(x - 2, y - 2, width + 4, 3);
    c.fillStyle = '#72939a';
    for (let i = 0; i < columns; i++) {
      c.fillRect(x + 4 + i * 9, y + 5, 5, 5);
      c.fillRect(x + 4 + i * 9, y + 15, 5, 5);
    }
  };
  schoolWing(131, 78, 8);
  schoolWing(204, 69, 5);
  schoolWing(617, 84, 8);

  for (let i = 0; i < 64; i++) {
    const x = i * 13 - 12;
    const y = 114 + 9 * Math.cos(i * 0.6) + 6 * Math.sin(i * 1.7);
    oval(c, x, y, 15, 14, '#50867a');
    oval(c, x - 4, y - 5, 10, 10, i % 3 ? '#73a38a' : '#91af87');
  }
}

function paintLights(c: Ctx, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  shape(c, 'M-5 89 L-2 8 H2 L7 89 M-4 81 L5 67 -3 55 4 43 -2 32 3 23', undefined, '#426073', 1.6);
  shape(c, 'M-17 0 L14 -4 17 6 -14 11 Z', '#426073', '#426073', 2);
  for (let i = 0; i < 5; i++) {
    oval(c, -11 + i * 5.4, 4 - i * .65, 1.7, 2.7, '#f9e7b3');
  }
  c.restore();
}

function fenceY(x: number) {
  return 137 + 70 * ((x - 400) / 400) ** 2;
}

function paintGrandstand(c: Ctx) {
  paintLights(c, 89, 39, 1.14);
  paintLights(c, 711, 39, 1.14);
  // The curved terraces follow the outfield boundary; their aisles converge on home plate.
  for (let tier = 0; tier < 4; tier++) {
    const surface = ['#d5cead', '#627d80', '#aec2b1', '#507b79'][tier];
    const lip = fenceY(0) - 36 + 9 * tier;
    shape(c, `M0 ${lip} Q400 ${lip-140} 800 ${lip} v10 Q400 ${lip-130} 0 ${lip+10} Z`, surface, '#617b78', .9);
  }
  const shirts = ['#f3ddba', '#a6c7bf', '#de8c78', '#688d9c', '#edd698'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 94; i++) {
      if (i % 14 < 2) continue;
      const x = 9 * i - 15 + row;
      const y = fenceY(x) - 35 + row * 8 + Math.sin(i * 3 + row) * 1.7;
      oval(c, x, y + 1.8, 2.6, 2.2, shirts[(i * 7 + row) % shirts.length]);
      oval(c, x, y - .4, 1.4, 1.6, i % 4 ? '#766f64' : '#efe1bd');
    }
  }
  for (const [i, x] of [55, 155, 255, 355, 455, 555, 655, 755].entries()) {
    const y = fenceY(x) - 39;
    shape(c, `M${x} ${y+1} v-18`, undefined, '#4b6872', 1.3);
    shape(c, `M${x+1} ${y-17} q7 -3 16 0 l-5 3 5 2 q-7 -2 -16 1 Z`, i % 2 ? '#ecb77a' : CORAL);
  }
  shape(c, 'M0 194 Q400 54 800 194 V208 Q400 68 0 208 Z', '#32655f', '#365a59', 1.4);
  for (let x = 18; x < 800; x += 30) {
    const y = fenceY(x);
    shape(c, `M${x} ${y-12} v12`, undefined, '#427871', 1.6);
  }
  shape(c, 'M0 194 Q400 54 800 194', undefined, '#e6d395', 3);
}

function paintPark(c: Ctx) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  paintSkyline(c);
  // Lawn bands, chalk and clay all share projected base positions.
  const grass = c.createLinearGradient(0, 130, 0, 540);
  grass.addColorStop(0, '#87b286');
  grass.addColorStop(1, '#669c74');
  shape(c, 'M0 205 Q400 65 800 205 V540 H0 Z', grass);
  c.save();
  c.clip(new Path2D('M0 205 Q400 65 800 205 V540 H0 Z'));
  for (let i = -2; i < 12; i++) {
    if (i % 2 === 0) {
      shape(c, `M${i*94} 130 H${i*94+94} L${i*145-90} 540 H${i*145-235} Z`, '#ffffff12');
    }
  }
  for (let i = 0; i < 180; i++) {
    const x = ((i * 229) % 803), y = 145 + (i * 223) % 410;
    shape(c, `M${x} ${y} l3 -.7 m1 0 l2 .1`, undefined, '#d6dfb73d', 1);
  }
  c.restore();
  paintGrandstand(c);
  for (const x of [51, 749]) {
    const y = fenceY(x);
    shape(c, `M${x} ${y} v-42`, undefined, '#7e754e', 4);
    shape(c, `M${x-1} ${y} v-42`, undefined, '#ffe1a2', 2.2);
  }

  shape(c, 'M400 479 Q386 478 372 465 L215 343 Q201 332 211 319 Q271 224 390 201 Q400 199 410 201 Q529 224 589 319 Q599 332 585 343 L428 465 Q414 478 400 479 Z', '#ad7964');
  shape(c, 'M400 474 Q385 474 372 461 L219 341 Q207 332 216 321 Q277 227 391 205 Q400 203 409 205 Q523 227 584 321 Q593 332 581 341 L428 461 Q415 474 400 474 Z', '#d5a07b');
  shape(c, 'M400 426 L277 338 400 250 523 338 Z', '#7da981', '#a98564', 1.8);
  shape(c, 'M400 426 L277 338 294 326 416 414 Z M327 302 L347 287 468 377 447 392 Z M383 262 L400 250 523 338 504 352 Z', '#89b288');
  oval(c, 400, 339, 24, 13, '#bf886b');
  oval(c, 396, 337, 18, 9, '#ce9674');
  shape(c, 'M394 339 L406 339', undefined, '#fff3d9', 2.5);

  // Foul lines run exactly through first and third base.
  shape(c, 'M51 190.25 L400 452 749 190.25', undefined, '#fff1d3', 2.4);
  shape(c, 'M248 338 L400 224 552 338', undefined, '#f4ddba', 1.55);
  shape(c, 'M377 439 l9 7 -14 11 -10 -7 Z M423 439 l-9 7 14 11 10 -7 Z', undefined, '#f4dfc3', 1.4);
  shape(c, 'M395 449 H405 L406 452 400 456 394 452 Z', '#fff5dc', '#927758', 1.1);
}

function drawPark(ctx: Ctx, width: number, height: number) {
  let park = parks.get(ctx.canvas);
  if (!park || park.width !== ctx.canvas.width || park.height !== ctx.canvas.height) {
    park = document.createElement('canvas');
    park.width = ctx.canvas.width;
    park.height = ctx.canvas.height;
    const scene = park.getContext('2d');
    if (!scene) return;
    scene.scale(park.width / FIELD_W, park.height / FIELD_H);
    paintPark(scene);
    parks.set(ctx.canvas, park);
  }
  ctx.drawImage(park, 0, 0, width, height);
}

function drawChibi(c: Ctx, x: number, y: number, size: number, role: Role, team: string, shirt: string, motion: number, flip = false) {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -size : size, size);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  oval(c, 1, 0, 10, 2.7, '#243b4438');
  const crouch = role === 'catcher' ? 6 : 0;
  const throwPhase = role === 'pitcher' ? motion : 0;
  const swing = role === 'batter' ? motion : 0;
  const runner = role === 'runner';
  // Shoes and bent legs retain a separate outline at the small outfield scale.
  shape(c, 'M-6 -12 Q-8 -7 -8 -4 L-11 -2 Q-12 0 -9 0 H-5 L-2 -8 3 -8 4 -2 6 0 H11 Q13 -1 10 -3 L8 -4 7 -12 Z', CREAM, INK, 1.75);
  shape(c, 'M-8 -5 L-5 -4 -5 -1 -10 -1 Z M5 -4 L9 -5 10 -2 6 -1 Z', team, INK, .85);
  c.translate(runner ? 1 : 0, crouch + Math.sin(motion * Math.PI) * -1.15);
  if (runner) c.rotate(.09);
  if (role === 'batter') {
    c.save();
    c.translate(-6, -15);
    c.rotate(swing * 1.95);
    shape(c, 'M-.8 0 L-10 -16 Q-12 -20 -9.6 -21 Q-7.6 -21 -6.4 -18 L1.2 -.5 Z', '#dcac78', INK, 1.35);
    c.restore();
  }
  shape(c, 'M-5 -20 Q-8 -18 -9 -14 L-6 -12 -6 -8 Q0 -6 6 -8 L7 -14 9 -15 Q8 -19 4 -20 Z', shirt, INK, 1.65);
  shape(c, 'M-5 -18 Q-1 -14 5 -18 M-5 -9 Q0 -8 5 -9', undefined, team, 1.4);
  shape(c, 'M1 -15 V-10', undefined, '#ab9a8e', .8);
  if (role === 'catcher') {
    shape(c, 'M-5 -17 Q0 -15 5 -17 L4 -10 -4 -10 Z', team, INK, 1);
  }
  // The cap, fringe and cheek make the head readable in a single silhouette.
  oval(c, 0, -26, 9, 8.5, '#f5c59e', INK, 1.65);
  shape(c, 'M-8 -26 Q-8 -18 0 -18 Q4 -18 7 -22 Q3 -20 1 -21 Q-5 -21 -5 -27 Z', '#df9c84');
  shape(c, 'M-8 -27 L-7 -23 -4 -26 -4 -23 -1 -27 Z', '#584a4b');
  shape(c, 'M-9 -27 Q-10 -36 -2 -37 Q7 -38 9 -30 L8 -27 Q0 -30 -9 -27 Z', team, INK, 1.6);
  shape(c, 'M-5 -34 Q-2 -36 1 -35', undefined, '#fff4df94', 1.3);
  shape(c, 'M-2 -28 Q4 -30 10 -29 Q13 -29 12 -27 Q9 -25 6 -26 L0 -27 Z', team, INK, 1.2);
  shape(c, 'M1 -25 v1.8 M6 -25 v1.4', undefined, INK, 1.6);
  if (role === 'catcher') {
    shape(c, 'M-7 -27 Q1 -30 9 -26 L8 -21 2 -19 -6 -22 Z M-6 -25 L8 -24 M-4 -28 L-2 -21 M2 -28 L3 -20', undefined, INK, 1.2);
  }
  const gloveX = role === 'catcher' ? 8 : role === 'pitcher' ? 4 : -8;
  const gloveY = role === 'catcher' ? -16 : role === 'pitcher' ? -15 : -13;
  if (role === 'pitcher' || role === 'fielder' || role === 'catcher') {
    if (role === 'pitcher') {
      const handY = -15 - Math.sin(throwPhase * Math.PI) * 11;
      shape(c, `M-7 -17 Q-14 -14 -11 ${handY}`, undefined, INK, 4.7);
      oval(c, -11, handY, 2.5, 2.5, '#f6cba4', INK, 1);
    }
    oval(c, gloveX, gloveY, 4.1, 3.7, '#a46d53', INK, 1.3);
    shape(c, `M${gloveX-2} ${gloveY+.5} l2 -2 2 1`, undefined, '#eab583', .9);
  } else if (role === 'batter') {
    shape(c, `M5 -17 Q2 -12 ${-5+swing*10} -16`, undefined, INK, 3.9);
    oval(c, -5+swing*10, -16, 2.5, 2, '#f2bc97', INK, .9);
  } else {
    shape(c, 'M7 -16 l4 -2 M-7 -15 l-3 3', undefined, INK, 2.8);
  }
  c.restore();
}

function drawPlay(c: Ctx, w: number, h: number, match: MatchState, elapsed: number, size: number) {
  const event = match.lastPlayAnim;
  if (event.type === 'idle' || elapsed < 0 || elapsed > .95) return;
  const t = Math.min(1, elapsed / .78);
  const isHit = event.type === 'hit' || event.type === 'hr';
  const homeRun = event.type === 'hr';
  const travel = (f: number) => {
    const x = isHit ? 400 + (homeRun ? 252 : 117) * f : 400 + 4 * Math.sin(f * Math.PI);
    const y = isHit ? 442 - (homeRun ? 375 : 160) * f - Math.sin(f * Math.PI) * (homeRun ? 90 : 45) : 326 + 117 * f;
    return [x * w / FIELD_W, y * h / FIELD_H];
  };
  c.save();
  c.globalAlpha = Math.min(1, (.95 - elapsed) / .17);
  c.lineCap = 'round';
  if (isHit && t < .35) {
    // A short ink-and-paper contact flash stays local to the bat.
    c.save();
    c.translate(398 * w / FIELD_W, 439 * h / FIELD_H);
    const flash = size * (1 + t * 1.8);
    c.scale(flash, flash);
    c.globalAlpha *= 1 - t / .35;
    shape(c, 'M-12 -2 L-5 -4 -9 -13 -1 -7 1 -18 4 -8 13 -13 8 -5 16 -3 6 0 8 7 1 2 -5 5 -4 0 Z', homeRun ? '#ffe397' : CREAM, '#835948', 1.4);
    c.restore();
  }
  c.beginPath();
  for (let i = 0; i <= 6; i++) {
    const [x, y] = travel(Math.max(0, t - (6 - i) * .022));
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.strokeStyle = homeRun ? '#ffe7a2' : '#fff8e4bd';
  c.lineWidth = Math.max(2.4, 4.5 * size);
  c.stroke();
  const [bx, by] = travel(t);
  const radius = Math.max(2.6, (homeRun ? 5 : 4) * size);
  oval(c, bx, by, radius, radius, CREAM, INK, Math.max(.9, size));
  shape(c, `M${bx-radius*.55} ${by-radius*.7} q${radius*.6} ${radius*.6} 0 ${radius*1.35}`, undefined, CORAL, Math.max(.8, size));
  c.restore();
}

export function renderMatchDiamond(ctx: Ctx, w: number, h: number, match: MatchState, timeSec: number, reducedMotion = false): void {
  drawPark(ctx, w, h);
  const sx = w / FIELD_W, sy = h / FIELD_H;
  const size = Math.min(sx, sy);
  const attack = match.isTop ? match.rival.color : '#344566';
  const defense = match.isTop ? '#344566' : match.rival.color;
  const awayShirt = '#d7e3e5';
  const attackShirt = match.isTop ? awayShirt : CREAM;
  const defenseShirt = match.isTop ? CREAM : awayShirt;
  const elapsed = (Date.now() - match.lastPlayAnim.timestamp) / 1000;
  const progress = Math.max(0, Math.min(1, elapsed / .62));
  const hit = match.lastPlayAnim.type === 'hit' || match.lastPlayAnim.type === 'hr';
  const action = !reducedMotion && !match.pausedForClutch && !match.finished && match.lastPlayAnim.type !== 'idle';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  BASES.forEach(([x, y], i) => {
    ctx.save();
    ctx.translate(x * sx, y * sy);
    ctx.scale(size, size);
    if (match.bases[i]) oval(ctx, 0, 0, 13, 7, '#f1c674', '#9b603d', 1.2);
    shape(ctx, 'M-7 0 L0 -5 7 0 0 5 Z', CREAM, '#856c58', 1.35);
    ctx.restore();
  });
  FIELDERS.forEach(([x, y], i) => {
    const idle = reducedMotion ? 0 : (1 + Math.sin(timeSec * 2 + i)) * .09;
    drawChibi(ctx, x*sx, y*sy, size * (.65 + (y - 180) / 620), 'fielder', defense, defenseShirt, idle, x > 400);
  });
  BASES.forEach(([x, y], i) => {
    if (!match.bases[i]) return;
    drawChibi(ctx, (x + (i === 2 ? 13 : -13))*sx, (y+2)*sy, size*.86, 'runner', attack, attackShirt, .2, i === 0);
  });
  drawChibi(ctx, 400*sx, 342*sy, size*1.06, 'pitcher', defense, defenseShirt, action ? progress : 0);
  drawChibi(ctx, 372*sx, 446*sy, size*1.12, 'batter', attack, attackShirt, action && hit ? Math.sin(progress*Math.PI) : 0);
  drawChibi(ctx, 404*sx, 486*sy, size*1.08, 'catcher', defense, defenseShirt, 0);
  if (!reducedMotion) drawPlay(ctx, w, h, match, elapsed, size);
  if (match.lastPlayAnim.label) {
    const font = Math.max(12, Math.min(20, 16 * size));
    ctx.font = `900 ${font}px "Microsoft YaHei", sans-serif`;
    const textWidth = ctx.measureText(match.lastPlayAnim.label).width;
    const bw = Math.min(w - 24, textWidth + 38), bh = font + 14;
    ctx.translate(12, 12);
    shape(ctx, `M3 1 H${bw} l-7 ${bh} H0 Z`, '#29384955');
    shape(ctx, `M2 0 H${bw-3} l-7 ${bh-3} H0 Z`, match.lastPlayAnim.type === 'hr' ? '#a74945' : '#31465c', INK, 1.6);
    shape(ctx, `M2 0 H8 L5 ${bh-3} H0 Z`, '#edbf78');
    ctx.fillStyle = CREAM;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(match.lastPlayAnim.label, bw/2-1, (bh-2)/2, bw-17);
  }
  ctx.restore();
}
