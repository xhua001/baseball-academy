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
  playNegotiationCard,
  simulateU18Round,
  stepCityTour,
} from '../v3MinigamesEngine';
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
    const draft = generateProDraftReport(state.roster);
    expect(draft.length).toBe(4);
    expect(draft[0].playerName).toBe('华堂堂');
    expect(draft[0].pickLabel).toContain('状元');
  });
});
