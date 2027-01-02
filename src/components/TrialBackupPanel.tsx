import { openTrialPicker, closeTrialPicker } from '../engine/trialPicker';
import React, { useRef, useState } from 'react';
import type { GameState } from '../engine/types';
import { exportSaveJson } from '../engine/saveManager';
import {
  previewTrialImport, commitTrialImport, restoreTrialImport, hasTrialRestore, TRIAL_IMPORT_LIMIT,
} from '../engine/trialImport';
import { exportTapBackup } from '../tapBackup';

type Action = { type: 'import'; raw: string; preview: GameState } | { type: 'restore' };

export function TrialBackupPanel({ state, onApply }: {
  state: GameState;
  onApply: (game: GameState, restored: boolean) => void;
}) {
  const [pending, setPending] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const input = fileInput.current;
    const cancel = () => {
      closeTrialPicker();
      setMessage('已取消导入。');
    };
    input?.addEventListener('cancel', cancel);
    return () => {
      input?.removeEventListener('cancel', cancel);
      closeTrialPicker();
    };
  }, [pending]);

  function begin() {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMessage('');
    return true;
  }
  function end() {
    lock.current = false;
    setBusy(false);
  }

  async function saveFile() {
    if (!begin()) return;
    try {
      const json = exportSaveJson(state);
      if (new Blob([json]).size > TRIAL_IMPORT_LIMIT) {
        setMessage('本局超出备份文件大小限制，请先手动保存到存档槽。');
        return;
      }
      openTrialPicker();
      const status = await exportTapBackup(json);
      setMessage(status === 'saved' ? '已保存并读回核对本局备份。' : '已取消导出。');
    } catch {
      setMessage('未能确认文件已保存。请更换本地位置重试，或使用游戏内存档槽。');
    } finally { closeTrialPicker(); end(); }
  }

  async function chooseFile(file?: File) {
    closeTrialPicker();
    if (!file || !begin()) return;
    try {
      if (file.size > TRIAL_IMPORT_LIMIT) {
        setMessage('文件过大，请选择 8 MB 以内的本游戏 JSON 备份。');
        return;
      }
      const raw = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reader.onabort = () => reject(new Error('read'));
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read'));
        reader.readAsText(file, 'utf-8');
      });
      const preview = previewTrialImport(raw);
      if (!preview) {
        setMessage('无法识别或存档已损坏，当前进度未改变。');
        return;
      }
      setPending({ type: 'import', raw, preview });
    } catch {
      setMessage('文件读取失败，请选择可访问的本地备份。');
    } finally { end(); }
  }

  function apply() {
    if (!pending || !begin()) return;
    try {
      const restored = pending.type === 'restore';
      const game = restored ? restoreTrialImport() : commitTrialImport(pending.raw, state);
      if (game) onApply(game, restored);
      else setMessage('操作未完成，请检查可用空间和备份文件，勿清除游戏数据。');
    } finally { end(); }
  }

  return <section className="item-card" aria-label="本局备份" style={{ display: 'grid', gap: 9 }}>
    <strong>本局备份</strong>
    {pending ? <>
      {pending.type === 'import' ? <>
        <strong>{pending.preview.schoolName} · 第 {pending.preview.year} 学年 {pending.preview.month} 月</strong>
        <div>将替换本局与自动档。只保留最近一次导入前的备份，手动存档槽不变。新增的全局荣誉不会随恢复撤销。</div>
      </> : <div>恢复上次导入前的本局与自动档，导入后的新进度将被替换。请先保留需要的手动存档。</div>}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn btn-sm btn-light" disabled={busy}
          onClick={() => { setPending(null); setMessage('操作已取消。'); }}>取消</button>
        <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={apply}>
          {pending.type === 'import' ? '确认导入' : '确认恢复'}
        </button>
      </div>
    </> : <>
      <div style={{fontSize: 13}}>仅包含本局进度，不含其他槽位和全局设置。TapPlay 与安装版不会自动同步，文件功能取决于运行环境。</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="btn btn-sm btn-gold" disabled={busy} onClick={saveFile}>导出存档 JSON</button>
        <button type="button" className="btn btn-sm btn-primary" disabled={busy}
          onClick={() => { setMessage('请选择本地 JSON 文件。若未打开选择器，请使用游戏内存档槽。'); openTrialPicker(); fileInput.current?.click(); }}>导入存档 JSON</button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden disabled={busy}
          onChange={e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            void chooseFile(file);
          }} />
        {hasTrialRestore() && <button type="button" className="btn btn-sm btn-light" disabled={busy}
          onClick={() => { setMessage(''); setPending({type: 'restore'}); }}>恢复导入前进度</button>}
      </div>
    </>}
    {(busy || message) && <div role="status" style={{fontWeight: 700, fontSize: 13}}>{busy ? '处理中…' : message}</div>}
  </section>;
}
