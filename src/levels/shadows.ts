import { Vector3 } from "three";
import type { GraphicsTierId } from "../contracts/graphics.js";
import { CANONICAL_ZONES, type ZoneId } from "../contracts/zones.js";
import { resolveAtmosphere } from "./atmosphere.js";
import type { LevelAtmosphere, LevelMarkers, TierId } from "./types.js";

/**
 * Tier-aware shadow policy and texel-snapped outdoor directional shadow math (docs/06 §2–3).
 *
 * Mobile stays shadowless, Laptop keeps its exact 1024 px default look (`radius: 1`,
 * `bias: -0.0004`, `normalBias: 0.02`, no directional key shadow), and Desktop High / Ultra
 * (`tier === "ultra"`) upgrade to crisp 2048 px soft-penumbra shadows (`PCFShadowMap` Vogel-disk
 * filter with `radius: 2.5`) plus a tight ±18 m camera-snapped outdoor key shadow in exterior
 * zones that have no active shadow-casting spotlight.
 */

export interface TierSpotShadowConfig {
  readonly mapSizePx: number;
  readonly radius: number;
  readonly bias: number;
  readonly normalBias: number;
}

export const SPOT_SHADOW_CONFIG_BY_TIER: Readonly<Record<GraphicsTierId, TierSpotShadowConfig>> = {
  mobile: { mapSizePx: 0, radius: 1, bias: -0.0004, normalBias: 0.02 },
  laptop: { mapSizePx: 1024, radius: 1, bias: -0.0004, normalBias: 0.02 },
  ultra: { mapSizePx: 2048, radius: 2.5, bias: -0.00025, normalBias: 0.025 },
};

export function spotShadowConfigForTier(tier: GraphicsTierId): TierSpotShadowConfig {
  return SPOT_SHADOW_CONFIG_BY_TIER[tier];
}

export const OUTDOOR_KEY_SHADOW_CONFIG = {
  halfExtentMeters: 18,
  nearMeters: 0.5,
  farMeters: 90,
  lightDistanceMeters: 40,
  mapSizePx: 2048,
  radius: 2.5,
  bias: -0.0004,
  normalBias: 0.05,
} as const;

export const KEY_LIGHT_ACTIVE_EPSILON = 0.002;

/**
 * True when `level_key_light` (`DirectionalLight`) should claim 1 shadow slot on High/Ultra:
 *   - only on `tier === "ultra"` (High and Ultra presets; never Mobile or Laptop);
 *   - only in a canonical outdoor zone (`CANONICAL_ZONES[zoneId].isOutdoor === true`);
 *   - only when the resolved atmosphere has a live key light (if `atmosphere` is supplied);
 *   - only when the zone has zero active shadow-casting marker spotlights (avoids double shadows).
 */
export function isOutdoorKeyShadowEligible<Z extends string>(
  markers: LevelMarkers<Z>,
  zoneId: Z | null | undefined,
  tier: TierId,
  atmosphere?: LevelAtmosphere,
  isNight = false,
): boolean {
  if (tier !== "ultra" || zoneId == null) return false;
  const canonical = CANONICAL_ZONES[zoneId as ZoneId];
  if (!canonical?.isOutdoor) return false;
  if (atmosphere) {
    const resolved = resolveAtmosphere(atmosphere, zoneId, isNight);
    if (resolved.key.intensity <= KEY_LIGHT_ACTIVE_EPSILON) return false;
  }
  // On `tier === "ultra"`, every marker light (`mobile`/`laptop`/`ultra`) is active.
  const hasShadowSpot = markers.lights.some(
    (light) => light.kind === "spot" && light.castShadow && light.zoneIds.includes(zoneId),
  );
  return !hasShadowSpot;
}

const WORLD_UP_Y = new Vector3(0, 1, 0);
const WORLD_UP_Z = new Vector3(0, 0, 1);
const scratchDir = new Vector3();
const scratchZ = new Vector3();
const scratchX = new Vector3();
const scratchY = new Vector3();

/**
 * Computes a texel-snapped target and light position for an orthographic directional shadow
 * centered around `focus` (typically the player camera). Snapping the light-plane coordinates
 * to integer multiples of `(2 * halfExtent) / mapSizePx` prevents sub-texel shadow edge shimmer
 * during Free-Roam movement.
 */
export function computeSnappedDirectionalShadowPose(
  focus: { readonly x: number; readonly y: number; readonly z: number },
  keyDirection: { readonly x: number; readonly y: number; readonly z: number },
  options: {
    readonly halfExtentMeters?: number;
    readonly mapSizePx?: number;
    readonly lightDistanceMeters?: number;
  },
  outTarget: Vector3,
  outPosition: Vector3,
): void {
  const halfExtent = options.halfExtentMeters ?? OUTDOOR_KEY_SHADOW_CONFIG.halfExtentMeters;
  const mapSizePx = Math.max(1, options.mapSizePx ?? OUTDOOR_KEY_SHADOW_CONFIG.mapSizePx);
  const lightDistance = options.lightDistanceMeters ?? OUTDOOR_KEY_SHADOW_CONFIG.lightDistanceMeters;

  scratchDir.set(keyDirection.x, keyDirection.y, keyDirection.z);
  if (scratchDir.lengthSq() < 1e-8) {
    scratchDir.set(-0.5, -0.76, -0.42).normalize();
  } else {
    scratchDir.normalize();
  }

  // Match Three.js `Matrix4.lookAt(eye, target, up)` basis: z points from target toward eye (-dir).
  scratchZ.copy(scratchDir).negate();
  const upRef = Math.abs(scratchZ.y) > 0.99 ? WORLD_UP_Z : WORLD_UP_Y;
  scratchX.crossVectors(upRef, scratchZ).normalize();
  scratchY.crossVectors(scratchZ, scratchX);

  const texelWorldSize = (2 * halfExtent) / mapSizePx;
  const fx = focus.x * scratchX.x + focus.y * scratchX.y + focus.z * scratchX.z;
  const fy = focus.x * scratchY.x + focus.y * scratchY.y + focus.z * scratchY.z;
  const fz = focus.x * scratchZ.x + focus.y * scratchZ.y + focus.z * scratchZ.z;

  const snappedX = Math.round(fx / texelWorldSize) * texelWorldSize;
  const snappedY = Math.round(fy / texelWorldSize) * texelWorldSize;

  outTarget
    .set(0, 0, 0)
    .addScaledVector(scratchX, snappedX)
    .addScaledVector(scratchY, snappedY)
    .addScaledVector(scratchZ, fz);
  outPosition.copy(outTarget).addScaledVector(scratchDir, -lightDistance);
}
