import type { Vector3 } from "three";
import type { CollisionWorld, CompiledSolid } from "./types.js";

export interface LineOfSightOptions {
  /** Stop this close to the aim point to allow small overlaps with its surface (default 0.2 m). */
  readonly targetMargin?: number;
  /** Legacy anchor inside a coarse prop box. Only the nearest faces can expose its aim. */
  readonly allowEmbeddedTarget?: boolean;
}

const DEFAULT_TARGET_MARGIN = 0.2;
const EPSILON = 1e-9;

/** Entry and exit parameters of an axis slab along the eye-to-target segment. */
function slab(origin: number, delta: number, min: number, max: number): readonly [number, number] | undefined {
  if (Math.abs(delta) < EPSILON) {
    return origin > min && origin < max ? [-Infinity, Infinity] : undefined;
  }
  const a = (min - origin) / delta;
  const b = (max - origin) / delta;
  return a < b ? [a, b] : [b, a];
}

function solidBlocks(
  box: CompiledSolid, eye: Vector3, target: Vector3, dx: number, dy: number, dz: number, end: number,
  embeddedFaceMargin: number | undefined,
): boolean {
  // Classic has authored cameras inside coarse prop colliders. Only geometry ahead of
  // the eye can obstruct the view from inside such a collider.
  if (eye.x > box.minX && eye.x < box.maxX
    && eye.y > box.minY && eye.y < box.maxY && eye.z > box.minZ && eye.z < box.maxZ) return false;

  const x = slab(eye.x, dx, box.minX, box.maxX);
  if (!x || x[1] <= 0 || x[0] >= end) return false;
  const y = slab(eye.y, dy, box.minY, box.maxY);
  if (!y || Math.max(0, x[0], y[0]) >= Math.min(end, x[1], y[1]) - EPSILON) return false;
  const z = slab(eye.z, dz, box.minZ, box.maxZ);
  if (!z) return false;
  const entry = Math.max(0, x[0], y[0], z[0]);
  if (entry >= Math.min(end, x[1], y[1], z[1]) - EPSILON) return false;

  if (embeddedFaceMargin !== undefined) {
    const left = target.x - box.minX;
    const right = box.maxX - target.x;
    const bottom = target.y - box.minY;
    const top = box.maxY - target.y;
    const north = target.z - box.minZ;
    const south = box.maxZ - target.z;
    const nearestFace = Math.min(left, right, bottom, top, north, south);
    if (nearestFace >= 0) {
      const entryFace = entry === x[0] ? (dx > 0 ? left : right)
        : entry === y[0] ? (dy > 0 ? bottom : top)
          : dz > 0 ? north : south;
      if (entryFace <= nearestFace + embeddedFaceMargin) return false;
    }
  }
  return true;
}

/** Visit each obstruction until the visitor returns true. Support patches cover floor surfaces. */
function traceSightLine(
  world: CollisionWorld, eye: Vector3, target: Vector3, options: LineOfSightOptions,
  visit: (id: string) => boolean,
): boolean {
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dz = target.z - eye.z;
  const length = Math.hypot(dx, dy, dz);
  const margin = options.targetMargin ?? DEFAULT_TARGET_MARGIN;
  const end = 1 - margin / length;
  if (!(end > 0)) return false;

  for (const solid of world.solids) {
    if (solidBlocks(solid, eye, target, dx, dy, dz, end, options.allowEmbeddedTarget ? margin : undefined)
      && visit(solid.id)) return true;
  }
  if (Math.abs(dy) < EPSILON) return false;
  for (const patch of world.patches) {
    const t = (patch.y - eye.y) / dy;
    if (t <= EPSILON || t >= end) continue;
    const x = eye.x + t * dx;
    const z = eye.z + t * dz;
    if (x >= patch.minX && x <= patch.maxX && z >= patch.minZ && z <= patch.maxZ && visit(patch.id)) {
      return true;
    }
  }
  return false;
}

/** IDs of the collision solids and floor patches that obstruct the sight line. */
export function sightLineBlockers(
  world: CollisionWorld, eye: Vector3, target: Vector3, options: LineOfSightOptions = {},
): string[] {
  const blockers: string[] = [];
  traceSightLine(world, eye, target, options, (id) => {
    blockers.push(id);
    return false;
  });
  return blockers;
}

export function hasLineOfSight(
  world: CollisionWorld, eye: Vector3, target: Vector3, options: LineOfSightOptions = {},
): boolean {
  return !traceSightLine(world, eye, target, options, () => true);
}
