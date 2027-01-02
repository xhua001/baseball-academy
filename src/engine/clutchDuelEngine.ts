import { getActiveEquipmentSets } from '../data/equipmentSets';
import type { ClutchDuelMode, ClutchGrade, GameSettings, GameState, MatchState, Player } from './types';
import type { ZoneState } from './zoneAndSignatureEngine';
import { getEffectiveStats } from './protagonist';
import { getRivalForSchool } from './storyEngine';
import { PITCH_MAP } from '../data/pitches';
import { getCoachTalentBonuses } from './coachTalentEngine';

export type DuelSettings = Pick<GameSettings, 'clutchManualEnabled' | 'reducedMotion'>;
type DuelState = GameState & {
  settings?: Partial<DuelSettings>;
  zone?: ZoneState;
  talentSweetSpotBonus?: number;
};

export function shouldTriggerClutchDuel(match: MatchState, state: DuelState, isPlayerBatting: boolean) {
  if (match.finished || match.clutchDuel || match.clutchDuelCount >= 3 ||
      state.settings?.reducedMotion || state.settings?.clutchManualEnabled === false) return false;
  if ((match.inning >= 7 && Math.abs(match.playerScore - match.rivalScore) <= 2) ||
      match.bases.every(Boolean) || (match.outs === 2 && (match.bases[1] || match.bases[2]))) return true;

  // Pitching rivals face our protagonist (cleanup if benched). The two position
  // players take the opposing cleanup slot, so ordinary PAs stay automatic.
  const rival = getRivalForSchool(match.rival.id);
  if (!rival && !match.rival.proWorldAce) return false;
  if (rival?.id === 'r03_kurosawa' || rival?.id === 'r04_mikage') {
    return !isPlayerBatting && match.boxScore.rivalBatterIdx % 9 === 3;
  }
  const hero = state.roster.find(p => p.isProtagonist);
  return isPlayerBatting && match.playerBatterIdx % 9 === (hero?.battingOrder ?? 4) - 1;
}

export const isCorner = (zone: number) => [0, 2, 6, 8].includes(zone);

export function computeDuelWindows(player: Player, state: DuelState, mode: ClutchDuelMode, targetZone: number) {
  const stats = getEffectiveStats(player, state.equipmentStars, state);
  const batting = mode === 'batting';
  const ability = batting ? stats.contact * .7 + stats.power * .3 : stats.control;
  const signature = state.v4Gameplay.signatures[player.id];
  const move = signature?.playerId === player.id && signature.kind === (batting ? 'batting' : 'pitch');
  const active = state.zone?.activePlayerIds.includes(player.id) || (state.zone?.turnsRemaining[player.id] ?? 0) > 0;
  const bonuses = getCoachTalentBonuses(state);
  const talent = Math.max(0, Math.min(.5, state.talentSweetSpotBonus ?? bonuses.talentSweetSpotBonus));
  const scale = (1 + Math.min(130, ability) / 160 + (active ? .26 : 0) +
    (move ? .16 : 0) + (player.equipmentIds.includes('heirloom_zhiqiu') ? .12 * bonuses.heirloomMultiplier * (1 + getActiveEquipmentSets(player).heirloomAmplifyPct) : 0)) * (1 + talent);
  const risk = batting ? 1 : isCorner(targetZone) ? 1.21 : targetZone === 4 ? .9 : 1;
  return {
    perfectRadius: Math.min(.28, .085 * scale / risk),
    goodRadius: Math.min(.6, .21 * scale / risk),
    speedFactor: risk * Math.max(.64, 1.2 - scale * .2) *
      (state.challengeModifiers?.includes('mod_clutch_hard') ? 1.2 : 1),
  };
}

export function pitchChoices(player: Player, state: GameState) {
  const pitches = [{ id: 'fastball', name: '直球' }];
  for (const { pitchId, level } of player.pitches ?? []) {
    if (PITCH_MAP[pitchId]) pitches.push({ id: pitchId, name: PITCH_MAP[pitchId].name + ' Lv.' + level });
  }
  const move = state.v4Gameplay.signatures[player.id];
  if (move?.playerId === player.id && move.kind === 'pitch') pitches.push({ id: move.id, name: '★ ' + move.name });
  return pitches;
}

// Normalize distance to the visible bands. 1 is dead center, .9 gold, .6 green.
export function duelAccuracy(error: number, windows: ReturnType<typeof computeDuelWindows>) {
  const { perfectRadius, goodRadius } = windows;
  if (error <= perfectRadius) return Math.max(.9, 1 - .1 * error / perfectRadius);
  if (error <= goodRadius) return Math.max(.6, .9 - .3 * (error - perfectRadius) / (goodRadius - perfectRadius));
  return 0;
}

export function resolveClutchBattingResult(timingAccuracy: number, zoneMatched: boolean): ClutchGrade {
  if (timingAccuracy >= .9 && zoneMatched) return 'perfect';
  return timingAccuracy >= .6 ? 'good' : 'miss';
}

export function resolveClutchPitchingResult(controlAccuracy: number, pitchId: string, cornerRisk: boolean): ClutchGrade {
  if (!pitchId || controlAccuracy < .6 || !Number.isFinite(controlAccuracy)) return 'miss';
  // Corner difficulty is already reflected by the faster, narrower gauge.
  return controlAccuracy >= .9 ? 'perfect' : 'good';
}
