import type { GameState, Player } from './types';

export interface SignatureMove {
  id: string;
  playerId: string;
  kind: 'pitch' | 'batting';
  name: string;
  styleTag: string;
  powerBonus: number;
  clutchBonus: number;
}

export const SIGNATURE_STYLES = {
  pitch: ['上飘直球', '下坠曲球', '横扫滑球'],
  batting: ['强拉长打', '逆向巧打', '中线穿越'],
};

type MoveInput = Pick<SignatureMove, 'kind' | 'name' | 'styleTag'>;

export function canCraftSignatureMove(player: Player) {
  return player.isProtagonist || player.level >= 15;
}

export function makeSignature(playerId: string, input: MoveInput): SignatureMove | null {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 16 || (input.kind !== 'pitch' && input.kind !== 'batting')) return null;
  const style = SIGNATURE_STYLES[input.kind].indexOf(input.styleTag);
  if (style < 0) return null;
  const powerBonus = [10, 4, 7][style];
  return {
    id: `signature_${playerId}`, playerId, kind: input.kind, name,
    styleTag: input.styleTag, powerBonus, clutchBonus: 22 - 2 * powerBonus,
  };
}

export function craftSignatureMove(state: GameState, playerId: string, input: MoveInput): GameState {
  const player = state.roster.find(p => p.id === playerId);
  const move = makeSignature(playerId, input);
  if (!player || !canCraftSignatureMove(player) || !move || state.graduated) return state;
  const game = state.v4Gameplay;
  return { ...state, v4Gameplay: { ...game, signatures: { ...game.signatures, [playerId]: move } } };
}

export interface ZoneState {
  activePlayerIds: string[];
  turnsRemaining: Record<string, number>;
  streaks: Record<string, number>;
  triggerCounts: Record<string, number>;
}

export function createZone(): ZoneState {
  return { activePlayerIds: [], turnsRemaining: {}, streaks: {}, triggerCounts: {} };
}

// Previews are read-only. Only a resolved duel can consume an awakening or a turn.
export function beginDuel(zone: ZoneState, playerId: string, kind: SignatureMove['kind'],
  crisis: boolean, signature?: SignatureMove, highlightBoost = false,
  { zoneTurns = 3, zoneMaxTriggers = 1 } = {}) {
  const key = kind + ':' + playerId;
  const prior = zone.turnsRemaining[playerId] ?? 0;
  const used = zone.triggerCounts[playerId] ?? 0;
  // A highlight shortens the required streak, without manufacturing a crisis on the first pitch.
  const awakened = !prior && used < zoneMaxTriggers && (crisis || zone.streaks[key] >= (highlightBoost ? 1 : 2));
  const turns = awakened ? zoneTurns : prior;
  const move = signature?.kind === kind && signature.playerId === playerId ? signature : undefined;
  const bonus = move ? move.powerBonus + (crisis ? move.clutchBonus : 0) : 0;
  return {
    key, playerId, turns, awakened, move,
    effective: (base: number) => base * (turns ? 1.2 : 1) + bonus,
  };
}

export function finishDuel(zone: ZoneState, duel: ReturnType<typeof beginDuel>, success: boolean): ZoneState {
  const { key, playerId, turns } = duel;
  const turnsRemaining = turns ? { ...zone.turnsRemaining, [playerId]: turns - 1 } : zone.turnsRemaining;
  return {
    turnsRemaining,
    triggerCounts: duel.awakened
      ? { ...zone.triggerCounts, [playerId]: (zone.triggerCounts[playerId] ?? 0) + 1 }
      : zone.triggerCounts,
    activePlayerIds: Object.keys(turnsRemaining).filter(id => turnsRemaining[id] > 0),
    streaks: { ...zone.streaks, [key]: success ? (zone.streaks[key] ?? 0) + 1 : 0 },
  };
}
