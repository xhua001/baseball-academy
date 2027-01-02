import { IS_TAPTAP } from '../channel';
import { useEffect, useRef, useState } from 'react';
import type { NewspaperIssue } from '../engine/v4GameplayEngine';
import { HEROINES, HEROINE_IDS } from '../data/heroinesV4';
import { cgPath, confessionCg } from '../data/romanceGallery';

function cover(issue: NewspaperIssue) {
  if (issue.kind === 'confession') {
    const id = HEROINE_IDS.find(key => HEROINES[key].name === issue.heroName);
    if (id) return cgPath(confessionCg(id));
  }
  if (issue.headline.includes('U18')) return cgPath('cg_u18_champions');
  return issue.kind === 'championship' ? './assets/manga/ballpark-sunset.webp' : cgPath('op_02_pitch_swing');
}

function drawPage(canvas: HTMLCanvasElement, issue: NewspaperIssue, photo?: HTMLImageElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const ink = '#202c32';
  const red = '#a02c21';
  const text = (value: string, x: number, y: number, size: number, width: number, color = ink) => {
    ctx.font = `bold ${size}px "STSong", "SimSun", serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, width);
  };
  ctx.fillStyle = '#fcf3da';
  ctx.fillRect(0, 0, 1200, 930);
  ctx.fillStyle = red;
  ctx.fillRect(40, 34, 1120, 9);
  text('申 江 青 春 体 坛', 40, 127, 80, 810);
  text(`第 ${issue.number} 期   /   第${issue.year}学年 · ${issue.month}月`, 840, 109, 30, 320, red);
  ctx.fillRect(40, 155, 1120, 3);
  text(issue.headline, 40, 237, 64, 1120);
  if (photo) {
    const scale = Math.max(1120 / photo.naturalWidth, 390 / photo.naturalHeight);
    const w = 1120 / scale, h = 390 / scale;
    ctx.drawImage(photo, (photo.naturalWidth - w) / 2, (photo.naturalHeight - h) / 2, w, h, 40, 270, 1120, 390);
  } else {
    ctx.fillStyle = ink;
    ctx.fillRect(40, 270, 1120, 390);
    text(issue.heroName || '青春全垒打', 100, 495, 90, 990, '#fcf3da');
  }
  const summary = [...issue.summary];
  text(summary.slice(0, 31).join(''), 40, 714, 34, 1120);
  text(summary.slice(31).join(''), 40, 758, 34, 1120);
  ctx.fillRect(40, 787, 1120, 3);
  text('温知夏专栏', 40, 853, 35, 192, red);
  text(issue.quote, 260, 852, 30, 900);
  ctx.fillRect(40, 890, 1120, 6);
  return true;
}

export function NewspaperArchiveModal({ issues, onClose }: { issues: NewspaperIssue[]; onClose: () => void }) {
  const [index, select] = useState(0);
  const [error, setError] = useState('');
  const [ready, setReady] = useState<NewspaperIssue | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const issue = issues[index];
  useEffect(() => {
    const page = canvas.current;
    if (!page || !issue) return;
    setError('');
    if (!drawPage(page, issue)) {
      setError('当前设备无法绘制头版。');
      return;
    }
    const image = new Image();
    image.onload = () => {
      drawPage(page, issue, image);
      setReady(issue);
    };
    image.onerror = () => {
      image.onerror = () => setReady(issue);
      image.src = './assets/manga/ballpark-sunset.webp';
    };
    image.src = cover(issue);
    return () => { image.onload = image.onerror = null; };
  }, [issue]);

  function download() {
    if (!canvas.current) return;
    try {
      const link = document.createElement('a');
      link.download = `申江青春体坛-第${issue.number}期.png`;
      link.href = canvas.current.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setError('导出失败，请在支持 PNG 下载的浏览器中重试。');
    }
  }

  return <div className="modal-backdrop league-archive">
    <div className="modal-panel" role="dialog" aria-modal="true" aria-label="申江青春体坛">
      <div className="modal-header"><h2>《申江青春体坛》 · 荣誉头版</h2>
        <button className="btn btn-sm btn-light" onClick={onClose}>返回</button>
      </div>
      <div className="modal-body">
        {!issue ? <p>档案室等待第一期头版。夺冠、净胜至少 5 分、无安打胜利、完成本垒打大赛或毕业告白都能登报。</p> :
          <div className="paper-layout">
            <aside>
              <label>剪报目录 · 共 {issues.length} 期
                <select value={index} onChange={e => select(Number(e.target.value))}>
                  {issues.map((item, i) => <option key={item.number} value={i}>第 {item.number} 期 · {item.headline}</option>)}
                </select>
              </label>
              <h3>{issue.headline}</h3>
              <p>{issue.summary}</p>
              <p><b>温知夏专栏</b>　{issue.quote}</p>
              <button className="btn btn-gold" disabled={ready !== issue} onClick={download}>导出头版纪念卡 (PNG)</button>
              {IS_TAPTAP && <p>如果当前环境不支持下载，可用系统截图保存纪念卡。</p>}
              {error && <p role="alert">{error}</p>}
            </aside>
            <canvas ref={canvas} width={1200} height={930} aria-label={issue.headline} />
          </div>}
      </div>
    </div>
  </div>;
}
