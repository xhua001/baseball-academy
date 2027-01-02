import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeTrialPicker, consumePickerPause, openTrialPicker } from '../src/engine/trialPicker';

describe('Android document picker lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
  });
  afterEach(() => {
    closeTrialPicker();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('skips only the picker pause and restores autosave on the next pause', () => {
    expect(consumePickerPause()).toBe(false);
    openTrialPicker();
    expect(consumePickerPause()).toBe(true);
    expect(consumePickerPause()).toBe(false);
  });

  it('clears stale picker state on cancellation or an unsupported host', () => {
    openTrialPicker();
    closeTrialPicker();
    expect(consumePickerPause()).toBe(false);
    openTrialPicker();
    vi.advanceTimersByTime(5000);
    expect(consumePickerPause()).toBe(false);
  });
});
