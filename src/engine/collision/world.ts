import type { Vector3 } from "three";
import type { WalkBoundsDefinition } from "../../scenes/types.js";
import {
  DEFAULT_CAPSULE,
  fail,
  ok,
  type CapsuleSpec,
  type CollisionWorld,
  type CompiledEdge,
  type CompiledPatch,
  type CompiledSolid,
  type NavigationGeometry,
  type Result,
  type WalkBox,
} from "./types.js";

/**
 * Collision world compilation and point queries (spec §1, §3).
 *
 * Floor handling: every link group (coplanar patches plus patches joined by a
 * valid step link) is unioned BEFORE any clearance operation. Only exposed
 * covered/uncovered boundary edges are kept, so internal seams between adjacent
 * or overlapping rectangles never block. The feasible feet domain is the exact
 * disk erosion `U ⊖ disk(r + s)`, evaluated as "distance from the feet centre to
 * every exposed boundary segment >= r + s". Point-to-segment distance includes
 * the segment end points, so convex corners yield circular clearance arcs
 * rather than square expansion — the erosion is exact without materialising the
 * arcs as geometry.
 */

/** Clearance at or below this is a touching contact. */
export const TOUCH_EPSILON = 1e-5;
/** A pose is valid while every clearance is >= -VALIDITY_TOLERANCE. */
export const VALIDITY_TOLERANCE = 1e-6;
/**
 * The body stays on its current support level while its foot disk (radius
 * `footRadius + HOLD_SLACK`) still overlaps a patch of that level. The slack is
 * larger than TOUCH_EPSILON so a body that just stepped up or down never
 * flickers between levels.
 */
export const HOLD_SLACK = 1e-4;
const COPLANAR_EPSILON = 1e-6;
const EDGE_NORMAL_EPSILON = 1e-12;
/**
 * A walking surface at least the capsule height (less this) above the feet is a storey
 * overhead (continuous multi-floor levels), never a riser the body can touch.
 */
export const OVERHEAD_TOLERANCE = 0.01;

let nextRevision = 1;

/** Collision radius R = r + s (spec §3). */
export function inflatedRadius(spec: CapsuleSpec): number {
  return spec.radius + spec.skin;
}

/**
 * Foot-disk radius used for support/step events. Slightly larger than R so a
 * step event is always reached before an explicit riser solid at the same face.
 */
export function footRadius(spec: CapsuleSpec): number {
  return spec.radius + 2 * spec.skin;
}

function uniqueSorted(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    const last = out[out.length - 1];
    if (last === undefined || v - last > 1e-9) out.push(v);
  }
  return out;
}

interface Rect { minX: number; minZ: number; maxX: number; maxZ: number }

/**
 * Exposed boundary of a planar union of rectangles: partition at every
 * rectangle X/Z edge, mark covered cells and keep only covered/uncovered cell
 * borders (covered/covered borders cancel). Holes and disconnected components
 * are retained.
 */
export function unionBoundaryEdges(rects: readonly Rect[]): CompiledEdge[] {
  if (rects.length === 0) return [];
  const xs = uniqueSorted(rects.flatMap((r) => [r.minX, r.maxX]));
  const zs = uniqueSorted(rects.flatMap((r) => [r.minZ, r.maxZ]));
  const nx = xs.length - 1;
  const nz = zs.length - 1;
  const covered = (i: number, j: number): boolean => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    const cx = (xs[i]! + xs[i + 1]!) / 2;
    const cz = (zs[j]! + zs[j + 1]!) / 2;
    return rects.some((r) => cx > r.minX && cx < r.maxX && cz > r.minZ && cz < r.maxZ);
  };
  const grid: boolean[][] = [];
  for (let i = 0; i < nx; i++) {
    const column: boolean[] = [];
    for (let j = 0; j < nz; j++) column.push(covered(i, j));
    grid.push(column);
  }
  const at = (i: number, j: number): boolean => (i >= 0 && j >= 0 && i < nx && j < nz ? grid[i]![j]! : false);

  const edges: CompiledEdge[] = [];
  // Vertical lines x = xs[i]; merge contiguous runs with the same exposure.
  for (let i = 0; i <= nx; i++) {
    let runStart = -1;
    let runSide = 0;
    for (let j = 0; j <= nz; j++) {
      const left = j < nz && at(i - 1, j);
      const right = j < nz && at(i, j);
      const side = left === right ? 0 : right ? 1 : -1;
      if (side !== runSide) {
        if (runSide !== 0) {
          edges.push({ ax: xs[i]!, az: zs[runStart]!, bx: xs[i]!, bz: zs[j]!, inx: runSide, inz: 0 });
        }
        runStart = j;
        runSide = side;
      }
    }
  }
  // Horizontal lines z = zs[j].
  for (let j = 0; j <= nz; j++) {
    let runStart = -1;
    let runSide = 0;
    for (let i = 0; i <= nx; i++) {
      const before = i < nx && at(i, j - 1);
      const after = i < nx && at(i, j);
      const side = before === after ? 0 : after ? 1 : -1;
      if (side !== runSide) {
        if (runSide !== 0) {
          edges.push({ ax: xs[runStart]!, az: zs[j]!, bx: xs[i]!, bz: zs[j]!, inx: 0, inz: runSide });
        }
        runStart = i;
        runSide = side;
      }
    }
  }
  return edges;
}

function boxIsValid(box: WalkBox): boolean {
  return [...box.min, ...box.max].every((v) => Number.isFinite(v))
    && box.max[0] > box.min[0] && box.max[1] > box.min[1] && box.max[2] > box.min[2];
}

/**
 * Compiles `WalkBoundsDefinition` + explicit `NavigationGeometry` into an
 * immutable collision world. Fails when no usable support exists; rejected
 * patches, links and solids are reported in `diagnostics` and fail safe (a
 * rejected step link leaves an exposed boundary, i.e. a wall).
 */
export function compileCollisionWorld(
  bounds: WalkBoundsDefinition,
  geometry: NavigationGeometry,
  spec: CapsuleSpec = DEFAULT_CAPSULE,
): Result<CollisionWorld> {
  if (!(spec.height >= 2 * spec.radius) || !(spec.radius > 0) || !(spec.skin >= 0)
    || !(spec.eyeHeight > 0 && spec.eyeHeight <= spec.height)) {
    return fail("Invalid capsule spec: require H >= 2r, r > 0, skin >= 0 and 0 < eyeHeight <= H.");
  }
  const diagnostics: string[] = [...(geometry.diagnostics ?? [])];

  interface DraftPatch { id: string; floorIndex: number; y: number; minX: number; minZ: number; maxX: number; maxZ: number }
  const drafts: DraftPatch[] = [];
  const seenIds = new Set<string>();
  for (const patch of geometry.supports) {
    const values = [patch.y, ...patch.minXZ, ...patch.maxXZ];
    if (!values.every((v) => Number.isFinite(v)) || patch.maxXZ[0] <= patch.minXZ[0] || patch.maxXZ[1] <= patch.minXZ[1]) {
      diagnostics.push(`Support "${patch.id}" is degenerate or non-finite; rejected.`);
      continue;
    }
    if (seenIds.has(patch.id)) {
      diagnostics.push(`Duplicate support id "${patch.id}"; later definition rejected.`);
      continue;
    }
    const floor = bounds.floors[patch.floorIndex];
    if (!floor) {
      diagnostics.push(`Support "${patch.id}" references missing floors[${patch.floorIndex}]; rejected.`);
      continue;
    }
    // Validate the support surface Y against its floor envelope (spec §1).
    if (patch.y < floor.min[1] - 1e-6 || patch.y > floor.max[1] + 1e-6) {
      diagnostics.push(
        `Support "${patch.id}" height ${patch.y} lies outside floors[${patch.floorIndex}] envelope `
        + `[${floor.min[1]}, ${floor.max[1]}]; rejected.`,
      );
      continue;
    }
    seenIds.add(patch.id);
    drafts.push({
      id: patch.id, floorIndex: patch.floorIndex, y: patch.y,
      minX: patch.minXZ[0], minZ: patch.minXZ[1], maxX: patch.maxXZ[0], maxZ: patch.maxXZ[1],
    });
  }
  if (drafts.length === 0) {
    return fail(`No valid support patch: free-roam and camera sweeps cannot be validated. ${diagnostics.join(" ")}`.trim());
  }

  // Link groups: coplanar patches form a layer; valid step links join layers.
  const parent = drafts.map((_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root]! !== root) root = parent[root]!;
    while (parent[i]! !== root) { const next = parent[i]!; parent[i] = root; i = next; }
    return root;
  };
  const union = (a: number, b: number): void => { parent[find(a)] = find(b); };
  for (let a = 0; a < drafts.length; a++) {
    for (let b = a + 1; b < drafts.length; b++) {
      if (Math.abs(drafts[a]!.y - drafts[b]!.y) <= COPLANAR_EPSILON) union(a, b);
    }
  }
  const maxLinkRise = Math.min(spec.maxStepHeight, spec.maxStepDown);
  for (const [idA, idB] of geometry.stepLinks) {
    const a = drafts.findIndex((p) => p.id === idA);
    const b = drafts.findIndex((p) => p.id === idB);
    if (a < 0 || b < 0) {
      diagnostics.push(`Step link [${idA}, ${idB}] references an unknown or rejected support; ignored.`);
      continue;
    }
    const pa = drafts[a]!;
    const pb = drafts[b]!;
    const rise = Math.abs(pa.y - pb.y);
    if (rise > maxLinkRise + 1e-9) {
      diagnostics.push(
        `Step link [${idA}, ${idB}] rise ${rise.toFixed(3)} m exceeds the ${maxLinkRise} m step limit; `
        + `rejected (the shared edge remains a wall/ledge).`,
      );
      continue;
    }
    const overlapX = Math.min(pa.maxX, pb.maxX) - Math.max(pa.minX, pb.minX);
    const overlapZ = Math.min(pa.maxZ, pb.maxZ) - Math.max(pa.minZ, pb.minZ);
    // A zero-width corner contact is not a portal: need a finite-width shared edge or overlap.
    if (overlapX < -1e-9 || overlapZ < -1e-9 || Math.max(overlapX, overlapZ) <= 1e-6) {
      diagnostics.push(`Step link [${idA}, ${idB}] has no finite-width shared edge; rejected.`);
      continue;
    }
    union(a, b);
  }
  const groupIds = new Map<number, number>();
  const patches: CompiledPatch[] = drafts.map((draft, index) => {
    const root = find(index);
    let group = groupIds.get(root);
    if (group === undefined) { group = groupIds.size; groupIds.set(root, group); }
    return { ...draft, index, group };
  });
  const groupEdges: CompiledEdge[][] = [];
  for (let g = 0; g < groupIds.size; g++) {
    groupEdges.push(unionBoundaryEdges(patches.filter((p) => p.group === g)));
  }
  const shellEdges = unionBoundaryEdges(patches);

  const solids: CompiledSolid[] = [];
  const addSolid = (box: WalkBox, id: string): void => {
    if (!boxIsValid(box)) {
      diagnostics.push(`Solid "${id}" is degenerate or non-finite; ignored.`);
      return;
    }
    solids.push({ id, minX: box.min[0], minY: box.min[1], minZ: box.min[2], maxX: box.max[0], maxY: box.max[1], maxZ: box.max[2] });
  };
  bounds.obstacles.forEach((box, i) => addSolid(box, `obstacle:${i}`));
  geometry.extraSolids.forEach((box, i) => addSolid(box, `extra:${i}`));

  return ok({
    revision: nextRevision++,
    bounds,
    geometry,
    spec,
    diagnostics,
    patches,
    groupEdges,
    shellEdges,
    solids,
  });
}

// ---------------------------------------------------------------------------
// Point queries
// ---------------------------------------------------------------------------

export function patchDistance(patch: CompiledPatch, x: number, z: number): number {
  const dx = Math.max(patch.minX - x, 0, x - patch.maxX);
  const dz = Math.max(patch.minZ - z, 0, z - patch.maxZ);
  return Math.hypot(dx, dz);
}

export function patchContains(patch: CompiledPatch, x: number, z: number, tolerance = 1e-9): boolean {
  return x >= patch.minX - tolerance && x <= patch.maxX + tolerance
    && z >= patch.minZ - tolerance && z <= patch.maxZ + tolerance;
}

export interface EdgeHit { distance: number; nx: number; nz: number }

function edgeOffset(edge: CompiledEdge, x: number, z: number): [number, number] {
  const ex = edge.bx - edge.ax;
  const ez = edge.bz - edge.az;
  const lengthSq = ex * ex + ez * ez;
  let t = lengthSq > 0 ? ((x - edge.ax) * ex + (z - edge.az) * ez) / lengthSq : 0;
  t = Math.min(1, Math.max(0, t));
  return [x - (edge.ax + t * ex), z - (edge.az + t * ez)];
}

/** Distance from a point to an exposed edge with the normal pointing from the edge toward the point. */
export function edgeDistance(edge: CompiledEdge, x: number, z: number): EdgeHit {
  const [dx, dz] = edgeOffset(edge, x, z);
  const distance = Math.hypot(dx, dz);
  if (distance > EDGE_NORMAL_EPSILON) return { distance, nx: dx / distance, nz: dz / distance };
  return { distance: 0, nx: edge.inx, nz: edge.inz };
}

export function insideGroup(world: CollisionWorld, group: number, x: number, z: number): boolean {
  return world.patches.some((p) => p.group === group && patchContains(p, x, z));
}

/** Minimum distance from (x, z) to the exposed boundary of a link group (Infinity when it has none). */
export function groupBoundaryDistance(world: CollisionWorld, group: number, x: number, z: number): number {
  let best = Infinity;
  for (const edge of world.groupEdges[group] ?? []) best = Math.min(best, edgeDistance(edge, x, z).distance);
  return best;
}

export interface SolidHit {
  /** Signed distance from the (Y-expanded) box to the capsule axis centre; negative when inside. */
  distance: number;
  nx: number;
  ny: number;
  nz: number;
}

/**
 * Exact upright-capsule / AABB reduction (spec §3): expand only the box's Y
 * interval by the capsule half-segment length, then take the point-to-box
 * distance from the capsule centre. `halfLength = 0` gives a sphere.
 */
export function solidDistance(
  solid: CompiledSolid,
  cx: number,
  cy: number,
  cz: number,
  halfLength: number,
): SolidHit {
  const loY = solid.minY - halfLength;
  const hiY = solid.maxY + halfLength;
  const dx = cx - Math.min(solid.maxX, Math.max(solid.minX, cx));
  const dy = cy - Math.min(hiY, Math.max(loY, cy));
  const dz = cz - Math.min(solid.maxZ, Math.max(solid.minZ, cz));
  const rho = Math.hypot(dx, dy, dz);
  if (rho > 1e-12) return { distance: rho, nx: dx / rho, ny: dy / rho, nz: dz / rho };
  // Centre inside or on the expanded box: nearest face, fixed X/Y/Z and -/+ tie order.
  const faces: [number, number, number, number][] = [
    [cx - solid.minX, -1, 0, 0], [solid.maxX - cx, 1, 0, 0],
    [cy - loY, 0, -1, 0], [hiY - cy, 0, 1, 0],
    [cz - solid.minZ, 0, 0, -1], [solid.maxZ - cz, 0, 0, 1],
  ];
  let best = faces[0]!;
  for (const face of faces) if (face[0] < best[0] - 1e-12) best = face;
  return { distance: -best[0], nx: best[1], ny: best[2], nz: best[3] };
}

/** Minimum clearance (distance - R) of an upright capsule to every solid. */
export function capsuleSolidClearance(
  world: CollisionWorld,
  x: number,
  feetY: number,
  z: number,
  spec: CapsuleSpec = world.spec,
): number {
  const halfLength = spec.height / 2 - spec.radius;
  const radius = inflatedRadius(spec);
  let best = Infinity;
  for (const solid of world.solids) {
    best = Math.min(best, solidDistance(solid, x, feetY + spec.height / 2, z, halfLength).distance - radius);
  }
  return best;
}

/** Support patch whose surface matches `feetY - skin` and whose rectangle the foot disk overlaps. */
export function findSupport(
  world: CollisionWorld,
  x: number,
  feetY: number,
  z: number,
  spec: CapsuleSpec = world.spec,
): CompiledPatch | undefined {
  return findSupportAmong(world, x, feetY, z, spec, world.patches);
}

function findSupportAmong(
  world: CollisionWorld, x: number, feetY: number, z: number, spec: CapsuleSpec, patches: readonly CompiledPatch[],
): CompiledPatch | undefined {
  const reach = footRadius(spec) + HOLD_SLACK;
  let best: CompiledPatch | undefined;
  let bestDistance = Infinity;
  for (const patch of patches) {
    if (Math.abs(patch.y + spec.skin - feetY) > 1e-4) continue;
    if (patch.minX - x > reach || x - patch.maxX > reach
      || patch.minZ - z > reach || z - patch.maxZ > reach) continue;
    const distance = patchDistance(patch, x, z);
    if (distance > reach || !(distance < bestDistance - 1e-12)) continue;
    if (!insideGroup(world, patch.group, x, z)) continue;
    best = patch;
    bestDistance = distance;
    // A later patch cannot improve on zero within the existing tie tolerance.
    if (distance <= 1e-12) break;
  }
  return best;
}

/**
 * Full validity of a grounded capsule: supported on an explicit patch at
 * `support.y + skin`, feet centre inside the eroded group footprint, not
 * overlapping a too-tall neighbouring tread, and clear of every solid.
 */
export function isFeetValid(world: CollisionWorld, feet: Vector3, spec: CapsuleSpec = world.spec): boolean {
  return validateFeetAt(world, feet.x, feet.y, feet.z, spec, world.patches, world.solids);
}

/** Reuse X-axis rejection for a column of walk-lattice probes. */
export function feetValidatorAtX(world: CollisionWorld, x: number, spec: CapsuleSpec): (y: number, z: number) => boolean {
  const radius = inflatedRadius(spec);
  // The support search radius also covers the smaller radius used to check risers.
  const reach = footRadius(spec) + HOLD_SLACK;
  const patches = world.patches.filter((patch) => !(patch.minX - x > reach || x - patch.maxX > reach));
  const solids = world.solids.filter((solid) => !(solid.minX - x > radius || x - solid.maxX > radius));
  return (y, z) => validateFeetAt(world, x, y, z, spec, patches, solids);
}

function validateFeetAt(
  world: CollisionWorld, x: number, y: number, z: number, spec: CapsuleSpec,
  patches: readonly CompiledPatch[], solids: readonly CompiledSolid[],
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
  const support = findSupportAmong(world, x, y, z, spec, patches);
  if (!support) return false;
  const radius = inflatedRadius(spec);
  const boundaryClearance = radius - VALIDITY_TOLERANCE;
  const boundaryProbeRadius = Math.max(boundaryClearance, EDGE_NORMAL_EPSILON);
  for (const edge of world.groupEdges[support.group] ?? []) {
    const [dx, dz] = edgeOffset(edge, x, z);
    if (Math.abs(dx) > boundaryProbeRadius || Math.abs(dz) > boundaryProbeRadius) continue;
    const distance = Math.hypot(dx, dz);
    if ((distance > EDGE_NORMAL_EPSILON ? distance : 0) < boundaryClearance) return false;
  }
  for (const patch of patches) {
    if (patch.group !== support.group || patch.y <= support.y + spec.maxStepHeight + 1e-9) continue;
    // A storey overhead (surface above the capsule) never touches the feet.
    if (patch.y >= support.y + spec.height - OVERHEAD_TOLERANCE) continue;
    if (patchDistance(patch, x, z) < footRadius(spec) - VALIDITY_TOLERANCE) return false;
  }
  const centreY = y + spec.height / 2;
  const halfLength = spec.height / 2 - spec.radius;
  if (!Number.isFinite(radius) || !Number.isFinite(centreY)
    || !Number.isFinite(halfLength) || halfLength < 0) {
    return capsuleSolidClearance(world, x, y, z, spec) >= -VALIDITY_TOLERANCE;
  }
  for (const solid of solids) {
    // Separation on one axis puts the solid outside the capsule's radius. Only
    // nearby solids need the exact signed-distance test, including at corners.
    if (solid.minX - x > radius || x - solid.maxX > radius
      || solid.minZ - z > radius || z - solid.maxZ > radius
      || solid.minY - halfLength - centreY > radius || centreY - (solid.maxY + halfLength) > radius) continue;
    if (solidDistance(solid, x, centreY, z, halfLength).distance - radius < -VALIDITY_TOLERANCE) return false;
  }
  return true;
}
