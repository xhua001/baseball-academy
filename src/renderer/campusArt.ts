import type { WeatherType } from '../engine/types';
import anchors from './facilityAnchors.json';

type Point = readonly [number, number];
type Context = CanvasRenderingContext2D;

export function facilityArtUrl(id: string) {
  return `${import.meta.env.BASE_URL}assets/academy/facilities/${id}.png`;
}

const sprites = new Map<string, { image: HTMLImageElement; anchor: number[] }>();
if (typeof Image !== 'undefined') {
  for (const [id, anchor] of Object.entries(anchors)) {
    const image = new Image();
    image.src = facilityArtUrl(id);
    sprites.set(id, { image, anchor });
  }
}

/** The anchor is the northern corner of each facility's exact in-game footprint. */
export function drawFacilityArt(ctx: Context, id: string, sx: number, sy: number, zoom: number) {
  const sprite = sprites.get(id);
  if (!sprite?.image.complete || !sprite.image.naturalWidth) return sy;
  const left = Math.round(sx - sprite.anchor[0] * zoom);
  const top = Math.round(sy - sprite.anchor[1] * zoom);
  ctx.drawImage(sprite.image, left, top, Math.round(sprite.image.width * zoom),
    Math.round(sprite.image.height * zoom));
  return top;
}

type Season = {
  sky: string; air: string; ridge: string; hills: string; town: string; water: string;
  meadow: string; meadowDetail: string; lawn: [string, string, string];
  sprout: string; hedge: string; hedgeLight: string;
};

const green: Season = {
  sky: '#5fb6e5', air: '#e8f4e8', ridge: '#7eb2a8', hills: '#5c9d89', town: '#68869a',
  water: '#60b8d8', meadow: '#8fc07a', meadowDetail: '#7bb068',
  lawn: ['#7fbf62', '#87c66a', '#75b559'], sprout: '#589748',
  hedge: '#3e7b56', hedgeLight: '#76b569',
};
const seasons: Record<WeatherType, Season> = {
  sunny: green,
  sakura: { ...green, sky: '#7ec4ec', air: '#fce8ee', hedgeLight: '#f4a8b8' },
  autumn: { ...green, sky: '#70add2', air: '#fbe1b4', meadow: '#c7b574',
    meadowDetail: '#b39f5e', lawn: ['#b7bc6e','#c2c778','#acb164'],
    sprout: '#95914b', hedge: '#8a7243', hedgeLight: '#e3a652' },
  rainy: { ...green, sky: '#7694a8', air: '#c5d4d6', ridge: '#769191', hills: '#5e817d',
    town: '#5d7580', water: '#5c99ac', meadow: '#789e7c', meadowDetail: '#688d6c',
    lawn: ['#6fa074','#77a87c','#66966b'], sprout: '#517f5a', hedgeLight: '#709878' },
  snowy: { ...green, sky: '#8ab4d4', air: '#edf3f8', ridge: '#a7bcc9', hills: '#8fa8ba',
    town: '#7d94a6', water: '#82b6cc', meadow: '#d2e0de', meadowDetail: '#bccfd0',
    lawn: ['#e2ece6','#d9e5df','#eaf2ec'], sprout: '#b3c9be', hedge: '#6a8a80', hedgeLight: '#e5efe8' },
};

function polygon(ctx: Context, points: Point[], color: string, edge?: string) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.stroke(); }
}

function line(ctx: Context, points: Point[], color: string, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.lineWidth = 1;
}

function ellipse(ctx: Context, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// A distant commuter town, drawn at half resolution so its detail stays behind the sprites.
function paintTown(
  ctx: Context,
  width: number,
  height: number,
  p: Season,
  weather: WeatherType,
  horizonOverride?: number
) {
  ctx.save();
  ctx.scale(2, 2);
  const w = width / 2, h = height / 2;
  const horizon = Math.max(22, Math.min(Math.round(h * .20), horizonOverride ?? Math.round(h * .20)));
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon));
  sky.addColorStop(0, p.sky);
  sky.addColorStop(1, p.air);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);
  if (weather !== 'rainy') {
    ellipse(ctx, w * .76, horizon * .42, 16, 16, 'rgba(255,244,196,0.28)');
    ellipse(ctx, w * .76, horizon * .42, 9, 9, '#fff6d0');
  }
  for (let i = -1; i < Math.ceil(w / 108); i++) {
    const x = i * 108 + 14 + noise(i, 7) * 24, y = horizon * (.20 + noise(i, 8) * .30);
    ctx.fillStyle = weather === 'rainy' ? '#cad4d3' : 'rgba(255,255,255,0.88)';
    ctx.fillRect(x, y, 42, 3); ctx.fillRect(x + 7, y - 3, 28, 4);
    ctx.fillRect(x + 14, y - 5, 13, 3); ctx.fillRect(x + 45, y + 1, 14, 2);
  }
  // Distant Shanghai Shenjiang riverfront skyline silhouette (subtle iconic tower + modern highrises)
  const skyMid = Math.round(w * 0.52);
  ctx.fillStyle = 'rgba(104, 138, 162, 0.42)';
  for (let k = -6; k <= 6; k++) {
    const bx = skyMid + k * 14;
    const bh = 10 + Math.round(noise(k + 12, 3) * 18);
    ctx.fillRect(bx, horizon - bh - 4, 9, bh + 4);
  }
  // Iconic Oriental Pearl-inspired spire silhouette in far mist
  const px = skyMid + 18;
  ctx.fillStyle = 'rgba(92, 128, 156, 0.55)';
  ctx.fillRect(px - 1, horizon - 32, 2, 30);
  ellipse(ctx, px, horizon - 14, 3.2, 3.2, 'rgba(92, 128, 156, 0.58)');
  ellipse(ctx, px, horizon - 23, 2.2, 2.2, 'rgba(92, 128, 156, 0.58)');

  for (let layer = 0; layer < 2; layer++) {
    const pts: Point[] = [[-2,horizon+2]];
    for (let x = -3, n = 0; x <= w + 30; x += 19, n++) {
      pts.push([x,horizon - (layer ? 4 : 11) - noise(n, layer + 9) * (layer ? 5 : 10)]);
    }
    pts.push([w+30,horizon+2]);
    polygon(ctx,pts,layer ? p.hills : p.ridge);
  }
  for (let i = -1; i < w / 21 + 1; i++) {
    const x = i * 21 + Math.round(noise(i, 10) * 5);
    const b = 6 + Math.floor(noise(i, 2) * 8), top = horizon - b;
    ctx.fillStyle = '#dde0d2'; ctx.fillRect(x,top,15,b);
    polygon(ctx,[[x-2,top+1],[x+2,top-3],[x+12,top-3],[x+17,top+1]],p.town);
    ctx.fillStyle = p.town;
    for (let k = 2; k < 14; k += 4) ctx.fillRect(x+k,top+3,2,2);
  }
  // Sparkling Shenjiang river band
  ctx.fillStyle = p.water; ctx.fillRect(0,horizon,w,7);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < w; i += 24) ctx.fillRect(i + (i % 7), horizon + 2, 9, 1);
  ctx.fillStyle = p.meadow; ctx.fillRect(0,horizon+7,w,h);
  line(ctx,[[0,horizon+7],[w,horizon+7]],'#e8e5cc', 1.2);
  for (let i=0;i<w/33+1;i++) {
    const x = i*33 + noise(i,17)*10;
    const y = horizon-3;
    ctx.fillStyle = p.town; ctx.fillRect(x,y-13,1,15);
    ctx.fillRect(x-2,y-12,5,1);
    line(ctx,[[x-28,y-10],[x-13,y-8],[x,y-12]],p.town,.6);
  }
  for (let i=0;i<w*h/950;i++) {
    const x = Math.round(noise(i,31)*w), y = horizon+8+Math.round(noise(i,32)*h);
    ctx.fillStyle = p.meadowDetail;
    ctx.fillRect(x,y,4,1); ctx.fillRect(x+5,y-1,2,1);
  }
  ctx.restore();
}

function paintGround(ctx: Context, width: number, height: number, cols: number, rows: number,
  ox: number, oy: number, zoom: number, weather: WeatherType, grid: boolean) {
  const p = seasons[weather];
  // Anchor distant horizon safely above the north corner & rear townhouses
  const safeHorizon = Math.round((oy - 3.6 * 16 * zoom) / 2);
  paintTown(ctx,width,height,p,weather,safeHorizon);
  ctx.save();
  ctx.translate(ox,oy);
  ctx.scale(zoom,zoom);
  const iso = (x: number, y: number, z = 0): Point => [(x-y)*32,(x+y)*16-z];
  const footprint = (x: number, y: number, a: number, b: number, color: string, edge?: string) =>
    polygon(ctx,[iso(x,y),iso(a,y),iso(a,b),iso(x,b)],color,edge);
  // Residential streets sit beyond the rear fence. Their lighter outlines keep them in the distance.
  function street(x: number, y: number, a: number, b: number, horizontal: boolean) {
    footprint(x-.1,y-.1,a+.1,b+.1,'#d8cfb2');
    footprint(x,y,a,b,weather==='snowy' ? '#b5c1bb' : '#a6ada4','#b5b6a4');
    const len=horizontal ? a-x : b-y;
    for (let i=.35;i<len-.5;i+=1.15) {
      const xx=horizontal ? x+i : (x+a)/2, yy=horizontal ? (y+b)/2 : y+i;
      line(ctx,[iso(xx,yy),iso(xx+(horizontal?.48:0),yy+(horizontal?0:.48))],'#e1ddc6',1.5);
    }
  }
  street(-1.68,-1.68,cols+0.95,-.77,true);
  street(-1.68,-.78,-.77,rows+1.85,false);

  const tree = (x: number, y: number, size: number, flowering: boolean) => {
    const [tx,ty]=iso(x,y);
    ellipse(ctx,tx+3,ty+1,size*.83,size*.28,'#a6b398');
    line(ctx,[[tx,ty],[tx,ty-size*.94]],'#8b8976',Math.max(2,size*.22));
    line(ctx,[[tx,ty-size*.52],[tx-size*.38,ty-size*.86]],'#8b8976',2);
    const bright = weather==='snowy' ? '#e6e9da' : flowering ? p.hedgeLight :
      weather==='autumn' ? '#c4a574' : '#a6ba91';
    for (const [dx,dy,r] of [[-.39,-.92,.64],[.28,-1.06,.67],[-.03,-1.35,.62]]) {
      ellipse(ctx,tx+dx*size,ty+dy*size,r*size,r*size*.82,p.hedge);
      ellipse(ctx,tx+dx*size-1,ty+dy*size-2,r*size*.83,r*size*.65,bright);
    }
  };
  function townHouse(x: number, y: number, index: number) {
    const a=x+1.04, b=y+.73, ridge=(y+b)/2, wall=15, peak=22;
    const edge='#838c88';
    const tile = (weather==='snowy' ? ['#dce1d3','#cbd5ce','#dfe5dc'] :
      ['#909eaa','#b89a86','#9ba99c'])[index%3];
    footprint(x-.14,y-.09,a+.18,b+.18,'#c5c4aa');
    polygon(ctx,[iso(x,b),iso(a,b),iso(a,b,wall),iso(x,b,wall)],'#dacfaf',edge);
    polygon(ctx,[iso(a,b),iso(a,y),iso(a,y,wall),iso(a,b,wall)],'#b8b5a0',edge);
    polygon(ctx,[iso(x-.06,y-.08,wall),iso(a+.06,y-.08,wall),iso(a+.06,ridge,peak),
      iso(x-.06,ridge,peak)],'#b3b9a9',edge);
    polygon(ctx,[iso(a+.06,y-.08,wall),iso(a+.06,ridge,peak),iso(a+.06,b+.08,wall)],'#b6b5a1',edge);
    polygon(ctx,[iso(x-.06,ridge,peak),iso(a+.06,ridge,peak),iso(a+.06,b+.08,wall),
      iso(x-.06,b+.08,wall)],tile,edge);
    for (const s of [.12,.47]) {
      polygon(ctx,[iso(x+s,b,5),iso(x+s+.24,b,5),iso(x+s+.24,b,12),iso(x+s,b,12)],'#a0b8b4',edge);
      line(ctx,[iso(x+s+.05,b,11),iso(x+s+.18,b,11)],'#d2d9c7');
    }
    polygon(ctx,[iso(a,y+.16),iso(a,y+.42),iso(a,y+.42,10),iso(a,y+.16,10)],'#9b9888',edge);
  }
  for (let i=0;i<rows;i+=4) {
    townHouse(-3.05,i+.2,Math.floor(i/4));
    tree(-2.23,i+2.45,9+i%3,i%8===0);
  }
  for (let i=1;i<cols;i+=5) {
    tree(i+.2,-2.25,11,i%2===0);
    townHouse(i+2,-3.05,i+1);
  }
  // Southeast scenic campus canal + twin stone footbridges
  footprint(cols + 1.0, -1.8, cols + 2.55, rows + 3.2, '#e3d8b8');
  footprint(cols + 1.15, -1.7, cols + 2.4, rows + 3.1, p.water, '#74b8c8');
  for (let r = 0; r < rows + 2; r += 1.4) {
    const [wx, wy] = iso(cols + 1.75, r);
    line(ctx, [[wx - 6, wy], [wx + 6, wy + 3]], 'rgba(255,255,255,0.55)', 1.2);
  }
  // Mid-campus arched stone bridge over canal
  const brY = Math.floor(rows * 0.52);
  footprint(cols + 0.9, brY - 0.55, cols + 2.65, brY + 0.55, '#d6ccb2', '#8f8672');
  line(ctx, [iso(cols + 0.95, brY - 0.5, 5), iso(cols + 2.6, brY - 0.5, 5)], '#a89f87', 2);
  line(ctx, [iso(cols + 0.95, brY + 0.5, 5), iso(cols + 2.6, brY + 0.5, 5)], '#a89f87', 2);

  // Front avenue aligned flush with west street (-1.68) + proper bridge deck across canal
  street(-1.68, rows + 0.85, cols + 0.95, rows + 1.85, true);
  footprint(cols + 0.9, rows + 0.8, cols + 2.65, rows + 1.9, '#c7c1ae', '#7d7868');
  line(ctx, [iso(cols + 0.95, rows + 0.82, 5), iso(cols + 2.6, rows + 0.82, 5)], '#9f967f', 2);
  line(ctx, [iso(cols + 0.95, rows + 1.88, 5), iso(cols + 2.6, rows + 1.88, 5)], '#9f967f', 2);
  street(cols + 2.6, rows + 0.85, cols + 4.2, rows + 1.85, true);

  const gxMid = Math.floor(cols * 0.45);
  // Foreground sakura/sycamore trees along front avenue & canal bank
  for (let i = 1; i < cols; i += 3.5) {
    if (Math.abs(i - gxMid) > 1.6) tree(i, rows + 2.2, 10, i % 2 < 1);
  }
  for (let j = 0; j < rows; j += 3.2) {
    tree(cols + 3.0, j + 0.8, 10, j % 2 < 1);
  }

  // Low masonry wall and a gravel perimeter give the playable plot a physical edge.
  const pad=.25, left=iso(-pad,rows+pad), near=iso(cols+pad,rows+pad), right=iso(cols+pad,-pad);
  polygon(ctx,[left,near,[near[0],near[1]+7],[left[0],left[1]+7]],'#ad9e86');
  polygon(ctx,[near,right,[right[0],right[1]+7],[near[0],near[1]+7]],'#958e7c');
  for (let i=0;i<cols;i++) {
    const [x,y]=iso(i+.5,rows+pad);
    line(ctx,[[x,y],[x,y+6]],'#bdaf95');
  }
  for (let i=0;i<rows;i++) {
    const [x,y]=iso(cols+pad,i+.5);
    line(ctx,[[x,y],[x,y+6]],'#a99f89');
  }
  footprint(-pad,-pad,cols+pad,rows+pad,'#dcd2b1','#a7aa90');
  footprint(0,0,cols,rows,p.lawn[0]);
  const gridColor = grid ? 'rgba(59,79,81,.42)' : 'rgba(60,104,54,.12)';
  for (let x=0;x<cols;x++) for (let y=0;y<rows;y++) {
    const hash = Math.floor(noise(x,y)*89);
    const [sx,sy] = iso(x,y);
    // Subtle mowed baseball turf diagonal stripes
    const stripeTone = (x + y) % 2 === 0 ? p.lawn[0] : p.lawn[1];
    footprint(x,y,x+1,y+1, hash % 7 === 0 ? p.lawn[2] : stripeTone, gridColor);
    const dx = Math.round(noise(x+4,y+7)*25)-12, dy = 10+hash%11;
    if (hash%3) {
      ctx.fillStyle = p.sprout;
      ctx.fillRect(sx+dx,sy+dy,3,1);
      ctx.fillRect(sx+dx-1,sy+dy-2,1,2);
      if (hash%4===1) ctx.fillRect(sx+dx+4,sy+dy-1,2,1);
    }
    if (hash%11===2) {
      ctx.fillStyle = weather==='sakura' ? '#f1c0b8' : weather==='snowy' ? '#f9f6e7' : '#eadba1';
      ctx.fillRect(sx+dx+5,sy+dy-2,2,2); ctx.fillRect(sx+dx+2,sy+dy+1,2,1);
    }
  }
  for (const [dx,dy,count] of [[1,0,cols],[0,1,rows]]) {
    for (let i=0;i<count;i++) {
      const x = dx*i-.18, y = dy*i-.18;
      const a=iso(x,y), b=iso(x+dx,y+dy);
      for (const z of [3,6]) line(ctx,[[a[0],a[1]-z],[b[0],b[1]-z]],'#a79579');
      line(ctx,[[a[0],a[1]-9],[a[0],a[1]+1]],'#8d806a',2);
      if (i%3===1) {
        tree(x+dx*.5-dy*.22,y+dy*.5-dx*.22,6+i%2,i%2===0);
      }
    }
  }
  // Draw Red-brick Shanghai School Archway Gate AFTER lawn & walls so it frames the entrance cleanly!
  for (const pillarX of [gxMid - 0.85, gxMid + 0.85]) {
    const [px, py] = iso(pillarX, rows + 0.72);
    ctx.fillStyle = '#a64438';
    ctx.fillRect(px - 5, py - 26, 10, 26);
    ctx.fillStyle = '#f5e6c8';
    ctx.fillRect(px - 6, py - 28, 12, 4);
  }
  const [gL, gR] = [iso(gxMid - 0.85, rows + 0.72, 24), iso(gxMid + 0.85, rows + 0.72, 24)];
  line(ctx, [gL, gR], '#99342b', 6);
  line(ctx, [[gL[0], gL[1] - 3], [gR[0], gR[1] - 3]], '#facc15', 2);
  ctx.restore();
}

let groundCache: { key: string; canvas: HTMLCanvasElement } | undefined;

export function drawCampusGround(ctx: Context, width: number, height: number, cols: number, rows: number,
  originX: number, originY: number, zoom: number, weather: WeatherType, grid: boolean) {
  const dpr = Math.max(1, Math.min(2, ctx.getTransform?.().a || 1));
  const key = [width,height,cols,rows,originX,originY,zoom,weather,grid,dpr].join('/');
  if (groundCache?.key!==key) {
    const canvas = groundCache?.canvas ?? (typeof document==='undefined' ? null : document.createElement('canvas'));
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (canvas && (canvas.width !== pw || canvas.height !== ph)) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const background=canvas?.getContext('2d');
    if (!canvas || !background) {
      paintGround(ctx,width,height,cols,rows,originX,originY,zoom,weather,grid);
      return;
    }
    background.setTransform(dpr, 0, 0, dpr, 0, 0);
    background.clearRect(0, 0, width, height);
    paintGround(background,width,height,cols,rows,originX,originY,zoom,weather,grid);
    groundCache={key,canvas};
  }
  ctx.drawImage(groundCache.canvas,0,0,width,height);
}

export function drawSeasonalWeather(ctx: Context, width: number, height: number, weather: WeatherType, time: number) {
  ctx.save();
  if (weather === 'sunny') {
    // Warm sunlit lens-flare & gentle floating golden motes
    const grad = ctx.createRadialGradient(width * 0.78, height * 0.08, 12, width * 0.78, height * 0.08, width * 0.34);
    grad.addColorStop(0, 'rgba(255, 248, 210, 0.22)');
    grad.addColorStop(0.5, 'rgba(255, 236, 175, 0.08)');
    grad.addColorStop(1, 'rgba(255, 236, 175, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 16; i++) {
      const mx = ((noise(i, 71) * width + time * (4 + (i % 3))) % width);
      const my = ((noise(i, 73) * height * 0.75 + Math.sin(time * 0.8 + i) * 14 + height) % (height * 0.75));
      const a = 0.25 + 0.2 * Math.sin(time * 1.8 + i * 2);
      ellipse(ctx, mx, my, 2.2, 2.2, `rgba(255,250,210,${a.toFixed(2)})`);
    }
    ctx.restore();
    return;
  }
  const count=Math.min(64, Math.max(16,Math.round(width*height/15000)));
  for (let i=0;i<count;i++) {
    const rain=weather==='rainy', snow=weather==='snowy';
    const speed=(rain ? 115 : 11)+(i%5)*(rain ? 14 : 2.5);
    const x=((noise(i,48)*(width+24)+time*(rain ? 28 : 10)+Math.sin(time+i)*5)%(width+24))-12;
    const y=((noise(i,52)*(height+24)+time*speed)%(height+24))-12;
    if (rain) {
      line(ctx,[[x+2,y-6],[x,y+2]],'rgba(215,236,245,.68)');
    } else if (snow) {
      ellipse(ctx,x,y,1.4+(i%2)*.7,1.4+(i%2)*.7,'#ffffff');
    } else {
      const size=2.6+i%2;
      polygon(ctx,[[x-size,y+1],[x,y-size],[x+size,y-1],[x+1,y+1]],
        weather==='sakura' ? '#f8a8bc' : '#e09648');
    }
  }
  ctx.restore();
}
