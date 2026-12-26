import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnnualAwardsModal } from '../src/components/AnnualAwardsModal';
import { GraduationModal, MatchSelectModal, SettingsModal } from '../src/components/GameModals';
import { ScheduleBoard } from '../src/components/ScheduleModal';
import { RIVAL_SCHOOLS } from '../src/data/rivals';
import { advanceOneMonth, computeGraduationReport, createKoshienBracket, createNewGameState,
  estimateMonthlyPoints, finishGraduation, isSlotBlockedByOfficialEvent } from '../src/engine/seasonEngine';
import { canDeferGraduationAwards, getPendingMatchesForCurrentMonth } from '../src/engine/managementEngine';
import { loadGameFromSlot, loadNewGamePlusData, loadSettings, saveGameToSlot } from '../src/engine/saveManager';
import { getEffectiveStats, getTeamRating } from '../src/engine/protagonist';
import { getStatCapsForPlayer } from '../src/engine/progressionEngine';
import { createMatchState, duelEquipment, stepMatchPlateAppearance, pitchingProbabilities,
  homeRunProbability } from '../src/engine/matchEngine';
import { shouldShowHomeRunPortrait } from '../src/engine/animationV4';
import { autoPlaceFacilityOnCampus, computeMonthlyCampusSummary, detectActiveCombos, findOptimalFacilityPlacement, placeFacilityOnCampus } from '../src/engine/campusEngine';
import { applyHonorWallBenefits, ensureHonorIdentity, getHonorWall, getHonorWallBenefits, HONOR_WALL_KEY, syncHonorWall } from '../src/engine/honorWallStore';
import { claimAnnualAwards, evaluateAnnualAwards, isHomeAward, seasonOf } from '../src/engine/awardsEngine';
import { advanceExpedition, recommendExpeditionTeam, startExpedition } from '../src/engine/expeditionEngine';

const game = () => createNewGameState('申江', {
  name: '华堂堂', gender: 'male', position: 'P',
  appearance: { hairStyle: 1, hairColor: '#333', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
});

function mockStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  return data;
}

afterEach(() => vi.unstubAllGlobals());

describe('Graduation and the school calendar', () => {
  it('P0-1 banks the ending before Free Play, settles August once and preserves the original graduation on NG+', () => {
    mockStorage();
    const state = game();
    state.year = 3;
    state.month = 8;
    state.totalMonthsElapsed = 35;
    state.freeDateState = { lastDateMonthKey: '3-8', actionsLeftThisMonth: 0, history: [] };
    state.weather = 'snowy';
    state.trophies = [{ tournament: '夏季总决赛', year: 3, title: '冠军' }];
    seasonOf(state.roster[0]).hr = 8;
    expect(advanceOneMonth(state).reachedGraduation).toBe(true);
    expect(seasonOf(state.roster[0]).hr).toBe(8);
    state.romance.wen_zhixia.endingType = 'true_love';
    const { funds, points } = structuredClone(state);
    const ng = finishGraduation(state, 'free_play', 'xiaoxia')!;
    expect(loadNewGamePlusData()).toEqual(ng);
    expect(ng.hallOfFame[0].endingManagerName).toBe('温知夏');
    expect(ng.heirloomEquipmentIds).toEqual(['heirloom_zhixia']);
    expect(getHonorWall().heirlooms).toEqual(ng.heirloomEquipmentIds);
    expect(getHonorWall().cups).toHaveLength(1);
    expect(state).toMatchObject({ graduated: false, freePlayMode: true, month: 9, dayProgress: 0,
      totalMonthsElapsed: 36, funds, points, matchThisMonthDone: false, completedPeriodsThisMonth: [],
      activeBracket: null, freeDateState: { actionsLeftThisMonth: 1, lastDateMonthKey: '3-9' } });
    expect(['sunny', 'rainy']).toContain(state.weather);
    expect(seasonOf(state.roster[0]).hr).toBe(0);
    expect(finishGraduation(state, 'free_play')).toBeNull();
    advanceOneMonth(state);
    expect(state.month).toBe(10);
    expect(saveGameToSlot('slot1', state)).toBe(true);
    const reloaded = loadGameFromSlot('slot1')!;
    expect(finishGraduation(reloaded, 'new_game_plus')).toEqual(ng);
    expect(loadNewGamePlusData().playthroughCount).toBe(1);
  });

  it('P0-1 keeps the ceremony open on quota failure and allows a retry without automatic legacy selection', () => {
    const state = game();
    state.graduated = true;
    state.month = 8;
    state.year = 3;
    state.managers.xiaoxia.level = 5;
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw Error('quota'); } });
    expect(finishGraduation(state, 'free_play')).toBeNull();
    expect(state).toMatchObject({ graduated: true, freePlayMode: false, month: 8 });
    mockStorage();
    expect(finishGraduation(state, 'new_game_plus')).toMatchObject({
      playthroughCount: 1, unlockedEndingManagerIds: [], heirloomEquipmentIds: [],
    });
    expect(finishGraduation(state, 'new_game_plus', 'xiaoxia')).toMatchObject({
      playthroughCount: 1, unlockedEndingManagerIds: ['xiaoxia'], heirloomEquipmentIds: ['heirloom_xiaoxia'],
    });
  });

  it('P0-3 guards U18 independently of the bracket and defers only for the final August', () => {
    const state = game();
    state.month = 8;
    state.matchThisMonthDone = true;
    expect(canDeferGraduationAwards(state)).toBe(false);
    expect(getPendingMatchesForCurrentMonth(state)).toEqual([]);
    state.year = 3;
    expect(getPendingMatchesForCurrentMonth(state)).toEqual([expect.stringContaining('U18')]);
    expect(canDeferGraduationAwards(state)).toBe(true);
    state.activeBracket = createKoshienBracket(state, 'summer');
    expect(getPendingMatchesForCurrentMonth(state)).toHaveLength(2);
    state.u18WorldCupWon = true;
    expect(canDeferGraduationAwards(state)).toBe(true);
    state.activeBracket = null;
    expect(getPendingMatchesForCurrentMonth(state)).toHaveLength(0);
    expect(canDeferGraduationAwards(state)).toBe(false);
    state.freePlayMode = true;
    state.u18WorldCupWon = false;
    expect(getPendingMatchesForCurrentMonth(state)).toEqual([]);
  });

  it('P1-7/13 includes forging and the strongest personal route in graduation scoring', () => {
    const state = game();
    state.roster = [state.roster[0]];
    state.equipmentStars = { titanium_bat: 5, ace_glove: 5, light_cleats: 5, victory_charm: 5 };
    const initial = computeGraduationReport(state);
    expect(initial.teamRating).toBe(getTeamRating(state.roster, state.equipmentStars));
    expect(initial.teamRating).toBeGreaterThan(getTeamRating(state.roster));
    const route = state.romance.lu_zhaoning;
    route.bondLevel = 5;
    const close = computeGraduationReport(state);
    expect(close.totalScore).toBeGreaterThan(initial.totalScore);
    route.heartbeat = 100;
    expect(computeGraduationReport(state).totalScore).toBeGreaterThan(close.totalScore);
  });

  it('P1-11 reserves all three periods of each tournament month', () => {
    for (const period of ['early', 'mid', 'late'] as const) {
      for (const month of [1, 5, 8, 10]) expect(isSlotBlockedByOfficialEvent(month, period)).toBeTruthy();
      expect(isSlotBlockedByOfficialEvent(11, period)).toBeNull();
    }
  });
});

describe('P1-13 · legacy storage safety', () => {
  it('merges default settings, clamps volumes and retains explicit zero and false', () => {
    const data = mockStorage();
    const key = 'baseball_academy_settings_v1';
    const defaults = loadSettings();
    for (const corrupt of ['{', 'null', '[]', '42']) {
      data.set(key, corrupt);
      expect(loadSettings()).toEqual(defaults);
    }
    data.set(key, JSON.stringify({ bgmEnabled: false, voiceVolume: 0, fpsCap: 30 }));
    expect(loadSettings()).toEqual({ ...defaults, bgmEnabled: false, voiceVolume: 0, fpsCap: 30 });
    data.set(key, JSON.stringify({ sfxVolume: -9, voiceVolume: 7, bgmVolume: 'loud', fpsCap: 0 }));
    expect(loadSettings()).toMatchObject({ bgmVolume: 0.35, sfxVolume: 0, voiceVolume: 1, fpsCap: 60 });
    data.set('baseball_academy_ngplus_v1', JSON.stringify({
      discoveredComboIds: ['legend_axis'], heirloomEquipmentIds: null, hallOfFame: [null], playthroughCount: '3',
    }));
    expect(loadNewGamePlusData()).toEqual({ discoveredComboIds: ['legend_axis'], heirloomEquipmentIds: [],
      hallOfFame: [], playthroughCount: 0, unlockedEndingManagerIds: [] });
  });

  it('rehydrates 3+5 slots before stars, returns overflow to stock, and never mints duplicate items on reload', () => {
    const data = mockStorage();
    const state = game();
    state.inventoryEquipment = ['missing'];
    state.equipmentStock = { bamboo_bat: 2 };
    state.equipmentStars = { bamboo_bat: 99, canvas_glove: -2, missing: 5 };
    const valid = ['bamboo_bat', 'canvas_glove', 'light_cleats', 'sweat_wristband', 'victory_charm',
      'polarized_visor', 'shin_leg_guard', 'titanium_neck_loop'];
    state.roster[0].equipmentIds = [...valid, 'missing', 'bamboo_bat', 'titanium_bat', 'heirloom_zhixia'];
    data.set('baseball_academy_save_v1_slot1', JSON.stringify({ state }));
    const loaded = loadGameFromSlot('slot1')!;
    expect(loaded.roster[0].equipmentIds).toEqual(valid);
    expect(loaded.inventoryEquipment).toEqual(Object.keys(loaded.equipmentStock));
    expect(loaded.equipmentStock).toMatchObject({ bamboo_bat: 2, titanium_bat: 1, heirloom_zhixia: 1 });
    expect(loaded.equipmentStars).toMatchObject({ bamboo_bat: 5, canvas_glove: 1, heirloom_zhixia: 1 });
    expect(loaded.equipmentStars).not.toHaveProperty('missing');
    expect(saveGameToSlot('slot1', loaded)).toBe(true);
    expect(loadGameFromSlot('slot1')?.equipmentStock).toEqual(loaded.equipmentStock);
  });
});

describe('Phase 0 dialog content', () => {
  const noop = () => {};

  it('P0-3 offers deferral and a direct U18 entry until the final tournaments are finished', () => {
    const state = game();
    state.year = 3;
    state.month = 8;
    const awards = () => renderToStaticMarkup(createElement(AnnualAwardsModal, {
      state, canDefer: canDeferGraduationAwards(state), onClaim: noop, onDefer: noop,
    }));
    expect(awards()).toContain('暂缓领奖 · 返回备战大赛');
    expect(awards()).toContain('前往 U18 世界大赛');
    state.u18WorldCupWon = true;
    state.matchThisMonthDone = true;
    expect(awards()).not.toContain('暂缓领奖');
    expect(awards()).not.toContain('前往 U18');
  });

  it('P1-11 displays September first, the correct exams and the new calendar events', () => {
    const html = renderToStaticMarkup(createElement(ScheduleBoard, {
      state: game(), onUpdateState: noop, onStartMatch: noop,
    }));
    const cards = html.split('class="schedule-month-head"').slice(1);
    expect(cards.map(card => Number(card.match(/<b>(\d+)月/)?.[1]))).toEqual([9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(cards[1]).toContain('国庆杯（整月）');
    expect(cards[2]).toContain('期中考试');
    expect(cards[4]).toContain('新年全国杯（整月）');
    expect(cards[9]).toContain('期末考试');
    expect(cards[9]).toContain('全明星');
    expect(cards[11]).toContain('年度大赏');
  });

  it.each([1, 5, 8, 10])('P1-11 disables practice in the match picker during month %i', month => {
    const state = game();
    state.month = month;
    state.activeBracket = createKoshienBracket(state, 'summer');
    const html = renderToStaticMarkup(createElement(MatchSelectModal, { state, onStartMatch: noop, onClose: noop }));
    expect(html).toContain('查看 32 强对阵图');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>全国赛期间暂不可约<\/button>/);
    expect(html).not.toContain('发起练习赛');
  });

  it('P1-13 names both unread endings and suppresses automatic legacy selection', () => {
    const state = game();
    state.graduated = true;
    state.managers.xiaoxia.level = 5;
    for (const id of ['wen_zhixia', 'lu_zhaoning'] as const) {
      state.romance[id].bondLevel = 5;
      state.romance[id].unlockedChapters = [1, 2, 3, 4];
    }
    const ceremony = () => renderToStaticMarkup(createElement(GraduationModal, {
      state, report: computeGraduationReport(state), onNewGamePlus: noop, onContinueFreePlay: noop,
      onRomance: noop, onArchive: noop, onEpilogue: noop,
    }));
    expect(ceremony()).toMatch(/第 5 幕尚未领取.*温知夏.*陆昭宁/);
    expect(ceremony()).not.toContain('告白纪念 CG');
    state.romance.lu_zhaoning.endingType = 'youth_partners';
    expect(ceremony()).not.toContain('第 5 幕尚未领取');
  });

  it('P0-1/P1-13 keeps inheritance accessible in Free Play settings with three volume controls', () => {
    const settings = (free: boolean) => renderToStaticMarkup(createElement(SettingsModal, {
      settings: loadSettings(), saveSlots: [], onUpdateSettings: noop, onSaveSlot: noop, onClose: noop,
      onReturnTitle: noop, onStartInherited: free ? noop : undefined,
    }));
    expect(settings(true).match(/type="range"/g)).toHaveLength(3);
    expect(settings(true)).toContain('开启二周目继承');
    expect(settings(false)).not.toContain('开启二周目继承');
  });
});

describe('Phase 0 match and equipment balance', () => {
  function fixture(items: string[] = []) {
    const state = createNewGameState('测试学院', {
      name: '测试', gender: 'male', position: 'P',
      appearance: { hairStyle: 0, hairColor: '#222', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
    });
    const ace = state.roster[0];
    Object.assign(ace, { equipmentIds: items, battingOrder: 1, isStartingPitcher: true, traits: [], pitches: [] });
    Object.assign(ace.stats, { velocity: 135, control: 50, breaking: 50, stamina: 80 });
    state.roster = [ace];
    const match = createMatchState(state, { ...RIVAL_SCHOOLS[0], teamRating: 88 }, 'summer', '决赛');
    return { state, ace, match };
  }

  afterEach(() => { vi.restoreAllMocks(); });

  it('P0-5 raises starting spirit and restores it only once per change of sides below the 60-point tactic cost', () => {
    const { state, match } = fixture(['heirloom_xiaoxia']);
    expect(match.spiritGauge).toBe(fixture().match.spiritGauge + 15);
    match.rivalScore = 1;
    match.spiritGauge = 60;
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    stepMatchPlateAppearance(match, state, 'youth_spirit', true);
    expect(match.spiritGauge).toBe(45);
    stepMatchPlateAppearance(match, state, 'intentional_walk', true);
    expect(match.spiritGauge).toBe(45);
    match.outs = 2;
    match.spiritGauge = 1;
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.spiritGauge).toBe(53);
    match.outs = 2;
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.spiritGauge).toBe(59);
  });

  it('P0-6 scales only excess velocity, caps stacked heirlooms and keeps non-K outs available', () => {
    const { state, match, ace } = fixture(['heirloom_zhixia', 'heirloom_zhaoning']);
    const stats = getEffectiveStats(ace, state.equipmentStars);
    expect(duelEquipment(state, ace, match).stats.velocity).toBeCloseTo(108 + (stats.velocity - 108) * 1.16 * 1.18);
    ace.stats.velocity = 150;
    expect(duelEquipment(state, ace, match).stats.velocity).toBe(168);
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.95).mockReturnValue(0.825);
    stepMatchPlateAppearance(match, state, null, true);
    expect(ace.careerStrikeouts).toBe(0);
    expect(match.boxScore.pitchers[ace.id].strikeouts).toBe(0);
    expect(match.outs).toBe(1);
    expect(match.lastPlayAnim.pitchVelocity).toBe(156);
  });

  it('P0-6 avoids fatigue at 27/105 even with the temporary highlight stamina bonus', () => {
    const { state, match, ace } = fixture(['heirloom_zhixia']);
    match.pitcherStaminaLeft = 27;
    const { velocity, control, breaking } = duelEquipment(state, ace, match).stats;
    const power = (velocity - 108) * 1.35 + (control + breaking) * 0.45;
    const healthy = pitchingProbabilities(power, 88).hitProb;
    const tired = pitchingProbabilities(power - 16, 88).hitProb;
    vi.spyOn(Math, 'random').mockReturnValue((healthy + tired) / 2);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.rivalHits).toBe(0);
    expect(match.lastPlayAnim.pitchVelocity).toBe(135);
  });

  it.each([4, 5])('P0-7 grants a double play and its cut-in only at five stars, fielder glove ★%i', stars => {
    const { state, match, ace } = fixture();
    state.roster.push({ ...structuredClone(ace), id: 'shortstop', position: 'SS',
      isStartingPitcher: false, battingOrder: 2, equipmentIds: ['ace_glove'] });
    state.equipmentStars = { ace_glove: stars };
    match.bases[0] = true;
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValueOnce(0.99).mockReturnValue(0.09);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.outs).toBe(stars === 5 ? 2 : 1);
    expect(match.bases[0]).toBe(stars !== 5);
    expect(match.lastCutin?.title).toBe(stars === 5 ? '双杀连线' : undefined);
  });

  it('P1-6 preserves forging gains beyond the shared growth cap for all player tiers', () => {
    const { ace } = fixture(['titanium_bat']);
    for (const [rarity, special, cap] of [
      ['R', false, 99], ['SR', false, 99], ['SSR', false, 110], ['SSR', true, 115],
    ] as const) {
      Object.assign(ace, { rarity, isEasterEggSSR: special, statCapBonus: 5 });
      const { statCap } = getStatCapsForPlayer(ace);
      expect(statCap).toBe(cap + 5);
      ace.stats.power = statCap;
      let previous = statCap;
      for (let stars = 1; stars <= 5; stars++) {
        const power = getEffectiveStats(ace, { titanium_bat: stars }).power;
        expect(power).toBeGreaterThan(previous);
        expect(power).toBeLessThanOrEqual(statCap + 20);
        previous = power;
      }
    }
  });

  it('P1-6 suppresses elite hitters smoothly beyond the former floor and bounds both HR curves', () => {
    for (const opponent of [88, 94, 108]) {
      let last = pitchingProbabilities(118, opponent);
      for (const power of [120, 135, 150, 175, 200]) {
        const next = pitchingProbabilities(power, opponent);
        expect(next.hitProb).toBeLessThan(last.hitProb);
        expect(next.hrProb).toBeLessThan(last.hrProb);
        expect(next.hrProb).toBeLessThanOrEqual(next.hitProb * 0.65);
        expect(next.hrProb).toBeGreaterThan(0);
        last = next;
      }
    }
    for (const hitProb of [0.14, 0.28, 0.68]) {
      expect(homeRunProbability(hitProb, 0.7, 1.15 * 1.08)).toBeCloseTo(Math.min(0.36, hitProb * 0.65));
    }
  });

  it('P1-6 actually produces ordinary hits with a max bat and slugging heirloom at low contact', () => {
    const { state, match, ace } = fixture(['titanium_bat', 'heirloom_yuzhi']);
    state.equipmentStars = { titanium_bat: 5 };
    Object.assign(ace.stats, { power: 99, contact: 10 });
    match.isTop = false;
    vi.spyOn(Math, 'random').mockReturnValue(0.12);
    stepMatchPlateAppearance(match, state, 'power_swing', true);
    expect(match.lastPlayAnim.type).toBe('hit');
  });

  it('P1-8 keeps magic pitch from spending a fastball and routes star and multi-run homers to portraits', () => {
    const { state, match, ace } = fixture();
    ace.stats.velocity = 155;
    match.inning = 9;
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.9).mockReturnValue(0);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.lastCutin?.kind).toBe('magic_pitch');
    expect(match.fastballCutinCount).toBe(0);
    match.isTop = false;
    match.bases = [true, true, true];
    stepMatchPlateAppearance(match, state, null, true);
    const slam = match.lastPlayAnim;
    expect(slam).toMatchObject({ isGrandSlam: true, runsScored: 4 });
    expect(shouldShowHomeRunPortrait(slam, false)).toBe(true);
    const solo = { ...slam, runsScored: 1, isGrandSlam: false };
    expect(shouldShowHomeRunPortrait(solo, false)).toBe(false);
    expect(shouldShowHomeRunPortrait(solo, true)).toBe(true);
    expect(shouldShowHomeRunPortrait({ ...solo, runsScored: 2 }, false)).toBe(true);
  });

  it('P1-9 preserves Zone on the opening tie and still highlights a non-tied extra inning', () => {
    const { state, match, ace } = fixture(['heirloom_zhixia']);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.zone.turnsRemaining).toEqual({});
    match.rivalScore = 4;
    expect(duelEquipment(state, ace, match).highlight).toBe(false);
    match.inning = 12;
    expect(duelEquipment(state, ace, match).highlight).toBe(true);
  });
});

describe('P1-2 to P1-4 · campus and school history', () => {
  it('blocks a second wall in manual, auto and preview paths; applies each bonus once', () => {
    mockStorage();
    const state = game();
    state.facilities = [];
    state.funds = 5000;
    expect(placeFacilityOnCampus(state, 'honor_wall', 4, 4).ok).toBe(true);
    expect(findOptimalFacilityPlacement(state, 'honor_wall')).toBeNull();
    expect(placeFacilityOnCampus(state, 'honor_wall', 0, 0).ok).toBe(false);
    expect(autoPlaceFacilityOnCampus(state, 'honor_wall').ok).toBe(false);
    expect(state.funds).toBe(4550);
    expect(state.facilities).toHaveLength(1);
    state.activeCombos = ['legend_axis', 'honor_corridor', 'sweat_youth_corner']
      .map(comboId => ({ comboId, anchorUid: 'a', participantUids: ['a'] }));
    const single = computeMonthlyCampusSummary(state);
    state.activeCombos.push(...state.activeCombos.map(c => ({ ...c, anchorUid: 'b' })));
    expect(computeMonthlyCampusSummary(state)).toEqual(single);
    const estimate = estimateMonthlyPoints(state).tactics;
    state.trophies = [1, 2, 3].map(year => ({ year, tournament: '国庆杯', title: '冠军' }));
    expect(estimateMonthlyPoints(state).tactics).toBe(estimate + 3);
    expect(getHonorWallBenefits(state)).toEqual({ reputation: 2, tactics: 3 });
    state.facilities[0].level = 5;
    state.facilities.unshift({ ...state.facilities[0], uid: 'legacy', level: 1, gx: 0 });
    expect(getHonorWallBenefits(state)).toEqual({ reputation: 4, tactics: 6 });
    const { reputation, points: { tactics } } = state;
    const p = state.roster[0];
    p.stats.study = p.morale = 50;
    applyHonorWallBenefits(state);
    expect(state.reputation - reputation).toBe(7);
    expect(state.points.tactics - tactics).toBe(6);
    expect([p.stats.study, p.morale]).toEqual([52, 58]);
  });

  it('reports the actual nearby zone and releases a partner once its combo is active', () => {
    const state = game();
    state.gridWidth = state.gridHeight = 20;
    state.facilities = [{ uid: 'hall', defId: 'trophy_hall', level: 1, gx: 15, gy: 15 }];
    const first = findOptimalFacilityPlacement(state, 'radar_mound')!;
    expect(first).toMatchObject({ zone: '校门步行街', comboIds: ['scout_magnet'], gx: 15, gy: 14 });
    state.facilities.push({ uid: 'mound', defId: 'radar_mound', level: 1, gx: first.gx, gy: first.gy });
    state.activeCombos = detectActiveCombos(state.facilities);
    expect(findOptimalFacilityPlacement(state, 'radar_mound')).toMatchObject({
      zone: '训练运动区', comboIds: [],
    });
  });

  it('recognizes a migrated slot and its stored v4.1 wall across gender changes', () => {
    const storage = mockStorage();
    const state = game();
    const p = state.roster.find(p => p.isProtagonist)!;
    delete state.honorRunId;
    const run = ensureHonorIdentity(state);
    const oldRun = JSON.stringify([state.schoolName, state.playthroughNumber ?? 1, p.name, p.gender, p.appearance]);
    storage.set(HONOR_WALL_KEY, JSON.stringify({ cups: [{ id: 'summer', run: oldRun, year: 1, round: 1, school: state.schoolName }] }));
    delete state.honorRunId;
    p.gender = p.gender === 'female' ? 'male' : 'female';
    expect(ensureHonorIdentity(state)).toBe(run);
    state.trophies = [{ year: 1, tournament: '夏季总决赛', title: '冠军' }];
    syncHonorWall(state);
    expect(getHonorWall().cups).toHaveLength(1);
  });

  it('upgrades rival and vacant awards after rollback without erasing stronger home results', () => {
    mockStorage();
    const state = game();
    const rival = { id: 'mvp' as const, year: 1, playerId: 'r01_amagi', rivalId: 'r01_amagi' as const,
      name: '宿敌', score: 580, data: '30 场' };
    const home = { id: 'mvp' as const, year: 1, playerId: 'p1', name: '本校', score: 500, data: '28 场' };
    state.awardHistory = [rival, { ...home, year: 2, vacant: true, score: 0 }];
    syncHonorWall(state);
    state.awardHistory = [home, { ...home, year: 2 }];
    syncHonorWall(state);
    state.awardHistory = [rival, { ...home, year: 2, score: 520 }];
    syncHonorWall(state);
    expect(getHonorWall().awards.map(a => [a.name, a.score])).toEqual([['本校', 500], ['本校', 520]]);
  });
});

describe('P1-10 · annual award balance', () => {
  it.each([1, 2, 3] as const)('excludes unplayed school candidates from every award in year %i', year => {
    const state = game();
    state.year = year;
    state.month = 8;
    const p = state.roster[0];
    p.grade = 1;
    p.isTwoWay = true;
    Object.assign(seasonOf(p), { gamesPlayed: 0, strikeouts: 500, hr: 120, hits: 240 });
    const awards = evaluateAnnualAwards(state);
    expect(awards.some(isHomeAward)).toBe(false);
    expect(awards.find(a => a.id === 'cy_young')?.score).toBe(360 + (year - 1) * 70);
    if (year > 1) expect(awards.find(a => a.id === 'rookie_of_year')).toMatchObject({
      leagueRookie: true, score: 220 + (year - 1) * 28,
    });
    const before = state.funds;
    expect(claimAnnualAwards(state)).toBe(true);
    expect(state.funds).toBe(before);
  });

  it('lets an elite hitter beat a 250-K ace for MVP and rookie while an outfield two-way ace can win Cy Young', () => {
    const state = game();
    state.month = 8;
    state.newsTicker = Array(12).fill('旧报');
    const [hitter, ace] = state.roster;
    for (const p of [hitter, ace]) {
      p.grade = 1;
      p.position = 'LF';
      p.isStartingPitcher = false;
      p.equipmentIds = [];
      Object.assign(p.stats, { velocity: 150, stamina: 90, control: 90, breaking: 90,
        power: 95, contact: 95, speed: 95, defense: 95, arm: 95 });
      Object.assign(seasonOf(p), { gamesPlayed: 30, wins: 15 });
    }
    hitter.isTwoWay = false;
    ace.isTwoWay = true;
    Object.assign(seasonOf(hitter), { hr: 15, hits: 55 });
    seasonOf(ace).strikeouts = 250;
    const awards = evaluateAnnualAwards(state);
    expect(awards.find(a => a.id === 'cy_young')).toMatchObject({ playerId: ace.id, score: 485 });
    for (const id of ['mvp', 'rookie_of_year']) expect(awards.find(a => a.id === id)?.playerId).toBe(hitter.id);
    claimAnnualAwards(state);
    expect(state.newsTicker).toHaveLength(12);
  });
});

describe('P1-12 · expedition settlement', () => {
  it.each(['xiaoxia', 'zhiqiu'] as const)('rounds single drops correctly on collapse with %s', leader => {
    const state = game();
    state.romance[leader].bondLevel = 1;
    state.newsTicker = Array(12).fill('旧报');
    expect(startExpedition(state, 'dianshan_wetland', recommendExpeditionTeam(state), leader)).toBe(true);
    advanceExpedition(state, 'step', () => 0);
    const run = state.expedition!;
    expect(run.bag.gear).toHaveLength(1);
    const item = run.bag.gear[0];
    const before = state.equipmentStock[item] ?? 0;
    run.bag.statGain = 1;
    run.hp = 1;
    const result = advanceExpedition(state, 'step', () => 0)!;
    const count = leader === 'xiaoxia' ? 1 : 0;
    expect(result.ending).toBe('exhausted');
    expect(result.bag.gear).toHaveLength(count);
    expect([result.bag.stones, result.bag.statGain]).toEqual([count, count]);
    expect(state.equipmentStock[item] ?? 0).toBe(before + count);
    expect(state.newsTicker).toHaveLength(12);
  });

  it.each([1, 2, 3, 4, 5] as const)('uses the leader bond multiplier at level %i', level => {
    const state = game();
    state.romance.wen_zhixia.bondLevel = level;
    expect(startExpedition(state, 'dianshan_wetland', recommendExpeditionTeam(state), 'wen_zhixia')).toBe(true);
    advanceExpedition(state, 'skip', () => 0);
    state.expedition!.bag.reputation = 100;
    const result = advanceExpedition(state, 'return')!;
    expect(result.bag.reputation).toBe([120, 128, 135, 142, 150][level - 1]);
  });
});
