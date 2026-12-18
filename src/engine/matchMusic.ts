import type { MatchState } from './types';
import type { BgmMode } from './audioEngine';

type MusicState = Pick<MatchState, 'inning' | 'playerScore' | 'rivalScore' | 'pausedForClutch' |
  'finished' | 'playerWon' | 'tournament'>;

export function matchMusic(match: MusicState, rival: boolean, round?: number): BgmMode {
  if (match.finished) {
    const champion = match.playerWon && match.tournament !== 'practice' &&
      (round === undefined || round === 5);
    return champion ? 'victory' : rival ? 'rival' : 'match';
  }
  const closeFinish = match.inning >= 8 && Math.abs(match.playerScore - match.rivalScore) <= 2;
  if (match.pausedForClutch || closeFinish) return 'clutch';
  return rival ? 'rival' : 'match';
}
