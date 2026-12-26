import type { MatchBoxScore, MatchState, Player, StrikeZoneHeatmap } from './types';

const grid = (): StrikeZoneHeatmap => Array.from({ length: 9 }, () =>
  ({ hits: 0, strikeouts: 0, outs: 0, total: 0 }));

function batterLine({ name }: Player) {
  return { name, ab: 0, hits: 0, doubles: 0, triples: 0, hr: 0, rbi: 0, bb: 0, strikeouts: 0, sb: 0 };
}

function pitcherLine({ name }: Player) {
  return { name, outs: 0, pitches: 0, hits: 0, er: 0, strikeouts: 0, bb: 0 };
}

export function createBoxScore(lineup: Player[], pitcher: Player): MatchBoxScore {
  return {
    inningRunsPlayer: Array(9).fill(0), inningRunsRival: Array(9).fill(0),
    playerHits: 0, rivalHits: 0, playerErrors: 0, rivalErrors: 0,
    batters: Object.fromEntries(lineup.map(p => [p.id, batterLine(p)])),
    pitchers: { [pitcher.id]: pitcherLine(pitcher) },
    strikeZoneGrid: grid(), pitchingGrid: grid(), battingGrid: grid(),
    sampleSeed: Date.now() | 0, runnerIds: [null, null, null], rivalBatterIdx: 0,
  };
}

// This simulator resolves one PA at a time. Sample the unobserved pitch count
// and final location independently of the gameplay RNG (including auto handoff).
export function pitchSample(match: MatchState) {
  const n = match.playerBatterIdx + match.boxScore.rivalBatterIdx;
  const seed = Math.imul(match.boxScore.sampleSeed + n, 0x9e3779b1);
  const bits = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0;
  return { zone: bits % 9, pitches: 1 + ((bits >>> 8) % 6), hint: (bits >>> 16) % 3 };
}

// Track responsibility even after a pitching change. A walk advances only forced runners.
export function moveRunners(match: MatchState, advance: number, entrant: string | null, walk = false) {
  const box = match.boxScore;
  const next: MatchState['bases'] = [false, false, false];
  const ids: (string | null)[] = [null, null, null];
  let runs = 0;
  function place(index: number, owner: string | null) {
    if (index >= 3) {
      runs++;
      if (match.isTop) (box.pitchers[owner ?? match.pitcherId] ?? box.pitchers[match.pitcherId]).er++;
    } else {
      next[index] = true;
      ids[index] = owner;
    }
  }
  let forced = true;
  for (let i = 0; i < 3; i++) {
    if (match.bases[i]) place(walk && !forced ? i : i + advance, box.runnerIds[i]);
    else forced = false;
  }
  if (entrant) place(advance - 1, entrant);
  box.runnerIds = ids;
  match.bases = next;
  const scores = match.isTop ? match.rivalInningScores : match.playerInningScores;
  scores[match.inning - 1] = (scores[match.inning - 1] ?? 0) + runs;
  if (match.isTop) match.rivalScore += runs;
  else match.playerScore += runs;
  return runs;
}

export function enterPitcher(box: MatchBoxScore, player: Player) {
  box.pitchers[player.id] ??= pitcherLine(player);
}

type Appearance = 'out' | 'doublePlay' | 'strikeout' | 'walk' | 'intentionalWalk' | 'sacrifice' | 1 | 2 | 3 | 4;

export function recordAppearance(match: MatchState, actor: Player, result: Appearance, runs: number, zone?: number) {
  const box = match.boxScore;
  const hit = typeof result === 'number';
  const k = result === 'strikeout';
  const walk = result === 'walk' || result === 'intentionalWalk';
  const sample = pitchSample(match);
  const location = zone ?? sample.zone;
  for (const heat of [box.strikeZoneGrid, match.isTop ? box.pitchingGrid : box.battingGrid]) {
    const cell = heat[location];
    cell.total++;
    if (hit) cell.hits++;
    else if (!walk) cell.outs++;
    if (k) cell.strikeouts++;
  }
  if (match.isTop) {
    const line = box.pitchers[actor.id];
    box.rivalBatterIdx++;
    if (result !== 'intentionalWalk') line.pitches += Math.max(sample.pitches, k ? 3 : walk ? 4 : 1);
    if (hit) { line.hits++; match.rivalHits++; }
    else if (walk) line.bb++;
    else line.outs += result === 'doublePlay' ? 2 : 1;
    if (k) line.strikeouts++;
  } else {
    const line = box.batters[actor.id] ??= batterLine(actor);
    match.playerBatterIdx++;
    if (walk) line.bb++;
    else if (result !== 'sacrifice') line.ab++;
    if (hit) { line.hits++; match.playerHits++; }
    if (result === 2) line.doubles++;
    if (result === 3) line.triples++;
    if (result === 4) line.hr++;
    if (k) line.strikeouts++;
    line.rbi += runs;
  }
  if (result === 4) match.lastVoiceCue = runs === 4 ? 'grand_slam' : 'home_run';
  if (k) match.lastVoiceCue = 'strike_out';
  if (result === 'doublePlay') match.lastVoiceCue = 'double_play';
}
