import { PLAYER_ARTWORK } from '../data/playerArtwork';
import type { Player, Position } from './types';

type Artwork = (typeof PLAYER_ARTWORK)[number];
const artworkById = new Map<string, Artwork>(PLAYER_ARTWORK.map((art) => [art.id, art]));

// IDs, unlike names, are unique in a team and survive training, promotion and saving.
function identityOrder(id: string, art: Artwork): number {
  let hash = 2166136261;
  for (const char of id + '/' + art.id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function chooseArtwork(
  id: string, hairStyle: number, position: Position,
  ssr: boolean, uses: ReadonlyMap<string, number>
): Artwork {
  if (ssr && !uses.has('p01')) return artworkById.get('p01')!;
  const candidates = PLAYER_ARTWORK.filter((art) => art.gender === 'male' && art.ssr === ssr);
  candidates.sort((a, b) =>
    (uses.get(a.id) ?? 0) - (uses.get(b.id) ?? 0)
    || (ssr ? Number(b.id === 'p01') - Number(a.id === 'p01') : 0)
    || Number(b.hairStyle === hairStyle) - Number(a.hairStyle === hairStyle)
    || Number(b.position === position) - Number(a.position === position)
    || identityOrder(id, a) - identityOrder(id, b)
  );
  return candidates[0];
}

export function protagonistArtworkId(hairStyle: number, position: Position, ssr: boolean): string {
  return chooseArtwork('player_protagonist', hairStyle, position, ssr, new Map()).id;
}

export function assignRosterArtwork(roster: Player[]): void {
  const uses = new Map<string, number>();
  const taken = new Set<string>();
  const unassigned: Player[] = [];
  const ordered = [...roster].sort((a, b) =>
    Number(b.isProtagonist) - Number(a.isProtagonist) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  // Reserve every valid persistent assignment before adding new students or migrating a legacy slot.
  for (const player of ordered) {
    if (player.gender !== 'male') {
      player.gender = 'male';
      // p25 is the new male alternate ace. Other migrated players join the normal assignment pool.
      player.portraitId = player.isEasterEggSSR ? 'p25' : undefined;
      player.portraitEdition = 0;
    }
    const saved = artworkById.get(player.portraitId ?? '');
    const edition = player.portraitEdition ?? 0;
    const key = player.portraitId + '/' + edition;
    if (saved && saved.gender === 'male' && (player.isProtagonist || saved.ssr === player.isEasterEggSSR)
      && Number.isSafeInteger(edition) && edition >= 0 && !uses.has(saved.id)) {
      taken.add(key);
      uses.set(saved.id, (uses.get(saved.id) ?? 0) + 1);
    } else {
      unassigned.push(player);
    }
  }
  for (const player of unassigned) {
    const artwork = chooseArtwork(player.id, player.appearance.hairStyle, player.position, player.isEasterEggSSR, uses);
    let edition = 0;
    while (taken.has(artwork.id + '/' + edition)) edition++;
    taken.add(artwork.id + '/' + edition);
    player.portraitId = artwork.id;
    player.portraitEdition = edition;
    uses.set(artwork.id, (uses.get(artwork.id) ?? 0) + 1);
  }
}
