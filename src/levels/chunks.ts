import {
  DOOR_PEEK_METERS_BY_QUALITY,
  type GraphicsQualityId,
  type ZoneGraphicsBudget,
} from "../contracts/graphics.js";
import { STANDEE_CAPS } from "../art/standees-manifest.js";
import type { ZoneGpuDescriptor } from "../scenes/gpu-descriptor.js";
import { CATCH_ALL_CHUNK_ID } from "./schema.js";
import { isOutdoorKeyShadowEligible } from "./shadows.js";
import { boxContains } from "./space.js";
import type { EyeBand, LevelAtmosphere, LevelLight, LevelMarkers, LevelVisibilityConfig, TierId, Vec3 } from "./types.js";

/**
 * Chunk visibility (spec §5 rule 6a), tier-only nodes, light selection and the per-zone GPU
 * descriptor derived from marker stats. Pure: shared by LevelScene, the level driver,
 * verify:levels and tests.
 *
 * Beyond `visibleFromZones` a level may tune visibility (`LevelVisibilityConfig`):
 *  - eye-height bands per chunk and per zone's props across all tiers (Mobile/Laptop/High/Ultra);
 *  - door peeks: chunks seen from the far side of an open door near the player are drawn as
 *    long as the zone's tier budget (triangles and draw calls) still holds.
 */

export const TIER_ORDER: readonly TierId[] = ["mobile", "laptop", "ultra"];
export const EYE_HEIGHT = 1.62;
export const DEFAULT_DOOR_PEEK_METERS = 10;

/** Live caps the existing light pool enforces (docs/06 §3). */
export const LEVEL_TIER_LIGHT_CAPS: Readonly<Record<TierId, { readonly point: number; readonly shadow: number }>> = {
  mobile: { point: 2, shadow: 0 },
  laptop: { point: 4, shadow: 1 },
  ultra: { point: 6, shadow: 2 },
};

export function tierAtLeast(tier: TierId, minimum: TierId): boolean {
  return TIER_ORDER.indexOf(tier) >= TIER_ORDER.indexOf(minimum);
}

export function bandAllows(band: EyeBand | undefined, eyeY: number | undefined): boolean {
  if (!band || eyeY === undefined) return true;
  return (band.minEyeY === undefined || eyeY >= band.minEyeY) && (band.maxEyeY === undefined || eyeY <= band.maxEyeY);
}

/** Ids of the chunks rendered for a player in `zoneId` at `tier` (no door peeks). */
export function visibleChunkIds<Z extends string>(
  markers: LevelMarkers<Z>,
  zoneId: Z | null | undefined,
  _tier: TierId,
  eyeY?: number,
  config: LevelVisibilityConfig = {},
): ReadonlySet<string> {
  const out = new Set<string>();
  for (const chunk of markers.chunks) {
    if (zoneId == null || chunk.chunkId === CATCH_ALL_CHUNK_ID) {
      out.add(chunk.chunkId);
      continue;
    }
    if (!chunk.visibleFromZones.includes(zoneId)) continue;
    if (bandAllows(config.chunkEyeBands?.[chunk.chunkId], eyeY)) out.add(chunk.chunkId);
  }
  return out;
}

/** Node name -> chunk id for every chunked node. */
export function chunkOfNode(markers: LevelMarkers): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const chunk of markers.chunks) for (const node of chunk.nodes) map.set(node, chunk.chunkId);
  return map;
}

/** Tier gating from `tierNodes`: laptop-only nodes hide on Mobile, ultra-only below Ultra. */
export function nodeAllowedOnTier(markers: LevelMarkers, nodeName: string, tier: TierId): boolean {
  if (markers.tierNodes.ultraOnly.includes(nodeName)) return tier === "ultra";
  if (markers.tierNodes.laptopOnly.includes(nodeName)) return tier !== "mobile";
  return true;
}

/**
 * Should a named glb node render? Unchunked nodes (doors, highlight nodes, anything a pre-1.1
 * fixture did not chunk) always render subject to tier gating.
 */
export function isNodeVisible<Z extends string>(
  markers: LevelMarkers<Z>,
  nodeName: string,
  zoneId: Z | null | undefined,
  tier: TierId,
  chunkIndex: ReadonlyMap<string, string> = chunkOfNode(markers),
  visible: ReadonlySet<string> = visibleChunkIds(markers, zoneId, tier),
): boolean {
  if (!nodeAllowedOnTier(markers, nodeName, tier)) return false;
  const chunk = chunkIndex.get(nodeName);
  return chunk === undefined || visible.has(chunk);
}

/**
 * Lamps of `zoneId` that paint a ground pool. Tier-independent on purpose: the pool is the cheap
 * stand-in for a lamp the tier cannot afford to light (a Laptop-only lamp still pools on Mobile).
 */
export function pooledLamps<Z extends string>(markers: LevelMarkers<Z>, zoneId: Z | null | undefined): readonly LevelLight<Z>[] {
  return markers.lights.filter(
    (light) => light.kind === "point" && light.pool !== undefined && (zoneId == null || light.zoneIds.includes(zoneId)),
  );
}

/** Lights eligible in `zoneId` at `tier` (before the pool's nearest-N clamp). */
export function activeLights<Z extends string>(
  markers: LevelMarkers<Z>,
  zoneId: Z | null | undefined,
  tier: TierId,
): readonly LevelLight<Z>[] {
  return markers.lights.filter(
    (light) => tierAtLeast(tier, light.minTier) && (zoneId == null || light.zoneIds.includes(zoneId)),
  );
}

function sumStats(markers: LevelMarkers, chunkIds: Iterable<string>, tier: TierId): { triangles: number; meshes: number } {
  const wanted = new Set(chunkIds);
  let triangles = 0;
  let meshes = 0;
  let chunkedTriangles = 0;
  let chunkedMeshes = 0;
  for (const chunk of markers.chunks) {
    const stats = chunk.stats[tier];
    chunkedTriangles += stats.triangles;
    chunkedMeshes += stats.meshes;
    if (wanted.has(chunk.chunkId)) {
      triangles += stats.triangles;
      meshes += stats.meshes;
    }
  }
  // Anything outside chunks (pre-1.1 doors and highlight nodes) is always drawn.
  triangles += Math.max(0, markers.stats[tier].triangles - chunkedTriangles);
  meshes += Math.max(0, markers.stats[tier].meshes - chunkedMeshes);
  return { triangles, meshes };
}

/** Triangles / meshes of the chunks visible from a zone (at an eye height), plus unchunked. */
export function zoneVisibleStats<Z extends string>(
  markers: LevelMarkers<Z>,
  zoneId: Z,
  tier: TierId,
  eyeY?: number,
  config: LevelVisibilityConfig = {},
): { triangles: number; meshes: number } {
  return sumStats(markers, visibleChunkIds(markers, zoneId, tier, eyeY, config), tier);
}

/** Eye heights a zone can be viewed from: standing on each of its supports. */
export function zoneEyeHeights<Z extends string>(markers: LevelMarkers<Z>, zoneId: Z): readonly number[] {
  const zone = markers.zones.find((entry) => entry.zoneId === zoneId);
  if (!zone) return [];
  const heights = new Set<number>();
  for (const support of markers.nav.supports) {
    const centre: Vec3 = [(support.minXZ[0] + support.maxXZ[0]) / 2, support.y, (support.minXZ[1] + support.maxXZ[1]) / 2];
    if (zone.volumes.some((volume) => boxContains(volume, centre, 1e-3))) heights.add(Math.round((support.y + EYE_HEIGHT) * 100) / 100);
  }
  return [...heights].sort((a, b) => a - b);
}

/** Triangles (incl. instances) and draw calls of a tier descriptor. */
export function descriptorCost(usage: ZoneGpuDescriptor[TierId] | undefined): { triangles: number; draws: number } {
  if (!usage) return { triangles: 0, draws: 0 };
  let triangles = usage.nonInstancedTriangles;
  let draws = usage.nonInstancedDrawCalls;
  for (const mesh of usage.instancedMeshes) {
    triangles += mesh.instanceCount * mesh.trianglesPerInstance;
    draws += mesh.drawCalls;
  }
  return { triangles, draws };
}

export interface LevelVisibilityInput<Z extends string> {
  readonly markers: LevelMarkers<Z>;
  readonly config: LevelVisibilityConfig;
  readonly zoneId: Z;
  readonly tier: TierId;
  readonly quality?: GraphicsQualityId;
  readonly eye: Vec3;
  /** Door id -> open amount (0..1). */
  readonly doorOpen: Readonly<Record<string, number>>;
  /** Tier budget of the current zone (undefined = unlimited). */
  readonly budget?: ZoneGraphicsBudget["tiers"][TierId];
  readonly propsGpuFor?: (zoneId: Z) => ZoneGpuDescriptor | undefined;
}

export interface LevelVisibility<Z extends string> {
  readonly chunks: ReadonlySet<string>;
  /** Zones whose reactive Props are mounted. */
  readonly propsZones: ReadonlySet<Z>;
  /** Doors peeked through. */
  readonly peekDoors: readonly string[];
}

/**
 * Live visibility for the player: band-filtered chunks of the current zone, plus chunks seen
 * through open doors nearby while the budget allows, and which zones' Props are mounted
 * (Laptop/Ultra: every zone of the level; Mobile: the current zone and zones behind an open
 * door), each subject to its props eye band.
 */
export function computeLevelVisibility<Z extends string>(input: LevelVisibilityInput<Z>): LevelVisibility<Z> {
  const { markers, config, zoneId, tier, eye, doorOpen } = input;
  const eyeY = eye[1];
  const chunks = new Set(visibleChunkIds(markers, zoneId, tier, eyeY, config));
  const propsZones = new Set<Z>();
  const propsAllowed = (zone: Z) => bandAllows(config.propsEyeBands?.[zone], eyeY);
  const linked = new Set<Z>();
  for (const door of markers.doors) {
    if ((doorOpen[door.doorId] ?? 0) <= 0) continue;
    if (door.fromZoneId === zoneId) linked.add(door.toZoneId);
    else if (door.toZoneId === zoneId) linked.add(door.fromZoneId);
  }
  for (const zone of markers.zones) {
    if (!propsAllowed(zone.zoneId)) continue;
    if (tier !== "mobile" || zone.zoneId === zoneId || linked.has(zone.zoneId)) propsZones.add(zone.zoneId);
  }
  const peekDoors: string[] = [];
  const resolvedQuality: GraphicsQualityId = input.quality ?? tier;
  const baseReach = config.doorPeekMeters ?? DEFAULT_DOOR_PEEK_METERS;
  const reach =
    resolvedQuality === "high" || resolvedQuality === "ultra"
      ? Math.max(baseReach, DOOR_PEEK_METERS_BY_QUALITY[resolvedQuality])
      : baseReach;
  const candidates = markers.doors
    .filter((door) => (doorOpen[door.doorId] ?? 0) > 0 && door.fromZoneId !== door.toZoneId
      && (door.fromZoneId === zoneId || door.toZoneId === zoneId))
    .map((door) => {
      const solid = markers.nav.solids.find((entry) => entry.id === door.solidId);
      const centre: Vec3 = solid
        ? [(solid.min[0] + solid.max[0]) / 2, solid.min[1] + EYE_HEIGHT, (solid.min[2] + solid.max[2]) / 2]
        : eye;
      return { door, distance: Math.hypot(centre[0] - eye[0], centre[1] - eye[1], centre[2] - eye[2]) };
    })
    .filter((entry) => entry.distance <= reach)
    .sort((a, b) => a.distance - b.distance);
  const standees = { triangles: STANDEE_CAPS[tier] * 4, draws: STANDEE_CAPS[tier] + 1 };
  const cost = (chunkSet: ReadonlySet<string>) => {
    const level = sumStats(markers, chunkSet, tier);
    let triangles = level.triangles + standees.triangles;
    let draws = level.meshes + standees.draws;
    for (const zone of propsZones) {
      const props = descriptorCost(input.propsGpuFor?.(zone)?.[tier]);
      triangles += props.triangles;
      draws += props.draws;
    }
    return { triangles, draws };
  };
  for (const { door } of candidates) {
    const far = door.fromZoneId === zoneId ? door.toZoneId : door.fromZoneId;
    const extra = [...visibleChunkIds(markers, far, tier, eyeY, config)].filter((id) => !chunks.has(id));
    if (extra.length === 0) {
      peekDoors.push(door.doorId);
      continue;
    }
    const trial = new Set([...chunks, ...extra]);
    const next = cost(trial);
    if (input.budget && (next.triangles > input.budget.maxVisibleTriangles || next.draws > input.budget.maxDrawCalls)) continue;
    for (const id of extra) chunks.add(id);
    peekDoors.push(door.doorId);
  }
  return { chunks, propsZones, peekDoors };
}

/** Laptop triangles of the chunks that cast shadows for a zone (shadow-pass estimate). */
function shadowCastingTriangles<Z extends string>(
  markers: LevelMarkers<Z>,
  zoneId: Z,
  tier: TierId,
  config: LevelVisibilityConfig,
  fallback: number,
): number {
  const casting = config.shadowCastingChunks?.[zoneId];
  if (!casting) return fallback;
  return markers.chunks.filter((chunk) => casting.includes(chunk.chunkId)).reduce((sum, chunk) => sum + chunk.stats[tier].triangles, 0);
}

export interface LevelGpuOptions {
  readonly config?: LevelVisibilityConfig;
  readonly atmosphere?: LevelAtmosphere;
  /** The zone's canonical budget: caps the declared light pool to what the governor allows. */
  readonly budget?: ZoneGraphicsBudget;
}

/**
 * Per-zone GPU descriptor (spec §5 `gpu`), worst case over the zone's eye heights: visible
 * chunk stats, the zone's own `propsGpu` where its band allows, and the zone's marker lights
 * as the tier's light pool. Door peeks are budget-gated at runtime and are not counted.
 */
export function levelZoneGpu<Z extends string>(
  markers: LevelMarkers<Z>,
  zoneId: Z,
  propsGpu?: ZoneGpuDescriptor,
  options: LevelGpuOptions = {},
): ZoneGpuDescriptor {
  const config = options.config ?? {};
  const heights = zoneEyeHeights(markers, zoneId);
  const eyes: readonly (number | undefined)[] = heights.length > 0 ? heights : [undefined];
  const tiers = {} as Record<TierId, ZoneGpuDescriptor[TierId]>;
  for (const tier of TIER_ORDER) {
    let worst = { triangles: 0, meshes: 0, props: false, cost: -1 };
    for (const eyeY of eyes) {
      const stats = zoneVisibleStats(markers, zoneId, tier, eyeY, config);
      const props = bandAllows(config.propsEyeBands?.[zoneId], eyeY);
      const propCost = props ? descriptorCost(propsGpu?.[tier]) : { triangles: 0, draws: 0 };
      // Draw calls are the tighter budget on every tier; triangles break ties.
      const score = (stats.meshes + propCost.draws) * 1e7 + stats.triangles + propCost.triangles;
      if (score > worst.cost) worst = { ...stats, props, cost: score };
    }
    const props = worst.props ? propsGpu?.[tier] : undefined;
    const limit = options.budget?.tiers[tier];
    const caps = LEVEL_TIER_LIGHT_CAPS[tier];
    const pointCap = Math.min(caps.point, limit?.maxActivePointLights ?? caps.point);
    const shadowCap = Math.min(caps.shadow, limit?.activeShadowSpotOrDirLights ?? caps.shadow);
    const lights = activeLights(markers, zoneId, tier);
    const pointLights = [
      ...lights
        .filter((light) => light.kind === "point")
        .map((light) => ({
          lightId: light.id,
          type: "PointLight" as const,
          castShadow: false as const,
          maxDistanceMeters: Math.min(6, light.distance),
          decay: 2 as const,
          usesEmissiveHaloSprite: true,
        })),
      ...(props?.pointLights ?? []),
    ].slice(0, pointCap);
    const outdoorKeyShadow = isOutdoorKeyShadowEligible(markers, zoneId, tier, options.atmosphere) ? 1 : 0;
    const shadowCasters = Math.min(
      shadowCap,
      lights.filter((light) => light.kind === "spot" && light.castShadow).length
        + outdoorKeyShadow
        + (props?.shadowCasterCount ?? 0),
    );
    const triangles = worst.triangles + (props?.nonInstancedTriangles ?? 0);
    tiers[tier] = {
      pointLights,
      nonInstancedTriangles: triangles,
      nonInstancedDrawCalls: worst.meshes + (props?.nonInstancedDrawCalls ?? 0),
      instancedMeshes: [
        ...(props?.instancedMeshes ?? []),
        // Lamp ground pools: one instanced draw for every pooled lamp of the zone (Phase 4c).
        ...(pooledLamps(markers, zoneId).length > 0
          ? [{ meshId: "level_lamp_pools", instanceCount: pooledLamps(markers, zoneId).length, trianglesPerInstance: 2, drawCalls: 1 }]
          : []),
      ],
      shadowCasterCount: shadowCasters,
      shadowPassTrianglesPerLight: shadowCasters > 0
        ? Math.max(shadowCastingTriangles(markers, zoneId, tier, config, triangles), props?.shadowPassTrianglesPerLight ?? 0)
        : 0,
    };
  }
  return tiers;
}
