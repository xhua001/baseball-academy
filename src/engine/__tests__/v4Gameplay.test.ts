import { afterEach, describe, expect, it, vi } from 'vitest';
import { DERBY_PITCHES, HOME_ID } from '../../data/leagueRankings';
import { RIVAL_SCHOOLS } from '../../data/rivals';
import { RIVAL_CHARACTERS } from '../../data/storyline';
import { applyMatchRewards, createMatchState, stepMatchPlateAppearance } from '../matchEngine';
import { applyChapterChoice } from '../romanceEngine';
import { loadGameFromSlot, saveGameToSlot } from '../saveManager';
import { advanceKoshienBracket, advanceOneMonth, createKoshienBracket, createNewGameState } from '../seasonEngine';
import {
  canRunRivalJointCamp, isAllStarWeekendReady, performRivalJointCamp, recordNewspaperIssue,
  resolveAllStarDerby, scoreDerbyPitch, updateNationalRankings,
} from '../v4GameplayEngine';
import {
  beginDuel, canCraftSignatureMove, craftSignatureMove, createZone, finishDuel,
} from '../zoneAndSignatureEngine';

function game() {
  return createNewGameState('申江实验', {
    name: '', gender: 'male', position: 'P',
    appearance: { hairStyle: 0, hairColor: '#1e293b', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const bat = { kind: 'batting', name: '外滩烈焰斩', styleTag: '强拉长打' } as const;
const pitch = { kind: 'pitch', name: '申江落叶球', styleTag: '上飘直球' } as const;

describe('national season', () => {
  it('seeds 64 distinct schools with the four rivals, updates weekly and can climb to first', () => {
    let state = game();
    const table = state.v4Gameplay.rankings;
    expect(new Set(table.map(r => r.id)).size).toBe(64);
    expect(table.findIndex(r => r.id === HOME_ID)).toBeGreaterThan(40);
    for (const rival of RIVAL_CHARACTERS) expect(table.some(r => r.id === rival.schoolId)).toBe(true);
    expect(updateNationalRankings(state).v4Gameplay.rankings).toEqual(table);
    expect(updateNationalRankings({ ...state, dayProgress: 26 }).v4Gameplay.rankings).not.toEqual(table);
    for (let i = 0; i < 20; i++) state = updateNationalRankings(state, 32);
    expect(state.v4Gameplay.rankings[0].name).toBe('申江实验');
    expect(updateNationalRankings(state, -100).v4Gameplay.rankings[0].id).not.toBe(HOME_ID);
  });

  it('resolves five timed swings, bans suspended players and settles once per June', () => {
    const state = game();
    const p = state.roster[0];
    expect(resolveAllStarDerby(state, p.id, 100)).toBe(state);
    state.month = 6;
    p.suspendedMonths = 1;
    expect(resolveAllStarDerby(state, p.id, 100)).toBe(state);
    p.suspendedMonths = 0;
    expect(resolveAllStarDerby(state, p.id, NaN)).toBe(state);
    const total = DERBY_PITCHES.reduce((sum, item) => sum + scoreDerbyPitch(item.target, item.target), 0);
    expect(total).toBe(100);
    expect(scoreDerbyPitch(1, 0.6)).toBe(0);
    const next = resolveAllStarDerby(state, p.id, total);
    expect(next.reputation).toBe(state.reputation + 28);
    expect(next.v4Gameplay.scoutInterest[p.id]).toBe(35);
    expect(next.v4Gameplay.derbies[0].title).toContain('MVP');
    expect(next.v4Gameplay.issues[0].kind).toBe('derby');
    expect(resolveAllStarDerby(next, p.id, 99)).toBe(next);
    expect(isAllStarWeekendReady({ ...next, year: 2 })).toBe(true);
  });

  it('runs three academic years, including the June exams and September resets', () => {
    let state = game();
    for (let month = 0; month < 36; month++) {
      if (state.month === 9) {
        expect(canRunRivalJointCamp(state)).toBe(true);
        state = performRivalJointCamp(state, 'r03_kurosawa');
      }
      if (state.month === 6) {
        const p = state.roster.find(player => !player.suspendedMonths)!;
        state = resolveAllStarDerby(state, p.id, 50);
      }
      advanceOneMonth(state);
    }
    expect(state.graduated).toBe(true);
    expect(state.v4Gameplay.derbies).toHaveLength(3);
    expect(state.v4Gameplay.duoBonds.r03_kurosawa).toBe(75);
    expect(canRunRivalJointCamp(state)).toBe(false);
  });

  it('applies Lu’s experience perk to the whole team, caps progress and blocks a second rival', () => {
    const state = game();
    Object.assign(state.romance.lu_zhaoning, { bondLevel: 1, heartbeat: 95 });
    Object.assign(state.roster[0], { level: 10, exp: 0 });
    state.roster[0].stats.control = 50;
    const before = structuredClone(state);
    const next = performRivalJointCamp(state, 'r01_amagi');
    expect(state).toEqual(before);
    expect(next.roster[0]).toMatchObject({ exp: 125, stats: { control: 52 } });
    expect(next.romance.lu_zhaoning).toMatchObject({ bondLevel: 2, heartbeat: 100 });
    expect(next.v4Gameplay.duoBonds.r01_amagi).toBe(25);
    expect(performRivalJointCamp(next, 'r02_shiratori')).toBe(next);
    expect(canRunRivalJointCamp({ ...next, year: 2 })).toBe(true);
  });
});

describe('duels', () => {
  it('activates after a streak, lasts three personal turns and never refreshes on persistent danger', () => {
    let zone = createZone();
    for (const multiplier of [1, 1, 1.2, 1.2, 1.2, 1]) {
      const duel = beginDuel(zone, 'ace', 'pitch', false);
      expect(duel.effective(50)).toBeCloseTo(50 * multiplier);
      zone = finishDuel(zone, duel, true);
      zone = finishDuel(zone, beginDuel(zone, 'other', 'batting', false), false);
    }
    expect(zone.activePlayerIds).toEqual([]);
    expect(beginDuel(zone, 'ace', 'pitch', true).turns).toBe(0);
    expect(beginDuel(zone, 'other', 'batting', true).turns).toBe(3);
  });

  it('gates creation, replaces a player’s only move and checks the duel role', () => {
    const state = game();
    const p = state.roster.find(p => !p.isProtagonist)!;
    p.level = 14;
    expect(canCraftSignatureMove(p)).toBe(false);
    expect(craftSignatureMove(state, p.id, pitch)).toBe(state);
    p.level++;
    expect(craftSignatureMove(state, p.id, { ...pitch, name: '  ' })).toBe(state);
    const next = craftSignatureMove(craftSignatureMove(state, p.id, pitch), p.id, bat);
    const moves = Object.values(next.v4Gameplay.signatures);
    expect(moves).toHaveLength(1);
    expect(beginDuel(createZone(), p.id, 'pitch', false, moves[0]).effective(50)).toBe(50);
    expect(beginDuel(createZone(), p.id, 'batting', true, moves[0]).effective(50)).toBe(72);
  });

  it.each([true, false])('changes actual outcomes with signature or Zone, defense=%s', defense => {
    const state = game();
    const ace = state.roster.find(p => p.isProtagonist)!;
    state.roster = [ace];
    Object.assign(ace, { traits: [], pitches: [], equipmentIds: [], battingOrder: 1, isStartingPitcher: true });
    Object.assign(ace.stats, { contact: 60, power: 60, velocity: 128, control: 40, breaking: 40 });
    const crafted = craftSignatureMove(state, ace.id, defense ? pitch : bat);
    vi.spyOn(Math, 'random').mockReturnValue(defense ? 0.24 : 0.32);
    function result(saved: typeof state, crisis: boolean) {
      const match = createMatchState(saved, { ...RIVAL_SCHOOLS[0], teamRating: defense ? 63 : 60 }, 'practice', '练习赛');
      match.isTop = defense;
      if (crisis) {
        match.bases = [true, true, true];
        stepMatchPlateAppearance(match, saved);
        expect(match.zone.turnsRemaining).toEqual({});
      }
      return stepMatchPlateAppearance(match, saved, null, true, true);
    }
    const baseline = result(state, false);
    expect(defense ? baseline.rivalHits : baseline.playerHits).toBe(defense ? 1 : 0);
    const flow = result(state, true);
    const special = result(crafted, false);
    for (const match of [flow, special]) {
      expect(defense ? match.rivalHits : match.playerHits).toBe(defense ? 0 : 1);
    }
    expect(flow.zone.turnsRemaining[ace.id]).toBe(2);
    expect(special.duelDisplay?.move).toBe(defense ? pitch.name : bat.name);
  });
});

describe('front pages and persistence', () => {
  it('drops incomplete articles and invalid derby entries without blocking the current June', () => {
    const state = { ...game(), month: 6, v4Gameplay: { issues: [{ headline: '旧报' }], derbies: [{ year: 1 }] } };
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ state }) });
    const loaded = loadGameFromSlot('slot1')!;
    expect(loaded.v4Gameplay.issues).toEqual([]);
    expect(isAllStarWeekendReady(loaded)).toBe(true);
  });

  it('archives big wins, no-hitters and championships, including the bracket final only once', () => {
    const state = game();
    const match = createMatchState(state, RIVAL_SCHOOLS[0], 'summer', '决赛');
    Object.assign(match, { playerWon: true, playerScore: 6, rivalScore: 1, finished: true });
    applyMatchRewards(state, match);
    expect(state.v4Gameplay.issues.map(i => i.kind)).toEqual(['championship', 'no_hitter', 'big_win']);
    expect(state.v4Gameplay.rankingPoints).toBeGreaterThan(255);
    state.activeBracket = createKoshienBracket(state, 'summer');
    for (let i = 0; i < 6; i++) advanceKoshienBracket(state, true, 2, 1);
    expect(state.v4Gameplay.issues).toHaveLength(4);
    expect(state.v4Gameplay.issues[0].summary).toContain('2∶1');
  });

  it('records only the actual confession and preserves the original archive', () => {
    const state = game();
    state.graduated = true;
    Object.assign(state.romance.wen_zhixia, { bondLevel: 5, heartbeat: 79, unlockedChapters: [1, 2, 3, 4] });
    expect(applyChapterChoice(state, 'wen_zhixia', 5, 0).v4Gameplay.issues).toHaveLength(0);
    state.romance.wen_zhixia.heartbeat++;
    const end = applyChapterChoice(state, 'wen_zhixia', 5, 0);
    expect(end.v4Gameplay.issues[0]).toMatchObject({ kind: 'confession', heroName: '温知夏' });
    expect(applyChapterChoice(end, 'wen_zhixia', 5, 0)).toBe(end);
    expect(recordNewspaperIssue(end, 'big_win', '头版', '简报').v4Gameplay.issues[0].quote).toBeTruthy();
    expect(end.v4Gameplay.issues).toHaveLength(1);
  });

  it('migrates old slots and round-trips rewards, signatures and yearly guards', () => {
    const legacy = { ...game(), version: 3, v4Gameplay: undefined, month: 6 };
    legacy.roster[0].careerHits = 55;
    // Slots and the cross-campaign honor wall have independent keys.
    const storage = new Map([['baseball_academy_save_v1_slot1', JSON.stringify({ state: legacy })]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, data: string) => storage.set(key, data),
    });
    const state = loadGameFromSlot('slot1')!;
    expect(state.roster[0].careerHits).toBe(55);
    expect(state.v4Gameplay.rankings).toHaveLength(64);
    const id = state.roster.find(p => p.isProtagonist)!.id;
    const next = resolveAllStarDerby(performRivalJointCamp(craftSignatureMove(state, id, bat), 'r04_mikage'), id, 80);
    expect(saveGameToSlot('slot1', next)).toBe(true);
    expect(storage.has('baseball_academy_honor_wall_v41')).toBe(true);
    const loaded = loadGameFromSlot('slot1')!;
    expect(loaded.v4Gameplay).toEqual(next.v4Gameplay);
    expect(canRunRivalJointCamp(loaded)).toBe(false);
    expect(isAllStarWeekendReady(loaded)).toBe(false);
  });
});
