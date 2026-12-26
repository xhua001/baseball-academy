import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXPEDITIONS } from '../src/data/expeditions';
import { HEROINE_IDS } from '../src/data/heroinesV4';
import { SPONSORS } from '../src/data/sponsors';
import { EQUIPMENTS } from '../src/data/traits';
import { advanceExpedition, expeditionPercent, expeditionStats, expeditionUnlocked,
  recommendExpeditionTeam, startExpedition } from '../src/engine/expeditionEngine';
import { MAX_ACTIVITIES_PER_MONTH, runClubActivity, signSponsor } from '../src/engine/managementEngine';
import { loadGameFromSlot, saveGameToSlot } from '../src/engine/saveManager';
import { createNewGameState } from '../src/engine/seasonEngine';
import type { GameState, HeroineId } from '../src/engine/types';

function game() {
  const state = createNewGameState('申江实验', {
    name: '训练员', gender: 'male', position: 'P',
    appearance: { hairStyle: 0, hairColor: '#1e293b', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  });
  for (const player of state.roster) {
    Object.assign(player.stats, { stamina: 92, speed: 90, power: 90, defense: 90, study: 90 });
    player.fatigue = 0;
    player.suspendedMonths = 0;
  }
  state.funds = 10000;
  state.reputation = 150;
  return state;
}

const fixed = () => .5;
const firstArea = EXPEDITIONS[0].id;

function start(state: GameState, leader: HeroineId, id: string = firstArea) {
  state.romance[leader].bondLevel = 1;
  const team = recommendExpeditionTeam(state);
  expect(startExpedition(state, id, team, leader, fixed)).toBe(true);
}

function finish(state: GameState, rand = fixed) {
  for (const percent of [50, 80]) {
    advanceExpedition(state, 'skip', rand);
    expect(expeditionPercent(state.expedition!)).toBe(percent);
    expect(state.expedition?.decision).toBe(true);
    advanceExpedition(state, 'continue');
  }
  const result = advanceExpedition(state, 'skip', rand);
  expect(result?.ending).toBe('complete');
  return result!;
}

afterEach(() => vi.unstubAllGlobals());

describe('v4.1 野外探险', () => {
  it('checks all six reputation gates including the final senior exception and validates loot IDs', () => {
    const state = game();
    expect(EXPEDITIONS.map(a => a.cost)).toEqual([200, 380, 580, 850, 1200, 1600]);
    expect(EXPEDITIONS.map(a => a.reputation)).toEqual([0, 20, 45, 75, 110, 145]);
    for (const a of EXPEDITIONS) {
      state.reputation = a.reputation - 1;
      expect(expeditionUnlocked(state, a)).toBe(false);
      state.reputation++;
      expect(expeditionUnlocked(state, a)).toBe(true);
      for (const id of [...a.common, ...a.rare, a.treasure]) {
        expect(EQUIPMENTS.some(e => e.id === id && e.cost > 0)).toBe(true);
      }
    }
    state.reputation = 1;
    state.year = 3;
    expect(expeditionUnlocked(state, EXPEDITIONS[5])).toBe(true);
  });

  it('rejects suspended, exhausted, duplicated, absent and incorrectly sized teams without charging', () => {
    const state = game();
    const [a, b, c, d, e] = state.roster;
    a.fatigue = 75;
    b.suspendedMonths = 1;
    const best = recommendExpeditionTeam(state);
    expect(best.length).toBe(5);
    expect(best).not.toContain(a.id);
    expect(best).not.toContain(b.id);
    const valid = [c.id, d.id, e.id];
    for (const team of [[...valid, a.id], [...valid, b.id], [...valid, e.id], [...valid, '-'],
      valid.slice(1), state.roster.slice(2, 8).map(p => p.id)]) {
      expect(startExpedition(state, firstArea, team, 'xiaoxia')).toBe(false);
    }
    expect(startExpedition(state, firstArea, valid, 'wen_zhixia')).toBe(false);
    expect(state.funds).toBe(10000);
    state.funds = 199;
    expect(startExpedition(state, firstArea, valid, 'xiaoxia')).toBe(false);
    expect(state.activitiesUsedThisMonth).toBe(0);
    state.funds = 200;
    expect(startExpedition(state, firstArea, valid, 'xiaoxia')).toBe(true);
    expect(state.funds).toBe(0);
  });

  it('reserves funds and monthly quota once and resumes a decision from the auto save without replay', () => {
    const state = game();
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', { setItem: (k: string, v: string) => map.set(k, v), getItem: (k: string) => map.get(k) });
    state.activitiesUsedThisMonth = MAX_ACTIVITIES_PER_MONTH - 1;
    start(state, 'xiaoxia');
    expect(state.funds).toBe(9800);
    expect(runClubActivity(state, 'act_parade').ok).toBe(false);
    advanceExpedition(state, 'return');
    expect(state.expedition).toBeDefined();
    advanceExpedition(state, 'skip', () => 0);
    const original = structuredClone(state.expedition!);
    expect(original.bag.gear).toHaveLength(1);
    expect(state.inventoryEquipment).not.toContain(original.bag.gear[0]);
    expect(saveGameToSlot('auto', state)).toBe(true);
    const restored = loadGameFromSlot('auto')!;
    advanceExpedition(restored, 'step');
    expect(restored.expedition).toEqual(original);
    const result = advanceExpedition(restored, 'return');
    expect(result?.ending).toBe('safe');
    expect(restored.expeditionProgress?.[firstArea]).toBe(16);
    expect(restored.equipmentStock[original.bag.gear[0]]).toBe(1);
    expect(restored.funds).toBe(9800 + original.bag.coins);
    const once = structuredClone(restored);
    advanceExpedition(restored, 'return');
    expect(startExpedition(restored, firstArea, original.ids, 'xiaoxia')).toBe(false);
    expect(restored).toEqual(once);
  });

  it.each(EXPEDITIONS)('awards $name treasure exactly once while repeated visits keep normal drops', area => {
    const state = game();
    state.expeditionProgress = { [area.id]: 98 };
    start(state, 'wen_zhixia', area.id);
    const result = finish(state);
    expect(result).toMatchObject({ progress: 100, gain: 2, first: true, report: true });
    expect(state.v4Gameplay.issues[0]?.kind).toBe('expedition');
    expect(result.bag.gear).toContain(area.treasure);
    const firstCount = state.equipmentStock[area.treasure];
    expect(firstCount).toBeGreaterThan(0);
    expect(state.equipmentStars?.[area.treasure]).toBe(1);
    start(state, 'wen_zhixia', area.id);
    const second = finish(state);
    expect(second).toMatchObject({ progress: 100, gain: 0, first: false });
    expect(state.equipmentStock[area.treasure]).toBe(firstCount + second.bag.gear.filter(g => g === area.treasure).length);
    expect(result.bag.reputation - second.bag.reputation).toBe(area.rep);
    if (area.tier === 2) expect(result.bag.stones - second.bag.stones).toBe(3);
    if (area.tier === 4) expect(result.bag.growth - second.bag.growth).toBe(2);
  });

  it('applies five distinct leader perks and the matching sponsor / newspaper updates', () => {
    const outcomes = HEROINE_IDS.map(leader => {
      const state = game();
      const sponsor = SPONSORS.find(s => s.unlockReputation <= 150 && !s.requireChampionship)!;
      expect(signSponsor(state, sponsor.id).ok).toBe(true);
      start(state, leader, EXPEDITIONS[4].id);
      const result = finish(state);
      expect(state.sponsors[sponsor.id].satisfaction).toBe(20 + result.bag.sponsor);
      return result;
    });
    const [summer, tactics, business, photo, luck] = outcomes;
    expect(summer.logs[4]).toContain('+30');
    expect(tactics.gain).toBe(summer.gain + 8);
    expect(business.bag.coins).toBeGreaterThan(summer.bag.coins * 1.44);
    expect(business.bag.sponsor).toBeGreaterThan(summer.bag.sponsor);
    expect(photo.bag.reputation).toBe(Math.floor(summer.bag.reputation * 1.2));
    expect(photo.report).toBe(true);
    expect(summer.report).toBe(false);
    expect(luck.bag.gear.length).toBeGreaterThan(summer.bag.gear.length);
    expect(luck.bag.stones).toBeGreaterThan(summer.bag.stones);
    expect(luck.bag.gear.some(id => id === 'sonic_wing_cleats' || id === 'legend_gold_glove')).toBe(true);
  });

  it.each(['xiaoxia', 'zhiqiu'] as const)('forced return with %s applies one fatigue penalty and proportional loot', leader => {
    const state = game();
    start(state, leader, EXPEDITIONS[5].id);
    advanceExpedition(state, 'skip', fixed);
    advanceExpedition(state, 'continue');
    advanceExpedition(state, 'skip', fixed);
    expect(expeditionPercent(state.expedition!)).toBe(80);
    const run = state.expedition!;
    const coins = run.bag.coins;
    run.hp = 1;
    advanceExpedition(state, 'continue');
    const ended = advanceExpedition(state, 'skip', fixed);
    expect(ended?.ending).toBe('exhausted');
    expect(ended?.bag.coins).toBe(Math.floor(coins * (leader === 'xiaoxia' ? .75 : .5)));
    for (const p of state.roster) expect(p.fatigue).toBe(run.ids.includes(p.id) ? 18 : 0);
    expect(state.expedition).toBeUndefined();
  });

  it('updates discovery, breakthrough and team health from actual members', () => {
    const state = game();
    const ids = recommendExpeditionTeam(state);
    const before = expeditionStats(state, ids);
    const p = state.roster.find(p => p.id === ids[0])!;
    p.fatigue += 50;
    p.stats.study -= 50;
    p.stats.power -= 50;
    expect(expeditionStats(state, ids)).toEqual({
      maxHp: before.maxHp - 10, discovery: before.discovery - 5, breakthrough: before.breakthrough - 5,
    });
  });
});
