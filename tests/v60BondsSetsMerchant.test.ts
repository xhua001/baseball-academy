import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RIVAL_SCHOOLS } from '../src/data/rivals';
import { EQUIPMENTS, EQUIPMENT_MAP } from '../src/data/traits';
import { getActiveEquipmentSets, itemSets } from '../src/data/equipmentSets';
import { advanceOneMonth, createNewGameState, trainPlayerWithPoints } from '../src/engine/seasonEngine';
import { completeFreshmanDraft } from '../src/engine/dynastyEngine';
import { hydrateLoadedState } from '../src/engine/saveManager';
import { buildDailyChallengeMatch } from '../src/engine/dailyChallengeEngine';
import { getHonorWall, syncHonorWall } from '../src/engine/honorWallStore';
import { equipItem, grantEquipment } from '../src/engine/equipmentEngine';
import { getStatCapsForPlayer } from '../src/engine/progressionEngine';
import { getEffectiveStats, generateTeammate } from '../src/engine/protagonist';
import { applyMatchRewards, createMatchState, duelEquipment, stepMatchPlateAppearance } from '../src/engine/matchEngine';
import { pitchSample } from '../src/engine/matchBoxScore';
import { mulberry32 } from '../src/engine/seededRandom';
import { canRetireJersey, evaluateActivePairCombos, getRetiredJerseyBonuses, maybeTriggerLockerSkit,
  pairKey, PERSONALITY_META, personalityForId, resolveLockerSkit, retireAlumniJersey } from '../src/engine/teammateBondEngine';
import { purchaseMerchantOffer, refreshSeasonalMerchant, rollMysteryGear } from '../src/engine/seasonalMerchantEngine';
import type { EquipmentSetId, GameState, Player, PlayerStats } from '../src/engine/types';
import { EquipmentPanel } from '../src/components/EquipmentPanel';
import { LockerSkitModal } from '../src/components/LockerSkitModal';
import { SeasonalMerchantModal } from '../src/components/SeasonalMerchantModal';
import { PairBanner } from '../src/components/MatchCutinOverlay';
import { AlumniCoachModal } from '../src/components/AlumniCoachModal';
import { HonorWallModal } from '../src/components/HonorWallModal';

beforeEach(() => {
  const db = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => db.set(key, value),
    removeItem: (key: string) => db.delete(key),
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const noop = () => {};
const reload = (s: GameState) => hydrateLoadedState(JSON.parse(JSON.stringify(s)))!;
function game(school = '青春高中') {
  const s = createNewGameState(school, {
    name: '陆明轩', position: 'P', gender: 'male',
    appearance: { hairStyle: 1, hairColor: '#333', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
  }, null, mulberry32(27));
  s.honorRunId = 'phase2';
  s.roster.forEach((p, i) => {
    p.isStartingPitcher = i === 0;
    p.battingOrder = i < 9 ? i + 1 : null;
    p.stats = { power: 60, contact: 60, speed: 40, arm: 50, defense: 50, study: 30,
      velocity: 130, stamina: 60, control: 50, breaking: 50 };
    p.traits = [];
    p.pitches = [];
    p.morale = 50;
  });
  return s;
}
const match = (s: GameState) => createMatchState(s, { ...RIVAL_SCHOOLS[0], teamRating: 60 }, 'summer', '决赛');
const key = (a: Player, b: Player) => pairKey(a.id, b.id);
function connect(s: GameState, value = 60) {
  const pos = (position: string) => s.roster.find(p => p.position === position)!;
  const [ace, , third, fourth] = s.roster;
  s.chemistryPairs = { [key(ace, pos('C'))]: value, [key(pos('2B'), pos('SS'))]: value, [key(third, fourth)]: value };
}

describe('personalities and locker room', () => {
  it('gives all five reproducible personalities to generated teammates', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const id = 'rookie_' + i;
      const p = generateTeammate(id, 'SS', 1, 0, 'classic_stripe');
      expect(p.personality).toBe(personalityForId(id));
      seen.add(p.personality!);
    }
    expect([...seen].sort()).toEqual(Object.keys(PERSONALITY_META).sort());
  });
  it.each([2, 3, 4, 5, 5.1, 5.2])('hydrates v%s without rerolling or writing the honor wall', version => {
    const s = game();
    s.version = version;
    delete s.retiredJerseys;
    delete s.seasonalMerchant;
    delete s.pendingLockerSkit;
    for (const p of s.roster) delete p.personality;
    const write = vi.spyOn(localStorage, 'setItem');
    const loaded = reload(s);
    expect(loaded).toMatchObject({ version: 4, funds: 1600, retiredJerseys: [], pendingLockerSkit: null, seasonalMerchant: null });
    expect(loaded.roster[0].personality).toBeUndefined();
    for (const p of loaded.roster.slice(1)) expect(p.personality).toBe(personalityForId(p.id));
    expect(write).not.toHaveBeenCalled();
  });
  it.each([0, 1])('settles choice %s once even across reloads', index => {
    let s = game();
    advanceOneMonth(s);
    expect(s.pendingLockerSkit).toBeNull();
    advanceOneMonth(s);
    s = reload(s);
    const skit = s.pendingLockerSkit!;
    expect(new Set([skit.playerAId, skit.playerBId, s.roster[0].id]).size).toBe(3);
    expect(renderToStaticMarkup(createElement(LockerSkitModal, { state: s, onChange: noop }))).toContain('自动加练');
    const before = { ...s.points };
    const morale = s.roster[0].morale;
    expect(resolveLockerSkit(s, -1)).toBe(false);
    expect(resolveLockerSkit(s, index)).toBe(true);
    expect(s.chemistryPairs?.[pairKey(skit.playerBId, skit.playerAId)]).toBe(index ? 18 : 30);
    expect(s.roster[0].morale).toBeGreaterThan(morale);
    expect(s.points[index ? 'tactics' : 'stamina']).toBeGreaterThan(before[index ? 'tactics' : 'stamina']);
    expect(s.newsTicker[0]).toContain('默契');
    expect(s.newsTicker.length).toBeLessThanOrEqual(12);
    expect(resolveLockerSkit(s, index)).toBe(false);
    expect(maybeTriggerLockerSkit(reload(s))).toBeNull();
    advanceOneMonth(s);
    advanceOneMonth(s);
    expect(s.pendingLockerSkit?.id).not.toBe(skit.id);
    expect(s.pendingLockerSkit).toBeTruthy();
  });
  it('defers roster-dependent skits when the whole class graduates, preserving the draft on reload', () => {
    let s = game();
    s.year = 4;
    s.month = 8;
    s.totalMonthsElapsed = 47;
    s.freePlayMode = s.dynasty.enabled = true;
    for (const p of s.roster) p.grade = 3;
    advanceOneMonth(s);
    expect(s.roster).toHaveLength(0);
    expect(s.pendingLockerSkit).toBeNull();
    for (const d of s.dynasty.pendingDraftProspects) delete d.player.personality;
    s = reload(s);
    const picks = s.dynasty.pendingDraftProspects;
    expect(picks.length).toBeGreaterThan(1);
    expect(picks.every(p => p.player.personality === personalityForId(p.id))).toBe(true);
    expect(completeFreshmanDraft(s, [picks[0].id]).ok).toBe(true);
    expect(s.pendingLockerSkit).toBeTruthy();
    expect(s.roster.every(p => p.personality === personalityForId(p.id))).toBe(true);
  });
  it('skips a roster with only one teammate', () => {
    const s = game();
    s.roster.length = 2;
    s.totalMonthsElapsed = 2;
    expect(maybeTriggerLockerSkit(s)).toBeNull();
  });
});

describe('positional combos with identical outcome rolls', () => {
  it('activates at 60, carries over historical chemistry and follows defensive switches', () => {
    const s = game();
    connect(s, 59);
    expect(match(s).pairCallouts).toEqual([]);
    applyMatchRewards(s, match(s));
    const pairs = match(s).pairCallouts!;
    expect(pairs.map(p => p.id)).toEqual(['battery_resonance', 'middle_infield_dp', 'twin_towers_hr']);
    const banner = renderToStaticMarkup(createElement(PairBanner, { roster: s.roster, pairs, reduced: true }));
    expect(banner).toContain('黄金投捕共鸣');
    expect(banner).not.toContain('pair-slide');
    const catcher = s.roster.find(p => p.position === 'C')!;
    s.chemistryPairs = { ['battery:' + s.roster[0].id + ':' + catcher.id]: 60 };
    expect(match(s).pairCallouts).toHaveLength(1);
    catcher.assignedPosition = 'LF';
    s.roster.find(p => p.position === 'LF')!.assignedPosition = 'C';
    expect(evaluateActivePairCombos(s, s.roster.slice(0, 9), s.roster[0])).toEqual([]);
  });
  it('retains the higher score when the infield duo doubles as the cleanup pair', () => {
    const s = game();
    const ss = s.roster.find(p => p.position === 'SS')!;
    const second = s.roster.find(p => p.position === '2B')!;
    [ss.battingOrder, s.roster[2].battingOrder] = [3, ss.battingOrder];
    s.chemistryPairs = { ['keystone:' + second.id + ':' + ss.id]: 70 };
    applyMatchRewards(s, match(s));
    expect(s.chemistryPairs[key(ss, second)]).toBe(71);
    expect(match(s).pairCallouts).toHaveLength(2);
  });
  it.each([59, 60])('battery %s affects breaking pitches and stamina, never fastball Ks or relief', xp => {
    const s = game();
    connect(s, xp);
    const ace = s.roster[0];
    ace.pitches = [{ pitchId: 'slider', level: 1 }];
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.99);
    for (const pitchId of ['slider', 'fastball']) {
      const m = match(s);
      const before = m.pitcherStaminaLeft;
      rand.mockReturnValueOnce(.95).mockReturnValueOnce(.63);
      stepMatchPlateAppearance(m, s, null, true, true, { grade: 'good', targetZone: 4, pitchId });
      expect(m.boxScore.pitchers[ace.id].strikeouts).toBe(Number(xp === 60 && pitchId === 'slider'));
      expect(before - m.pitcherStaminaLeft).toBeCloseTo(xp === 60 ? 5.28 : 6);
    }
    const relief = match(s);
    stepMatchPlateAppearance(relief, s, 'change_pitcher', true);
    expect(relief.pitcherStaminaLeft).toBe(79);
  });
  it.each([59, 60])('middle infield %s turns two and prevents a scoring single', xp => {
    const s = game();
    connect(s, xp);
    const m = match(s);
    m.bases[0] = true;
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.99);
    rand.mockReturnValueOnce(.93).mockReturnValueOnce(.99).mockReturnValueOnce(.14);
    stepMatchPlateAppearance(m, s, null, true);
    expect(m.outs).toBe(xp === 60 ? 2 : 1);
    rand.mockReset().mockReturnValue(.99);
    const danger = match(s);
    danger.bases[2] = true;
    // Locate the same narrow scoring window on either side of the threshold.
    const hits = (value: number) => {
      const next = structuredClone(danger);
      rand.mockReturnValueOnce(value);
      stepMatchPlateAppearance(next, s, null, true);
      return next.rivalScore;
    };
    expect(hits(.201)).toBe(xp === 60 ? 0 : 1);
    const deep = structuredClone(danger);
    rand.mockReturnValueOnce(.201).mockReturnValueOnce(.05);
    stepMatchPlateAppearance(deep, s, null, true);
    expect(deep.rivalScore).toBe(1);
    expect(deep.bases[1]).toBe(true);
  });
  it.each([2, 1])('cleanup power checks the actual runner, roster index %s', index => {
    const s = game();
    connect(s);
    const m = match(s);
    m.isTop = false;
    m.playerBatterIdx = 3;
    m.bases[0] = true;
    m.boxScore.runnerIds[0] = s.roster[index].id;
    vi.spyOn(Math, 'random').mockReturnValue(.09);
    stepMatchPlateAppearance(m, s, null, true);
    expect(m.playerScore).toBe(index === 2 ? 2 : 0);
    expect(m.pairCallouts?.[0]?.id).toBe(index === 2 ? 'twin_towers_hr' : undefined);
  });
});

function alumni(s: GameState, n: number, ovr = 90) {
  const p = structuredClone(s.roster[1]);
  p.id = 'grad_' + n;
  p.name = '毕业生' + n;
  p.position = 'C';
  p.positionAptitudes = { C: 'S' };
  Object.assign(p.stats, { power: ovr, contact: ovr, speed: ovr, defense: ovr, arm: ovr });
  s.dynasty.alumniRoster.push({ player: p, graduationYear: 3 });
  return p;
}

describe('retirement and legacy schools', () => {
  it('requires alumni, accepts 90 OVR or an award, validates the number and player', () => {
    const s = game();
    const p = alumni(s, 1, 89);
    expect(canRetireJersey(s, s.roster[0].id)).toBe(false);
    expect(canRetireJersey(s, p.id)).toBe(false);
    p.awards = [{ year: 3, id: 'mvp', score: 1, data: '', name: p.name, playerId: p.id }];
    expect(canRetireJersey(s, p.id)).toBe(true);
    for (const n of [-1, 0, 1.5, 100, NaN]) expect(retireAlumniJersey(s, p.id, n).ok).toBe(false);
    expect(retireAlumniJersey(s, p.id, 99).ok).toBe(true);
    expect(retireAlumniJersey(s, p.id, 1).ok).toBe(false);
    const second = alumni(s, 2);
    expect(retireAlumniJersey(s, second.id, 99).ok).toBe(false);
    expect(retireAlumniJersey(s, second.id, 1).ok).toBe(true);
    expect(getHonorWall().retiredJerseys[0].titleSummary).toContain('MVP');
    expect(renderToStaticMarkup(createElement(AlumniCoachModal, { state: s, onBack: noop, onChange: noop }))).toContain('永久背号');
    expect(renderToStaticMarkup(createElement(HonorWallModal, { state: s, onClose: noop }))).toContain('#99');
  });
  it('keeps six per school through title sync, new careers and older slot loads, excluding daily games', () => {
    const s = game('青春选拔队');
    const old = structuredClone(s);
    for (let i = 1; i <= 7; i++) expect(retireAlumniJersey(s, alumni(s, i).id, i).ok).toBe(i <= 6);
    expect(syncHonorWall()).toBe(true);
    expect(reload(old).retiredJerseys).toHaveLength(6);
    expect(game('青春选拔队').retiredJerseys).toHaveLength(6);
    expect(buildDailyChallengeMatch('2027-01-01').state.retiredJerseys).toEqual([]);
    const other = game('新学校');
    expect(other.retiredJerseys).toEqual([]);
    expect(retireAlumniJersey(other, alumni(other, 1).id, 1).ok).toBe(true);
    expect(getHonorWall().retiredJerseys).toHaveLength(7);
  });
  it('distinguishes reused player IDs across careers, and excludes alumni in an exhibition', () => {
    const s = game();
    const original = alumni(s, 1);
    expect(retireAlumniJersey(s, original.id, 7).ok).toBe(true);
    const next = game();
    next.honorRunId = 'another-career';
    const sameId = alumni(next, 1);
    expect(retireAlumniJersey(next, sameId.id, 7).ok).toBe(false);
    expect(retireAlumniJersey(next, sameId.id, 8).ok).toBe(true);
    next.roster.push(structuredClone(sameId));
    expect(getStatCapsForPlayer(sameId, next)).toEqual(getStatCapsForPlayer(sameId));
    expect(getHonorWall().retiredJerseys).toHaveLength(2);
  });
  it('stacks only for active students of the matching position and respects training caps', () => {
    const s = game();
    const student = s.roster[1];
    const before = getStatCapsForPlayer(student, s).statCap;
    const grad = alumni(s, 1);
    retireAlumniJersey(s, grad.id, 1);
    retireAlumniJersey(s, alumni(s, 2).id, 2);
    expect(getRetiredJerseyBonuses(s, 'C')).toEqual({ expBonusPct: .16, statCapBonus: 2 });
    expect(getStatCapsForPlayer(student, s).statCap).toBe(before + 2);
    expect(getStatCapsForPlayer(grad, s).statCap).toBe(before);
    student.stats.power = before;
    trainPlayerWithPoints(s, student.id, 'batting');
    expect(student.stats.power).toBe(before + 2);
    expect(getEffectiveStats(student, s.equipmentStars, s).power).toBe(before + 2);
    expect(student.exp).toBe(41);
    student.exp = 0;
    advanceOneMonth(s);
    expect(student.exp).toBe(29);
    expect(s.roster[0].exp).toBe(25);
  });
});

const sets = {
  swift_steal: ['bamboo_bat', 'light_cleats', 'batting_grip_gloves', 'sweat_wristband'],
  power_bomber: ['titanium_bat', 'slugger_elbow_guard', 'pro_batting_helmet', 'shin_leg_guard'],
  ace_iron: ['ace_glove', 'ace_metronome_band', 'cushion_stamina_shoes', 'titanium_neck_loop'],
  gold_defense: ['pro_glove', 'redclay_metal_cleats', 'polarized_visor', 'shin_leg_guard'],
  scholar_all: ['maple_balance_bat', 'rubber_train_shoes', 'victory_charm', 'sweat_wristband'],
  youth_quintet: ['heirloom_xiaoxia', 'heirloom_zhiqiu', 'heirloom_zhixia', 'heirloom_yuzhi'],
} satisfies Record<EquipmentSetId, string[]>;
const checks = [
  ['swift_steal', 'speed', 8, 'infieldHitBonus', .12],
  ['power_bomber', 'power', 10, 'powerHrBonus', .08],
  ['ace_iron', 'control', 10, 'pitchStaminaSave', .15],
  ['gold_defense', 'arm', 8, 'defenseDpBonus', .14],
  ['scholar_all', 'contact', 8, 'expBonusPct', .25],
  ['youth_quintet', 'breaking', 6, 'heirloomAmplifyPct', .20],
] as const;

describe('equipment resonance', () => {
  it('covers the complete catalogue and never counts a repeated model twice', () => {
    expect(itemSets.size).toBe(33);
    for (const eq of EQUIPMENTS) expect(itemSets.has(eq.id)).toBe(true);
    expect(getActiveEquipmentSets({ equipmentIds: ['ace_glove', 'ace_glove'] }).active).toEqual([]);
  });
  it.each(checks)('equips a legal %s loadout, applying its second and fourth piece separately', (id, stat, amount, effect, bonus) => {
    const s = game();
    const p = s.roster[0];
    p.stats[stat] = 10;
    p.positionAptitudes = { P: 'S' };
    let base = p.stats[stat];
    const render = () => renderToStaticMarkup(createElement(EquipmentPanel, { state: s, player: p }));
    sets[id].forEach((item, i) => {
      grantEquipment(s, item);
      expect(equipItem(s, p.id, item).ok).toBe(true);
      base += EQUIPMENT_MAP.get(item)!.statBonus[stat as keyof PlayerStats] ?? 0;
      const active = getActiveEquipmentSets(p);
      expect(active[effect]).toBe(i === 3 ? bonus : 0);
      expect(getEffectiveStats(p, s.equipmentStars, s)[stat]).toBe(base + (i >= 1 ? amount : 0));
      if (i === 1 || i === 3) expect(render()).toContain('套装 ' + (i + 1) + '/4 已激活');
    });
    expect(getActiveEquipmentSets(reload(s).roster[0])[effect]).toBe(bonus);
  });
  it('passes the strict exam with four pieces and applies post-match experience once', () => {
    const s = game();
    s.challengeModifiers = ['mod_strict_exam'];
    const [p, q] = s.roster;
    p.stats.study = q.stats.study = 1;
    p.equipmentIds = [...sets.scholar_all];
    q.equipmentIds = sets.scholar_all.slice(0, 3);
    s.month = 10;
    advanceOneMonth(s);
    expect(p.suspendedMonths).toBe(0);
    expect(q.suspendedMonths).toBe(1);
    p.exp = 0;
    const m = match(s);
    applyMatchRewards(s, m);
    applyMatchRewards(s, m);
    expect(p.exp).toBe(56);
  });
  it('uses the baserunner’s gear for steals, turns a ground out into a single and saves running fatigue', () => {
    const s = game();
    const p = s.roster[1];
    p.equipmentIds = [...sets.swift_steal];
    const initialFatigue = p.fatigue;
    const m = match(s);
    m.isTop = false;
    m.bases[0] = true;
    m.boxScore.runnerIds[0] = p.id;
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.98);
    rand.mockReturnValueOnce(.91);
    stepMatchPlateAppearance(m, s, 'steal', true);
    expect(m.boxScore.batters[p.id].sb).toBe(1);
    rand.mockReturnValueOnce(.65).mockReturnValueOnce(.11);
    stepMatchPlateAppearance(m, s, null, true);
    expect(m.boxScore.batters[p.id].hits).toBe(1);
    expect(m.bases[0]).toBe(true);
    applyMatchRewards(s, m);
    expect(p.fatigue).toBe(initialFatigue);
  });
  it('increases HR probability at identical effective power and mitigates power-swing strikeouts', () => {
    const s = game();
    const p = s.roster[0];
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.99);
    for (const count of [3, 4]) {
      p.equipmentIds = sets.power_bomber.slice(0, count);
      p.stats.power = count === 4 ? 24 : 31; // both reach 80
      const m = match(s);
      m.isTop = false;
      rand.mockReturnValueOnce(.132);
      stepMatchPlateAppearance(m, s, null, true);
      expect(m.playerScore).toBe(Number(count === 4));
      const swing = match(s);
      swing.isTop = false;
      rand.mockReturnValueOnce(.90).mockReturnValueOnce(.45);
      stepMatchPlateAppearance(swing, s, 'power_swing', true);
      expect(swing.boxScore.batters[p.id].strikeouts).toBe(Number(count === 3));
      rand.mockReset().mockReturnValue(.99);
    }
  });
  it('saves 15% stamina and increases Ks only on simulated two-strike pitches', () => {
    const s = game();
    s.roster[0].equipmentIds = [...sets.ace_iron];
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.99);
    for (const two of [false, true]) {
      const m = match(s);
      m.boxScore.sampleSeed = 0;
      while ((pitchSample(m).pitches >= 4) !== two) m.boxScore.sampleSeed++;
      const before = m.pitcherStaminaLeft;
      rand.mockReturnValueOnce(.95).mockReturnValueOnce(.51);
      stepMatchPlateAppearance(m, s, null, true);
      expect(before - m.pitcherStaminaLeft).toBeCloseTo(5.1);
      expect(m.boxScore.pitchers[m.pitcherId].strikeouts).toBe(Number(two));
    }
  });
  it('fielders can turn two with four pieces, benched players cannot', () => {
    const s = game();
    const rand = vi.spyOn(Math, 'random').mockReturnValue(.99);
    for (const i of [9, 3]) {
      s.roster[i].equipmentIds = [...sets.gold_defense];
      const m = match(s);
      m.bases[0] = true;
      rand.mockReturnValueOnce(.88).mockReturnValueOnce(.99).mockReturnValueOnce(.13);
      stepMatchPlateAppearance(m, s, null, true);
      expect(m.outs).toBe(i === 3 ? 2 : 1);
      expect(m.boxScore.playerErrors).toBe(0);
      rand.mockReset().mockReturnValue(.99);
    }
  });
  it('turns a routine out into a dive with men in scoring position', () => {
    const s = game();
    const p = s.roster[3];
    vi.spyOn(Math, 'random').mockReturnValue(.81);
    for (const count of [3, 4]) {
      p.equipmentIds = sets.gold_defense.slice(0, count);
      const m = match(s);
      m.bases[2] = true;
      stepMatchPlateAppearance(m, s, null, true);
      expect(m.lastVoiceCue === 'diving_catch').toBe(count === 4);
    }
  });
  it('amplifies all five heirlooms without scaling the 108 km/h baseline', () => {
    const s = game();
    const p = s.roster[0];
    p.equipmentIds = [...sets.youth_quintet, 'heirloom_zhaoning'];
    const m = match(s);
    m.rival = { ...m.rival, teamRating: 85 };
    expect(m.spiritGauge).toBe(35 + 10 + 18);
    const gear = duelEquipment(s, p, m, true);
    expect(gear.opponent).toBeCloseTo(85 - 6 * 1.2);
    expect(gear.slugging).toBeCloseTo(1.18);
    expect(gear.stats.contact).toBeCloseTo(gear.baseStats.contact * 1.192 * 1.216);
    expect(gear.stats.velocity).toBeCloseTo(Math.min(168, 108 + (gear.baseStats.velocity - 108) * 1.192 * 1.216));
  });
});

function market(month = 3, restricted = false) {
  const s = game();
  s.month = month;
  if (month === 9) s.year = 2;
  s.totalMonthsElapsed = month === 9 ? 12 : (month + 3) % 12;
  s.funds = 10000;
  if (restricted) s.challengeModifiers = ['mod_no_ssr_shop'];
  for (let i = 0; i < 40; i++) {
    s.honorRunId = 'visit_' + i;
    s.seasonalMerchant = null;
    if (refreshSeasonalMerchant(s)?.active) return s;
  }
  throw new Error('no visit');
}

describe('seasonal merchant', () => {
  it.each([3, 6, 9, 12])('rolls once on entry to month %s, stays stable on reload, then expires', month => {
    const expected = market(month);
    const s = game();
    expect(s.seasonalMerchant).toBeNull();
    s.honorRunId = expected.honorRunId;
    s.totalMonthsElapsed = expected.totalMonthsElapsed - 1;
    s.month = month - 1;
    advanceOneMonth(s);
    expect(s.seasonalMerchant).toEqual(expected.seasonalMerchant);
    expect(reload(s).seasonalMerchant).toEqual(s.seasonalMerchant);
    expect(s.seasonalMerchant?.offers.map(o => o.id)).toEqual(['forge_pack', 'featured_gear', 'mystery_box', 'master_scroll']);
    advanceOneMonth(s);
    expect(s.seasonalMerchant).toBeNull();
    expect(purchaseMerchantOffer(s, 'forge_pack').ok).toBe(false);
  });
  it('does not invite a merchant at fresh start or outside seasonal months, and has a seeded 80% chance', () => {
    const s = game();
    expect(refreshSeasonalMerchant(s)).toBeNull();
    s.totalMonthsElapsed = 4;
    for (const month of [1, 2, 4, 5, 7, 8, 10, 11]) {
      s.month = month;
      expect(refreshSeasonalMerchant(s)).toBeNull();
    }
    s.month = 12;
    let visits = 0;
    for (let i = 0; i < 1000; i++) {
      s.honorRunId = 'seed_' + i;
      s.seasonalMerchant = null;
      const visit = refreshSeasonalMerchant(s);
      if (visit?.active) visits++;
      expect(refreshSeasonalMerchant(s)).toBe(visit);
    }
    expect(visits).toBeGreaterThan(750);
    expect(visits).toBeLessThan(850);
  });
  it('cannot overspend or repurchase, including after saving and restoring', () => {
    const s = market();
    s.funds = 419;
    const before = structuredClone(s);
    expect(purchaseMerchantOffer(s, 'forge_pack').ok).toBe(false);
    expect(s).toEqual(before);
    s.funds = 420;
    expect(purchaseMerchantOffer(s, 'forge_pack').ok).toBe(true);
    const loaded = reload(s);
    loaded.funds = 5000;
    expect(purchaseMerchantOffer(loaded, 'forge_pack').ok).toBe(false);
    expect(loaded.funds).toBe(5000);
    expect(loaded.forgeMaterials).toBe(7);
    expect(s.funds).toBe(0);
    expect(renderToStaticMarkup(createElement(SeasonalMerchantModal, { state: loaded, onChange: noop, onClose: noop })))
      .toContain('本月售罄');
  });
  it.each([false, true])('grants advertised gear, preserves star ownership and excludes heirlooms (restricted %s)', restricted => {
    const s = market(6, restricted);
    const featured = s.seasonalMerchant!.offers[1];
    const item = EQUIPMENT_MAP.get(featured.equipmentId!)!;
    expect(item.cost).toBeGreaterThan(0);
    if (restricted) expect(item.rarity).toBe('SR');
    grantEquipment(s, item.id);
    s.equipmentStars![item.id] = 4;
    expect(purchaseMerchantOffer(s, featured.id).ok).toBe(true);
    expect(s.equipmentStock[item.id]).toBe(2);
    expect(s.equipmentStars![item.id]).toBe(4);
    const reward = rollMysteryGear(s);
    expect(reward.cost).toBeGreaterThan(0);
    expect(reward.rarity).not.toBe('N');
    const count = s.equipmentStock[reward.id] ?? 0;
    expect(purchaseMerchantOffer(s, 'mystery_box').ok).toBe(true);
    expect(purchaseMerchantOffer(s, 'mystery_box').ok).toBe(false);
    expect(s.equipmentStock[reward.id]).toBe(count + 1);
    expect(s.funds).toBe(10000 - featured.price - 680);
    const rarities = [0, .05999, .06, .30999, .31, .999].map(r => rollMysteryGear(s, () => r).rarity);
    expect(rarities).toEqual(restricted ? ['SR','SR','SR','SR','R','R'] : ['SSR','SSR','SR','SR','R','R']);
  });
  it('downgrades featured SSR to SR under the restriction and rejects forged prices on load', () => {
    const s = market();
    for (let i = 0; i < 100; i++) {
      s.honorRunId = 'featured_' + i;
      s.seasonalMerchant = null;
      const offer = refreshSeasonalMerchant(s)?.offers[1];
      if (!offer || EQUIPMENT_MAP.get(offer.equipmentId!)?.rarity !== 'SSR') continue;
      offer.price = -900;
      s.challengeModifiers = ['mod_no_ssr_shop'];
      const restored = reload(s);
      const actual = restored.seasonalMerchant!.offers[1];
      expect(EQUIPMENT_MAP.get(actual.equipmentId!)?.rarity).toBe('SR');
      expect(actual.price).toBeGreaterThan(0);
      return;
    }
    throw new Error('missing SSR sample');
  });
  it('scroll upgrades only an eligible trait of the chosen player, without overflow rewards', () => {
    const s = market();
    const p = s.roster[1];
    p.traits = ['gold_glove', 'iron_arm'];
    p.traitStars = { gold_glove: 5, iron_arm: 5 };
    expect(purchaseMerchantOffer(s, 'master_scroll', 'gone').ok).toBe(false);
    expect(purchaseMerchantOffer(s, 'master_scroll', p.id).ok).toBe(false);
    expect(p.exp).toBe(0);
    p.traitStars.iron_arm = 3;
    expect(purchaseMerchantOffer(s, 'master_scroll', p.id).ok).toBe(true);
    expect(p.traitStars).toEqual({ gold_glove: 5, iron_arm: 4 });
    expect(purchaseMerchantOffer(s, 'master_scroll', 'recover').ok).toBe(false);
    expect(s.funds).toBe(9450);
  });
  it('scroll restores the whole roster including the bench, bounded at zero', () => {
    const s = market();
    s.roster.forEach((p, i) => { p.fatigue = i ? 74 : 19; });
    expect(purchaseMerchantOffer(s, 'master_scroll').ok).toBe(true);
    expect(s.roster.every((p, i) => p.fatigue === (i ? 34 : 0))).toBe(true);
  });
  it('drops malformed skits and stale offers without changing a valid career', () => {
    const s = market();
    s.seasonalMerchant!.monthKey = 'stale';
    s.pendingLockerSkit = { playerAId: 'missing' } as GameState['pendingLockerSkit'];
    s.retiredJerseys = [null!];
    expect(reload(s)).toMatchObject({ seasonalMerchant: null, pendingLockerSkit: null, retiredJerseys: [], funds: 10000 });
  });
});
