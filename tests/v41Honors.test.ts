import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceOneMonth, createNewGameState } from '../src/engine/seasonEngine';
import { computeMonthlyCampusSummary, detectActiveCombos, placeFacilityOnCampus } from '../src/engine/campusEngine';
import { applyMatchRewards, createMatchState, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { RIVAL_SCHOOLS } from '../src/data/rivals';
import { computeDreamTeamBonus, createNegotiationSession, generateProDraftReport, playNegotiationCard } from '../src/engine/v3MinigamesEngine';
import { cancelSponsor } from '../src/engine/managementEngine';
import { equipItem, grantEquipment } from '../src/engine/equipmentEngine';
import { claimAnnualAwards, evaluateAnnualAwards, isGrandSlam, isAwardsDue, seasonOf } from '../src/engine/awardsEngine';
import { applyHonorWallBenefits, getHonorWall, syncHonorWall, totalHonors, HONOR_WALL_KEY } from '../src/engine/honorWallStore';
import { loadGameFromSlot, saveGameToSlot } from '../src/engine/saveManager';
import { resolveAllStarDerby } from '../src/engine/v4GameplayEngine';
import { ALL_STAR_MONTH } from '../src/data/leagueRankings';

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

describe('年度个人奖项', () => {
  it('keeps a season line for actual participants without clearing career totals in September', () => {
    const state = game();
    let match = createMatchState(state, RIVAL_SCHOOLS[0], 'practice', '练习赛');
    for (let step = 0; step < 300 && !match.finished; step++) {
      match = stepMatchPlateAppearance(match, state, match.pausedForClutch?.recommendedTactic, true);
    }
    expect(match.finished).toBe(true);
    applyMatchRewards(state, match);
    for (const p of state.roster) {
      const played = match.participantIds!.includes(p.id);
      expect(seasonOf(p)).toEqual({
        hr: p.careerHR, hits: p.careerHits, strikeouts: p.careerStrikeouts,
        gamesPlayed: played ? 1 : 0, wins: played && match.playerWon ? 1 : 0,
      });
    }
    const career = state.roster.map(p => [p.careerHits, p.careerHR, p.careerStrikeouts]);
    state.month = 8;
    advanceOneMonth(state);
    expect(state.month).toBe(9);
    expect(state.roster.every(p => !seasonOf(p).gamesPlayed && !seasonOf(p).hits)).toBe(true);
    expect(state.roster.slice(0, career.length).map(p => [p.careerHits, p.careerHR, p.careerStrikeouts])).toEqual(career);
  });

  it('previews five awards without mutations, pays once, grants skills and boosts the draft', () => {
    const state = game();
    const p = state.roster.find(p => p.isProtagonist)!;
    Object.assign(p.stats, { power: 90, defense: 90, velocity: 150, control: 90 });
    Object.assign(seasonOf(p), { gamesPlayed: 45, wins: 38, hits: 78, strikeouts: 200, hr: 30 });
    const { funds, reputation } = state;
    expect(claimAnnualAwards(state)).toBe(false);
    state.month = 8;
    const before = JSON.stringify(state);
    const preview = evaluateAnnualAwards(state);
    expect(JSON.stringify(state)).toBe(before);
    expect(preview.map(a => a.name)).toEqual(Array(5).fill('华堂堂'));
    expect(claimAnnualAwards(state)).toBe(true);
    expect(claimAnnualAwards(state)).toBe(false);
    expect(state.funds - funds).toBe(4600);
    expect(state.reputation - reputation).toBe(111);
    expect(p.awards).toEqual(preview);
    expect(p.stats).toMatchObject({ power: 95, defense: 95, velocity: 154, control: 94 });
    expect(p.traits).toEqual(expect.arrayContaining(['gold_glove', 'power_hitter']));
    expect(p.growthPoints).toBeGreaterThanOrEqual(6);
    expect(p.level).toBeGreaterThan(1);
    expect(state.v4Gameplay.issues.filter(x => x.kind === 'awards')).toHaveLength(1);
    expect(isGrandSlam(p)).toBe(true);
    expect(generateProDraftReport(state.roster)[0].pickLabel).toContain('传奇满贯状元');
  });

  it('restricts rookie and pitching honors, raises rival benchmarks and never rewards rivals', () => {
    const state = game();
    state.month = 8;
    const p = state.roster[0];
    state.roster = [p];
    p.position = 'SS';
    p.grade = 2;
    p.isTwoWay = false;
    p.isStartingPitcher = false;
    seasonOf(p).strikeouts = 500;
    const first = evaluateAnnualAwards(state);
    expect(first.find(a => a.id === 'cy_young')!.rivalId).toBe('r01_amagi');
    expect(first.find(a => a.id === 'rookie_of_year')!.rivalId).toBeTruthy();
    state.year = 3;
    expect(evaluateAnnualAwards(state)[0].score).toBeGreaterThan(first[0].score);
    expect(evaluateAnnualAwards(state).at(-1)).toMatchObject({ leagueRookie: true, score: 276 });
    state.roster = [];
    const { funds, reputation } = state;
    claimAnnualAwards(state);
    expect(state).toMatchObject({ funds, reputation });
    expect(state.v4Gameplay.issues).toHaveLength(0);
  });

  it('holds three ceremonies across 36 months and none during endless play', () => {
    const state = game();
    for (let i = 0; i < 36; i++) {
      expect(isAwardsDue(state)).toBe(i % 12 === 11);
      advanceOneMonth(state);
    }
    expect(state.graduated).toBe(true);
    expect(state.awardHistory).toHaveLength(15);
    expect(new Set(state.awardHistory!.map(a => a.year))).toEqual(new Set([1, 2, 3]));
    state.freePlayMode = true;
    state.graduated = false;
    expect(claimAnnualAwards(state)).toBe(false);
  });
});

describe('学院荣誉墙', () => {
  it('merges six kinds of victories, records, medals and heirlooms across slots without replay duplicates', () => {
    mockStorage();
    const source = game();
    source.month = ALL_STAR_MONTH;
    const state = resolveAllStarDerby(source, source.roster[0].id, 100);
    state.trophies = ['10月全国国庆杯', '新年全国杯', '全国春季锦标赛', '全国夏季总决赛', 'U18世界中学生棒球大赛']
      .map(tournament => ({ year: 1, tournament, title: '冠军' }));
    state.u18WorldCupWon = true;
    state.roster[0].careerHR = 9;
    state.roster[1].careerStrikeouts = 21;
    state.expeditionProgress = { dianshan_wetland: 100 };
    state.month = 8;
    claimAnnualAwards(state);
    expect(saveGameToSlot('slot1', state)).toBe(true);
    expect(saveGameToSlot('slot2', loadGameFromSlot('slot1')!)).toBe(true);
    syncHonorWall(state, ['heirloom_zhixia']);
    expect(getHonorWall().cups).toHaveLength(6);
    expect(getHonorWall().awards).toHaveLength(5);
    const next = game();
    next.trophies = [state.trophies[0]];
    next.expeditionProgress = { dianshan_wetland: 30 };
    syncHonorWall(next);
    const wall = getHonorWall();
    expect(wall.cups).toHaveLength(7);
    expect(totalHonors(wall)).toBeGreaterThanOrEqual(7);
    expect(wall.progress.dianshan_wetland).toBe(100);
    expect(wall.heirlooms).toEqual(['heirloom_zhixia']);
    expect(wall.hr?.score).toBe(9);
    expect(wall.strikeouts?.score).toBe(21);
  });

  it('does not double-count legacy slots or break a save if the separate wall is unreadable', () => {
    const storage = mockStorage();
    storage.set(HONOR_WALL_KEY, '{oops');
    const old = game();
    delete old.honorRunId;
    delete old.awardHistory;
    old.trophies.push({ tournament: '夏季总决赛', year: 2, title: '冠军' });
    for (const slot of ['slot1', 'slot2'] as const) {
      storage.set('baseball_academy_save_v1_' + slot, JSON.stringify({ state: old }));
      const loaded = loadGameFromSlot(slot)!;
      expect(loaded.awardHistory).toEqual([]);
      expect(saveGameToSlot(slot, loaded)).toBe(true);
    }
    expect(getHonorWall().cups).toHaveLength(1);
  });

  it('imports old derby victories chronologically despite newest-first source data', () => {
    mockStorage();
    const state = game();
    state.month = ALL_STAR_MONTH;
    const derby = resolveAllStarDerby(state, state.roster[0].id, 100).v4Gameplay.derbies[0];
    state.v4Gameplay.derbies = [3, 2, 1].map(year => ({ ...derby, year }));
    expect(getHonorWall(state).cups.map(c => c.year)).toEqual([1, 2, 3]);
    expect(state.v4Gameplay.derbies[0].year).toBe(3);
  });

  it('charges ¥450 at reputation zero, activates both combos and scales with past victories', () => {
    mockStorage();
    const state = game();
    state.reputation = 0;
    state.facilities = [];
    const originalFunds = state.funds;
    expect(placeFacilityOnCampus(state, 'honor_wall', 4, 4).ok).toBe(true);
    expect(state.funds).toBe(originalFunds - 450);
    state.facilities.push(...['classroom', 'sakura_tree', 'trophy_hall', 'pro_stadium'].map((defId, i) => ({
      defId, uid: defId, gx: [2, 5, 2, 5][i], gy: [2, 3, 5, 5][i], level: 1,
    })));
    const baseline = computeMonthlyCampusSummary(state);
    state.activeCombos = detectActiveCombos(state.facilities);
    expect(state.activeCombos.map(a => a.comboId)).toEqual(expect.arrayContaining(['honor_corridor', 'legend_axis']));
    const bonus = computeMonthlyCampusSummary(state);
    expect(bonus.income - baseline.income).toBeGreaterThanOrEqual(480);
    expect(bonus.points.tactics - baseline.points.tactics).toBeGreaterThanOrEqual(9);
    const older = game();
    older.trophies = [1, 2, 3].map(year => ({ year, tournament: '国庆杯', title: '夺冠' }));
    syncHonorWall(older);
    const player = state.roster[0];
    player.stats.study = player.morale = 40;
    const tactics = state.points.tactics;
    applyHonorWallBenefits(state);
    expect(player.stats.study).toBe(42);
    expect(player.morale).toBe(48);
    expect(state.reputation).toBe(5);
    expect(state.points.tactics - tactics).toBe(3);
  });

  it('counts no more than three distinct, real U18 rivals', () => {
    const bonus = computeDreamTeamBonus(['toString', 'r01_amagi', 'r01_amagi', 'r04_mikage', 'r02_shiratori', 'r03_kurosawa']);
    expect(bonus.recruitedRivalIds).toEqual(['r01_amagi', 'r04_mikage', 'r02_shiratori']);
    expect(bonus.teamRatingBonus).toBe(18);
  });
});

describe('赞助谈判与队友传家宝', () => {
  it('boosts the first signing bonus once even if an heirloom changes hands on renewal', () => {
    const state = game();
    const [ace, teammate] = state.roster;
    const item = 'heirloom_yuzhi';
    grantEquipment(state, item);
    expect(equipItem(state, teammate.id, item).ok).toBe(true);
    const id = 'sp_ramen';
    const session = createNegotiationSession(state, id);
    session.satisfaction = 50;
    const initialFunds = state.funds;
    expect(playNegotiationCard(session, 'close', state).signingBonusFunds).toBe(175);
    expect(state.funds).toBe(initialFunds + 175);
    expect(cancelSponsor(state, id).ok).toBe(true);
    expect(equipItem(state, ace.id, item, { source: 'borrow', from: teammate.id }).ok).toBe(true);
    expect(playNegotiationCard(createNegotiationSession(state, id), 'close', state).signingBonusFunds).toBe(0);
    expect(state.funds).toBe(initialFunds + 175);
  });
});
