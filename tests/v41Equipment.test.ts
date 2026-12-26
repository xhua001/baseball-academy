import { afterEach, describe, expect, it, vi } from 'vitest';
import { EQUIPMENT_MAP, EQUIPMENTS, HEIRLOOM_BY_HEROINE } from '../src/data/traits';
import { RIVAL_SCHOOLS } from '../src/data/rivals';
import { createNewGameState } from '../src/engine/seasonEngine';
import { getEffectiveStats } from '../src/engine/protagonist';
import { loadGameFromSlot } from '../src/engine/saveManager';
import {
  autoEquip, availableCount, buyEquipment, equipItem, equippedCount, forgeUpgradeEquipment,
  getEquipmentStars, grantEquipment, previewLoadout,
} from '../src/engine/depthProgressionEngine';
import { applyMatchRewards, createMatchState, duelEquipment, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { computeMonthlySponsorSummary, signSponsor } from '../src/engine/managementEngine';

function game(name = '测试') {
  const state = createNewGameState('', {
    name, position: 'P', gender: 'male',
    appearance: { hairStyle: 0, eyeStyle: 0, accessory: 0, hairColor: '#222', uniformId: 'classic_stripe' },
  });
  state.funds = 50000;
  return state;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('4.1 equipment stock and loadouts', () => {
  it('keeps the full catalogue and previews all 33 effective stat changes, including replacements', () => {
    const s = game(), p = s.roster[0];
    expect(EQUIPMENT_MAP.size).toBe(33);
    expect(EQUIPMENTS.filter(e => e.cost > 0)).toHaveLength(28);
    expect(EQUIPMENTS.filter(e => e.legendarySkill).map(e => e.id)).toEqual(Object.values(HEIRLOOM_BY_HEROINE));
    Object.assign(p.stats, { power: 20, contact: 20, speed: 20, arm: 20, defense: 20, velocity: 120,
      breaking: 20, control: 20, stamina: 20, study: 20 });
    for (const item of EQUIPMENTS) {
      const next = previewLoadout(p, item)!;
      const stats = getEffectiveStats({ ...p, equipmentIds: next }, s.equipmentStars);
      for (const k of Object.keys(p.stats) as (keyof typeof p.stats)[]) {
        expect(stats[k] - p.stats[k], item.id + ' ' + k).toBe(item.statBonus[k] ?? 0);
      }
      expect(p.equipmentIds).toEqual([]);
    }
    p.equipmentIds = ['titanium_bat'];
    expect(previewLoadout(p, EQUIPMENT_MAP.get('bamboo_bat')!)).toEqual(['bamboo_bat']);
  });

  it('separates unlock, purchase, equipping and model upgrades', () => {
    const s = game(), [a, b] = s.roster;
    expect(buyEquipment(s, 'titanium_bat').ok).toBe(false);
    s.facilities.push({ uid: 'shop', defId: 'baseball_shop', gx: 6, gy: 6, level: 1 });
    expect(buyEquipment(s, 'legend_gold_glove').ok).toBe(false);
    s.facilities.at(-1)!.level++;
    expect(buyEquipment(s, 'legend_gold_glove').ok).toBe(true);
    s.championshipsCount = 1;
    expect(buyEquipment(s, 'legend_rosewood_bat').ok).toBe(true);
    const funds = s.funds;
    expect(equipItem(s, a.id, 'titanium_bat', { source: 'buy' }).ok).toBe(true);
    expect(s.funds).toBe(funds - 1680);
    expect(s.equipmentStock.titanium_bat).toBe(1);
    expect(equipItem(s, b.id, 'titanium_bat').ok).toBe(false);
    expect(equipItem(s, b.id, 'titanium_bat', { source: 'buy' }).ok).toBe(true);
    expect(getEquipmentStars(s, 'titanium_bat')).toBe(1);
    const stones = s.forgeMaterials!;
    expect(forgeUpgradeEquipment(s, 'titanium_bat').ok).toBe(true);
    expect(s.forgeMaterials).toBe(stones - 1);
    expect(getEquipmentStars(s, 'titanium_bat')).toBe(2);
    expect(s.equipmentStock.titanium_bat).toBe(2);
    expect(availableCount(s, 'titanium_bat')).toBe(0);
  });

  it('transfers the only copy of each Easter egg item and respects unavailable inventory', () => {
    const s = game('华堂堂'), [a, b] = s.roster;
    for (const id of [...a.equipmentIds]) {
      expect(s.equipmentStock[id]).toBe(1);
      expect(equipItem(s, b.id, id).ok).toBe(false);
      expect(equipItem(s, b.id, id, { source: 'borrow', from: a.id }).ok).toBe(true);
      expect(equippedCount(s, id)).toBe(1);
      expect(a.equipmentIds).not.toContain(id);
    }
    autoEquip(s, a);
    expect(a.equipmentIds).toEqual([]);
    expect(b.equipmentIds).toHaveLength(4);
  });

  it('fills three core and five unique charms and never consumes on a failed replacement', () => {
    const s = game(), [a, b] = s.roster;
    for (const id of ['bamboo_bat', 'pro_glove', 'light_cleats', ...Object.values(HEIRLOOM_BY_HEROINE)]) {
      grantEquipment(s, id);
    }
    autoEquip(s, a);
    expect(new Set(a.equipmentIds).size).toBe(8);
    grantEquipment(s, 'heirloom_yuzhi');
    expect(buyEquipment(s, 'heirloom_yuzhi').ok).toBe(false);
    expect(s.equipmentStock.heirloom_yuzhi).toBe(1);
    expect(equipItem(s, a.id, 'heirloom_yuzhi').ok).toBe(false);
    const before = s.funds;
    expect(equipItem(s, a.id, 'sweat_wristband', { source: 'buy' }).ok).toBe(false);
    expect(s.funds).toBe(before);
    grantEquipment(s, 'sweat_wristband');
    equipItem(s, b.id, 'sweat_wristband');
    const borrow = { source: 'borrow', from: b.id } as const;
    expect(equipItem(s, a.id, 'sweat_wristband', { ...borrow, replace: 'pro_glove' }).ok).toBe(false);
    expect(b.equipmentIds).toContain('sweat_wristband');
    expect(equipItem(s, a.id, 'sweat_wristband', { ...borrow, replace: 'heirloom_yuzhi' }).ok).toBe(true);
    expect(availableCount(s, 'heirloom_yuzhi')).toBe(1);
    expect(a.equipmentIds).toHaveLength(8);
  });

  it.each([2, 3, 4])('hydrates shared models and idle licences from v%i without minting additional copies', version => {
    const state = game();
    state.version = version;
    Reflect.deleteProperty(state, 'equipmentStock');
    state.inventoryEquipment = ['bamboo_bat', 'victory_charm'];
    state.equipmentStars = { bamboo_bat: 4 };
    state.roster[0].equipmentIds = ['bamboo_bat'];
    state.roster[1].equipmentIds = ['bamboo_bat', 'ace_glove'];
    vi.stubGlobal('localStorage', { getItem: (key: string) => key.endsWith('_slot1') ? JSON.stringify({ state }) : null });
    const s = loadGameFromSlot('slot1')!;
    expect(s.equipmentStock).toEqual({ bamboo_bat: 2, victory_charm: 1, ace_glove: 1 });
    expect(getEquipmentStars(s, 'bamboo_bat')).toBe(4);
    expect(equipItem(s, s.roster[2].id, 'bamboo_bat').ok).toBe(false);
    expect(s.roster[1].equipmentIds).toEqual(['bamboo_bat', 'ace_glove']);
  });
});

describe('4.1 legendary skills in match resolution', () => {
  function fixture() {
    const s = game(), p = s.roster[0];
    Object.assign(p, { isStartingPitcher: true, battingOrder: 1, traits: [], pitches: [], fatigue: 0 });
    s.roster = [p];
    const match = createMatchState(s, { ...RIVAL_SCHOOLS[0], teamRating: 88 }, 'summer', '决赛');
    return { s, p, match };
  }

  it('applies summer stamina savings and keeps the full team above the morale floor', () => {
    const { s, p, match } = fixture();
    p.equipmentIds = ['heirloom_xiaoxia'];
    s.roster.push({ ...p, id: 'reserve', isStartingPitcher: false, battingOrder: null, equipmentIds: [], morale: 20 });
    p.morale = 25;
    const before = match.pitcherStaminaLeft;
    stepMatchPlateAppearance(match, s, null, true);
    expect(before - match.pitcherStaminaLeft).toBeCloseTo(4.2);
    applyMatchRewards(s, match);
    expect(s.roster.map(a => a.morale)).toEqual([70, 70]);
    expect(p.fatigue).toBe(10);
  });

  it('activates notebook bonuses on a runner in scoring position or simulated two-strike count only', () => {
    const { s, p, match } = fixture();
    p.equipmentIds = ['heirloom_zhiqiu'];
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.8);
    const base = duelEquipment(s, p, match);
    expect(base.tactic).toBe(false);
    match.bases[1] = true;
    const danger = duelEquipment(s, p, match);
    expect(danger.stats.contact).toBeCloseTo(base.stats.contact * 1.18);
    expect(danger.stats.control).toBeCloseTo(base.stats.control * 1.18);
    match.bases[1] = false;
    roll.mockReturnValue(0.3);
    expect(duelEquipment(s, p, match, true).tactic).toBe(true);
    stepMatchPlateAppearance(match, s, null, true);
    expect(match.logs.at(-1)?.text).toContain('神算配球 · 两好球');
  });

  it('increases long hits, winning prize and sponsor money only while the ribbon is worn', () => {
    const { s, p, match } = fixture();
    expect(signSponsor(s, 'sp_ramen').ok).toBe(true);
    const baseline = structuredClone(s);
    p.equipmentIds = ['heirloom_yuzhi'];
    expect(duelEquipment(s, p, match).slugging).toBe(1.15);
    expect(computeMonthlySponsorSummary(s).monthlyFunds).toBe(Math.round(computeMonthlySponsorSummary(baseline).monthlyFunds * 1.25));
    match.playerWon = true;
    match.playerScore = 1;
    const normal = applyMatchRewards(baseline, structuredClone(match)).fundsGain;
    expect(Math.abs(applyMatchRewards(s, match).fundsGain - normal * 1.25)).toBeLessThanOrEqual(1);
    p.equipmentIds = [];
    expect(duelEquipment(s, p, match).slugging).toBe(1);
  });

  it('boosts a tied duel before the seventh without spending Zone on the first pitch', () => {
    const { s, p, match } = fixture();
    p.equipmentIds = ['heirloom_zhixia'];
    const stats = getEffectiveStats(p);
    const boost = duelEquipment(s, p, match);
    for (const key of Object.keys(stats) as (keyof typeof stats)[]) {
      const expected = key === 'velocity' ? Math.min(168, 108 + (stats.velocity - 108) * 1.16) : stats[key] * 1.16;
      expect(boost.stats[key]).toBeCloseTo(expected);
    }
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    stepMatchPlateAppearance(match, s, null, true);
    expect(match.zone.turnsRemaining[p.id]).toBeUndefined();
    stepMatchPlateAppearance(match, s, null, true);
    expect(match.zone.turnsRemaining[p.id]).toBe(2);
  });

  it('pierces the elite tournament opponent only with the prestige ribbon equipped', () => {
    const { s, p, match } = fixture();
    p.equipmentIds = ['heirloom_zhaoning'];
    const gear = duelEquipment(s, p, match);
    expect(gear.opponent).toBe(82);
    expect(gear.stats.velocity).toBeCloseTo(Math.min(168, 108 + (getEffectiveStats(p).velocity - 108) * 1.18));
    expect(gear.stats.power).toBeCloseTo(getEffectiveStats(p).power * 1.18);
    p.equipmentIds = [];
    expect(duelEquipment(s, p, match).opponent).toBe(88);
  });

  it('records a reliever and the original starter exactly once and credits actual season stats', () => {
    const { s, p, match } = fixture();
    const relief = { ...structuredClone(p), id: 'relief', isStartingPitcher: false, battingOrder: null };
    s.roster.push(relief);
    const roll = vi.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValue(0);
    stepMatchPlateAppearance(match, s, 'change_pitcher', true);
    expect(match.pitcherId).toBe(relief.id);
    expect(match.boxScore.pitchers[relief.id].strikeouts).toBe(1);
    expect(relief.seasonStats?.strikeouts ?? 0).toBe(0);
    expect(relief.careerStrikeouts).toBe(0);
    roll.mockReturnValue(0);
    match.isTop = false;
    stepMatchPlateAppearance(match, s, null, true);
    expect(match.boxScore.batters[p.id]).toMatchObject({ hr: 1, hits: 1 });
    expect(p.seasonStats?.hits ?? 0).toBe(0);
    expect([p.careerHits, p.careerHR]).toEqual([0, 0]);
    match.playerWon = true;
    applyMatchRewards(s, match);
    expect(p.seasonStats).toMatchObject({ hr: 1, hits: 1, gamesPlayed: 1, wins: 1 });
    expect(relief.seasonStats).toMatchObject({ strikeouts: 1, gamesPlayed: 1, wins: 1 });
    expect([p.careerHits, p.careerHR, relief.careerStrikeouts]).toEqual([1, 1, 1]);
  });
});
