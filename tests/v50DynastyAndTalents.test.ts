import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COACH_TALENTS } from '../src/data/coachTalents';
import { PRO_WORLD_TEAMS } from '../src/data/proWorldTeams';
import { RIVAL_SCHOOLS } from '../src/data/rivals';
import { isAwardsDue, seasonOf } from '../src/engine/awardsEngine';
import { autoPlaceFacilityOnCampus } from '../src/engine/campusEngine';
import { computeDuelWindows } from '../src/engine/clutchDuelEngine';
import {
  getAvailableCoachTalentPoints, getCoachTalentBonuses, respecCoachTalents, unlockCoachTalent,
} from '../src/engine/coachTalentEngine';
import { learnOrUpgradePitch } from '../src/engine/depthProgressionEngine';
import {
  applyProChallengeVictory, buildLegendDreamTeamRoster, completeFreshmanDraft, enterDynastyMode,
  generateFreshmanDraftProspects, getAlumniMonthlyBonus, isProChallengeUnlocked,
  runAlumniMentorship, setAlumniGuestCoaches,
} from '../src/engine/dynastyEngine';
import { availableCount, buyEquipment } from '../src/engine/equipmentEngine';
import { recommendExpeditionTeam, startExpedition } from '../src/engine/expeditionEngine';
import { getHonorWall, getHonorWallBenefits, HONOR_WALL_KEY, syncHonorWall } from '../src/engine/honorWallStore';
import { createMatchState, duelEquipment, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { getStatCapsForPlayer } from '../src/engine/progressionEngine';
import { giveHeroineGift, performDateAction, refreshMonthlyFreeDateActions } from '../src/engine/romanceEngine';
import { loadGameFromSlot, loadNewGamePlusData, saveGameToSlot } from '../src/engine/saveManager';
import {
  advanceOneMonth, createNewGameState, estimateMonthlyPoints, MAX_ROSTER_SIZE, trainPlayerWithPoints,
} from '../src/engine/seasonEngine';
import type { GameState } from '../src/engine/types';
import { createNegotiationSession, playNegotiationCard } from '../src/engine/v3MinigamesEngine';
import { canRunRivalJointCamp, performRivalJointCamp } from '../src/engine/v4GameplayEngine';
import { beginDuel, createZone, finishDuel, makeSignature } from '../src/engine/zoneAndSignatureEngine';

beforeEach(() => {
  const slots = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => slots.get(key) ?? null,
    setItem: (key: string, value: string) => slots.set(key, value),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function game() {
  return createNewGameState('申江', {
    name: '小林', gender: 'male', position: 'P',
    appearance: { hairStyle: 1, hairColor: '#333', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
}

function graduation() {
  const state = game();
  Object.assign(state, { year: 3, month: 8, totalMonthsElapsed: 36, graduated: true, gameSpeed: 0 });
  state.roster.slice(0, 3).forEach(p => { p.grade = 3; });
  return state;
}

function reload(state: GameState) {
  expect(saveGameToSlot('slot1', state)).toBe(true);
  const loaded = loadGameFromSlot('slot1');
  expect(loaded).toBeTruthy();
  return loaded!;
}

function signThree(state: GameState) {
  const ids = state.dynasty.pendingDraftProspects.slice(0, 3).map(p => p.id);
  expect(completeFreshmanDraft(state, ids).ok).toBe(true);
  expect(state.dynasty.pendingDraftProspects).toEqual([]);
  expect(state.dynasty.draftCompletedYear).toBe(state.year);
}

function specialize(state: GameState, branch: string) {
  state.reputation = 800;
  for (const tier of [1, 2, 3, 4]) {
    expect(unlockCoachTalent(state, branch + '_' + tier).ok).toBe(true);
  }
}

describe('September succession', () => {
  it('persists the ending before retiring seniors, returns exactly the worn copies and preserves junior progress', () => {
    const state = graduation();
    const [hero, senior, , junior] = state.roster;
    state.romance.wen_zhixia.endingType = 'true_love';
    state.equipmentStock = { bamboo_bat: 3 };
    state.inventoryEquipment = ['bamboo_bat'];
    state.equipmentStars = { bamboo_bat: 5 };
    for (const p of [hero, senior, junior]) p.equipmentIds = ['bamboo_bat'];
    expect(availableCount(state, 'bamboo_bat')).toBe(0);
    seasonOf(junior).hits = 23;
    junior.careerHits = 29;
    const seniors = state.roster.filter(p => p.grade === 3).map(p => p.id);
    const promoted = state.roster.filter(p => p.grade !== 3).map(p => [p.id, p.grade + 1]);
    expect(enterDynastyMode(state)).toBeTruthy();
    expect(loadNewGamePlusData().hallOfFame[0].protagonistName).toBe(hero.name);
    expect(loadNewGamePlusData().heirloomEquipmentIds).toContain('heirloom_zhixia');
    expect(getHonorWall().heirlooms).toContain('heirloom_zhixia');
    expect(state).toMatchObject({ year: 4, month: 9, graduated: false, totalMonthsElapsed: 36,
      dynasty: { enabled: true, dynastyYear: 4 }, freeDateState: { lastDateMonthKey: '4-9', actionsLeftThisMonth: 1 } });
    expect(state.dynasty.alumniRoster.map(a => a.player.id).sort()).toEqual(seniors.sort());
    expect(state.dynasty.alumniRoster.every(a => !a.player.equipmentIds.length)).toBe(true);
    expect(state.roster.map(p => [p.id, p.grade])).toEqual(expect.arrayContaining(promoted));
    expect(state.roster.find(p => p.id === junior.id)).toMatchObject({ careerHits: 29, seasonStats: { hits: 0 } });
    expect(availableCount(state, 'bamboo_bat')).toBe(2);
    const loaded = reload(state);
    expect(loaded.equipmentStock.bamboo_bat).toBe(3);
    expect(loaded.equipmentStars?.bamboo_bat).toBe(5);
    expect(loaded.dynasty.pendingDraftProspects).toEqual(state.dynasty.pendingDraftProspects);
    expect(enterDynastyMode(loaded)).toBeNull();
    expect(loadNewGamePlusData().playthroughCount).toBe(1);
  });

  it('keeps the ceremony and roster intact when only the wall write fails, then retries without duplicating NG+', () => {
    const state = graduation();
    const before = structuredClone(state.roster);
    const write = localStorage.setItem;
    localStorage.setItem = (key, value) => {
      if (key === HONOR_WALL_KEY) throw Error('quota');
      write(key, value);
    };
    expect(enterDynastyMode(state)).toBeNull();
    expect(state.graduated).toBe(true);
    expect(state.roster).toEqual(before);
    localStorage.setItem = write;
    expect(enterDynastyMode(state)).toBeTruthy();
    expect(loadNewGamePlusData().playthroughCount).toBe(1);
  });

  it('offers six distinct prospects, signs the chosen three once and does not exceed roster capacity', () => {
    const state = graduation();
    enterDynastyMode(state);
    const pool = state.dynasty.pendingDraftProspects;
    expect(pool).toHaveLength(6);
    expect(new Set(pool.map(p => p.id)).size).toBe(6);
    for (const p of pool) {
      expect(p.region).toBeTruthy();
      expect(p.player).toMatchObject({ grade: 1, rarity: p.rarity });
      expect(p.player.positionAptitudes?.[p.player.position]).toBeTruthy();
      expect(Array.isArray(p.player.traits)).toBe(true);
    }
    const picks = pool.slice(0, 3);
    const ids = picks.map(p => p.id);
    expect(completeFreshmanDraft(state, [ids[0], ids[0]]).ok).toBe(false);
    expect(completeFreshmanDraft(state, ['expired_pick']).ok).toBe(false);
    expect(completeFreshmanDraft(state, [...ids, pool[3].id]).ok).toBe(false);
    advanceOneMonth(state);
    expect(state.month).toBe(9);
    signThree(state);
    for (const p of picks) expect(state.roster.some(r => r.id === p.player.id)).toBe(true);
    const before = structuredClone(state.roster);
    expect(completeFreshmanDraft(state, ids).ok).toBe(false);
    expect(state.roster).toEqual(before);
    const packed = graduation();
    enterDynastyMode(packed);
    while (packed.roster.length < MAX_ROSTER_SIZE - 1) {
      packed.roster.push({ ...structuredClone(packed.roster[0]), id: 'reserve_' + packed.roster.length });
    }
    const last = packed.dynasty.pendingDraftProspects[0];
    expect(completeFreshmanDraft(packed, [last.id]).ok).toBe(true);
    expect(packed.roster).toHaveLength(MAX_ROSTER_SIZE);
    expect(packed.roster.some(p => p.id === last.player.id)).toBe(true);
  });

  it('keeps every active player when September has no vacant slot', () => {
    const state = graduation();
    enterDynastyMode(state);
    while (state.roster.length < MAX_ROSTER_SIZE) {
      state.roster.push({ ...structuredClone(state.roster[0]), id: 'packed_' + state.roster.length });
    }
    const before = state.roster.map(p => p.id);
    expect(completeFreshmanDraft(state, [state.dynasty.pendingDraftProspects[0].id]).ok).toBe(false);
    expect(completeFreshmanDraft(state, []).ok).toBe(true);
    expect(state.roster.map(p => p.id)).toEqual(before);
    expect(state.dynasty.draftCompletedYear).toBe(state.year);
  });

  it('guarantees an elite pick even with unfavorable rolls and fills a depleted team after the draft', () => {
    const state = graduation();
    for (const p of state.roster.slice(0, -4)) p.grade = 3;
    specialize(state, 'biz');
    enterDynastyMode(state);
    expect(state.roster).toHaveLength(4);
    const rng = vi.spyOn(Math, 'random').mockReturnValue(.99);
    const pool = generateFreshmanDraftProspects(state);
    rng.mockRestore();
    expect(pool.some(p => p.rarity === 'SSR')).toBe(true);
    signThree(state);
    expect(state.roster.filter(p => p.battingOrder !== null)).toHaveLength(9);
    expect(state.roster.filter(p => p.isStartingPitcher)).toHaveLength(1);
  });

  it('continues through years five and six, awarding the outgoing class before resetting its stats', () => {
    const state = graduation();
    specialize(state, 'biz');
    enterDynastyMode(state);
    for (const year of [4, 5]) {
      const pool = state.dynasty.pendingDraftProspects;
      expect(pool).toHaveLength(8);
      expect(pool.some(p => p.rarity === 'SSR' && p.player.rarity === 'SSR')).toBe(true);
      signThree(state);
      expect(state.roster.filter(p => p.battingOrder !== null)).toHaveLength(9);
      const senior = state.roster.find(p => p.grade === 3)!;
      Object.assign(seasonOf(senior), { gamesPlayed: 30, hr: 100, hits: 200 });
      state.month = 8;
      state.totalMonthsElapsed = year * 12 - 1;
      expect(isAwardsDue(state)).toBe(true);
      expect(advanceOneMonth(state).reachedGraduation).toBe(false);
      expect(state.awardHistory?.some(a => a.year === year && a.id === 'mvp' && a.playerId === senior.id)).toBe(true);
      expect(state.dynasty.alumniRoster.some(a => a.player.id === senior.id)).toBe(true);
      expect(state).toMatchObject({ year: year + 1, month: 9 });
      expect(state.roster.every(p => !p.seasonStats?.gamesPlayed)).toBe(true);
    }
    expect(loadNewGamePlusData().playthroughCount).toBe(1);
  });

  it('pays actual guest coaching bonuses, transfers a signature after reload and limits mentorship across hires', () => {
    const state = graduation();
    const coach = state.roster[0];
    state.v4Gameplay.signatures[coach.id] = makeSignature(coach.id,
      { kind: 'pitch', name: '流星', styleTag: '横扫滑球' })!;
    enterDynastyMode(state);
    signThree(state);
    const ids = state.dynasty.alumniRoster.map(a => a.player.id);
    setAlumniGuestCoaches(state, ids);
    expect(state.dynasty.guestCoachIds.length).toBeLessThanOrEqual(2);
    expect(setAlumniGuestCoaches(state, ids.slice(0, 2)).ok).toBe(true);
    const loaded = reload(state);
    const student = loaded.roster.find(p => p.position === 'P')!;
    Object.assign(student, { level: 20, exp: 0 });
    const control = structuredClone(loaded);
    setAlumniGuestCoaches(control, []);
    const bonus = getAlumniMonthlyBonus(loaded);
    expect(bonus.exp).toBeGreaterThan(0);
    expect(Object.values(bonus.points).some(v => v > 0)).toBe(true);
    const forecast = estimateMonthlyPoints(loaded);
    const startingPoints = { ...loaded.points };
    advanceOneMonth(control);
    advanceOneMonth(loaded);
    expect(student.exp).toBe(control.roster.find(p => p.id === student.id)!.exp + bonus.exp);
    for (const key of ['pitching', 'batting', 'stamina', 'tactics'] as const) {
      expect(loaded.points[key] - control.points[key]).toBe(bonus.points[key]);
      expect(loaded.points[key] - startingPoints[key]).toBe(forecast[key]);
    }
    const exp = student.exp;
    expect(runAlumniMentorship(loaded, coach.id, student.id).ok).toBe(true);
    expect(loaded.v4Gameplay.signatures[student.id]).toMatchObject({ name: '流星', playerId: student.id });
    expect(student.exp > exp || student.level > 20).toBe(true);
    const saved = reload(loaded);
    expect(runAlumniMentorship(saved, ids[1], saved.roster[0].id).ok).toBe(false);
    expect(saved.dynasty.mentorshipUsedYear).toBe(4);
    saved.month = 8;
    saved.totalMonthsElapsed = 47;
    advanceOneMonth(saved);
    signThree(saved);
    const freshman = saved.roster.find(p => p.grade === 1)!;
    expect(runAlumniMentorship(saved, ids[2], freshman.id).ok).toBe(false);
    expect(runAlumniMentorship(saved, coach.id, freshman.id).ok).toBe(true);
    expect(saved.dynasty.mentorshipUsedYear).toBe(5);
  });
});

describe('Professional challenge', () => {
  it('excludes a U18-only win from domestic title credit and restores a legacy free-play career', () => {
    const state = graduation();
    state.graduated = false;
    state.freePlayMode = true;
    state.u18WorldCupWon = true;
    state.championshipsCount = 1;
    state.trophies = [{ tournament: 'U18 世界大赛', year: 3, title: '冠军' }];
    const { dynasty, coachTalents, proChallenge, ...legacy } = state;
    localStorage.setItem('baseball_academy_save_v1_slot1', JSON.stringify({ state: legacy }));
    const loaded = loadGameFromSlot('slot1')!;
    expect(getAvailableCoachTalentPoints(loaded)).toBe(0);
    expect(isProChallengeUnlocked(loaded, 'pro_cpbl')).toBe(false);
    expect(enterDynastyMode(loaded)).toBeTruthy();
    expect(loaded.dynasty.dynastyYear).toBe(4);
    expect(loadNewGamePlusData().hallOfFame[0].protagonistName).toBe(state.roster[0].name);
    loaded.trophies.push({ tournament: '春季锦标赛', year: 4, title: '冠军' });
    expect(isProChallengeUnlocked(loaded, 'pro_cpbl')).toBe(true);
    expect(getAvailableCoachTalentPoints(loaded)).toBe(1);
  });

  it('loans only available equipment in the copied lineup, even across repeated assemblies', () => {
    const state = graduation();
    state.roster[0].equipmentIds = ['bamboo_bat'];
    state.roster[3].equipmentIds = ['bamboo_bat'];
    state.equipmentStock = { bamboo_bat: 2 };
    state.inventoryEquipment = ['bamboo_bat'];
    enterDynastyMode(state);
    signThree(state);
    const before = structuredClone(state);
    for (let i = 0; i < 2; i++) {
      const team = buildLegendDreamTeamRoster(state);
      const alumni = team.filter(p => state.dynasty.alumniRoster.some(a => a.player.id === p.id));
      expect(alumni.filter(p => p.equipmentIds.includes('bamboo_bat'))).toHaveLength(1);
      expect(availableCount(state, 'bamboo_bat')).toBe(1);
      expect(state).toEqual(before);
    }
  });

  it('requires graduation and a title, enforces order, and pays each diamond trophy only once', () => {
    const pre = game();
    pre.championshipsCount = 1;
    expect(isProChallengeUnlocked(pre, 'pro_cpbl')).toBe(false);
    const state = graduation();
    enterDynastyMode(state);
    signThree(state);
    expect(isProChallengeUnlocked(state, 'pro_cpbl')).toBe(false);
    state.championshipsCount = 1;
    state.trophies = [{ tournament: '夏季总决赛', year: 3, title: '冠军' }];
    expect(isProChallengeUnlocked(state, 'pro_asia')).toBe(false);
    expect(applyProChallengeVictory(state, 'pro_asia').ok).toBe(false);
    expect(state.proChallenge.clearedStageIds).toEqual([]);
    expect(PRO_WORLD_TEAMS.map(s => [s.id, s.teamRating, s.aceVelocity])).toEqual([
      ['pro_cpbl', 94, 158], ['pro_asia', 98, 161], ['pro_mlb', 103, 165], ['pro_legends', 108, 168],
    ]);
    state.roster[0].statCapBonus = 5;
    const initialCaps = state.roster.map(p => p.statCapBonus ?? 0);
    for (const [i, stage] of PRO_WORLD_TEAMS.entries()) {
      expect(isProChallengeUnlocked(state, stage.id)).toBe(true);
      const { funds, forgeMaterials } = state;
      const points = getAvailableCoachTalentPoints(state);
      expect(applyProChallengeVictory(state, stage.id).ok).toBe(true);
      expect(state.funds - funds).toBe([4000, 6000, 0, 15000][i]);
      expect(state.forgeMaterials! - forgeMaterials!).toBe([5, 8, 10, 0][i]);
      expect(getAvailableCoachTalentPoints(state) - points).toBe([2, 2, 3, 0][i]);
      expect(state.roster.map(p => p.statCapBonus ?? 0)).toEqual(initialCaps.map(c => c + (i >= 2 ? 3 : 0)));
      expect(getHonorWall().proChallengeCleared).toContain(stage.id);
      const once = structuredClone(state);
      applyProChallengeVictory(state, stage.id);
      expect(state).toEqual(once);
    }
    expect(state.proChallenge.legendTitleUnlocked).toBe(true);
    const loaded = reload(state);
    expect(loaded.v4Gameplay.issues[0].headline).toContain('传奇');
    expect(loaded.proChallenge).toEqual(state.proChallenge);
    expect(applyProChallengeVictory(loaded, 'pro_mlb').ok).toBe(false);
    expect(loaded.roster[0].statCapBonus).toBe(8);
    const newRun = game();
    syncHonorWall(newRun);
    expect(getAvailableCoachTalentPoints(newRun)).toBe(0);
    expect(getHonorWall()).toMatchObject({
      proChallengeCleared: PRO_WORLD_TEAMS.map(s => s.id), legendTitleUnlocked: true,
    });
  });

  it('isolates a mixed 18-player lineup and resolves a pro ace duel into its own box score', () => {
    const state = graduation();
    enterDynastyMode(state);
    signThree(state);
    const { alumniRoster } = state.dynasty;
    for (let i = 0; i < 10; i++) {
      const reserve = structuredClone(alumniRoster[0]);
      Object.assign(reserve.player, { id: 'former_' + i, isProtagonist: false });
      alumniRoster.push(reserve);
    }
    Object.assign(alumniRoster[0].player.stats, { velocity: 168, control: 110, breaking: 110, stamina: 110 });
    const before = structuredClone(state);
    const roster = buildLegendDreamTeamRoster(state);
    expect(roster).toHaveLength(18);
    expect(new Set(roster.map(p => p.id)).size).toBe(18);
    expect(roster.some(p => p.id === alumniRoster[0].player.id)).toBe(true);
    expect(roster.some(p => state.roster.some(s => s.id === p.id))).toBe(true);
    expect(roster.filter(p => p.isStartingPitcher)).toHaveLength(1);
    expect(roster.filter(p => p.battingOrder !== null)).toHaveLength(9);
    expect(new Set(roster.filter(p => p.battingOrder).map(p => p.assignedPosition)).size).toBe(9);
    const team = { ...state, roster };
    const match = createMatchState(team, PRO_WORLD_TEAMS[3], 'practice', '职业联队');
    match.isTop = false;
    match.playerBatterIdx = (roster.find(p => p.isProtagonist)?.battingOrder ?? 4) - 1;
    stepMatchPlateAppearance(match, team, null, false, false, undefined, { clutchManualEnabled: true });
    expect(match.clutchDuel?.mode).toBe('batting');
    stepMatchPlateAppearance(match, team, null, true, false, { targetZone: 4, grade: 'perfect' });
    expect(match.boxScore.battingGrid[4].hits).toBe(1);
    for (const p of roster) {
      p.stats.power = 0;
      p.equipmentIds.push('bamboo_bat');
    }
    expect(state).toEqual(before);
  });
});

describe('Coach development', () => {
  it.each([2, 3, 4])('hydrates a pre-dynasty version %i slot with earned points and no rival or unfinished-area credit', version => {
    const { dynasty, coachTalents, proChallenge, ...old } = game();
    old.reputation = 149;
    old.championshipsCount = 2;
    old.expeditionProgress = { dianshan_wetland: 100, sheshan_bamboo: 99 };
    const award = { year: 1, playerId: old.roster[0].id, name: '小林', score: 501, data: '23 胜' };
    old.awardHistory = [
      { ...award, id: 'mvp' }, { ...award, id: 'cy_young', rivalId: 'r01_amagi' },
      { ...award, id: 'gold_glove', vacant: true }, { ...award, id: 'rookie_of_year', leagueRookie: true },
    ];
    localStorage.setItem('baseball_academy_save_v1_slot1', JSON.stringify({ state: { ...old, version } }));
    const loaded = loadGameFromSlot('slot1')!;
    expect(loaded.dynasty).toMatchObject({ enabled: false, alumniRoster: [], pendingDraftProspects: [], guestCoachIds: [] });
    expect(loaded.proChallenge).toEqual({ clearedStageIds: [], legendTitleUnlocked: false });
    expect(loaded.coachTalents.unlockedIds).toEqual([]);
    expect(getAvailableCoachTalentPoints(loaded)).toBe(6);
    loaded.reputation++;
    expect(unlockCoachTalent(loaded, 'data_1').ok).toBe(true);
    expect(getAvailableCoachTalentPoints(reload(loaded))).toBe(6);
  });

  it('deduplicates repeated clears, malformed talent IDs, coaches and active players in a partial slot', () => {
    const state = graduation();
    enterDynastyMode(state);
    const d = state.dynasty;
    const ids = d.alumniRoster.map(a => a.player.id);
    const partial = {
      ...state,
      dynasty: {
        ...d, guestCoachIds: ['missing', ids[0], ids[0], ...ids],
        alumniRoster: [...d.alumniRoster, null, d.alumniRoster[0], { player: state.roster[0] }],
        pendingDraftProspects: [null, ...d.pendingDraftProspects, d.pendingDraftProspects[0]],
      },
      coachTalents: { unlockedIds: ['data_1', 'data_1', 'bogus', 'data_3'] },
      proChallenge: { clearedStageIds: ['pro_cpbl', 'pro_cpbl', 'pro_fake'] },
    };
    localStorage.setItem('baseball_academy_save_v1_slot1', JSON.stringify({ state: partial }));
    const loaded = loadGameFromSlot('slot1')!;
    expect(loaded.dynasty.alumniRoster.map(a => a.player.id)).toEqual(ids);
    expect(loaded.dynasty.guestCoachIds).toEqual(ids.slice(0, 2));
    expect(loaded.dynasty.pendingDraftProspects).toHaveLength(6);
    expect(loaded.coachTalents.unlockedIds).toEqual(['data_1']);
    expect(loaded.proChallenge.clearedStageIds).toEqual(['pro_cpbl']);
    expect(getAvailableCoachTalentPoints(loaded)).toBe(1);
  });

  it('enforces all four prerequisite chains, charges once and remembers the annual reset through reload', () => {
    const state = game();
    expect(unlockCoachTalent(state, 'stamina_1').ok).toBe(false);
    expect(COACH_TALENTS).toHaveLength(16);
    state.reputation = 800;
    for (const branch of ['stamina', 'data', 'bond', 'biz']) {
      for (const tier of [4, 3, 2]) expect(unlockCoachTalent(state, branch + '_' + tier).ok).toBe(false);
      specialize(state, branch);
      expect(unlockCoachTalent(state, branch + '_1').ok).toBe(false);
    }
    expect(getAvailableCoachTalentPoints(state)).toBe(0);
    expect(respecCoachTalents(state).ok).toBe(true);
    expect(getAvailableCoachTalentPoints(state)).toBe(16);
    expect(getCoachTalentBonuses(state)).toEqual(getCoachTalentBonuses(game()));
    const loaded = reload(state);
    expect(unlockCoachTalent(loaded, 'data_1').ok).toBe(true);
    expect(respecCoachTalents(loaded).ok).toBe(false);
    loaded.year++;
    expect(respecCoachTalents(loaded).ok).toBe(true);
  });

  it('reduces fatigue and pitcher drain, raises the training ceiling and starts the expedition at boosted HP', () => {
    const state = game();
    const player = state.roster[0];
    Object.assign(player, { fatigue: 0, traits: [], isStartingPitcher: true });
    const cap = getStatCapsForPlayer(player).statCap;
    player.stats.power = cap;
    specialize(state, 'stamina');
    expect(getStatCapsForPlayer(player, state).statCap).toBe(cap + 6);
    expect(trainPlayerWithPoints(state, player.id, 'batting').ok).toBe(true);
    expect(player.fatigue).toBe(Math.round(12 * 0.8));
    expect(player.stats.power).toBe(cap + 4);
    const match = createMatchState(state, RIVAL_SCHOOLS[0], 'practice', '练习赛');
    const start = match.pitcherStaminaLeft;
    stepMatchPlateAppearance(match, state, null, true);
    expect(start - match.pitcherStaminaLeft).toBeCloseTo(4.8);
    const ids = recommendExpeditionTeam(state);
    const normal = structuredClone(state);
    normal.coachTalents.unlockedIds = [];
    for (const s of [state, normal]) expect(startExpedition(s, 'dianshan_wetland', ids, 'xiaoxia')).toBe(true);
    expect(state.expedition!.hp).toBe(Math.round(normal.expedition!.hp * 1.3));
    expect(state.expedition!.stats.maxHp).toBe(state.expedition!.hp);
  });

  it('discounts both pitch purchases and upgrades, widens both duel windows and allows exactly two four-turn Zones', () => {
    const state = game();
    const p = state.roster[0];
    state.points.pitching = 200;
    const normal = structuredClone(state);
    specialize(state, 'data');
    for (const [pitch, level] of [['curveball', 1], ['slider', 2]] as const) {
      const { funds, points: { pitching } } = state;
      expect(learnOrUpgradePitch(state, p.id, pitch).ok).toBe(true);
      expect(funds - state.funds).toBe(Math.round(220 * (0.7 + level * .3) * .7));
      expect(pitching - state.points.pitching).toBe(Math.round(18 * (.75 + level * .25) * .7));
    }
    for (const mode of ['batting', 'pitching'] as const) {
      const base = computeDuelWindows(p, normal, mode, 4);
      const boosted = computeDuelWindows(p, state, mode, 4);
      expect(boosted.perfectRadius).toBeCloseTo(base.perfectRadius * 1.25);
      expect(boosted.goodRadius).toBeCloseTo(base.goodRadius * 1.25);
    }
    let zone = createZone();
    for (const count of [4, 3, 2, 1, 4, 3, 2, 1, 0]) {
      const duel = beginDuel(zone, p.id, 'pitch', true, undefined, false, getCoachTalentBonuses(state));
      expect(duel.turns).toBe(count);
      zone = finishDuel(zone, duel, true);
    }
  });

  it('improves defense and turns a double play even without a forged glove', () => {
    const state = game();
    specialize(state, 'data');
    const match = createMatchState(state, RIVAL_SCHOOLS[0], 'practice', '练习赛');
    const gear = duelEquipment(state, state.roster[0], match);
    expect(gear.stats.defense).toBeCloseTo(gear.baseStats.defense * 1.12);
    match.bases[0] = true;
    vi.spyOn(Math, 'random').mockReturnValueOnce(.99).mockReturnValueOnce(.99).mockReturnValue(.11);
    stepMatchPlateAppearance(match, state, null, true);
    expect(match.outs).toBe(2);
    expect(match.lastVoiceCue).toBe('double_play');
  });

  it('carries fractional bond gains, spends two dates and prevents a reset from minting a third action', () => {
    const state = game();
    specialize(state, 'bond');
    const loaded = reload(state);
    expect(loaded.freeDateState.actionsLeftThisMonth).toBe(2);
    const date = performDateAction(loaded, 'xiaoxia', 'riverside_walk', 'play');
    expect(date.romance.xiaoxia.heartbeat).toBe(27);
    const spent = giveHeroineGift(date, 'xiaoxia', 'lemon_charm');
    expect(spent.romance.xiaoxia.heartbeat).toBe(54);
    expect(spent.freeDateState.actionsLeftThisMonth).toBe(0);
    const next = refreshMonthlyFreeDateActions({ ...reload(spent), month: 10 });
    const third = performDateAction(next, 'xiaoxia', 'riverside_walk', 'play');
    expect(third.romance.xiaoxia.bondLevel).toBe(5);
    expect(respecCoachTalents(spent).ok).toBe(true);
    expect(unlockCoachTalent(spent, 'bond_1').ok).toBe(true);
    expect(spent.freeDateState.actionsLeftThisMonth).toBe(0);
  });

  it('amplifies the heirloom aura, allows two cheers per match and two double-XP camps per year', () => {
    const state = game();
    specialize(state, 'bond');
    state.managers.xiaoxia.level = 4;
    state.roster[0].equipmentIds = ['heirloom_yuzhi'];
    state.roster.forEach(p => Object.assign(p, { level: 20, exp: 0 }));
    const match = createMatchState(state, RIVAL_SCHOOLS[0], 'practice', '练习赛');
    expect(duelEquipment(state, state.roster[0], match).slugging).toBeCloseTo(1.18);
    for (let i = 0; i < 3; i++) stepMatchPlateAppearance(match, state, 'manager_cheer', true);
    expect(match.managerCheerCount).toBe(2);
    const camp = performRivalJointCamp(state, 'r01_amagi');
    expect(camp.roster.every(p => p.exp === 200)).toBe(true);
    expect(canRunRivalJointCamp(camp)).toBe(true);
    const second = performRivalJointCamp(reload(camp), 'r02_shiratori');
    expect(second.roster.every(p => p.exp > 200)).toBe(true);
    expect(canRunRivalJointCamp(second)).toBe(false);
    expect(performRivalJointCamp(second, 'r03_kurosawa')).toBe(second);
  });

  it('charges discounted facility and gear prices and applies both negotiation advantages', () => {
    const state = game();
    specialize(state, 'biz');
    const cost = Math.round(450 * .82);
    const { funds } = state;
    expect(autoPlaceFacilityOnCampus(state, 'batting_cage').ok).toBe(true);
    expect(state.funds).toBe(funds - cost);
    expect(buyEquipment(state, 'bamboo_bat').ok).toBe(true);
    expect(state.funds).toBe(funds - cost * 2);
    const plain = structuredClone(state);
    plain.coachTalents.unlockedIds = [];
    const boosted = createNegotiationSession(state, 'sp_ramen');
    const base = createNegotiationSession(plain, 'sp_ramen');
    expect(boosted.satisfaction - base.satisfaction).toBe(20);
    const close = (s: GameState) => playNegotiationCard({ ...base, satisfaction: 80 }, 'close', s).signingBonusFunds;
    expect(close(state)).toBe(Math.round(close(plain) * 1.3));
  });

  it('doubles monthly honor wall income, reputation and tactics without counting unrelated buildings twice', () => {
    const state = game();
    state.trophies = [{ tournament: '夏季总决赛', year: 1, title: '冠军' }];
    expect(autoPlaceFacilityOnCampus(state, 'honor_wall').ok).toBe(true);
    const before = getHonorWallBenefits(state);
    specialize(state, 'biz');
    const after = getHonorWallBenefits(state);
    expect(after.reputation).toBe(2 * before.reputation);
    expect(after.tactics).toBe(2 * before.tactics);
    const ordinary = structuredClone(state);
    ordinary.coachTalents.unlockedIds = [];
    advanceOneMonth(state);
    advanceOneMonth(ordinary);
    expect(state.funds - ordinary.funds).toBe(50);
    expect(state.points.tactics - ordinary.points.tactics).toBe(2 + before.tactics);
    expect(state.reputation - ordinary.reputation).toBe(before.reputation);
  });
});
