import { Capacitor, registerPlugin } from '@capacitor/core';

type ExportStatus = 'saved' | 'cancelled';

interface TapTrialPlugin {
  canExport(): Promise<{ available: boolean }>;
  exportBackup(options: { json: string }): Promise<{ status: ExportStatus }>;
  exitTrial(): Promise<void>;
}

const trial = registerPlugin<TapTrialPlugin>('TapTrial');
let exporting = false;

function requireTrial(): void {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('TapTrial')) {
    throw new Error('当前环境不支持此操作，请使用安卓版 TapTap 试玩版。');
  }
}

export async function exportTapBackup(json: string): Promise<ExportStatus> {
  requireTrial();
  if (exporting) throw new Error('存档正在导出，请稍候。');
  exporting = true;
  try {
    if (!(await trial.canExport()).available) throw new Error('当前环境无法安全导出存档。');
    const { status } = await trial.exportBackup({ json });
    if (status !== 'saved' && status !== 'cancelled') throw new Error('未能确认存档导出结果。');
    return status;
  } finally {
    exporting = false;
  }
}

export async function exitTapTrial(): Promise<void> {
  requireTrial();
  await trial.exitTrial();
}
