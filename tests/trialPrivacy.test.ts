import { describe, expect, it } from 'vitest';
import {
  readTrialConsent, setTrialConsent, TRIAL_CONSENT_KEY, TRIAL_DOCUMENTS,
  TRIAL_METADATA, TRIAL_POLICY_DRAFT, TRIAL_POLICY_VERSION,
} from '../src/trialPolicy';

function memoryStore(initial?: string) {
  const rows = new Map([['example-save', 'keep']]);
  if (initial !== undefined) rows.set(TRIAL_CONSENT_KEY, initial);
  return {
    rows,
    getItem: (key: string) => rows.get(key) ?? null,
    setItem: (key: string, value: string) => { rows.set(key, value); },
    removeItem: (key: string) => { rows.delete(key); },
  };
}

describe('TapTap 试玩协议与本地记录', () => {
  it('首次读取及不匹配的版本均需要主动同意，不改动任何存储', () => {
    for (const value of [undefined, '', '5.1.1', 'true', '{}', TRIAL_POLICY_VERSION + ' ']) {
      const store = memoryStore(value);
      const initial = [...store.rows];
      expect(readTrialConsent(store)).toBe('ask');
      expect([...store.rows]).toEqual(initial);
    }
  });

  it('同意只保存当前版本，重复同意和撤回都保留存档', () => {
    const store = memoryStore();
    for (let i = 0; i < 2; i++) {
      expect(setTrialConsent(true, store)).toBe(true);
      expect(readTrialConsent(store)).toBe('accepted');
      expect(store.getItem(TRIAL_CONSENT_KEY)).toBe(TRIAL_POLICY_VERSION);
    }
    expect(setTrialConsent(false, store)).toBe(true);
    expect(readTrialConsent(store)).toBe('ask');
    expect([...store.rows]).toEqual([['example-save', 'keep']]);
  });

  it('读写失败及静默丢弃都不能误判为完成', () => {
    const denied = (): never => { throw new Error('storage denied'); };
    const blank = memoryStore();
    expect(readTrialConsent({ ...blank, getItem: denied })).toBe('unavailable');
    expect(setTrialConsent(true, { ...blank, setItem: denied })).toBe(false);
    expect(setTrialConsent(true, { ...blank, setItem: () => {} })).toBe(false);
    const accepted = memoryStore(TRIAL_POLICY_VERSION);
    expect(setTrialConsent(false, { ...accepted, removeItem: denied })).toBe(false);
    expect(setTrialConsent(false, { ...accepted, removeItem: () => {} })).toBe(false);
    expect(readTrialConsent(accepted)).toBe('accepted');
  });

  it('页面包含平台服务、文件和本地记录说明，待填字段不能作为正式版', () => {
    const copy = TRIAL_DOCUMENTS.privacy.sections.flat().join('');
    for (const word of ['TapPlay', '本地', '剪贴板', '撤回', '未成年人']) expect(copy).toContain(word);
    expect(TRIAL_DOCUMENTS.terms.sections.flat().join('')).toContain('不会自动互通');
    if (TRIAL_METADATA.some(line => line.includes('待填写')) || TRIAL_POLICY_VERSION.includes('review')) {
      expect(TRIAL_POLICY_DRAFT).toBe(true);
    }
  });
});
