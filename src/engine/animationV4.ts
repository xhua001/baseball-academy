import { HEROINES } from '../data/heroinesV4';
import type { HeroineId, MatchState, PlacedFacility } from './types';

export interface MatchCutinEvent {
  kind: 'magic_pitch' | 'homerun_arc' | 'diving_catch' | 'heroine_cheer';
  title: string;
  subtitle: string;
  accentColor: string;
  exitVelocityKmh?: number;
  distanceMeters?: number;
  heroineId?: HeroineId;
  pitcherOrBatterName?: string;
}

/** Snapshot before runners advance or the third out clears the bases. */
export interface CutinContext extends Pick<MatchState, 'inning' | 'outs' | 'bases'> {
  play: 'hr' | 'strikeout' | 'great_catch' | 'double_play' | 'crisis' | 'hit' | 'out';
  reducedMotion?: boolean;
  rivalDuel?: boolean;
  youthSpirit?: boolean;
  name?: string;
  power?: number;
  runs?: number;
  heroineId?: HeroineId;
  bondLevel?: number;
}

export function evaluateMatchCutin(c: CutinContext): MatchCutinEvent | null {
  if (c.reducedMotion) return null;
  if (c.play === 'crisis' && c.heroineId && (c.bondLevel ?? 0) >= 3) {
    const profile = HEROINES[c.heroineId];
    return {
      kind: 'heroine_cheer', heroineId: c.heroineId, title: profile.name + ' · 应援',
      subtitle: profile.cheer, accentColor: profile.color,
    };
  }
  if (c.play === 'hr') {
    // The simulator has no launch physics. Estimate from effective power without consuming RNG.
    const rawPower = c.power ?? 60;
    const power = Number.isFinite(rawPower) ? Math.max(0, Math.min(120, rawPower)) : 60;
    return {
      kind: 'homerun_arc', title: c.runs === 4 ? '满贯全垒打' : '全垒打',
      subtitle: (c.name ?? '强打者') + '  +' + (c.runs ?? 1) + ' 分',
      pitcherOrBatterName: c.name, accentColor: '#ffcd55',
      exitVelocityKmh: Math.round(144 + power * 0.4),
      distanceMeters: Math.round(102 + power * 0.35),
    };
  }
  if (c.play === 'double_play' || c.play === 'great_catch') {
    return {
      kind: 'diving_catch', title: c.play === 'double_play' ? '双杀连线' : '飞扑接杀',
      subtitle: c.play === 'double_play' ? '二垒封杀 · 传一垒' : '外野守备 · 极速回传',
      accentColor: '#72ffd0',
    };
  }
  const decisive = c.bases.every(Boolean) || (c.outs === 2 && c.inning >= 7)
    || c.inning >= 9 || c.rivalDuel || c.youthSpirit;
  if (c.play === 'strikeout' && decisive) {
    return {
      kind: 'magic_pitch', title: '魔球三振', subtitle: c.name ?? '王牌投手',
      pitcherOrBatterName: c.name, accentColor: '#70eaff',
    };
  }
  return null;
}

// Keep one presentation per HR. Routine solo shots retain the ball-flight cut-in.
export function shouldShowHomeRunPortrait(anim: MatchState['lastPlayAnim'], starBatter: boolean) {
  return anim.type === 'hr' && !!anim.isPlayerHit &&
    (starBatter || !!anim.isGrandSlam || (anim.runsScored ?? 1) > 1);
}

export type CampusTimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';
export type StadiumVisualTier = 1 | 2 | 3;
export type CampusFestival = 'national_day' | 'winter_snow' | 'spring_wutong' | 'summer_fireworks' | 'none';

/** One-based weeks, with an optional fractional progress through the week. */
export function getCampusTimeOfDay(week: number, month: number, phase = 0): CampusTimeOfDay {
  const progress = (Math.max(0, week - 1) % 4) + phase;
  const dusk = month === 12 || month <= 2 ? 1.8 : month >= 6 && month <= 8 ? 2.2 : 2;
  if (progress < 1) return 'morning';
  if (progress < dusk) return 'afternoon';
  return progress < dusk + 0.8 ? 'sunset' : 'night';
}

export function getStadiumVisualTier(
  facilities: readonly Pick<PlacedFacility, 'defId' | 'level'>[], prestige: number
): StadiumVisualTier {
  let tier: StadiumVisualTier = 1;
  for (const facility of facilities) {
    if (facility.defId === 'pro_stadium') return 3;
    if (facility.defId === 'infield_ground') {
      if (facility.level >= 3 && prestige >= 120) return 3;
      tier = 2;
    }
  }
  return tier;
}

export function getCampusFestivalMode(month: number): CampusFestival {
  switch (month) {
    case 10: return 'national_day';
    case 1: return 'winter_snow';
    case 5: return 'spring_wutong';
    case 8: return 'summer_fireworks';
    default: return 'none';
  }
}
