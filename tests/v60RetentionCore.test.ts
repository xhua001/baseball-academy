import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHALLENGE_MODIFIERS, MONTHLY_COMMISSION_TEMPLATES, ONBOARDING_QUESTS, SCENARIOS } from '../src/data/questsAndScenarios';
import { RIVAL_MAP, RIVAL_SCHOOLS, isLifelongRivalSchool } from '../src/data/rivals';
import { advanceKoshienBracket, advanceOneMonth, applyRandomEventChoice, computeGraduationReport,
  createKoshienBracket, createNewGameState, getCurrentKoshienRival, trainPlayerWithPoints } from '../src/engine/seasonEngine';
import { activeOnboardingQuest, claimMonthlyCommission, claimMonthlyFullClearChest,
  claimOnboardingQuest, recordQuestProgress, refreshMonthlyCommissions } from '../src/engine/questEngine';
import { buildDailyChallengeMatch, claimDailySupply, DAILY_STORAGE_KEY, dailyTemplate, fnv1a, getLocalDateKey,
  loadDailyChallengeStore, mulberry32, recordDailyChallengeResult } from '../src/engine/dailyChallengeEngine';
import { getScenarioScoreMultiplier } from '../src/engine/scenarioEngine';
import { applyMatchRewards, createMatchState, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { getHonorWall, syncHonorWall } from '../src/engine/honorWallStore';
import { autoPlaceFacilityOnCampus } from '../src/engine/campusEngine';
import { computeDuelWindows } from '../src/engine/clutchDuelEngine';
import { forgeUpgradeEquipment } from '../src/engine/depthProgressionEngine';
import { buyEquipment, grantEquipment } from '../src/engine/equipmentEngine';
import { advanceExpedition, startExpedition } from '../src/engine/expeditionEngine';
import { computeMonthlySponsorSummary, signSponsor } from '../src/engine/managementEngine';
import { giveHeroineGift, performDateAction } from '../src/engine/romanceEngine';
import { applyAsyncChallengeRewards, buildSharedTeamSnapshot } from '../src/engine/teamShareCodeEngine';
import { hydrateLoadedState } from '../src/engine/saveManager';
import type { GameState, ScenarioId, ChallengeModifierId } from '../src/engine/types';

const db = new Map<string, string>();
beforeEach(() => {
  db.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => db.set(key, value),
    removeItem: (key: string) => db.delete(key),
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function game(scenarioId?: ScenarioId, ...challengeModifiers: ChallengeModifierId[]) {
  return createNewGameState('青春高中', {
    name: '陆明轩', position: 'P', gender: 'male',
    appearance: { hairStyle: 1, hairColor: '#333', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
    scenarioId, challengeModifiers,
  }, null, mulberry32(27));
}
const practice = (s: GameState) => createMatchState(s, RIVAL_SCHOOLS[0], 'practice', '练习赛');
const reload = (s: GameState) => hydrateLoadedState(JSON.parse(JSON.stringify(s)))!;
const dates = Array.from({ length: 8 }, (_, i) => '2027-01-0' + (i + 1));
function victory(key: string) {
  const { match } = buildDailyChallengeMatch(key);
  match.finished = match.playerWon = true;
  match.playerScore = match.rivalScore + 1;
  match.playerBatterIdx += 2;
  return match;
}

describe('manager memo', () => {
  it('requires the current step and pays the seven exact reward packages once', () => {
    const s = game();
    expect(ONBOARDING_QUESTS).toHaveLength(7);
    s.roster.forEach(p => { p.stats.study = 50; p.fatigue = 16; });
    expect(claimOnboardingQuest(s, 'build')).toBe(false);
    expect(autoPlaceFacilityOnCampus(s, 'infield_ground').ok).toBe(true);
    s.roster[1].equipmentIds = ['bamboo_bat', 'canvas_glove'];
    expect(claimOnboardingQuest(s, 'equip')).toBe(false);
    const funds = s.funds;
    recordQuestProgress(s, { dates: 1, expeditions: 1 }, 'match');
    s.roster[1].stats.study = 65;
    s.activeBracket = createKoshienBracket(s, 'spring');
    advanceKoshienBracket(s, true, 4, 2);
    for (const q of ONBOARDING_QUESTS) {
      expect(activeOnboardingQuest(s)?.id).toBe(q.id);
      expect(claimOnboardingQuest(s, q.id)).toBe(true);
      expect(claimOnboardingQuest(s, q.id)).toBe(false);
    }
    expect(s.funds - funds).toBe(2150);
    expect(s.points).toEqual({ tactics: 58, batting: 33, pitching: 33, stamina: 33 });
    expect(s.forgeMaterials).toBe(10);
    expect(s.reputation).toBe(31);
    expect(s.roster.every(p => p.fatigue <= 6)).toBe(true);
    expect(activeOnboardingQuest(reload(s))).toBeUndefined();
  });
  it('counts a completed loss, a shutout and home runs, never a duplicate settlement', () => {
    const s = game();
    const m = practice(s);
    m.finished = true;
    m.rivalScore = 1;
    applyMatchRewards(s, m);
    expect(ONBOARDING_QUESTS[2].evaluate(s)).toBe(true);
    expect(ONBOARDING_QUESTS[6].evaluate(s)).toBe(false);
    const w = practice(s);
    w.finished = w.playerWon = true;
    w.playerScore = w.playerHits = 3;
    Object.values(w.boxScore.batters)[0].hr = 1;
    applyMatchRewards(s, w);
    applyMatchRewards(s, w);
    expect(s.quests.monthlyTrackers).toMatchObject({ hits: 3, hrs: 1, matchesWon: 1 });
    advanceOneMonth(s);
    expect(ONBOARDING_QUESTS[6].evaluate(reload(s))).toBe(true);
    expect(s.quests.monthlyTrackers.hits).toBe(0);
  });
  it('retains a clean November exam regardless of current study', () => {
    const s = game();
    s.month = 10;
    s.roster.forEach(p => { p.stats.study = 55; });
    advanceOneMonth(s);
    expect(s.roster.every(p => p.stats.study < 65)).toBe(true);
    expect(ONBOARDING_QUESTS[5].evaluate(reload(s))).toBe(true);
  });
  it('rolls three distinct ids from 18 without rerolling on reload or same-month refresh', () => {
    const s = game();
    expect(new Set(MONTHLY_COMMISSION_TEMPLATES.map(t => t.id)).size).toBe(18);
    const initial = structuredClone(s.quests.monthlyQuests);
    refreshMonthlyCommissions(s, () => 0);
    expect(reload(s).quests.monthlyQuests).toEqual(initial);
    for (let i = 0; i < 15; i++) {
      advanceOneMonth(s);
      expect(s.quests.monthlyMonthKey).toBe(s.year + '-' + s.month);
      expect(new Set(s.quests.monthlyQuests.map(q => q.id)).size).toBe(3);
    }
  });
  it('gates the chest on claims, not just progress, and resets it next month', () => {
    const s = game();
    const ids = ['rally', 'travel', 'weekend'];
    s.quests.monthlyQuests = ids.map(id => ({ id, claimed: false }));
    expect(claimMonthlyCommission(s, 'travel')).toBe(false);
    recordQuestProgress(s, { hrs: 1, expeditions: 1, dates: 1 });
    expect(claimMonthlyFullClearChest(s)).toBe(false);
    for (const id of ids) {
      expect(claimMonthlyCommission(s, id)).toBe(true);
      expect(claimMonthlyCommission(s, id)).toBe(false);
    }
    const { reputation, forgeMaterials } = s;
    expect(claimMonthlyFullClearChest(s)).toBe(true);
    expect(s.reputation).toBe(reputation + 5);
    expect(s.forgeMaterials).toBe(forgeMaterials! + 2);
    expect(claimMonthlyFullClearChest(reload(s))).toBe(false);
    advanceOneMonth(s);
    expect(s.quests.monthlyFullClearClaimed).toBe(false);
    expect(s.quests.monthlyQuests.every(q => !q.claimed)).toBe(true);
  });
  it('counts only committed weekends and successful gifts, not discarded previews', () => {
    const s = game('romance_harem');
    performDateAction(s, 'xiaoxia', 'riverside_walk', 'listen');
    const next = performDateAction(s, 'xiaoxia', 'riverside_walk', 'play');
    expect(s.quests.monthlyTrackers.dates).toBe(0);
    expect(next.quests.monthlyTrackers).toMatchObject({ dates: 1, heartbeatGain: 20 });
    const gifted = giveHeroineGift(next, 'xiaoxia', 'lemon_charm');
    expect(gifted.quests.monthlyTrackers).toMatchObject({ dates: 2, heartbeatGain: 40 });
    expect(giveHeroineGift(gifted, 'xiaoxia', 'lemon_charm')).toBe(gifted);
  });
  it('tracks settlement, successful forging and async wins independently of reward limits', () => {
    const s = game();
    expect(startExpedition(s, 'dianshan_wetland', s.roster.slice(0, 5).map(p => p.id), 'xiaoxia')).toBe(true);
    expect(s.quests.monthlyTrackers.expeditions).toBe(0);
    for (let i = 0; i < 16 && s.expedition; i++) advanceExpedition(s, s.expedition.decision ? 'continue' : 'skip', () => .4);
    expect(s.expedition).toBeUndefined();
    expect(s.quests.monthlyTrackers.expeditions).toBe(1);
    expect(forgeUpgradeEquipment(s, 'missing').ok).toBe(false);
    grantEquipment(s, 'canvas_glove');
    expect(forgeUpgradeEquipment(s, 'canvas_glove').ok).toBe(true);
    expect(s.quests.monthlyTrackers.gearForged).toBe(1);
    const snapshot = buildSharedTeamSnapshot(s);
    applyAsyncChallengeRewards(s, snapshot, false);
    for (let i = 0; i < 5; i++) applyAsyncChallengeRewards(s, snapshot, true);
    expect(s.quests.monthlyTrackers.challengeWins).toBe(5);
  });
});

describe('opening rules and graduation', () => {
  it('defaults to an unchanged standard opening', () => {
    const s = game();
    expect(SCENARIOS).toHaveLength(5);
    expect(s).toMatchObject({ scenarioId: 'standard', challengeModifiers: [], funds: 1600, reputation: 10 });
    expect(s.roster).toEqual(game('standard').roster);
    expect(getScenarioScoreMultiplier(s)).toBe(1);
  });
  it.each([34, 35])('settles the August deadline at reputation %i without ending a run', reputation => {
    const s = game('club_revival');
    expect(s).toMatchObject({ funds: 400, reputation: 0 });
    expect(s.roster).toHaveLength(10);
    expect(s.roster.filter(p => p.battingOrder)).toHaveLength(9);
    s.month = 8;
    s.reputation = reputation;
    const { events } = advanceOneMonth(s);
    expect(s.revivalDeadlinePassed).toBe(reputation >= 35);
    expect(events.some(e => e.title.includes('险些废部'))).toBe(reputation < 35);
    expect(s.scenarioBadges?.includes('废部奇迹')).toBe(reputation >= 35);
    expect(s.graduated).toBe(false);
    expect(s.year).toBe(2);
  });
  it('remembers a previous quarterfinal after bracket removal', () => {
    const s = game('club_revival');
    s.activeBracket = createKoshienBracket(s, 'spring');
    for (let i = 0; i < 2; i++) advanceKoshienBracket(s, true, 3, 2);
    s.activeBracket = null;
    s.month = 8;
    const old = reload(s);
    advanceOneMonth(old);
    expect(old.revivalDeadlinePassed).toBe(true);
  });
  it.each([2, 5, 8, 11])('offers three choices in month %i and grants the extra weekend after load', month => {
    const s = game('romance_harem');
    expect(s.funds).toBe(1200);
    expect(Object.values(s.romance).every(r => r.bondLevel === 1)).toBe(true);
    expect(reload(s).freeDateState.actionsLeftThisMonth).toBe(2);
    s.month = month - 1;
    const event = advanceOneMonth(s).events.find(e => e.id.startsWith('comedy_'))!;
    expect(event.choices).toHaveLength(3);
    expect(s.freeDateState.actionsLeftThisMonth).toBe(2);
    applyRandomEventChoice(s, event.choices![0].actionId);
    applyRandomEventChoice(s, event.choices![0].actionId);
    expect(Object.values(s.romance).every(r => r.heartbeat === 6)).toBe(true);
  });
  it('gives both level-two pitches to the starter, and a drag bunt can save an out', () => {
    const s = game('trick_pitch');
    expect(s.points.tactics).toBe(65);
    const pitches = s.roster.find(p => p.isStartingPitcher)!.pitches!;
    for (const pitchId of ['slider', 'forkball']) expect(pitches).toContainEqual({ pitchId, level: 2 });
    const m = practice(s);
    m.isTop = false;
    m.bases[0] = true;
    vi.spyOn(Math, 'random').mockReturnValue(.34);
    stepMatchPlateAppearance(m, s, 'bunt', true);
    expect(m.outs).toBe(0);
    expect(m.playerHits).toBe(1);
  });
  it.each(['standard', 'trick_pitch'] as const)('compares identical tactic rolls in %s', id => {
    const s = game(id);
    const trick = id === 'trick_pitch';
    const swing = practice(s), steal = practice(s), pitch = practice(s), double = practice(s);
    swing.isTop = steal.isTop = false;
    steal.bases[0] = double.bases[0] = true;
    steal.boxScore.runnerIds[0] = Object.keys(steal.boxScore.batters)[1];
    double.boxScore.runnerIds[0] = double.pitcherId;
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.99);
    rand.mockReturnValueOnce(.18);
    stepMatchPlateAppearance(swing, s, 'power_swing', true);
    expect(swing.playerScore).toBe(trick ? 0 : 1);
    rand.mockReturnValueOnce(.93);
    stepMatchPlateAppearance(steal, s, 'steal', true);
    expect(steal.bases[1]).toBe(trick);
    rand.mockReturnValueOnce(.95).mockReturnValueOnce(.75);
    stepMatchPlateAppearance(pitch, s, null, true, false, { grade: 'good', targetZone: 4, pitchId: 'slider' });
    expect(pitch.boxScore.pitchers[pitch.pitcherId].strikeouts).toBe(Number(trick));
    rand.mockReturnValueOnce(.97).mockReturnValueOnce(.96).mockReturnValueOnce(.12);
    stepMatchPlateAppearance(double, s, null, true);
    expect(double.outs).toBe(trick ? 2 : 1);
  });
  it('builds a seeded dynasty bracket and stacks opponent buffs without changing the catalogue', () => {
    const s = game('dynasty_target', 'mod_rival_buff');
    expect(s).toMatchObject({ funds: 2400, reputation: 45 });
    for (const id of ['infield_ground', 'batting_cage']) expect(s.facilities.filter(f => f.defId === id).map(f => f.level)).toEqual([2]);
    const rival = RIVAL_MAP.summer_emperor;
    const original = structuredClone(rival);
    const m = createMatchState(s, rival, 'summer', '决赛');
    expect(m.rival.teamRating).toBe(original.teamRating + 14);
    expect(m.rival.aceVelocity).toBe(original.aceVelocity + 4);
    expect(rival).toEqual(original);
    const bracket = createKoshienBracket(s, 'summer');
    expect(getCurrentKoshienRival(bracket)!.rival.tier).toBe('summer');
  });
  it('blocks SSR purchases but preserves independent grants and ordinary purchases', () => {
    const s = game('standard', 'mod_no_ssr_shop');
    s.funds = s.reputation = 10000;
    expect(buyEquipment(s, 'legend_gold_glove').ok).toBe(false);
    expect(buyEquipment(s, 'canvas_glove').ok).toBe(true);
    grantEquipment(s, 'legend_gold_glove');
    expect(s.equipmentStock.legend_gold_glove).toBe(1);
  });
  it.each([10, 5])('enforces strict exams after month %i including the precise boundary', month => {
    const s = game('standard', 'mod_strict_exam');
    s.month = month;
    s.roster.forEach(p => { p.stats.study = 60; p.traits = []; });
    const baseline = structuredClone(s);
    baseline.challengeModifiers = [];
    advanceOneMonth(baseline);
    const gain = baseline.roster[0].stats.study - 60;
    s.roster[0].stats.study = 67 - gain;
    s.roster[1].stats.study = 68 - gain;
    advanceOneMonth(s);
    expect(s.roster[0].suspendedMonths).toBe(1);
    expect(s.roster[1].suspendedMonths).toBe(0);
    expect(baseline.roster[0].suspendedMonths).toBe(0);
  });
  it.each([true, false])('scales sponsorship and match funds once, win=%s', win => {
    const s = game();
    expect(signSponsor(s, 'sp_ramen').ok).toBe(true);
    const tight = structuredClone(s);
    tight.challengeModifiers = ['mod_tight_budget'];
    expect(computeMonthlySponsorSummary(tight).monthlyFunds).toBe(105);
    const settle = (state: GameState) => applyMatchRewards(state, { ...practice(state), finished: true, playerWon: win }).fundsGain;
    expect(settle(tight)).toBe(Math.round(settle(s) * .75));
  });
  it('charges training and playing fatigue with normal rounding', () => {
    const s = game('standard', 'mod_heavy_fatigue');
    const hero = s.roster[0];
    hero.fatigue = 0;
    expect(trainPlayerWithPoints(s, hero.id, 'batting').ok).toBe(true);
    expect(hero.fatigue).toBe(15);
    applyMatchRewards(s, { ...practice(s), finished: true, playerWon: true });
    expect(hero.fatigue).toBe(28);
  });
  it.each(['batting', 'pitching'] as const)('accelerates the %s gauge by 20 percent', mode => {
    const s = game();
    const speed = () => computeDuelWindows(s.roster[0], s, mode, 4).speedFactor;
    const base = speed();
    s.challengeModifiers = ['mod_clutch_hard'];
    expect(speed()).toBeCloseTo(base * 1.2);
  });
  it('amplifies a perfect hit without changing a normal perfect', () => {
    const s = game();
    const m = practice(s);
    m.isTop = false;
    const hard = structuredClone(m);
    vi.spyOn(Math, 'random').mockReturnValue(.86);
    const perfect = { grade: 'perfect' as const, targetZone: 4 };
    stepMatchPlateAppearance(m, s, null, true, false, perfect);
    s.challengeModifiers = ['mod_clutch_hard'];
    stepMatchPlateAppearance(hard, s, null, true, false, perfect);
    expect(m.playerScore).toBe(0);
    expect(hard.playerScore).toBe(1);
  });
  it('adds the six bonuses once, scales the scenario and records only graduated high-water marks', () => {
    const s = game('club_revival', ...CHALLENGE_MODIFIERS.map(m => m.id), 'mod_clutch_hard');
    expect(s.challengeModifiers).toHaveLength(6);
    expect(getScenarioScoreMultiplier(s)).toBeCloseTo(1.35 * 2.05);
    const base = computeGraduationReport({ ...s, scenarioId: 'standard', challengeModifiers: [] });
    expect(computeGraduationReport(s).totalScore).toBe(Math.round(base.totalScore * 2.7675));
    syncHonorWall(s);
    expect(getHonorWall().scenarioMastery.club_revival).toBeUndefined();
    s.graduated = true;
    syncHonorWall(s);
    syncHonorWall({ ...s, challengeModifiers: [] });
    expect(getHonorWall().scenarioMastery.club_revival).toBe(6);
  });
});

describe('daily seeded challenge', () => {
  it('uses a local date label and rejects impossible dates', () => {
    expect(getLocalDateKey(new Date(2027, 0, 2, 0, 4))).toBe('2027-01-02');
    expect(() => dailyTemplate('2027-02-29')).toThrow(RangeError);
    expect(fnv1a('hello')).toBe(0x4f9f2cab);
  });
  it.each(dates.slice(0, 4))('reproduces the entire opening and simulates a complete isolated game on %s', key => {
    const { state, match, template } = buildDailyChallengeMatch(key);
    expect(buildDailyChallengeMatch(key)).toEqual({ state, match, template, seed: fnv1a(key) });
    expect(match.rival.dailyChallengeDate).toBe(key);
    expect(match.boxScore.runnerIds.map(Boolean)).toEqual(match.bases);
    expect(match.boxScore.inningRunsPlayer.reduce((a, b) => a + b)).toBe(match.playerScore);
    expect(match.boxScore.inningRunsRival.reduce((a, b) => a + b)).toBe(match.rivalScore);
    expect(match.boxScore.inningRunsPlayer).toHaveLength(Math.max(9, match.inning));
    const margin = match.playerScore - match.rivalScore;
    if (template === 'ninth_comeback') {
      expect(match).toMatchObject({ inning: 9, isTop: false, outs: 2, bases: [true, true, true] });
      expect([-2, -3]).toContain(margin);
      expect(match.rival.aceVelocity).toBeGreaterThanOrEqual(160);
    } else if (template === 'one_run_save') {
      expect(match).toMatchObject({ inning: 9, isTop: true, outs: 1, bases: [false, true, true] });
      expect(margin).toBe(1);
    } else if (template === 'rival_extras') {
      expect(match.inning).toBe(10);
      expect(match.bases[1]).toBe(true);
      expect(margin).toBe(0);
      expect(isLifelongRivalSchool(match.rival.id)).toBe(true);
    } else {
      expect(match).toMatchObject({ inning: 7, isTop: true, outs: 0 });
      expect(margin).toBe(-4);
      expect(state.roster.every(p => p.stats.power >= 94)).toBe(true);
    }
    const campaign = game();
    const before = structuredClone(campaign);
    for (let i = 0; i < 180 && !match.finished; i++) stepMatchPlateAppearance(match, state, null, true);
    expect(match.finished).toBe(true);
    if (template === 'slugfest_blitz') expect(match.inning).toBeLessThanOrEqual(9);
    expect(applyMatchRewards(campaign, match).fundsGain).toBe(0);
    expect(campaign).toEqual(before);
  });
  it('keeps manual clutch input on the original plate appearance with a seeded box score', () => {
    const { state, match } = buildDailyChallengeMatch(dates.find(k => dailyTemplate(k) === 'ninth_comeback')!);
    const seed = match.boxScore.sampleSeed;
    const options = { clutchManualEnabled: true, reducedMotion: false };
    stepMatchPlateAppearance(match, state, null, false, false, undefined, options);
    expect(match.pausedForClutch).toBeTruthy();
    stepMatchPlateAppearance(match, state, 'power_swing', true, false, undefined, options);
    expect(match.clutchDuel?.mode).toBe('batting');
    expect(match.playerBatterIdx).toBe(3);
    stepMatchPlateAppearance(match, state, null, true, false, { grade: 'perfect', targetZone: match.clutchDuel!.targetZone });
    expect(match.playerBatterIdx).toBe(4);
    expect(match.boxScore.sampleSeed).toBe(seed);
    expect(match.playerHits).toBe(1);
  });
  it('cycles all four templates in four days', () => {
    expect(new Set(dates.slice(0, 4).map(dailyTemplate)).size).toBe(4);
  });
  it('ignores losses, unfinished runs, duplicate clears and inferior replays', () => {
    const m = victory(dates[0]);
    expect(recordDailyChallengeResult({ ...m, finished: false })).toBe(false);
    expect(recordDailyChallengeResult({ ...m, playerScore: m.rivalScore })).toBe(false);
    expect(recordDailyChallengeResult({ ...m, playerWon: false })).toBe(false);
    expect(claimDailySupply(game(), dates[0])).toBe(false);
    expect(recordDailyChallengeResult(m)).toBe(true);
    const best = loadDailyChallengeStore().bestRuns[dates[0]];
    m.playerBatterIdx++;
    recordDailyChallengeResult(m);
    expect(loadDailyChallengeStore()).toMatchObject({ streak: 1, completedDates: [dates[0]], bestRuns: { [dates[0]]: best } });
  });
  it('awards double only on streak days 3 and 7, once per save including after reload', () => {
    const a = game(), b = game();
    dates.forEach((key, i) => {
      recordDailyChallengeResult(victory(key));
      const old = structuredClone(a);
      const mult = i === 2 || i === 6 ? 2 : 1;
      expect(claimDailySupply(a, key)).toBe(true);
      expect(claimDailySupply(b, key)).toBe(true);
      expect(claimDailySupply(reload(a), key)).toBe(false);
      expect(a.funds).toBe(old.funds + 500 * mult);
      expect(a.forgeMaterials).toBe(old.forgeMaterials! + 2 * mult);
      for (const p of Object.keys(a.points) as (keyof GameState['points'])[]) expect(a.points[p]).toBe(old.points[p] + 10 * mult);
    });
  });
  it('records the start date across midnight and allows the next day its own clear', () => {
    const m = victory('2026-12-31');
    expect(recordDailyChallengeResult(m)).toBe(true);
    expect(claimDailySupply(game(), '2027-01-01')).toBe(false);
    expect(recordDailyChallengeResult(victory('2027-01-01'))).toBe(true);
    expect(loadDailyChallengeStore().streak).toBe(2);
  });
  it('handles leap days, gaps and unavailable storage', () => {
    db.set(DAILY_STORAGE_KEY, '{broken');
    expect(loadDailyChallengeStore().streak).toBe(0);
    for (const key of ['2028-02-28', '2028-02-29', '2028-03-01']) recordDailyChallengeResult(victory(key));
    expect(loadDailyChallengeStore().streak).toBe(3);
    recordDailyChallengeResult(victory('2028-03-03'));
    expect(loadDailyChallengeStore().streak).toBe(1);
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    expect(recordDailyChallengeResult(victory(dates[0]))).toBe(false);
    vi.stubGlobal('localStorage', undefined);
    expect(recordDailyChallengeResult(victory(dates[0]))).toBe(false);
    expect(claimDailySupply(game(), dates[0])).toBe(false);
  });
});

describe('legacy migration', () => {
  it.each([2, 3, 4, 5, 5.1, 5.2])('hydrates a v%s save missing all retention fields', version => {
    const old: Partial<GameState> = game();
    delete old.scenarioId;
    delete old.challengeModifiers;
    delete old.quests;
    delete old.scenarioBadges;
    delete old.dailySupplyClaimedDates;
    old.version = version;
    const s = hydrateLoadedState(old as GameState)!;
    expect(s).toMatchObject({ version: 4, funds: 1600, scenarioId: 'standard', challengeModifiers: [], dailySupplyClaimedDates: [] });
    expect(s.quests.monthlyQuests).toHaveLength(3);
    expect(reload(s).quests).toEqual(s.quests);
  });
});
