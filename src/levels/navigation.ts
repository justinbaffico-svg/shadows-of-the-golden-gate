import type { NavigationGeometry, SupportPatch, WalkBox } from "../engine/collision/types.js";
import type { WalkBoundsDefinition } from "../scenes/types.js";
import type { LevelMarkers, Vec3 } from "./types.js";

/**
 * Level markers -> the existing capsule engine's inputs (spec P3, §5).
 *
 * Every marker support becomes one explicit `SupportPatch`, validated by a thin floor envelope
 * of its own (`floors[i]`, exactly at the support height) so `compileCollisionWorld`'s envelope
 * rule holds without the legacy derived-floor path. Supports are ordered by height so a
 * floor lookup by XZ (standees, cinematics) finds the lowest walking surface first.
 * Solids become `walkBounds.obstacles`; the closed-state solid of every door that is not
 * open is included, an open door's solid is left out.
 */

export interface LevelNavigation {
  readonly bounds: WalkBoundsDefinition;
  readonly geometry: NavigationGeometry;
}

function sortedSupports(markers: LevelMarkers) {
  return [...markers.nav.supports].sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
}

/** Ids of door solids that are present (shut) given the set of open door ids. */
export function closedDoorSolidIds(markers: LevelMarkers, openDoorIds: ReadonlySet<string>): ReadonlySet<string> {
  return new Set(markers.doors.filter((door) => !openDoorIds.has(door.doorId)).map((door) => door.solidId));
}

/** Door ids open at level load (`startsOpen`). */
export function initialOpenDoors(markers: LevelMarkers): ReadonlySet<string> {
  return new Set(markers.doors.filter((door) => door.startsOpen === true).map((door) => door.doorId));
}

export function levelNavigation(
  markers: LevelMarkers,
  spawn: Vec3,
  openDoorIds: ReadonlySet<string> = initialOpenDoors(markers),
  omitSolids?: readonly string[],
): LevelNavigation {
  const supports = sortedSupports(markers);
  const floors: WalkBox[] = supports.map((support) => ({
    min: [support.minXZ[0], support.y, support.minXZ[1]],
    max: [support.maxXZ[0], support.y, support.maxXZ[1]],
  }));
  const patches: SupportPatch[] = supports.map((support, floorIndex) => ({
    id: support.id,
    floorIndex,
    y: support.y,
    minXZ: [support.minXZ[0], support.minXZ[1]],
    maxXZ: [support.maxXZ[0], support.maxXZ[1]],
  }));
  const doorSolids = new Set(markers.doors.map((door) => door.solidId));
  const shut = closedDoorSolidIds(markers, openDoorIds);
  const obstacles: WalkBox[] = markers.nav.solids
    .filter((solid) => !doorSolids.has(solid.id) || shut.has(solid.id))
    .filter((solid) => !omitSolids?.includes(solid.id))
    .map((solid) => ({ min: [...solid.min], max: [...solid.max] }) as WalkBox);
  return {
    bounds: { spawn: [spawn[0], spawn[1], spawn[2]], floors, obstacles },
    geometry: {
      supports: patches,
      stepLinks: markers.nav.stepLinks.map(([a, b]) => [a, b] as const),
      extraSolids: [],
      diagnostics: [],
    },
  };
}
