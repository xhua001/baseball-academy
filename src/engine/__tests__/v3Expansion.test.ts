import { describe, expect, it } from 'vitest';
import { createNewGameState } from '../seasonEngine';
import { DEFAULT_PROTAGONIST_NAME, DEFAULT_SCHOOL_NAME } from '../protagonist';
import {
  MEMORIAL_CGS,
  U18_WORLD_OPPONENTS,
  applyCityTourRewards,
  computeDreamTeamBonus,
  createCityTourSession,
  createNegotiationSession,
  generateProDraftReport,
  isSponsorNegotiationBlocked,
  playNegotiationCard,
  simulateU18Round,
  stepCityTour,
} from '../v3MinigamesEngine';
import { cancelSponsor } from '../managementEngine';
import {
  createExtractionCampSession,
  finishExtractionCamp,
} from '../depthProgressionEngine';
import { EQUIPMENTS } from '../../data/traits';
import { getEffectiveStats } from '../protagonist';
import { SPONSORS } from '../../data/sponsors';

const appearance = {
  hairStyle: 0,
  hairColor: '#1e293b',
  eyeStyle: 0,
  accessory: 0,
  uniformId: 'classic_stripe',
};

describe('v3.0 Flagship Expansion (Negotiation, City Tour, U18 Dream Team, CGs & Draft)', () => {
  it('completes Sponsor Negotiation card table and grants signing bonus funds', () => {
    const state = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: DEFAULT_PROTAGONIST_NAME,
      gender: 'male',
      appearance,
      position: 'P',
    });
    const beforeFunds = state.funds;
    let sess = createNegotiationSession(state, SPONSORS[0].id);
    sess = playNegotiationCard(sess, 'manager', state);
    expect(sess.managerSmileUsed).toBe(true);
    expect(sess.patience).toBe(5);
    sess = playNegotiationCard(sess, 'jersey', state);
    sess = playNegotiationCard(sess, 'close', state);
    expect(sess.status).toBe('signed');
    expect(sess.signingBonusFunds).toBeGreaterThan(0);
    expect(state.funds).toBe(beforeFunds + sess.signingBonusFunds);
    expect(state.sponsors[SPONSORS[0].id]?.signed).toBe(true);
  });

  it('explores 4x4 Shanghai City Tour and applies accumulated rewards', () => {
    const state = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: DEFAULT_PROTAGONIST_NAME,
      gender: 'male',
      appearance,
      position: 'P',
    });
    let tour = createCityTourSession(() => 0.4);
    expect(tour.tiles.length).toBe(16);
    expect(tour.stepsLeft).toBe(6);
    tour = stepCityTour(tour, 1, 0);
    tour = stepCityTour(tour, 2, 0);
    expect(tour.stepsLeft).toBe(4);
    const beforeFunds = state.funds;
    const beforeRep = state.reputation;
    applyCityTourRewards(state, tour);
    expect(state.funds + state.reputation).toBeGreaterThan(beforeFunds + beforeRep);
    expect(state.activitiesUsedThisMonth).toBe(1);
  });

  it('computes U18 China Dream Team rival synergy bonus and simulates World Cup round', () => {
    const bonus = computeDreamTeamBonus(['r01_amagi', 'r03_kurosawa', 'r04_mikage']);
    expect(bonus.recruitedRivalIds.length).toBe(3);
    expect(bonus.teamRatingBonus).toBe(18);
    expect(bonus.synergyNames.length).toBe(3);

    const res = simulateU18Round(82, bonus, U18_WORLD_OPPONENTS[4], () => 0.1);
    expect(res.won).toBe(true);
    expect(res.playerScore).toBeGreaterThan(res.oppScore);
  });

  it('registers all 4 memorial CGs and generates 4-player Pro Draft Report', () => {
    expect(MEMORIAL_CGS.length).toBe(4);
    expect(MEMORIAL_CGS.map((c) => c.id)).toEqual([
      'cg_xiaoxia',
      'cg_zhiqiu',
      'cg_yuzhi',
      'cg_u18_champions',
    ]);

    const state = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: '华堂堂',
      gender: 'male',
      appearance,
      position: 'P',
    });
    const draft = generateProDraftReport(state.roster, state.equipmentStars);
    expect(draft.length).toBe(4);
    expect(draft[0].playerName).toBe('华堂堂');
    expect(draft[0].pickLabel).toContain('状元');
  });

  it('prevents Sponsor Negotiation infinite bonus farming and enforces failure cooldown', () => {
    const state = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: DEFAULT_PROTAGONIST_NAME,
      gender: 'male',
      appearance,
      position: 'P',
    });
    const spId = SPONSORS[0].id;
    let sess = createNegotiationSession(state, spId);
    sess = playNegotiationCard(sess, 'close', state);
    expect(sess.status).toBe('signed');
    expect(sess.signingBonusFunds).toBeGreaterThan(0);

    // Cancel and re-negotiate same sponsor -> signing bonus must be 0!
    cancelSponsor(state, spId);
    let sess2 = createNegotiationSession(state, spId);
    sess2 = playNegotiationCard(sess2, 'close', state);
    expect(sess2.status).toBe('signed');
    expect(sess2.signingBonusFunds).toBe(0);

    // Failed negotiation blocks sponsor for rest of the month
    const sp2 = SPONSORS[1].id;
    let failSess = createNegotiationSession(state, sp2);
    failSess.patience = 1;
    failSess = playNegotiationCard(failSess, 'trophy', state);
    expect(failSess.status).toBe('failed');
    expect(isSponsorNegotiationBlocked(state, sp2)).toBe(true);
  });

  it('drops valid equipment IDs in Extraction Camp, prevents duplicate claim, and scales ★5 gear stats', () => {
    const state = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: DEFAULT_PROTAGONIST_NAME,
      gender: 'male',
      appearance,
      position: 'P',
    });
    const camp = createExtractionCampSession(1, 'winter');
    const validEqIds = new Set(EQUIPMENTS.map((e) => e.id));
    for (const cell of camp.cells) {
      if (cell.loot?.kind === 'equipment' && cell.loot.refId) {
        expect(validEqIds.has(cell.loot.refId)).toBe(true);
      }
    }
    camp.bag.push({ id: 't1', kind: 'funds', label: '测试金', icon: '💰', rarity: 'common', amount: 500 });
    const f0 = state.funds;
    finishExtractionCamp(state, camp, true);
    expect(state.funds).toBe(f0 + 500);
    // Duplicate claim must not double-grant!
    finishExtractionCamp(state, camp, true);
    expect(state.funds).toBe(f0 + 500);

    // ★5 gear multiplier actually boosts getEffectiveStats
    const p = state.roster[0];
    p.equipmentIds = ['bamboo_bat'];
    const s1 = getEffectiveStats(p, { bamboo_bat: 1 });
    const s5 = getEffectiveStats(p, { bamboo_bat: 5 });
    expect(s5.power).toBeGreaterThan(s1.power);
  });
});
