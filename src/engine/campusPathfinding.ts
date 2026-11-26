import { PlacedFacility } from './types';
import { FACILITY_MAP } from '../data/facilities';
import { COMBO_MAP } from '../data/combos';
import { detectActiveCombos } from './campusEngine';

export const WALKABLE_FACILITY_IDS = new Set<string>([
  'stone_path',
  'running_track',
  'infield_ground',
  'pro_stadium',
]);

export function tileKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export function isFacilityWalkable(defId: string): boolean {
  return WALKABLE_FACILITY_IDS.has(defId);
}

/**
 * Marks all tiles occupied by solid (non-walkable) facilities as blocked.
 */
export function buildBlockedGrid(
  facilities: PlacedFacility[],
  gridWidth: number,
  gridHeight: number
): Set<string> {
  const blocked = new Set<string>();
  for (const fac of facilities) {
    if (isFacilityWalkable(fac.defId)) continue;
    const def = FACILITY_MAP[fac.defId];
    if (!def) continue;
    for (let dx = 0; dx < def.width; dx++) {
      for (let dy = 0; dy < def.height; dy++) {
        const tx = fac.gx + dx;
        const ty = fac.gy + dy;
        if (tx >= 0 && tx < gridWidth && ty >= 0 && ty < gridHeight) {
          blocked.add(tileKey(tx, ty));
        }
      }
    }
  }
  return blocked;
}

/**
 * Returns prioritized entrance / activity tiles for a facility.
 * Solid buildings yield unblocked perimeter tiles (south/east front first);
 * open walkable grounds yield interior tiles.
 */
export function getFacilityEntranceCandidates(
  fac: PlacedFacility,
  blocked: Set<string>,
  gridWidth: number,
  gridHeight: number
): { gx: number; gy: number }[] {
  const def = FACILITY_MAP[fac.defId];
  if (!def) return [];

  if (isFacilityWalkable(fac.defId)) {
    const interior: { gx: number; gy: number }[] = [];
    for (let dx = 0; dx < def.width; dx++) {
      for (let dy = 0; dy < def.height; dy++) {
        const tx = fac.gx + dx;
        const ty = fac.gy + dy;
        if (tx >= 0 && tx < gridWidth && ty >= 0 && ty < gridHeight && !blocked.has(tileKey(tx, ty))) {
          interior.push({ gx: tx, gy: ty });
        }
      }
    }
    if (interior.length > 0) return interior;
  }

  const ordered: { gx: number; gy: number }[] = [];
  const seen = new Set<string>();
  const pushIfValid = (tx: number, ty: number) => {
    if (tx < 0 || tx >= gridWidth || ty < 0 || ty >= gridHeight) return;
    const k = tileKey(tx, ty);
    if (blocked.has(k) || seen.has(k)) return;
    seen.add(k);
    ordered.push({ gx: tx, gy: ty });
  };

  // Front edges first (isometric south & east edges face the camera!)
  for (let dx = 0; dx < def.width; dx++) {
    pushIfValid(fac.gx + dx, fac.gy + def.height);
  }
  for (let dy = 0; dy < def.height; dy++) {
    pushIfValid(fac.gx + def.width, fac.gy + dy);
  }
  // Then west & north perimeter
  for (let dy = 0; dy < def.height; dy++) {
    pushIfValid(fac.gx - 1, fac.gy + dy);
  }
  for (let dx = 0; dx < def.width; dx++) {
    pushIfValid(fac.gx + dx, fac.gy - 1);
  }

  return ordered;
}

export function getFacilityInteractionTile(
  fac: PlacedFacility,
  facilities: PlacedFacility[],
  gridWidth: number,
  gridHeight: number,
  pickRandom = false
): { tx: number; ty: number } {
  const blocked = buildBlockedGrid(facilities, gridWidth, gridHeight);
  const candidates = getFacilityEntranceCandidates(fac, blocked, gridWidth, gridHeight);
  if (candidates.length > 0) {
    const chosen = pickRandom
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : candidates[0];
    return { tx: chosen.gx + 0.5, ty: chosen.gy + 0.5 };
  }
  return {
    tx: Math.max(0.5, Math.min(gridWidth - 0.5, fac.gx + 0.5)),
    ty: Math.max(0.5, Math.min(gridHeight - 0.5, fac.gy + 0.5)),
  };
}

export function findNearestUnblockedTile(
  startGx: number,
  startGy: number,
  blocked: Set<string>,
  gridWidth: number,
  gridHeight: number
): { gx: number; gy: number } | null {
  const sx = Math.max(0, Math.min(gridWidth - 1, startGx));
  const sy = Math.max(0, Math.min(gridHeight - 1, startGy));
  if (!blocked.has(tileKey(sx, sy))) return { gx: sx, gy: sy };

  const queue: { gx: number; gy: number }[] = [{ gx: sx, gy: sy }];
  const visited = new Set<string>([tileKey(sx, sy)]);
  const dirs = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cur.gx + dx;
      const ny = cur.gy + dy;
      if (nx < 0 || nx >= gridWidth || ny < 0 || ny >= gridHeight) continue;
      const k = tileKey(nx, ny);
      if (visited.has(k)) continue;
      if (!blocked.has(k)) return { gx: nx, gy: ny };
      visited.add(k);
      queue.push({ gx: nx, gy: ny });
    }
  }
  return null;
}

/**
 * Grid A* pathfinding that strictly avoids solid facility tiles and prevents diagonal corner cutting.
 */
export function findCampusPath(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  facilities: PlacedFacility[],
  gridWidth: number,
  gridHeight: number
): { x: number; y: number }[] {
  const blocked = buildBlockedGrid(facilities, gridWidth, gridHeight);
  const sx = Math.max(0, Math.min(gridWidth - 1, Math.floor(startX)));
  const sy = Math.max(0, Math.min(gridHeight - 1, Math.floor(startY)));

  const rawTx = Math.max(0, Math.min(gridWidth - 1, Math.floor(goalX)));
  const rawTy = Math.max(0, Math.min(gridHeight - 1, Math.floor(goalY)));
  const resolvedGoal = findNearestUnblockedTile(rawTx, rawTy, blocked, gridWidth, gridHeight);
  if (!resolvedGoal) return [];

  const tx = resolvedGoal.gx;
  const ty = resolvedGoal.gy;
  if (sx === tx && sy === ty) {
    return [{ x: tx + 0.5, y: ty + 0.5 }];
  }

  const startKey = tileKey(sx, sy);
  const goalKey = tileKey(tx, ty);

  const open: string[] = [startKey];
  const openSet = new Set<string>([startKey]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([
    [startKey, Math.hypot(tx - sx, ty - sy)],
  ]);

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  while (open.length > 0) {
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const curKey = open.splice(bestIdx, 1)[0];
    openSet.delete(curKey);
    if (curKey === goalKey) {
      const path: { x: number; y: number }[] = [];
      let trace: string | undefined = goalKey;
      while (trace && trace !== startKey) {
        const [gxStr, gyStr] = trace.split(',');
        path.push({ x: Number(gxStr) + 0.5, y: Number(gyStr) + 0.5 });
        trace = cameFrom.get(trace);
      }
      path.reverse();
      return path;
    }

    const [cx, cy] = curKey.split(',').map(Number);
    const curG = gScore.get(curKey) ?? Infinity;

    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= gridWidth || ny < 0 || ny >= gridHeight) continue;
      const nk = tileKey(nx, ny);
      if (blocked.has(nk)) continue;

      // Prevent diagonal corner clipping past solid buildings!
      if (dx !== 0 && dy !== 0) {
        if (blocked.has(tileKey(cx + dx, cy)) || blocked.has(tileKey(cx, cy + dy))) {
          continue;
        }
      }

      const tentativeG = curG + cost;
      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, curKey);
        gScore.set(nk, tentativeG);
        fScore.set(nk, tentativeG + Math.hypot(tx - nx, ty - ny));
        if (!openSet.has(nk)) {
          open.push(nk);
          openSet.add(nk);
        }
      }
    }
  }

  return [];
}

export interface PreviewComboLink {
  comboId: string;
  comboName: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

/**
 * Evaluates which combos would activate if `ghostDefId` is placed at `(gx, gy)`.
 */
export function getPreviewComboLinks(
  facilities: PlacedFacility[],
  ghostDefId: string,
  gx: number,
  gy: number,
  ignoreUid?: string
): PreviewComboLink[] {
  const ghostDef = FACILITY_MAP[ghostDefId];
  if (!ghostDef) return [];

  const ghostUid = '__ghost_preview__';
  const simulated: PlacedFacility[] = [
    ...facilities.filter((f) => f.uid !== ignoreUid),
    { uid: ghostUid, defId: ghostDefId, gx, gy, level: 1 },
  ];

  const active = detectActiveCombos(simulated);
  const links: PreviewComboLink[] = [];
  const ghostCenterX = gx + ghostDef.width * 0.5;
  const ghostCenterY = gy + ghostDef.height * 0.5;

  for (const ac of active) {
    if (!ac.participantUids.includes(ghostUid)) continue;
    const combo = COMBO_MAP[ac.comboId];
    if (!combo) continue;
    for (const pUid of ac.participantUids) {
      if (pUid === ghostUid) continue;
      const peer = simulated.find((f) => f.uid === pUid);
      const peerDef = peer ? FACILITY_MAP[peer.defId] : undefined;
      if (!peer || !peerDef) continue;
      links.push({
        comboId: combo.id,
        comboName: combo.name,
        fromX: ghostCenterX,
        fromY: ghostCenterY,
        toX: peer.gx + peerDef.width * 0.5,
        toY: peer.gy + peerDef.height * 0.5,
      });
    }
  }

  return links;
}
