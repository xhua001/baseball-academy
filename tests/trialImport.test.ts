import { enterDynastyMode, completeFreshmanDraft } from '../src/engine/dynastyEngine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewGameState } from '../src/engine/seasonEngine';
import { exportSaveJson, loadGameFromSlot, saveGameToSlot, SAVE_KEY_PREFIX } from '../src/engine/saveManager';
import {
  commitTrialImport, hasTrialRestore, previewTrialImport, restoreTrialImport, TRIAL_IMPORT_LIMIT,
} from '../src/engine/trialImport';

const auto = SAVE_KEY_PREFIX + 'auto';

function fresh(schoolName: string) {
  return createNewGameState(schoolName, {
    name: '陆明轩', gender: 'male', position: 'P',
    appearance: { hairStyle: 0, hairColor: '#1f2937', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
}

describe('TapTap current-game JSON backup and one-step undo', () => {
  let data: Map<string, string>;
  let blocked: string | null;
  let silent: boolean;
  beforeEach(() => {
    data = new Map();
    blocked = null;
    silent = false;
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (silent && key === auto) return;
        if (key === blocked || blocked === '*') throw new Error('QuotaExceededError');
        data.set(key, value);
      },
      removeItem: (key: string) => data.delete(key),
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('allows a graduating class before the September draft but not an empty playable team', () => {
    const game = fresh('同届毕业');
    game.year = 3;
    game.graduated = true;
    game.roster.forEach(p => { p.grade = 3; });
    expect(enterDynastyMode(game)).toBeTruthy();
    expect(game.roster).toHaveLength(0);
    const restored = previewTrialImport(exportSaveJson(game))!;
    expect(restored.dynasty.alumniRoster.length).toBeGreaterThan(0);
    const picks = restored.dynasty.pendingDraftProspects.slice(0, 3).map(p => p.id);
    expect(completeFreshmanDraft(restored, picks).ok).toBe(true);
    expect(restored.roster.length).toBeGreaterThanOrEqual(9);
    game.dynasty.draftCompletedYear = game.year;
    expect(previewTrialImport(exportSaveJson(game))).toBeNull();
    game.dynasty.draftCompletedYear = 0;
    game.dynasty.pendingDraftProspects[0].id = 'mismatch';
    expect(previewTrialImport(exportSaveJson(game))).toBeNull();
  });

  it('previews a v5.1 backup without persisting anything on cancel, including trophies', () => {
    const game = fresh('来访队');
    game.trophies.push({ year: 2, tournament: '夏季总决赛', title: '冠军' });
    const before = new Map(data);
    expect(previewTrialImport(exportSaveJson(game))?.schoolName).toBe('来访队');
    expect(hasTrialRestore()).toBe(false);
    expect(data).toEqual(before);
  });

  it('rejects partial or future files, invalid actors, dates, numeric overflows, and unsafe keys', () => {
    const current = fresh('本校');
    saveGameToSlot('auto', current);
    const before = new Map(data);
    const raw = exportSaveJson(fresh('其他学校'));
    const bad = ['{', JSON.stringify(current), raw.replace('"funds": 1600', '"funds": 1e999'),
      raw.replace('"schoolName":', '"__proto__": {}, "schoolName":'), ' '.repeat(TRIAL_IMPORT_LIMIT) + raw];
    const file = JSON.parse(raw);
    const s = file.state;
    bad.push(JSON.stringify({ ...file, schemaVersion: 8 }), JSON.stringify({ ...file, format: 'invalid' }));
    for (const patch of [
      { month: 0 }, { year: 1.2 }, { gridWidth: 100000 }, { points: null }, { schoolName: '   ' },
      { roster: [] }, { roster: [s.roster[0], s.roster[0]] }, { roster: [{ ...s.roster[0], stats: {} }] },
      { managers: {} }, { facilities: [null] }, { activeBracket: {} }, { expedition: {} },
    ]) {
      bad.push(JSON.stringify({ ...file, state: { ...s, ...patch } }));
    }
    for (const sample of bad) expect(commitTrialImport(sample, current)).toBeNull();
    expect(data).toEqual(before);
  });

  it('restores the exact previous auto slot and the unsaved current run without touching manual slots', () => {
    const game = fresh('进行中');
    game.funds = 123;
    saveGameToSlot('auto', fresh('之前自动档'));
    saveGameToSlot('slot1', fresh('手动档'));
    const manual = data.get(SAVE_KEY_PREFIX + 'slot1');
    const oldAuto = data.get(auto);
    const raw = exportSaveJson(fresh('导入档'));
    expect(commitTrialImport(raw, game)?.schoolName).toBe('导入档');
    expect(loadGameFromSlot('auto')?.schoolName).toBe('导入档');
    expect(hasTrialRestore()).toBe(true);
    game.funds = 444;
    expect(restoreTrialImport()).toMatchObject({ schoolName: '进行中', funds: 123 });
    expect(data.get(auto)).toBe(oldAuto);
    expect(data.get(SAVE_KEY_PREFIX + 'slot1')).toBe(manual);
    expect(restoreTrialImport()).toBeNull();
  });

  it('undoes to an absent auto slot and makes the latest successful import the only undo step', () => {
    const state = fresh('一');
    const raw = exportSaveJson(fresh('二'));
    expect(commitTrialImport(raw, state)).not.toBeNull();
    expect(restoreTrialImport()?.schoolName).toBe('一');
    expect(data.has(auto)).toBe(false);
    const second = commitTrialImport(raw, state)!;
    expect(commitTrialImport(exportSaveJson(fresh('三')), second)).not.toBeNull();
    expect(restoreTrialImport()?.schoolName).toBe('二');
    expect(loadGameFromSlot('auto')?.schoolName).toBe('二');
    expect(hasTrialRestore()).toBe(false);
  });

  it('protects the original on insufficient storage and detects a silently dropped write', () => {
    const first = fresh('一');
    saveGameToSlot('auto', first);
    const before = new Map(data);
    const raw = exportSaveJson(fresh('二'));
    blocked = '*';
    expect(commitTrialImport(raw, first)).toBeNull();
    expect(data).toEqual(before);
    blocked = null;
    silent = true;
    expect(commitTrialImport(raw, first)).toBeNull();
    expect(data).toEqual(before);
  });

  it('keeps the previous undo if a second import or a restore fails', () => {
    const first = fresh('一');
    saveGameToSlot('auto', first);
    const second = commitTrialImport(exportSaveJson(fresh('二')), first)!;
    const before = new Map(data);
    blocked = auto;
    expect(commitTrialImport(exportSaveJson(fresh('三')), second)).toBeNull();
    expect(restoreTrialImport()).toBeNull();
    expect(data).toEqual(before);
    blocked = null;
    expect(restoreTrialImport()?.schoolName).toBe('一');
  });
});
