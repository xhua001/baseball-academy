import { beforeEach, describe, expect, it, vi } from 'vitest';

const bridge = vi.hoisted(() => ({
  available: true,
  canExport: vi.fn(),
  exportBackup: vi.fn(),
  exitTrial: vi.fn(),
}));
vi.mock('@capacitor/core', () => ({
  Capacitor: {
    getPlatform: () => 'android',
    isPluginAvailable: (name: string) => name === 'TapTrial' && bridge.available,
  },
  registerPlugin: () => bridge,
}));
import { exportTapBackup, exitTapTrial } from '../src/tapBackup';

describe('TapTap document bridge, simulated Android responses', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    bridge.available = true;
    bridge.canExport.mockResolvedValue({ available: true });
  });

  it('does not send the game to an unavailable bridge or when logging is enabled', async () => {
    bridge.available = false;
    await expect(exportTapBackup('sample')).rejects.toThrow();
    bridge.available = true;
    bridge.canExport.mockResolvedValue({ available: false });
    await expect(exportTapBackup('sample')).rejects.toThrow();
    expect(bridge.exportBackup).not.toHaveBeenCalled();
  });

  it('distinguishes cancellation from verified success and prevents repeated requests', async () => {
    bridge.exportBackup.mockResolvedValueOnce({status: 'cancelled'}).mockResolvedValueOnce({status: 'saved'});
    const first = exportTapBackup('one');
    await expect(exportTapBackup('two')).rejects.toThrow('正在导出');
    expect(await first).toBe('cancelled');
    expect(bridge.exportBackup).toHaveBeenCalledTimes(1);
    expect(await exportTapBackup('three')).toBe('saved');
    expect(bridge.exportBackup).toHaveBeenLastCalledWith({json: 'three'});
  });

  it('can retry after storage provider rejection and refuses an unknown return value', async () => {
    bridge.exportBackup.mockRejectedValueOnce(new Error('unreadable'))
      .mockResolvedValueOnce({status: 'pending'}).mockResolvedValueOnce({status: 'saved'});
    await expect(exportTapBackup('data')).rejects.toThrow('unreadable');
    await expect(exportTapBackup('data')).rejects.toThrow('未能确认');
    await expect(exportTapBackup('data')).resolves.toBe('saved');
  });

  it('routes exit to the app without sending save contents', async () => {
    await exitTapTrial();
    expect(bridge.exitTrial).toHaveBeenCalledTimes(1);
    expect(bridge.exportBackup).not.toHaveBeenCalled();
  });
});
