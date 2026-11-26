import type { WeatherType } from '../engine/types';
import anchors from './facilityAnchors.json';

type Point = readonly [number, number];
type Context = CanvasRenderingContext2D;

export function facilityArtUrl(id: string) {
  return `./assets/academy/facilities/${id}.png`;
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
  sky: '#a2d1db', air: '#f1e8ce', ridge: '#aabfb7', hills: '#91ada6', town: '#899fa1',
  water: '#adcfc7', meadow: '#bdcba4', meadowDetail: '#aabf99',
  lawn: ['#b1ca90', '#b5cd95', '#acc68b'], sprout: '#86a67a',
  hedge: '#658d77', hedgeLight: '#9bb47e',
};
const seasons: Record<WeatherType, Season> = {
  sunny: green,
  sakura: { ...green, air: '#f5e8d6', hedgeLight: '#e9a9ad' },
  autumn: { ...green, sky: '#b1cbd7', air: '#f7e1b8', meadow: '#d6c59a',
    meadowDetail: '#c3b88c', lawn: ['#c7be83','#cec58b','#c2bb80'],
    sprout: '#aaa16d', hedge: '#9c8e66', hedgeLight: '#d7aa70' },
  rainy: { ...green, sky: '#a4bbc6', air: '#d4d9ce', ridge: '#9fafa9', hills: '#8ba39e',
    town: '#80979a', water: '#9bb6bb', meadow: '#a7b9a2', meadowDetail: '#9bae98',
    lawn: ['#9bb79a','#a1bd9f','#98b498'], sprout: '#789d89', hedgeLight: '#98ac95' },
  snowy: { ...green, sky: '#b5cbdb', air: '#f1eee5', ridge: '#c0cdd2', hills: '#abbaC0',
    town: '#94a6b0', water: '#b4c9d0', meadow: '#d9e1d6', meadowDetail: '#c3d1cb',
    lawn: ['#e8eade','#e3e7db','#edf0e3'], sprout: '#c5d2c5', hedge: '#879c8e', hedgeLight: '#e0e5d5' },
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
function paintTown(ctx: Context, width: number, height: number, p: Season, weather: WeatherType) {
  ctx.save();
  ctx.scale(2, 2);
  const w = width / 2, h = height / 2;
  const horizon = Math.round(h * .20);
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon));
  sky.addColorStop(0, p.sky);
  sky.addColorStop(1, p.air);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);
  if (weather !== 'rainy') {
    ellipse(ctx, w * .72, horizon * .45, 9, 9, '#fff0c8');
  }
  for (let i = -1; i < Math.ceil(w / 117); i++) {
    const x = i * 117 + 16 + noise(i, 7) * 26, y = horizon * (.22 + noise(i, 8) * .32);
    ctx.fillStyle = weather === 'rainy' ? '#cad4d3' : '#f7efd9';
    ctx.fillRect(x, y, 39, 2); ctx.fillRect(x + 6, y - 2, 27, 3);
    ctx.fillRect(x + 13, y - 4, 11, 3); ctx.fillRect(x + 43, y + 1, 12, 1);
  }
  for (let layer = 0; layer < 2; layer++) {
    const pts: Point[] = [[-2,horizon+2]];
    for (let x = -3, n = 0; x <= w + 30; x += 19, n++) {
      pts.push([x,horizon - (layer ? 4 : 12) - noise(n, layer + 9) * (layer ? 6 : 12)]);
    }
    pts.push([w+30,horizon+2]);
    polygon(ctx,pts,layer ? p.hills : p.ridge);
  }
  for (let i = -1; i < w / 21 + 1; i++) {
    const x = i * 21 + Math.round(noise(i, 10) * 5);
    const b = 6 + Math.floor(noise(i, 2) * 8), top = horizon - b;
    ctx.fillStyle = '#c9cbb8'; ctx.fillRect(x,top,15,b);
    polygon(ctx,[[x-2,top+1],[x+2,top-3],[x+12,top-3],[x+17,top+1]],p.town);
    ctx.fillStyle = p.town;
    for (let k = 2; k < 14; k += 4) ctx.fillRect(x+k,top+3,2,2);
  }
  ctx.fillStyle = p.water; ctx.fillRect(0,horizon,w,4);
  ctx.fillStyle = p.meadow; ctx.fillRect(0,horizon+4,w,h);
  line(ctx,[[0,horizon+5],[w,horizon+5]],'#e0dbc4');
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
  paintTown(ctx,width,height,p,weather);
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
  street(-1.68,-1.68,cols+2.8,-.77,true);
  street(-1.68,-.78,-.77,rows+3.0,false);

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
  const gridColor = grid ? 'rgba(59,79,81,.42)' : 'rgba(91,116,84,.12)';
  for (let x=0;x<cols;x++) for (let y=0;y<rows;y++) {
    const hash = Math.floor(noise(x,y)*89);
    const [sx,sy] = iso(x,y);
    footprint(x,y,x+1,y+1,p.lawn[hash%3],gridColor);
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
  ctx.restore();
}

let groundCache: { key: string; canvas: HTMLCanvasElement } | undefined;

export function drawCampusGround(ctx: Context, width: number, height: number, cols: number, rows: number,
  originX: number, originY: number, zoom: number, weather: WeatherType, grid: boolean) {
  const key = [width,height,cols,rows,originX,originY,zoom,weather,grid].join('/');
  if (groundCache?.key!==key) {
    const canvas=typeof document==='undefined' ? null : document.createElement('canvas');
    if (canvas) { canvas.width=width; canvas.height=height; }
    const background=canvas?.getContext('2d');
    if (!canvas || !background) {
      paintGround(ctx,width,height,cols,rows,originX,originY,zoom,weather,grid);
      return;
    }
    paintGround(background,width,height,cols,rows,originX,originY,zoom,weather,grid);
    groundCache={key,canvas};
  }
  ctx.drawImage(groundCache.canvas,0,0);
}

export function drawSeasonalWeather(ctx: Context, width: number, height: number, weather: WeatherType, time: number) {
  if (weather==='sunny') return;
  const count=Math.min(52, Math.max(12,Math.round(width*height/18000)));
  ctx.save();
  for (let i=0;i<count;i++) {
    const rain=weather==='rainy', snow=weather==='snowy';
    const speed=(rain ? 100 : 9)+(i%5)*(rain ? 12 : 2);
    const x=((noise(i,48)*(width+24)+time*(rain ? 25 : 8)+Math.sin(time+i)*4)%(width+24))-12;
    const y=((noise(i,52)*(height+24)+time*speed)%(height+24))-12;
    if (rain) {
      line(ctx,[[x+2,y-5],[x,y+2]],'rgba(223,238,237,.65)');
    } else if (snow) {
      ellipse(ctx,x,y,1+(i%2)*.6,1+(i%2)*.6,'#fffaf0');
    } else {
      const size=2+i%2;
      polygon(ctx,[[x-size,y+1],[x,y-size],[x+size,y-1],[x+1,y+1]],
        weather==='sakura' ? '#f3b4bc' : '#cd9361');
    }
  }
  ctx.restore();
}
