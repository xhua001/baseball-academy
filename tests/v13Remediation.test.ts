import { describe, expect, it } from 'vitest';
import {
  buildBlockedGrid,
  findCampusPath,
  getFacilityInteractionTile,
  getPreviewComboLinks,
  tileKey,
} from '../src/engine/campusPathfinding';
import {
  createInitialRoster,
  createProtagonist,
  setStartingPitcher,
  swapBattingOrder,
} from '../src/engine/protagonist';
import { createStarterFacilities } from '../src/engine/campusEngine';
import { computeAutoFitCamera } from '../src/renderer/isoCampusCanvas';

const baseAppearance = {
  hairStyle: 1,
  hairColor: '#1f2937',
  eyeStyle: 0,
  accessory: 0,
  uniformId: 'classic_stripe',
};

describe('v1.3 Campus Pathfinding & Anti-Clipping', () => {
  it('never routes waypoints through solid buildings like classroom or clubroom', () => {
    const facilities = createStarterFacilities(); // includes classroom (2x1 at 3,7) & clubroom (1x1 at 6,7)
    const blocked = buildBlockedGrid(facilities, 16, 12);

    expect(blocked.has(tileKey(3, 7))).toBe(true);
    expect(blocked.has(tileKey(4, 7))).toBe(true);
    expect(blocked.has(tileKey(6, 7))).toBe(true);

    // Path directly across the classroom row from (2.5, 7.5) to (7.5, 7.5)
    const path = findCampusPath(2.5, 7.5, 7.5, 7.5, facilities, 16, 12);
    expect(path.length).toBeGreaterThan(2);
    for (const wp of path) {
      const gx = Math.floor(wp.x);
      const gy = Math.floor(wp.y);
      expect(blocked.has(tileKey(gx, gy))).toBe(false);
    }
  });

  it('chooses unblocked entrance tiles for solid buildings and interior tiles for walkable tracks', () => {
    const facilities = createStarterFacilities();
    facilities.push({ uid: 'track_1', defId: 'running_track', gx: 10, gy: 5, level: 1 });
    const blocked = buildBlockedGrid(facilities, 16, 12);

    const classroom = facilities.find((f) => f.defId === 'classroom')!;
    const spot = getFacilityInteractionTile(classroom, facilities, 16, 12, false);
    expect(blocked.has(tileKey(Math.floor(spot.tx), Math.floor(spot.ty)))).toBe(false);

    const track = facilities.find((f) => f.defId === 'running_track')!;
    const trackSpot = getFacilityInteractionTile(track, facilities, 16, 12, false);
    expect(Math.floor(trackSpot.tx)).toBeGreaterThanOrEqual(10);
    expect(Math.floor(trackSpot.tx)).toBeLessThan(12);
    expect(Math.floor(trackSpot.ty)).toBe(5);
  });

  it('computes blueprint combo preview links when hovering shower_room near batting_cage & vending_machine', () => {
    const facilities = createStarterFacilities();
    const links = getPreviewComboLinks(facilities, 'shower_room', 4, 4);
    expect(links.length).toBeGreaterThanOrEqual(2);
    expect(links.some((l) => l.comboName === '挥汗青春角')).toBe(true);
  });
});

describe('v1.3 Portrait Picker, Pre-Match Lineup & Auto-Fit Camera', () => {
  it('preserves manually chosen protagonist portraitId through roster initialization', () => {
    const protag = createProtagonist({
      name: '青空翼',
      gender: 'male',
      position: 'SS',
      appearance: baseAppearance,
      portraitId: 'p18',
    });
    expect(protag.portraitId).toBe('p18');
    const roster = createInitialRoster(protag);
    expect(roster[0].portraitId).toBe('p18');
  });

  it('swaps batting order and changes starting pitcher cleanly', () => {
    const protag = createProtagonist({
      name: '青空翼',
      gender: 'male',
      position: 'P',
      appearance: baseAppearance,
    });
    const roster = createInitialRoster(protag);
    const relief = roster.find((p) => !p.isStartingPitcher && p.position === 'P')!;
    setStartingPitcher(roster, relief.id);
    expect(relief.isStartingPitcher).toBe(true);
    expect(protag.isStartingPitcher).toBe(false);
    expect(relief.battingOrder).not.toBeNull();

    const b1 = roster.find((p) => p.battingOrder === 1)!;
    const b2 = roster.find((p) => p.battingOrder === 2)!;
    swapBattingOrder(roster, 1, 2);
    expect(b1.battingOrder).toBe(2);
    expect(b2.battingOrder).toBe(1);
  });

  it('computes sensible auto-fit camera zoom across desktop and mobile landscape', () => {
    const desk = computeAutoFitCamera(1440, 900, 16, 12);
    const mob = computeAutoFitCamera(740, 360, 16, 12);
    expect(desk.zoom).toBeGreaterThan(mob.zoom);
    expect(mob.zoom).toBeGreaterThanOrEqual(0.55);
  });
});
