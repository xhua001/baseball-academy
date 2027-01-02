import { PERSONALITY_META } from '../engine/teammateBondEngine';
import { GameState, PlacedFacility, Player } from '../engine/types';
import { FACILITY_MAP } from '../data/facilities';
import { getWalkingSprite } from './playerArt';
import { canPlaceFacility } from '../engine/campusEngine';
import {
  buildBlockedGrid,
  findCampusPath,
  findNearestUnblockedTile,
  getFacilityInteractionTile,
  getPreviewComboLinks,
  isFacilityWalkable,
  tileKey,
} from '../engine/campusPathfinding';
import {
  drawBallpark, drawCampusGround, drawCampusLighting, drawFacilityArt, drawSeasonalWeather,
  lightBallpark, lightClassroom, type CampusScene,
} from './campusArt';
import { getCampusFestivalMode, getCampusTimeOfDay, getStadiumVisualTier } from '../engine/animationV4';

export interface CampusCamera {
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export interface CampusInteractionState {
  buildDefId: string | null;
  blueprintMode: boolean;
  relocatingUid: string | null;
  hoverGrid: { gx: number; gy: number } | null;
  selectedFacilityUid: string | null;
  completion?: { uid: string; at: number };
}

const TILE_W = 64;
const TILE_H = 32;

interface PlayerMotionState {
  waypoints: { x: number; y: number }[];
  dwellLeft: number;
  dwellFacDefId: string | null;
  facilitySignature: string;
  bubble: {
    text: string;
    bg: string;
    age: number;
    maxAge: number;
  } | null;
}

const playerMotionMap = new Map<string, PlayerMotionState>();

export function resetCampusMotionState(): void {
  playerMotionMap.clear();
}

function getMotionState(playerId: string): PlayerMotionState {
  let m = playerMotionMap.get(playerId);
  if (!m) {
    m = {
      waypoints: [],
      dwellLeft: 0,
      dwellFacDefId: null,
      facilitySignature: '',
      bubble: null,
    };
    playerMotionMap.set(playerId, m);
  }
  return m;
}

function makeFacilityBubble(defId: string, player: Player): { text: string; bg: string } | null {
  if (player.personality && Math.random() < .35) {
    const lines = PERSONALITY_META[player.personality].quips;
    player.activityText = lines[Math.floor(Math.random() * lines.length)];
    return { text: player.activityText, bg: '#225479' };
  }
  const def = FACILITY_MAP[defId];
  if (!def) return null;
  if (def.pointOutput.batting) return { text: '+打击', bg: '#dc2626' };
  if (def.pointOutput.pitching) return { text: '+投球', bg: '#2563eb' };
  if (def.pointOutput.stamina) return { text: '+体能', bg: '#16a34a' };
  if (def.statBoost.study) return { text: '+学力', bg: '#0d9488' };
  if (def.pointOutput.tactics) return { text: '+战术', bg: '#7c3aed' };
  if (def.fatigueDelta < -3) return { text: '体力恢复', bg: '#ea580c' };
  if (def.incomePerMonth > 0) return { text: '+人气', bg: '#db2777' };
  return null;
}

export function gridToScreen(
  gx: number,
  gy: number,
  cam: CampusCamera,
  canvasW: number,
  canvasH: number
): { sx: number; sy: number } {
  const isoX = (gx - gy) * (TILE_W / 2);
  const isoY = (gx + gy) * (TILE_H / 2);
  return {
    sx: Math.round(canvasW / 2 + cam.offsetX + isoX * cam.zoom),
    sy: Math.round(canvasH * 0.24 + cam.offsetY + isoY * cam.zoom),
  };
}

export function screenToGrid(
  sx: number,
  sy: number,
  cam: CampusCamera,
  canvasW: number,
  canvasH: number
): { gx: number; gy: number } {
  const relX = (sx - (canvasW / 2 + cam.offsetX)) / cam.zoom;
  const relY = (sy - (canvasH * 0.24 + cam.offsetY)) / cam.zoom;
  const gx = Math.floor((relX / (TILE_W / 2) + relY / (TILE_H / 2)) / 2);
  const gy = Math.floor((relY / (TILE_H / 2) - relX / (TILE_W / 2)) / 2);
  return { gx, gy };
}

/**
 * Computes an auto-fit camera framing the entire campus diamond nicely inside the clear viewport area
 * between top and bottom HUD bars.
 */
export function computeAutoFitCamera(
  canvasW: number,
  canvasH: number,
  gridWidth: number,
  gridHeight: number
): CampusCamera {
  const topHud = canvasH <= 440 ? 40 : 54;
  const bottomHud = canvasH <= 440 ? 50 : 64;
  const availH = Math.max(180, canvasH - topHud - bottomHud - 24);
  const availW = Math.max(280, canvasW - 40);

  const worldW = (gridWidth + gridHeight) * (TILE_W / 2);
  const worldH = (gridWidth + gridHeight) * (TILE_H / 2) + 40;

  const fitZoom = Math.min(availW / worldW, availH / worldH);
  const zoom = Number(Math.max(0.42, Math.min(1.42, fitZoom)).toFixed(2));

  // Center of campus in world coords: (gridWidth/2, gridHeight/2)
  const centerIsoX = ((gridWidth - gridHeight) / 2) * (TILE_W / 2) * zoom;
  const centerIsoY = ((gridWidth + gridHeight) / 2) * (TILE_H / 2) * zoom;
  const targetCenterY = topHud + availH * 0.52;

  return {
    offsetX: Math.round(-centerIsoX),
    offsetY: Math.round(targetCenterY - canvasH * 0.24 - centerIsoY),
    zoom,
  };
}

/**
 * Clamps camera pan offsets so the campus diamond always remains reachable inside the viewport.
 */
export function clampCampusCamera(
  cam: CampusCamera,
  canvasW: number,
  canvasH: number,
  gridWidth: number,
  gridHeight: number
): CampusCamera {
  const z = cam.zoom;
  const minOffsetX = -canvasW * 0.3 - gridWidth * (TILE_W / 2) * z;
  const maxOffsetX = canvasW * 0.3 + gridHeight * (TILE_W / 2) * z;
  const minOffsetY = -canvasH * 0.04 - (gridWidth + gridHeight) * (TILE_H / 2) * z;
  const maxOffsetY = canvasH * 0.56;

  cam.offsetX = Math.max(minOffsetX, Math.min(maxOffsetX, cam.offsetX));
  cam.offsetY = Math.max(minOffsetY, Math.min(maxOffsetY, cam.offsetY));
  return cam;
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  wTiles: number,
  hTiles: number,
  zoom: number,
  fill: string,
  stroke?: string
) {
  const tw = (TILE_W / 2) * zoom;
  const th = (TILE_H / 2) * zoom;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + wTiles * tw, sy + wTiles * th);
  ctx.lineTo(sx + (wTiles - hTiles) * tw, sy + (wTiles + hTiles) * th);
  ctx.lineTo(sx - hTiles * tw, sy + hTiles * th);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, Math.round(1.4 * zoom));
    ctx.stroke();
  }
}

interface LabelCollect {
  badgePoints: { x: number; y: number }[];
  pendingNameplates: {
    x: number;
    y: number;
    text: string;
    isSSR: boolean;
  }[];
  pendingBubbles: {
    x: number;
    y: number;
    text: string;
    bg: string;
    alpha: number;
  }[];
}

function drawCampusFacility(
  ctx: CanvasRenderingContext2D,
  fac: PlacedFacility,
  cam: CampusCamera,
  canvasW: number,
  canvasH: number,
  selected: boolean,
  combo: boolean,
  alpha: number,
  scene: CampusScene,
  labels?: LabelCollect,
  jerseys?: GameState['retiredJerseys']
) {
  const def = FACILITY_MAP[fac.defId];
  if (!def) return;
  const { sx, sy } = gridToScreen(fac.gx, fac.gy, cam, canvasW, canvasH);
  const z = cam.zoom;
  const cx = sx + (def.width - def.height) * 16 * z;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (selected || combo) {
    drawIsoDiamond(
      ctx,
      sx,
      sy,
      def.width,
      def.height,
      z,
      selected ? 'rgba(91,161,164,.40)' : 'rgba(231,185,95,.35)',
      selected ? '#336b78' : '#a4773d'
    );
  }
  const night = scene.timeOfDay === 'night';
  let top: number;
  if (fac.defId === 'infield_ground' || fac.defId === 'pro_stadium') {
    const wide = fac.defId === 'pro_stadium';
    const tier = wide || scene.tier === 3 ? 3 : 2;
    drawBallpark(ctx, sx, sy, z, tier, wide);
    if (jerseys?.length) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(z, z);
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      jerseys.forEach((j, i) => {
        const x = (i % 2 ? 1 : -1) * (12 + Math.floor(i / 2) * 18);
        const y = Math.abs(x) / 2 - 5;
        ctx.fillStyle = '#17334f';
        ctx.fillRect(x - 8, y - 10, 16, 12);
        ctx.fillStyle = '#ffde84';
        ctx.fillText(String(j.jerseyNumber), x, y);
      });
      ctx.restore();
    }
    top = sy - (tier === 3 || night ? 28 : 2) * z;
  } else {
    top = drawFacilityArt(ctx, fac.defId, sx, sy, z);
  }
  if (selected) {
    const frontX = sx + (def.width - def.height) * 32 * z;
    const frontY = sy + (def.width + def.height) * 16 * z;
    ctx.beginPath();
    ctx.moveTo(frontX - 8 * z, frontY - 4 * z);
    ctx.lineTo(frontX, frontY);
    ctx.lineTo(frontX + 8 * z, frontY - 4 * z);
    ctx.strokeStyle = '#fff2b9';
    ctx.lineWidth = 3 * z;
    ctx.stroke();
  }
  if (fac.level > 1 || combo) {
    const badge = `${combo ? '★' : ''}Lv.${fac.level}`;
    const by = top - z;
    ctx.font = `bold ${Math.max(9, Math.round(10 * z))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.strokeStyle = '#414453';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeText(badge, cx, by);
    ctx.fillStyle = '#ffe9a5';
    ctx.fillText(badge, cx, by);
    labels?.badgePoints.push({ x: cx, y: by });
  }
  ctx.restore();
}

function drawCampusPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  cam: CampusCamera,
  canvasW: number,
  canvasH: number,
  timeSec: number,
  labels: LabelCollect
) {
  const { sx, sy } = gridToScreen(player.x, player.y, cam, canvasW, canvasH);
  const dx = player.targetX - player.x;
  const dy = player.targetY - player.y;
  const motion = getMotionState(player.id);
  const isDwelling = motion.dwellLeft > 0;
  const strideAxis = Math.abs(dx) >= Math.abs(dy) ? player.x : player.y;
  const step = isDwelling
    ? Math.sin(timeSec * 8 + player.x) > 0.35
      ? 1
      : 0
    : [0, 1, 0, -1][Math.floor(Math.abs(strideAxis) * 5) % 4];
  const sprite = getWalkingSprite(
    player.appearance,
    player.gender,
    player.isEasterEggSSR,
    step
  );
  const scale = 0.37 * cam.zoom;
  const dwellBounce = isDwelling ? Math.abs(Math.sin(timeSec * 6 + player.y)) * 2 * cam.zoom : 0;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(39,50,72,.24)';
  ctx.beginPath();
  ctx.ellipse(2 * cam.zoom, 0, 8.7 * cam.zoom, 3.1 * cam.zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  if (dx - dy < -0.07) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sprite, -50 * scale, -105 * scale - dwellBounce, 100 * scale, 108 * scale);
  ctx.restore();

  if (player.isProtagonist) {
    labels.pendingNameplates.push({
      x: sx,
      y: sy - 104 * scale - dwellBounce,
      text: (player.isEasterEggSSR ? '★ ' : '') + player.name,
      isSSR: player.isEasterEggSSR,
    });
  }

  if (motion.bubble && motion.bubble.age < motion.bubble.maxAge) {
    const progress = motion.bubble.age / motion.bubble.maxAge;
    const floatY = sy - 110 * scale - dwellBounce - progress * 22 * cam.zoom;
    const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
    labels.pendingBubbles.push({
      x: sx,
      y: floatY,
      text: motion.bubble.text,
      bg: motion.bubble.bg,
      alpha,
    });
  }

  ctx.restore();
}

interface SortNode {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  tieDepth: number;
  isWalkable: boolean;
  isPlayer: boolean;
  draw: () => void;
}

/**
 * Cycle-free Painter's Algorithm topological sort for isometric multi-tile buildings + players.
 * Eliminates z-order popping when players pass behind/beside 2x1, 2x2, and 3x2 buildings.
 */
function sortIsometricNodes(nodes: SortNode[]): SortNode[] {
  const n = nodes.length;
  if (n <= 1) return nodes;

  const adj: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Array<number>(n).fill(0);
  const eps = 0.02;

  for (let i = 0; i < n; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < n; j++) {
      const b = nodes[j];

      // Walkable flat grounds (tracks, stone paths, stadium turf) always draw beneath players on/near them
      if (a.isWalkable && b.isPlayer) {
        const overlaps =
          b.minX < a.maxX + 0.3 &&
          b.maxX > a.minX - 0.3 &&
          b.minY < a.maxY + 0.3 &&
          b.maxY > a.minY - 0.3;
        if (overlaps) {
          adj[i].push(j);
          indeg[j]++;
          continue;
        }
      } else if (b.isWalkable && a.isPlayer) {
        const overlaps =
          a.minX < b.maxX + 0.3 &&
          a.maxX > b.minX - 0.3 &&
          a.minY < b.maxY + 0.3 &&
          a.maxY > b.minY - 0.3;
        if (overlaps) {
          adj[j].push(i);
          indeg[i]++;
          continue;
        }
      }

      const aBehindB =
        (a.maxX <= b.minX + eps && a.minY < b.maxY - eps) ||
        (a.maxY <= b.minY + eps && a.minX < b.maxX - eps);
      const bBehindA =
        (b.maxX <= a.minX + eps && b.minY < a.maxY - eps) ||
        (b.maxY <= a.minY + eps && b.minX < a.maxX - eps);

      if (aBehindB && !bBehindA) {
        adj[i].push(j);
        indeg[j]++;
      } else if (bBehindA && !aBehindB) {
        adj[j].push(i);
        indeg[i]++;
      }
    }
  }

  // Kahn's topological sort breaking ties by tieDepth
  const ready: number[] = [];
  for (let i = 0; i < n; i++) {
    if (indeg[i] === 0) ready.push(i);
  }
  const result: SortNode[] = [];
  const visited = new Array<boolean>(n).fill(false);

  while (ready.length > 0) {
    ready.sort((ia, ib) => nodes[ia].tieDepth - nodes[ib].tieDepth);
    const cur = ready.shift()!;
    visited[cur] = true;
    result.push(nodes[cur]);
    for (const nxt of adj[cur]) {
      indeg[nxt]--;
      if (indeg[nxt] === 0) ready.push(nxt);
    }
  }

  if (result.length < n) {
    const rest = nodes.filter((_, i) => !visited[i]).sort((a, b) => a.tieDepth - b.tieDepth);
    result.push(...rest);
  }
  return result;
}

const practiceLots = [[9,5], [10,8], [6,5], [12,3], [3,9]] as const;

export function renderIsometricCampus(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: GameState,
  cam: CampusCamera,
  inter: CampusInteractionState,
  timeSec: number,
  reducedMotion = false
): void {
  clampCampusCamera(cam, width, height, state.gridWidth, state.gridHeight);
  ctx.imageSmoothingEnabled = false;

  const origin = gridToScreen(0, 0, cam, width, height);
  const grid = Boolean(inter.blueprintMode || inter.buildDefId || inter.relocatingUid);
  const weeks = Math.min(3.999, Math.max(0, state.dayProgress / 25));
  const scene: CampusScene = {
    timeOfDay: getCampusTimeOfDay(1 + Math.floor(weeks), state.month, weeks % 1),
    festival: getCampusFestivalMode(state.month),
    tier: getStadiumVisualTier(state.facilities, state.reputation),
    reducedMotion,
  };
  if (scene.tier === 1 && !grid) {
    scene.practiceLot = practiceLots.find(([gx, gy]) =>
      canPlaceFacility(state.facilities, state.gridWidth, state.gridHeight, 'infield_ground', gx, gy));
  }
  drawCampusGround(
    ctx,
    width,
    height,
    state.gridWidth,
    state.gridHeight,
    origin.sx,
    origin.sy,
    cam.zoom,
    state.weather,
    grid,
    scene
  );

  const comboUids = new Set<string>();
  for (const ac of state.activeCombos) {
    ac.participantUids.forEach((u) => comboUids.add(u));
  }

  const labels: LabelCollect = {
    badgePoints: [],
    pendingNameplates: [],
    pendingBubbles: [],
  };
  const nodes: SortNode[] = [];

  for (const fac of state.facilities) {
    if (inter.relocatingUid === fac.uid) continue;
    const def = FACILITY_MAP[fac.defId];
    const w = def ? def.width : 1;
    const h = def ? def.height : 1;
    nodes.push({
      minX: fac.gx,
      maxX: fac.gx + w,
      minY: fac.gy,
      maxY: fac.gy + h,
      tieDepth: fac.gx + fac.gy + (w + h) * 0.5,
      isWalkable: isFacilityWalkable(fac.defId),
      isPlayer: false,
      draw: () =>
        drawCampusFacility(
          ctx,
          fac,
          cam,
          width,
          height,
          inter.selectedFacilityUid === fac.uid,
          comboUids.has(fac.uid),
          1,
          scene,
          labels,
          state.retiredJerseys
        ),
    });
  }

  if (!inter.blueprintMode) {
    for (const p of state.roster) {
      nodes.push({
        minX: p.x,
        maxX: p.x,
        minY: p.y,
        maxY: p.y,
        tieDepth: p.x + p.y + 0.1,
        isWalkable: false,
        isPlayer: true,
        draw: () => drawCampusPlayer(ctx, p, cam, width, height, timeSec, labels),
      });
    }
  }

  const ordered = sortIsometricNodes(nodes);
  ordered.forEach((item) => item.draw());
  drawCampusLighting(ctx, width, height, scene.timeOfDay);
  if (scene.timeOfDay === 'night') {
    if (scene.practiceLot) {
      const { sx, sy } = gridToScreen(...scene.practiceLot, cam, width, height);
      lightBallpark(ctx, sx, sy, cam.zoom, 1);
    }
    for (const fac of state.facilities) {
      if (fac.uid === inter.relocatingUid) continue;
      const { sx, sy } = gridToScreen(fac.gx, fac.gy, cam, width, height);
      if (fac.defId === 'classroom') lightClassroom(ctx, sx, sy, cam.zoom);
      if (fac.defId === 'infield_ground' || fac.defId === 'pro_stadium') {
        lightBallpark(ctx, sx, sy, cam.zoom, scene.tier, fac.defId === 'pro_stadium');
      }
    }
  }
  drawSeasonalWeather(ctx, width, height, state.weather, timeSec, scene);

  const completion = inter.completion;
  if (completion && timeSec - completion.at < 2.3) {
    const center = (f: PlacedFacility) => {
      const d = FACILITY_MAP[f.defId];
      return gridToScreen(f.gx + d.width / 2, f.gy + d.height / 2, cam, width, height);
    };
    const built = state.facilities.find(f => f.uid === completion.uid);
    if (built) {
      const { sx, sy } = center(built);
      const t = (timeSec - completion.at) / 2.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      ctx.strokeStyle = '#ffdf58';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 44 * cam.zoom, 22 * cam.zoom, 0, 0, Math.PI * 2);
      for (const ac of state.activeCombos.filter(c => c.participantUids.includes(built.uid))) {
        for (const f of state.facilities.filter(f => ac.participantUids.includes(f.uid))) {
          const target = center(f);
          ctx.moveTo(sx, sy);
          ctx.lineTo(target.sx, target.sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Placement / Relocation Ghost Preview + Golden Combo Preview Links (P2)
  const ghostDefId =
    inter.buildDefId ||
    (inter.relocatingUid
      ? state.facilities.find((f) => f.uid === inter.relocatingUid)?.defId || null
      : null);

  if (ghostDefId && inter.hoverGrid) {
    const def = FACILITY_MAP[ghostDefId];
    if (def) {
      const ok = canPlaceFacility(
        state.facilities,
        state.gridWidth,
        state.gridHeight,
        ghostDefId,
        inter.hoverGrid.gx,
        inter.hoverGrid.gy,
        inter.relocatingUid || undefined
      );
      const { sx, sy } = gridToScreen(
        inter.hoverGrid.gx,
        inter.hoverGrid.gy,
        cam,
        width,
        height
      );
      drawIsoDiamond(
        ctx,
        sx,
        sy,
        def.width,
        def.height,
        cam.zoom,
        ok ? 'rgba(34, 197, 94, 0.55)' : 'rgba(239, 68, 68, 0.55)',
        ok ? '#14532d' : '#7f1d1d'
      );
      drawCampusFacility(
        ctx,
        {
          uid: 'ghost',
          defId: ghostDefId,
          gx: inter.hoverGrid.gx,
          gy: inter.hoverGrid.gy,
          level: 1,
        },
        cam,
        width,
        height,
        false,
        false,
        0.75,
        scene
      );

      // P2: Animated golden dashed combo lines!
      if (ok) {
        const links = getPreviewComboLinks(
          state.facilities,
          ghostDefId,
          inter.hoverGrid.gx,
          inter.hoverGrid.gy,
          inter.relocatingUid || undefined
        );
        if (links.length > 0) {
          const z = cam.zoom;
          ctx.save();
          const comboNames = Array.from(new Set(links.map((l) => l.comboName)));
          for (const link of links) {
            const pA = gridToScreen(link.fromX, link.fromY, cam, width, height);
            const pB = gridToScreen(link.toX, link.toY, cam, width, height);
            ctx.beginPath();
            ctx.setLineDash([7 * z, 5 * z]);
            ctx.lineDashOffset = reducedMotion ? 0 : -timeSec * 28;
            ctx.moveTo(pA.sx, pA.sy - 12 * z);
            ctx.lineTo(pB.sx, pB.sy - 12 * z);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = Math.max(2, 3 * z);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(pB.sx, pB.sy - 12 * z, 5 * z, 0, Math.PI * 2);
            ctx.fillStyle = '#fef08a';
            ctx.fill();
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          const gCenter = gridToScreen(
            inter.hoverGrid.gx + def.width * 0.5,
            inter.hoverGrid.gy + def.height * 0.5,
            cam,
            width,
            height
          );
          const pillText = `✨ 相性：${comboNames.join(' · ')}`;
          ctx.font = `bold ${Math.max(11, Math.round(12 * z))}px sans-serif`;
          const tw = ctx.measureText(pillText).width + 16;
          const px = Math.round(gCenter.sx - tw / 2);
          const py = Math.round(gCenter.sy - 52 * z);
          ctx.fillStyle = 'rgba(120, 53, 15, 0.92)';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(px, py, tw, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pillText, gCenter.sx, py + 11);
          ctx.restore();
        }
      }
    }
  }

  // Final Label Pass: Protagonist nameplates (avoid colliding with nearby Lv. badges) + Training bubbles
  ctx.save();
  for (const np of labels.pendingNameplates) {
    let ny = np.y;
    for (const bp of labels.badgePoints) {
      if (Math.abs(np.x - bp.x) < 36 && Math.abs(ny - bp.y) < 18) {
        ny = bp.y - 16;
      }
    }
    ctx.font = 'bold ' + Math.max(9, Math.round(10 * cam.zoom)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = np.isSSR ? '#ffe08f' : '#fff7e6';
    ctx.strokeStyle = '#273248';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, 3 * cam.zoom);
    ctx.strokeText(np.text, np.x, ny);
    ctx.fillText(np.text, np.x, ny);
  }

  for (const b of labels.pendingBubbles) {
    ctx.save();
    ctx.globalAlpha = b.alpha;
    ctx.font = `bold ${Math.max(9, Math.round(10 * cam.zoom))}px sans-serif`;
    const bw = ctx.measureText(b.text).width + 10;
    const bh = 16;
    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.roundRect(Math.round(b.x - bw / 2), Math.round(b.y - bh), bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, b.x, b.y - bh / 2);
    ctx.restore();
  }
  ctx.restore();

}

export function stepCampusChibiMovement(state: GameState, dtSec: number): void {
  if (state.gameSpeed === 0) return;
  const speed = 1.45 * state.gameSpeed;
  const facSig = state.facilities.map((f) => `${f.uid}@${f.gx},${f.gy}`).join('|');
  const blocked = buildBlockedGrid(state.facilities, state.gridWidth, state.gridHeight);

  for (const p of state.roster) {
    const motion = getMotionState(p.id);

    // Advance existing floating bubble
    if (motion.bubble) {
      motion.bubble.age += dtSec;
      if (motion.bubble.age >= motion.bubble.maxAge) {
        motion.bubble = null;
      }
    }

    // Re-route if campus layout changed (new building placed or moved)
    if (motion.facilitySignature !== facSig) {
      motion.facilitySignature = facSig;
      motion.waypoints = [];
      const curGx = Math.floor(p.x);
      const curGy = Math.floor(p.y);
      if (blocked.has(tileKey(curGx, curGy))) {
        const free = findNearestUnblockedTile(
          curGx,
          curGy,
          blocked,
          state.gridWidth,
          state.gridHeight
        );
        if (free) {
          p.x = free.gx + 0.5;
          p.y = free.gy + 0.5;
        }
      }
    }

    // Dwell at facility entrance & emit training bubble (P2)
    if (motion.dwellLeft > 0) {
      motion.dwellLeft -= dtSec;
      if (!motion.bubble && motion.dwellFacDefId && Math.random() < 0.08) {
        const b = makeFacilityBubble(motion.dwellFacDefId, p);
        if (b) {
          motion.bubble = { text: b.text, bg: b.bg, age: 0, maxAge: 1.5 };
        }
      }
      continue;
    }

    // Pick new destination & compute A* path around solid buildings!
    if (motion.waypoints.length === 0) {
      let goalX = 1.5;
      let goalY = 1.5;
      let chosenFacDefId: string | null = null;

      if (state.facilities.length > 0 && Math.random() < 0.78) {
        const fac =
          state.facilities[Math.floor(Math.random() * state.facilities.length)];
        const spot = getFacilityInteractionTile(
          fac,
          state.facilities,
          state.gridWidth,
          state.gridHeight,
          true
        );
        goalX = spot.tx;
        goalY = spot.ty;
        chosenFacDefId = fac.defId;
      } else {
        for (let tries = 0; tries < 8; tries++) {
          const rx = Math.floor(1 + Math.random() * (state.gridWidth - 2));
          const ry = Math.floor(1 + Math.random() * (state.gridHeight - 2));
          if (!blocked.has(tileKey(rx, ry))) {
            goalX = rx + 0.5;
            goalY = ry + 0.5;
            break;
          }
        }
      }

      const path = findCampusPath(
        p.x,
        p.y,
        goalX,
        goalY,
        state.facilities,
        state.gridWidth,
        state.gridHeight
      );
      if (path.length > 0) {
        motion.waypoints = path;
        motion.dwellFacDefId = chosenFacDefId;
        p.targetX = path[0].x;
        p.targetY = path[0].y;
      } else {
        motion.dwellLeft = 0.6;
        motion.dwellFacDefId = null;
      }
      continue;
    }

    // Move smoothly toward current waypoint
    const wp = motion.waypoints[0];
    p.targetX = wp.x;
    p.targetY = wp.y;
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= speed * dtSec + 0.05) {
      p.x = wp.x;
      p.y = wp.y;
      motion.waypoints.shift();
      if (motion.waypoints.length === 0 && motion.dwellFacDefId) {
        motion.dwellLeft = 1.5 + Math.random() * 1.3;
        const b = makeFacilityBubble(motion.dwellFacDefId, p);
        if (b) {
          motion.bubble = { text: b.text, bg: b.bg, age: 0, maxAge: 1.5 };
        }
      } else if (motion.waypoints.length > 0) {
        p.targetX = motion.waypoints[0].x;
        p.targetY = motion.waypoints[0].y;
      }
    } else {
      p.x += (dx / dist) * speed * dtSec;
      p.y += (dy / dist) * speed * dtSec;
    }
  }
}
