import type { WalkBoundsDefinition } from "../../scenes/types.js";
import { AUTHORED_NAVIGATION, UNWALKABLE_STAIRS } from "./authored-navigation.js";
import { fail, ok, type NavigationGeometry, type Result, type SupportPatch } from "./types.js";

/**
 * CPU-only navigation sidecar (spec §1).
 *
 * The authored `floors` boxes are walkable-region *envelopes*, not floor slabs:
 * their upper Y ranges from 0.2 m to 3.5 m while every spawn has Y = 0. This
 * adapter therefore never stands on `floor.max.y` and never infers a floor from
 * `cameraY - eyeHeight`. It emits one explicitly flat support patch per floor
 * envelope at the zone's spawn Y — the only height the authored data vouches
 * for — and only when that envelope actually contains the spawn height.
 *
 * Anything with real height comes from `authored-navigation.ts`: stair treads and
 * raised platforms written down from the meshes that draw them, merged in here by
 * zone id. `compileCollisionWorld` still validates every authored patch and link.
 *
 * What the DERIVED part does not claim:
 *  - It emits no stair treads, risers or ramps on its own, so an elevated camera
 *    shot with no authored treads (e.g. `staircase_mid_landing`) stays camera-only
 *    and is reported in `diagnostics`.
 *  - It emits no step links: all derived patches are coplanar, so they already
 *    form a single support layer.
 */
export function deriveNavigationGeometry(
  bounds: WalkBoundsDefinition,
  zoneId = "zone",
): Result<NavigationGeometry> {
  const spawnY = bounds.spawn[1];
  if (!bounds.spawn.every((v) => Number.isFinite(v))) {
    return fail(`${zoneId}: walkBounds.spawn is not finite.`);
  }

  const supports: SupportPatch[] = [];
  const diagnostics: string[] = [];
  const tolerance = 1e-6;

  const authored = AUTHORED_NAVIGATION[zoneId];
  const replaced = new Set(authored?.replacesDerivedFloors ?? []);

  bounds.floors.forEach((floor, floorIndex) => {
    // This envelope's surface is authored tread by tread; no flat patch is derived for it.
    if (replaced.has(floorIndex)) return;
    const finite = [...floor.min, ...floor.max].every((v) => Number.isFinite(v));
    if (!finite || floor.max[0] - floor.min[0] <= tolerance || floor.max[2] - floor.min[2] <= tolerance
      || floor.max[1] < floor.min[1]) {
      diagnostics.push(`${zoneId}: floors[${floorIndex}] is degenerate or non-finite; no support derived.`);
      return;
    }
    if (spawnY < floor.min[1] - tolerance || spawnY > floor.max[1] + tolerance) {
      diagnostics.push(
        `${zoneId}: floors[${floorIndex}] envelope Y [${floor.min[1]}, ${floor.max[1]}] does not contain `
        + `the reviewed spawn height ${spawnY}; it needs explicit tread/support geometry and is not walkable.`,
      );
      return;
    }
    // Deeper than two maximum steps below the reviewed height: a descending stair/ramp, not slab thickness.
    if (floor.min[1] < spawnY - 0.6 - tolerance) {
      diagnostics.push(
        `${zoneId}: floors[${floorIndex}] envelope descends to Y ${floor.min[1]} (stair/ramp region). Only a flat `
        + `patch at Y ${spawnY} is enabled; individual treads are not authored, so the descent is not physically walkable.`,
      );
    }
    supports.push({
      id: `floor${floorIndex}`,
      floorIndex,
      y: spawnY,
      minXZ: [floor.min[0], floor.min[2]],
      maxXZ: [floor.max[0], floor.max[2]],
    });
  });

  if (supports.length === 0) {
    return fail(
      `${zoneId}: no floor envelope yields a reviewed flat support at spawn height ${spawnY}. ${diagnostics.join(" ")}`.trim(),
    );
  }

  const unwalkable = UNWALKABLE_STAIRS[zoneId];
  if (unwalkable) diagnostics.push(`${zoneId}: stairs are camera-only. ${unwalkable}`);

  if (!authored) return ok({ supports, stepLinks: [], extraSolids: [], diagnostics });
  return ok({
    supports: [...supports, ...authored.supports],
    stepLinks: authored.stepLinks,
    extraSolids: authored.extraSolids ?? [],
    diagnostics,
  });
}
