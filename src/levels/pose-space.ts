import { Vector3 } from "three";
import type { NavSnapshot } from "../engine/camera/DualNavController.js";
import { compileCollisionWorld, findSupport, isFeetValid } from "../engine/collision/world.js";
import { DEFAULT_CAPSULE, type CapsuleSpec, type CollisionWorld } from "../engine/collision/types.js";
import { initialOpenDoors, levelNavigation } from "./navigation.js";
import { boxContains, localToLevel, originYawRad } from "./space.js";
import type { LevelMarkers, LevelZoneMarker } from "./types.js";

/**
 * Save pose space (spec §5 rule 6).
 *
 * New saves of a level-hosted zone carry `poseSpace: "level"`. A Free-Roam pose without it
 * is legacy zone-local: it is moved into level space by the zone origin first. Either way the
 * pose must then stand on a support inside that zone's volumes on the level collision world,
 * otherwise it falls back to the zone spawn. Classic snapshots carry a node id, not a pose, and
 * pass through (node ids are unchanged by adoption).
 */

export type PoseSpace = "level";

export interface LevelNavSnapshot extends NavSnapshot {
  readonly poseSpace?: PoseSpace;
}

export function tagLevelPose(snapshot: NavSnapshot): LevelNavSnapshot {
  return { ...snapshot, poseSpace: "level" };
}

export interface PoseMigration {
  readonly snapshot: LevelNavSnapshot;
  /** What happened, for diagnostics and tests. */
  readonly outcome: "unchanged" | "transformed" | "spawn_fallback";
}

function zoneMarker<Z extends string>(markers: LevelMarkers<Z>, zoneId: string): LevelZoneMarker<Z> | undefined {
  return markers.zones.find((zone) => zone.zoneId === zoneId);
}

/** Feet stand on a valid support of `world` and inside one of the zone's volumes. */
export function isPoseInZone(
  world: CollisionWorld,
  zone: LevelZoneMarker,
  feet: readonly [number, number, number],
  spec: CapsuleSpec = world.spec,
): boolean {
  const v = new Vector3(...feet);
  if (!isFeetValid(world, v, spec)) return false;
  const support = findSupport(world, v.x, v.y, v.z, spec);
  if (!support) return false;
  return zone.volumes.some((volume) => boxContains(volume, [v.x, support.y, v.z], 1e-3));
}

/**
 * Bring a restored snapshot of a hosted zone into validated level space. `world` defaults to
 * the level world compiled with the doors in their initial state.
 */
export function migrateLevelPose<Z extends string>(
  markers: LevelMarkers<Z>,
  snapshot: LevelNavSnapshot,
  world?: CollisionWorld,
  spec: CapsuleSpec = DEFAULT_CAPSULE,
): PoseMigration {
  const zone = zoneMarker(markers, snapshot.zoneId);
  if (!zone) return { snapshot, outcome: "unchanged" };
  if (snapshot.mode !== "free" || !snapshot.feet) {
    return { snapshot: { ...snapshot, poseSpace: "level" }, outcome: "unchanged" };
  }
  let feet = snapshot.feet;
  let yaw = snapshot.yaw;
  let outcome: PoseMigration["outcome"] = "unchanged";
  if (snapshot.poseSpace !== "level") {
    feet = localToLevel(zone.origin, feet);
    yaw += originYawRad(zone.origin);
    outcome = "transformed";
  }
  let compiled = world;
  if (!compiled) {
    const nav = levelNavigation(markers, zone.spawn.position, initialOpenDoors(markers));
    const result = compileCollisionWorld(nav.bounds, nav.geometry, spec);
    if (!result.ok) return { snapshot, outcome: "unchanged" };
    compiled = result.value;
  }
  if (!isPoseInZone(compiled, zone, feet, spec)) {
    const spawn = zone.spawn.position;
    return {
      snapshot: {
        ...snapshot,
        feet: [spawn[0], spawn[1] + spec.skin, spawn[2]],
        yaw: zone.spawn.yawRad,
        pitch: 0,
        poseSpace: "level",
      },
      outcome: "spawn_fallback",
    };
  }
  return { snapshot: { ...snapshot, feet: [feet[0], feet[1], feet[2]], yaw, poseSpace: "level" }, outcome };
}
