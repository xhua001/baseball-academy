import { useEffect, useMemo, useRef, useState } from 'react';
import { IS_TAPTAP as IS_TAPTAP_TRIAL } from '../channel';
import type { GameState } from '../engine/types';
import { buildYearbookData, type YearbookData } from '../engine/yearbookAndDateEngine';
import './v6Yearbook.css';

const navy = '#122e48', gold = '#efc975', cream = '#fff6de', ink = '#253e54', red = '#ac3d31';
const serif = '"Songti SC", SimSun, serif';
const sans = '"Microsoft YaHei", "PingFang SC", sans-serif';
const numberFont = 'Georgia, serif';

export function drawYearbook(canvas: HTMLCanvasElement, data: YearbookData, photo?: HTMLImageElement) {
  const c = canvas.getContext('2d');
  if (!c) return false;
  function box(x: number, y: number, w: number, h: number, color: string) {
    c!.fillStyle = color;
    c!.fillRect(x, y, w, h);
  }
  function text(value: string, x: number, y: number, size: number, color: string, width: number,
    align: CanvasTextAlign = 'left', font = sans, weight = 700) {
    c!.font = `${weight} ${size}px ${font}`;
    c!.fillStyle = color;
    c!.textAlign = align;
    c!.fillText(value, x, y, width);
  }
  function ring(x: number, y: number, r: number, color: string, thickness: number) {
    c!.beginPath();
    c!.arc(x, y, r, 0, Math.PI * 2);
    c!.strokeStyle = color;
    c!.lineWidth = thickness;
    c!.stroke();
  }
  function section(y: number, index: string, name: string, caption: string) {
    box(60, y - 29, 54, 39, red);
    text(index, 87, y, 25, cream, 44, 'center', numberFont);
    text(name, 132, y, 34, navy, 380, 'left', serif);
    text(caption, 1020, y, 21, ink, 475, 'right');
    box(60, y + 21, 960, 2, '#be9557');
  }

  box(0, 0, 1080, 1620, cream);
  for (let y = 354; y < 1580; y += 36) box(28, y, 1024, 1, '#eadfc7');
  box(0, 0, 1080, 294, navy);
  box(0, 0, 1080, 12, gold);
  box(0, 294, 1080, 6, '#c4974b');
  // Diamond crest with stitched baseball and school monogram.
  c.save();
  c.translate(158, 140);
  c.rotate(Math.PI / 4);
  box(-78, -78, 156, 156, gold);
  box(-72, -72, 144, 144, navy);
  c.restore();
  ring(158, 140, 63, gold, 3);
  for (const direction of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      const x = 158 + direction * (37 + i * i * .43);
      box(x - 4, 138 + i * 10, 9, 4, gold);
    }
  }
  text(data.schoolName.slice(0, 1), 158, 160, 55, gold, 64, 'center', serif);
  text('BASEBALL   /   CLASS ARCHIVE     •     VOL. ' + String(data.playthrough).padStart(2, '0'),
    293, 69, 22, gold, 690, 'left', numberFont);
  text(data.schoolName, 290, 148, 64, cream, 712, 'left', serif, 900);
  text(data.title, 292, 207, 38, gold, 465, 'left', serif);
  text(data.yearSpan, 1005, 205, 27, cream, 220, 'right');
  text([data.scenario, ...data.badges, ...data.modifiers].join('   /   '), 540, 268, 23, cream, 946, 'center');
  box(54, 325, 972, 72, '#ead4a4');
  box(54, 325, 9, 72, red);
  text(data.openingOath ? '入学誓言' : '扉页寄语', 88, 371, 26, red, 122);
  text('「' + (data.openingOath || '从第一次传接球，到最后一次跑回本垒。') + '」',
    238, 372, 31, navy, 750, 'left', serif);

  const stats = [
    [data.partialRecords ? '新增胜场' : '累计胜场', String(data.wins)],
    ['大赛冠军', String(data.championships)],
    ['奖杯收藏', String(data.trophies.length)],
    [data.partialRecords ? '记录内最高' : '全国最高', data.bestNationalRank ? '#' + data.bestNationalRank : '—'],
    ['球队战力', String(data.teamRating)],
    [data.graduated ? '毕业评价' : '当前评价', data.finalRank],
  ];
  stats.forEach(([label, value], i) => {
    const x = 140 + i * 160;
    if (i) box(x - 80, 437, 2, 86, '#cab28a');
    text(value, x, 480, 55, i === 5 ? red : navy, 144, 'center', numberFont);
    text(label, x, 521, 23, ink, 144, 'center');
  });

  section(594, '01', '王牌名人录', 'MLB 年度大赏   /   生涯数据');
  data.stars.forEach((p, i) => {
    const x = 60 + i * 326;
    box(x + 4, 648, 308, 263, '#d7c8aa');
    box(x, 642, 308, 263, '#fffdf6');
    box(x, 642, 308, 55, navy);
    text('0' + (i + 1) + '   /   ' + p.position, x + 18, 679, 24, gold, 134);
    text('OVR ' + p.ovr, x + 289, 680, 26, cream, 124, 'right');
    text(p.name, x + 154, 752, 37, ink, 270, 'center', serif);
    text(p.careerHR + ' HR     •     ' + p.careerK + ' K', x + 154, 796, 27, red, 265, 'center', numberFont);
    box(x + 20, 813, 268, 2, '#ead4a4');
    const labels = [...new Set(p.medals.map(m => m.label.replace(/^\S+ /, '')))];
    text(labels.slice(0, 2).join(' · ') || '校队之星', x + 154, 852, 22, ink, 275, 'center');
    text(labels.slice(2).join(' · ') || (p.medals.length ? '年度奖章 × ' + p.medals.length : '★'),
      x + 154, 885, 21, '#8b581a', 276, 'center');
  });

  const h = data.heroine;
  section(972, '02', '那年，与你', h?.endingLabel ?? '相遇的下一页，等你来写');
  c.save();
  c.translate(68, 1038);
  c.rotate(-.035);
  box(4, 5, 390, 235, '#ccbd9e');
  box(0, 0, 390, 235, '#fff');
  box(10, 10, 370, 209, navy);
  text('✦   申 江   •   青 春   ✦', 195, 127, 26, gold, 330, 'center', serif);
  if (photo?.naturalWidth && photo.naturalHeight) {
    const scale = Math.max(370 / photo.naturalWidth, 209 / photo.naturalHeight);
    const w = 370 / scale, height = 209 / scale;
    try {
      c.drawImage(photo, (photo.naturalWidth - w) / 2, (photo.naturalHeight - height) / 2, w, height, 10, 10, 370, 209);
    } catch { /* Keep the printed insert if the local image could not be decoded. */ }
  }
  box(128, -12, 134, 28, '#e7bf70cc');
  c.restore();
  text(h?.name ?? '申江棒球部', 500, 1090, 43, navy, 492, 'left', serif);
  text(h ? `羁绊 Lv.${h.bondLevel}    心动 ${h.heartbeat}` : '致并肩练习的每一个人', 500, 1141, 28, red, 496);
  const quote = h?.quote ?? '故事从球场边的第一声加油开始。';
  const split = quote.length <= 17 ? quote.length : quote.slice(0, 16).search(/[，！。][^，！。]*$/) + 1 || 15;
  text(quote.slice(0, split), 500, 1200, 27, ink, 510, 'left', serif);
  text(quote.slice(split), 500, 1241, 27, ink, 510, 'left', serif);

  section(1325, '03', '校园足迹', '综合得分   ' + data.totalScore);
  text(`相性 ${data.combos}  /  探险制霸 ${data.masteredExpeditions} / ${data.expeditionCount}  /  传家宝 ${data.heirlooms.length}`,
    62, 1400, 27, navy, 620);
  text('永久退役球衣', 62, 1451, 24, red, 594);
  const jerseys = data.retiredJerseys.map(j => '#' + j.jerseyNumber + ' ' + j.playerName);
  text(jerseys.slice(0, 3).join('    ') || '等待下一位传奇', 62, 1492, 24, ink, 610);
  text(jerseys.slice(3).join('    '), 62, 1533, 24, ink, 610);
  c.save();
  c.translate(868, 1458);
  c.rotate(-.06);
  box(-150, -82, 300, 164, red);
  box(-145, -77, 290, 154, cream);
  box(-140, -72, 280, 144, red);
  box(-138, -70, 276, 140, cream);
  text('职 棒 选 秀', 0, -29, 24, red, 235, 'center', serif);
  text(data.draft[0]?.playerName ?? '待揭晓', 0, 10, 30, red, 248, 'center');
  text(data.draft[0]?.pickLabel.replace(/^\S+ /, '') ?? '—', 0, 48, 24, red, 252, 'center');
  c.restore();
  box(0, 1561, 1080, 59, navy);
  const footer = data.graduated ? data.protagonistDestination
    : data.draft[0] ? '选秀展望 · ' + data.draft[0].destination : data.yearSpan;
  text('青春全垒打    /    ' + footer, 540, 1600, 23, gold, 970, 'center');
  return true;
}

interface Props { state: GameState; inherited?: string[]; onClose: () => void }

export function GraduationYearbookModal({ state, inherited, onClose }: Props) {
  const page = useRef<HTMLCanvasElement>(null);
  const data = useMemo(() => buildYearbookData(state, inherited), [state, inherited]);
  const [ready, setReady] = useState<YearbookData>();
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const canvas = page.current;
    if (!canvas) return;
    setError('');
    function paint(photo?: HTMLImageElement) {
      try {
        if (canvas && drawYearbook(canvas, data, photo)) return true;
      } catch { /* Canvas may be unavailable in embedded or headless environments. */ }
      setError('当前环境无法绘制纪念册。');
      return false;
    }
    if (!paint()) return;
    const h = data.heroine;
    if (!h?.cgUnlocked || typeof Image === 'undefined') {
      setReady(data);
      return;
    }
    const image = new Image();
    image.onload = () => { if (paint(image)) setReady(data); };
    image.onerror = () => setReady(data);
    image.src = h.cgUrl;
    return () => { image.onload = image.onerror = null; };
  }, [data]);

  function download() {
    if (IS_TAPTAP_TRIAL || !page.current || ready !== data) return;
    try {
      const link = document.createElement('a');
      link.download = `${data.schoolName}-第${data.playthrough}周目-青春纪念册.png`;
      link.href = page.current.toDataURL('image/png');
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); }
    } catch { setError('保存失败，可使用系统截图保留纪念册。'); }
  }

  return <div className="yearbook" role="dialog" aria-modal="true" aria-label="毕业纪念册">
    <div className="yearbook-paper">
      <button className={zoom ? 'zoom' : ''} onClick={() => setZoom(!zoom)} aria-pressed={zoom}
        aria-label={zoom ? '查看全页' : '放大纪念册'}>
        <canvas ref={page} width={1080} height={1620} aria-label={data.schoolName + ' · ' + data.yearSpan} />
      </button>
    </div>
    <aside>
      <small>青春全垒打　 /　{data.yearSpan}</small>
      <h2>{data.title}</h2>
      <p>{data.schoolName} · 第 {data.playthrough} 周目<br/>{data.championships} 冠　总分 {data.totalScore}　评级 {data.finalRank}</p>
      {data.partialRecords && <small>旧档胜场从更新后累计，最高排名从留存记录起算。</small>}
      {IS_TAPTAP_TRIAL ? <p>轻触画报可切换全页和放大预览。请使用系统截图保存纪念册。</p>
        : <button className="btn btn-gold" disabled={ready !== data} onClick={download}>📥 保存高清纪念册 PNG</button>}
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-light" onClick={onClose}>返回</button>
    </aside>
  </div>;
}
