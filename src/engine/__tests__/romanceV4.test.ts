import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAPTERS, EXPRESSIONS, GIFTS, HEROINES, HEROINE_IDS, LOCATIONS } from '../../data/heroinesV4';
import { addManagerAffection } from '../managerEngine';
import {
  applyChapterChoice, createInitialRomanceState, evaluateGraduationEndings, getHeroineActivePerks, giveHeroineGift,
  migrateRomanceFromManagers, performDateAction, refreshMonthlyFreeDateActions, triggerHeroineChapter,
} from '../romanceEngine';
import { loadGameFromSlot, saveGameToSlot } from '../saveManager';
import { advanceOneMonth, createNewGameState } from '../seasonEngine';
import { getUnlockedCgIds, unlockMemorialCg } from '../v3MinigamesEngine';

function newGame() {
  return createNewGameState('', {
    name: '', gender: 'male', position: 'P',
    appearance: { hairStyle: 0, hairColor: '#1e293b', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
}

describe('v4 personal stories', () => {
  it('tracks manager level-ups without lowering a stronger v4 bond or conflating heartbeat with affection', () => {
    const state = newGame();
    expect(state.romance.shuyao.bondLevel).toBe(1);
    addManagerAffection(state, 'yuzhi', 35);
    expect(state.romance.shuyao).toMatchObject({ bondLevel: 3, heartbeat: 0 });
    const dated = performDateAction(state, 'shuyao', 'bund_clocktower');
    const heartbeat = dated.romance.shuyao.heartbeat;
    addManagerAffection(dated, 'yuzhi', 1);
    expect(dated.romance.shuyao).toMatchObject({ bondLevel: 4, heartbeat });
  });

  it('ships five distinct routes and independent, empty starting records', () => {
    const initial = createInitialRomanceState();
    expect([...HEROINE_IDS].sort()).toEqual(['lu_zhaoning', 'shuyao', 'wen_zhixia', 'xiaoxia', 'zhiqiu']);
    expect(HEROINE_IDS.map(id => HEROINES[id].name).sort()).toEqual(['林小夏', '苏知秋', '白书瑶', '温知夏', '陆昭宁'].sort());
    expect([...EXPRESSIONS].sort()).toEqual(['blush', 'happy', 'normal', 'surprised', 'tearful']);
    expect(new Set(HEROINE_IDS.flatMap(id => CHAPTERS[id].map(c => c.title))).size).toBe(25);
    for (const id of HEROINE_IDS) {
      expect(initial[id]).toMatchObject({ bondLevel: 0, heartbeat: 0, datesCount: 0, unlockedChapters: [], giftedIds: [] });
    }
    expect(initial.xiaoxia.unlockedChapters).not.toBe(initial.shuyao.unlockedChapters);
    expect(initial.zhiqiu.giftedIds).not.toBe(createInitialRomanceState().zhiqiu.giftedIds);
  });

  it.each(HEROINE_IDS)('enforces ordered, one-time choices and both graduation outcomes for %s', id => {
    const route = CHAPTERS[id];
    expect(route).toHaveLength(5);
    expect(route[2].choices).toHaveLength(3);
    expect(route[4].love?.length).toBeGreaterThan(0);
    expect(route[4].partners?.length).toBeGreaterThan(0);
    let state = newGame();
    state.romance[id].bondLevel = 1;
    const firstPerk = getHeroineActivePerks(state, id);
    expect(firstPerk.percent).toBeGreaterThan(0);
    expect(firstPerk.guard).toBe(false);
    expect(applyChapterChoice(state, id, 2, 0)).toBe(state);
    for (const act of [1, 2, 3, 4]) {
      const chapter = route[act - 1];
      expect(chapter.lines.length).toBeGreaterThan(0);
      for (const line of chapter.lines) expect(EXPRESSIONS).toContain(line.expression);
      expect(triggerHeroineChapter(state, id)).toBe(act);
      expect(applyChapterChoice(state, id, act, -1)).toBe(state);
      const before = structuredClone(state.romance);
      const branches = chapter.choices.map((choice, index) => {
        const next = applyChapterChoice(state, id, act, index);
        expect(next.romance[id].heartbeat).toBe(Math.max(0, Math.min(100, before[id].heartbeat + choice.heartbeat)));
        expect(next.romance[id].bondLevel).toBe(Math.min(5, before[id].bondLevel + choice.bond));
        expect(next.romance[id].unlockedChapters).toContain(act);
        expect(applyChapterChoice(next, id, act, index)).toBe(next);
        return next;
      });
      expect(state.romance).toEqual(before);
      state = branches.find(next => next.romance[id].bondLevel === act + 1)!;
      expect(state).toBeDefined();
    }
    expect(state.romance[id].outfit).not.toBe(createInitialRomanceState()[id].outfit);
    expect(getHeroineActivePerks(state, id)).toMatchObject({ guard: true, maxed: true });
    expect(getHeroineActivePerks(state, id).percent).toBeGreaterThan(firstPerk.percent);
    expect(triggerHeroineChapter(state, id)).toBeNull();
    expect(applyChapterChoice(state, id, 5, 0)).toBe(state);
    state.graduated = true;
    for (const [heartbeat, endingType] of [[79, 'youth_partners'], [80, 'true_love']] as const) {
      state.romance[id].heartbeat = heartbeat;
      expect(evaluateGraduationEndings(state).endings[id]).toBe(endingType);
      expect(triggerHeroineChapter(state, id)).toBe(5);
      const result = applyChapterChoice(state, id, 5, 0);
      expect(result.romance[id].endingType).toBe(endingType);
      expect(result.romance[id].confessed).toBe(endingType === 'true_love');
      expect(triggerHeroineChapter(result, id)).toBeNull();
    }
  });

  it('allows only one graduation choice even when two routes qualify', () => {
    const state = newGame();
    state.graduated = true;
    for (const route of [state.romance.shuyao, state.romance.lu_zhaoning]) {
      route.bondLevel = 5;
      route.heartbeat = 100;
      route.unlockedChapters = [1, 2, 3, 4];
    }
    expect(applyChapterChoice(state, 'shuyao', 5, 1)).toBe(state);
    const chosen = applyChapterChoice(state, 'shuyao', 5, 0);
    expect(chosen.romance.shuyao.endingType).toBe('true_love');
    expect(applyChapterChoice(chosen, 'lu_zhaoning', 5, 0)).toBe(chosen);
    expect(performDateAction(chosen, 'lu_zhaoning', 'bund_clocktower')).toBe(chosen);
  });

  it('can reach true love from Lv.0 through actual weekends, chapter choices and the season clock', () => {
    let state = newGame();
    const id = 'wen_zhixia';
    expect(triggerHeroineChapter(state, id)).toBeNull();
    for (let month = 0; month < 36; month++) {
      if (month < 5) state = performDateAction(state, id, 'wutong_cafe', 'play');
      const act = triggerHeroineChapter(state, id);
      if (act !== null) {
        expect(act).toBeLessThan(5);
        state = applyChapterChoice(state, id, act, 0);
      }
      const { reachedGraduation } = advanceOneMonth(state);
      expect(reachedGraduation).toBe(month === 35);
    }
    expect(triggerHeroineChapter(state, id)).toBe(5);
    const result = applyChapterChoice(state, id, 5, 0);
    expect(result.romance[id]).toMatchObject({ datesCount: 5, endingType: 'true_love', unlockedChapters: [1, 2, 3, 4, 5] });
  });

  it('requires U18 gold AND three Lv.4 bonds, independently of heartbeat and romance eligibility', () => {
    const state = newGame();
    state.graduated = true;
    state.romance.xiaoxia.bondLevel = 5;
    state.romance.wen_zhixia.bondLevel = 4;
    state.romance.lu_zhaoning.bondLevel = 4;
    state.romance.lu_zhaoning.heartbeat = 100;
    expect(evaluateGraduationEndings(state).secret).toBe(false);
    state.u18WorldCupWon = true;
    expect(evaluateGraduationEndings(state)).toMatchObject({ secret: true, endings: { lu_zhaoning: null } });
    state.romance.lu_zhaoning.bondLevel = 3;
    expect(evaluateGraduationEndings(state).secret).toBe(false);
  });
});

describe('v4 weekends', () => {
  it('rewards matching date preferences and gives the limited pin only once', () => {
    const state = newGame();
    const favorite = performDateAction(state, 'xiaoxia', 'riverside_walk', 'play');
    const neutral = performDateAction(state, 'xiaoxia', 'wutong_cafe', 'play');
    const quiet = performDateAction(state, 'xiaoxia', 'riverside_walk', 'listen');
    expect(favorite.romance.xiaoxia.heartbeat).toBeGreaterThan(neutral.romance.xiaoxia.heartbeat);
    expect(favorite.romance.xiaoxia.heartbeat).toBeGreaterThan(quiet.romance.xiaoxia.heartbeat);
    const shopping = performDateAction(state, 'xiaoxia', 'nanjing_west_shop');
    const repeat = refreshMonthlyFreeDateActions({ ...shopping, month: 10, totalMonthsElapsed: 1 });
    const twice = performDateAction(repeat, 'xiaoxia', 'nanjing_west_shop');
    expect(twice.romance.xiaoxia.giftedIds).toEqual(['limited_pin']);
    const [first, second] = twice.freeDateState.history;
    expect(first.gain).toBeGreaterThan(second.gain);
  });

  it('spends exactly one shared action without consuming training or club actions and refreshes at rollover', () => {
    const state = newGame();
    state.month = 12;
    state.totalMonthsElapsed = 3;
    const start = refreshMonthlyFreeDateActions(state);
    const before = structuredClone(start);
    const dated = performDateAction(start, 'wen_zhixia', 'wutong_cafe', 'listen');
    expect(start).toEqual(before);
    expect(dated.romance.wen_zhixia).toMatchObject({ bondLevel: 1, datesCount: 1 });
    expect(dated.romance.wen_zhixia.heartbeat).toBeGreaterThan(0);
    expect(dated.freeDateState.history).toHaveLength(1);
    expect(dated.freeDateState.actionsLeftThisMonth).toBe(0);
    expect(dated.activitiesUsedThisMonth).toBe(start.activitiesUsedThisMonth);
    expect(dated.dayProgress).toBe(start.dayProgress);
    expect(dated.totalMonthsElapsed).toBe(3);
    expect(performDateAction(dated, 'xiaoxia', 'riverside_walk')).toBe(dated);
    expect(giveHeroineGift(dated, 'shuyao', GIFTS[0].id)).toBe(dated);
    expect(refreshMonthlyFreeDateActions(dated).freeDateState.actionsLeftThisMonth).toBe(0);
    advanceOneMonth(dated);
    expect(dated.month).toBe(1);
    expect(dated.freeDateState.actionsLeftThisMonth).toBe(1);
    expect(dated.freeDateState.history).toHaveLength(1);
    advanceOneMonth(dated);
    expect(dated.freeDateState.actionsLeftThisMonth).toBe(1);
  });

  it('gates rooftop at 50 and lantern festival to July/August, with all six spots usable', () => {
    const state = newGame();
    state.romance.xiaoxia.heartbeat = 49;
    expect(performDateAction(state, 'xiaoxia', 'school_rooftop')).toBe(state);
    expect(performDateAction(state, 'xiaoxia', 'chenghuang_festival')).toBe(state);
    expect(new Set(LOCATIONS.map(l => l.id)).size).toBe(6);
    state.romance.xiaoxia.heartbeat = 50;
    for (const month of [7, 8]) {
      const summer = refreshMonthlyFreeDateActions({ ...state, month, totalMonthsElapsed: month + 3 });
      for (const spot of LOCATIONS) {
        expect(performDateAction(summer, 'xiaoxia', spot.id, 'play').romance.xiaoxia.datesCount).toBe(1);
      }
    }
  });

  it.each(HEROINE_IDS)('prefers the right gift for %s and rejects invalid or unaffordable gifts atomically', id => {
    const state = newGame();
    const preferred = GIFTS.find(g => g.preferred === id)!;
    const neutral = GIFTS.find(g => g.preferred !== id)!;
    state.funds = 10000;
    const before = structuredClone(state);
    const gift = giveHeroineGift(state, id, preferred.id);
    const other = giveHeroineGift(state, id, neutral.id);
    expect(gift.romance[id].heartbeat).toBeGreaterThan(other.romance[id].heartbeat);
    expect(gift.romance[id].bondLevel).toBe(state.romance[id].bondLevel + 1);
    expect(gift.romance[id].giftedIds).toContain(preferred.id);
    expect(gift.funds).toBe(state.funds - preferred.cost);
    expect(performDateAction(gift, id, 'bund_clocktower')).toBe(gift);
    expect(giveHeroineGift(state, id, 'unknown')).toBe(state);
    expect(state).toEqual(before);
    state.funds = preferred.cost - 1;
    expect(giveHeroineGift(state, id, preferred.id)).toBe(state);
    state.funds = preferred.cost;
    state.romance[id].bondLevel = 5;
    state.romance[id].heartbeat = 99;
    expect(giveHeroineGift(state, id, preferred.id).romance[id]).toMatchObject({ bondLevel: 5, heartbeat: 100 });
  });
});

describe('v4 save hydration', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('loads a pre-v3 slot without World Cup, story, negotiation or romance fields', () => {
    const state = {
      ...newGame(), version: 1, romance: undefined, freeDateState: undefined, storyState: undefined,
      u18WorldCupWon: undefined, negotiationBlockedMonths: undefined, negotiationBonusClaimedIds: undefined,
    };
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ state }) });
    const loaded = loadGameFromSlot('slot3')!;
    expect(loaded.romance).toEqual(migrateRomanceFromManagers(state.managers));
    expect(loaded.freeDateState.actionsLeftThisMonth).toBe(1);
    expect(loaded.storyState.completedNodeIds).toBeDefined();
    expect(evaluateGraduationEndings(loaded).secret).toBe(false);
  });

  it('maps v3 manager IDs, preserves legacy progress and gallery, and never refills a saved weekend twice', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    unlockMemorialCg('cg_yuzhi');
    const legacy = { ...newGame(), version: 1, romance: undefined, freeDateState: undefined };
    Object.assign(legacy.managers.xiaoxia, { level: 2, affection: 28 });
    Object.assign(legacy.managers.zhiqiu, { level: 4, affection: 65 });
    Object.assign(legacy.managers.yuzhi, { level: 5, affection: 99, seenStoryLevels: [2, 3, 4] });
    legacy.u18WorldCupWon = true;
    legacy.roster[0].careerHits = 47;
    storage.set('baseball_academy_save_v1_slot1', JSON.stringify({ state: legacy }));
    const loaded = loadGameFromSlot('slot1')!;
    expect(loaded.version).toBe(4);
    expect(loaded.romance).toMatchObject({
      xiaoxia: { bondLevel: 2 }, zhiqiu: { bondLevel: 4 }, shuyao: { bondLevel: 5 },
      wen_zhixia: { bondLevel: 0 }, lu_zhaoning: { bondLevel: 0 },
    });
    expect(loaded.managers).toEqual(legacy.managers);
    expect(loaded.roster[0].careerHits).toBe(47);
    expect(loaded.u18WorldCupWon).toBe(true);
    expect(loaded.freeDateState).toMatchObject({ actionsLeftThisMonth: 1, history: [] });
    const dated = performDateAction(loaded, 'lu_zhaoning', 'bund_clocktower');
    const progressed = applyChapterChoice(dated, 'lu_zhaoning', 1, 0);
    expect(migrateRomanceFromManagers(progressed.managers, progressed.romance)).toEqual(progressed.romance);
    expect(saveGameToSlot('slot2', progressed)).toBe(true);
    const resumed = loadGameFromSlot('slot2')!;
    expect(resumed.romance).toEqual(progressed.romance);
    expect(resumed.freeDateState).toEqual(progressed.freeDateState);
    expect(resumed.freeDateState.actionsLeftThisMonth).toBe(0);
    expect(getUnlockedCgIds()).toContain('cg_yuzhi');
  });
});
