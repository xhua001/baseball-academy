import { describe, expect, it, vi } from 'vitest';
import { PLAYER_ARTWORK } from '../src/data/playerArtwork';
import { assignRosterArtwork, protagonistArtworkId } from '../src/engine/portraitAssignment';
import { createInitialRoster, createProtagonist } from '../src/engine/protagonist';
import { loadGameFromSlot } from '../src/engine/saveManager';
import { advanceOneMonth, createNewGameState } from '../src/engine/seasonEngine';
import type { Player } from '../src/engine/types';
import { ROOKIE_GIVEN_NAMES_MALE } from '../src/data/events';

const appearance = { hairStyle: 5, hairColor: '#5c3a21', eyeStyle: 2, accessory: 1, uniformId: 'violet_star' };
const config = { name: '青空翼', gender: 'male' as const, position: 'C' as const, appearance };
const portraits = (players: Player[]) => Object.fromEntries(players.map((p) => [p.id, [p.portraitId, p.portraitEdition ?? 0]]));

describe('Illustrated player portraits', () => {
  it('starts every new player as male and always shows p01 for a newly created two-way ace', () => {
    const previews = new Set<string>();
    for (let hairStyle = 0; hairStyle < 8; hairStyle++) {
      for (const name of ['青空翼', '华堂堂']) {
        const player = createProtagonist({ ...config, gender: 'female', name, appearance: { ...appearance, hairStyle } });
        const id = protagonistArtworkId(hairStyle, config.position, name === '华堂堂');
        expect(player.gender).toBe('male');
        expect(player.portraitId).toBe(id);
        expect(PLAYER_ARTWORK.find((a) => a.id === id)?.hairStyle).toBe(player.isEasterEggSSR ? 0 : hairStyle);
        if (player.isEasterEggSSR) expect(id).toBe('p01');
        else previews.add(id);
      }
    }
    expect(previews.size).toBe(8);
    expect(PLAYER_ARTWORK.every((art) => art.gender === 'male')).toBe(true);
    expect(PLAYER_ARTWORK.filter((art) => art.ssr).map((art) => art.id).sort()).toEqual(['p01', 'p25']);
  });

  it('migrates a legacy team with identical names deterministically by player ID and repairs a retired artwork ID', () => {
    const roster = createInitialRoster(createProtagonist(config));
    roster.forEach((p) => { delete p.portraitId; delete p.portraitEdition; p.name = '同名'; });
    const reversed = structuredClone(roster).reverse();
    const getItem = () => JSON.stringify({ state: { roster } });
    vi.stubGlobal('localStorage', { getItem });
    try {
      const loaded = loadGameFromSlot('slot1')!;
      assignRosterArtwork(reversed);
      expect(portraits(loaded.roster)).toEqual(portraits(reversed));
      expect(new Set(loaded.roster.map((p) => p.portraitId)).size).toBe(roster.length);
      const fixed = portraits(loaded.roster);
      const teammate = loaded.roster[1];
      teammate.portraitId = 'retired-illustration';
      assignRosterArtwork(loaded.roster);
      expect(portraits(loaded.roster)).toEqual(fixed);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('recruits only male teammates at enrolment and in every later intake without repeating portraits', () => {
    const state = createNewGameState('青空', config);
    for (let intake = 0; intake < 3; intake++) {
      const returning = portraits(state.roster);
      state.month = 8;
      advanceOneMonth(state);
      for (const p of state.roster) {
        if (returning[p.id]) expect([p.portraitId, p.portraitEdition ?? 0]).toEqual(returning[p.id]);
        expect(p.gender).toBe('male');
        if (!p.isProtagonist) expect(ROOKIE_GIVEN_NAMES_MALE).toContain(p.name.slice(1));
      }
      expect(new Set(state.roster.map((p) => p.portraitId)).size).toBe(state.roster.length);
    }
    expect(state.roster).toHaveLength(17);
  });

  it('converts a mixed legacy slot once and preserves names, progress, managers, equipment and established male portraits', () => {
    const state = createNewGameState('旧校', { ...config, name: '华堂堂' });
    state.roster[0].gender = 'female';
    state.roster[0].portraitId = 'p25';
    state.roster[1].gender = 'female';
    state.roster[1].name = '自定名字';
    state.roster[1].portraitId = 'p30';
    state.roster[1].portraitEdition = 1;
    state.roster[1].equipmentIds = ['bamboo_bat'];
    state.roster[1].stats.contact = 86;
    state.roster[1].careerHits = 42;
    state.roster[2].portraitId = 'p03';
    state.roster.slice(3).forEach((p) => { p.gender = 'female'; delete p.portraitId; });
    state.managers.xiaoxia.affection = 72;
    state.funds = 54321;
    const savedAt = '2026-08-10T04:00:00.000Z';
    let raw = JSON.stringify({ savedAt, state });
    const setItem = vi.fn((_key: string, value: string) => { raw = value; });
    vi.stubGlobal('localStorage', { getItem: () => raw, setItem });
    try {
      const loaded = loadGameFromSlot('slot1')!;
      expect(loaded.roster.every((p) => p.gender === 'male')).toBe(true);
      expect(loaded.roster[0].portraitId).toBe('p25');
      expect(loaded.roster[2].portraitId).toBe('p03');
      expect(new Set(loaded.roster.map((p) => p.portraitId)).size).toBe(loaded.roster.length);
      const progress = (p: Player) => {
        const { gender, portraitId, portraitEdition, traitStars, positionAptitudes, pitches, breakthroughs, ...kept } = p;
        return kept;
      };
      expect(loaded.roster.map(progress)).toEqual(state.roster.map(progress));
      expect({
        schoolName: loaded.schoolName,
        funds: loaded.funds,
        managers: loaded.managers,
        inventoryEquipment: loaded.inventoryEquipment,
      }).toEqual({
        schoolName: state.schoolName,
        funds: state.funds,
        managers: state.managers,
        inventoryEquipment: [...state.inventoryEquipment, 'bamboo_bat'],
      });
      expect(JSON.parse(raw).savedAt).toBe(savedAt);
      expect(setItem).toHaveBeenCalledTimes(1);
      expect(loadGameFromSlot('slot1')).toEqual(loaded);
      expect(setItem).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('retains a male p01 ace while replacing duplicate legacy editions with independent artwork', () => {
    const ace = createProtagonist({ ...config, name: '华堂堂' });
    const roster = createInitialRoster(ace);
    roster[1].portraitId = 'p02';
    roster[2].portraitId = 'p02';
    roster[2].portraitEdition = 1;
    assignRosterArtwork(roster);
    expect(ace.portraitId).toBe('p01');
    expect(new Set(roster.map((p) => p.portraitId)).size).toBe(roster.length);
    const first = portraits(roster);
    assignRosterArtwork(roster.reverse());
    expect(portraits(roster)).toEqual(first);
  });
});
