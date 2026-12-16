import { Vector3 } from "three";
import { fail, ok, type CollisionWorld, type Result, type SafePath } from "./types.js";
import { edgeDistance, solidDistance } from "./world.js";

/**
 * Collision-validated camera-eye paths (spec §2 "Eye translation", §5 sweeps).
 *
 * The camera volume is a sphere that conservatively contains the near plane.
 * It is swept against every solid AABB and against the room shell — the exposed
 * boundary of the union of all support rectangles, treated as vertical walls.
 * The authored data has no ceiling/shell solids, so vertical extent is only
 * limited by `extraSolids` if a sidecar supplies them.
 *
 * Detours (simplification vs. an exact visibility graph): when the straight
 * sweep is blocked, a route is searched with A* on a 2D lattice whose cells are
 * valid only if the whole vertical column between the two eye heights is clear.
 * The lattice is used to FIND a route; every leg of the returned polyline is
 * then re-validated with the same exact conservative sweep. A gap narrower than
 * roughly one lattice cell plus the sphere diameter can be missed (the edge is
 * then reported unavailable); an unsafe path is never returned.
 */

const MAX_ADVANCEMENT_ITERATIONS = 48;
const MAX_LATTICE_CELLS = 90_000;
const BASE_CELL_SIZE = 0.125;

interface P3 { x: number; y: number; z: number }

export interface EyePathOptions {
  /**
   * Solids excluded from this query. ONLY for the explicit, opt-in
   * "trust-authored-shot" node policy: an authored Classic camera eye that sits
   * inside (or within the near-plane sphere of) a coarse prop AABB may exempt
   * exactly the solids its own sphere overlaps. Never used to ignore a wall
   * because a target is behind it.
   */
  readonly exemptSolidIds?: ReadonlySet<string>;
}

/** Ids of the solids overlapped by a camera sphere at `eye`. */
export function solidsOverlappingEye(world: CollisionWorld, eye: Vector3, radius: number): string[] {
  return world.solids
    .filter((solid) => solidDistance(solid, eye.x, eye.y, eye.z, 0).distance - radius < -1e-9)
    .map((solid) => solid.id);
}

function insideShell(world: CollisionWorld, x: number, z: number): boolean {
  return world.patches.some((p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ);
}

/**
 * Clearance (distance minus radius) of a vertical column of half-length
 * `halfLength` centred at `p` (a sphere when 0) to all solids and the shell.
 * -Infinity outside the shell footprint.
 */
function columnClearance(
  world: CollisionWorld,
  p: P3,
  radius: number,
  halfLength: number,
  exempt?: ReadonlySet<string>,
): number {
  if (!insideShell(world, p.x, p.z)) return -Infinity;
  let best = Infinity;
  for (const solid of world.solids) {
    if (exempt?.has(solid.id)) continue;
    best = Math.min(best, solidDistance(solid, p.x, p.y, p.z, halfLength).distance - radius);
  }
  for (const edge of world.shellEdges) {
    best = Math.min(best, edgeDistance(edge, p.x, p.z).distance - radius);
  }
  return best;
}

/** True when a camera sphere at `eye` is inside the room shell and clear of every solid. */
export function isEyeClear(
  world: CollisionWorld,
  eye: Vector3,
  radius: number,
  options: EyePathOptions = {},
): boolean {
  return Number.isFinite(eye.x) && Number.isFinite(eye.y) && Number.isFinite(eye.z)
    && columnClearance(world, eye, radius, 0, options.exemptSolidIds) >= -1e-9;
}

/** Conservative sweep of a sphere/column from `a` to `b`. Returns the proven-safe fraction. */
function sweepColumn(
  world: CollisionWorld,
  a: P3,
  b: P3,
  radius: number,
  halfLength: number,
  exempt?: ReadonlySet<string>,
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-12) return 1;
  let t = 0;
  for (let i = 0; i < MAX_ADVANCEMENT_ITERATIONS; i++) {
    const x = a.x + dx * t;
    const y = a.y + dy * t;
    const z = a.z + dz * t;
    if (!insideShell(world, x, z)) return t;
    let bound = Infinity;
    for (const solid of world.solids) {
      if (exempt?.has(solid.id)) continue;
      const hit = solidDistance(solid, x, y, z, halfLength);
      const approach = -(hit.nx * dx + hit.ny * dy + hit.nz * dz);
      if (approach > 1e-15) bound = Math.min(bound, Math.max(hit.distance - radius, 0) / approach);
    }
    for (const edge of world.shellEdges) {
      const hit = edgeDistance(edge, x, z);
      const approach = -(hit.nx * dx + hit.nz * dz);
      if (approach > 1e-15) bound = Math.min(bound, Math.max(hit.distance - radius, 0) / approach);
    }
    if (t + bound >= 1) return 1;
    t += bound;
    if (bound * length < 1e-9) break;
  }
  return t;
}

/** True when the swept camera sphere from `from` to `to` is clear for the whole segment. */
export function isEyeSegmentClear(
  world: CollisionWorld,
  from: Vector3,
  to: Vector3,
  radius: number,
  options: EyePathOptions = {},
): boolean {
  return sweepColumn(world, from, to, radius, 0, options.exemptSolidIds) >= 1;
}

class MinHeap {
  private readonly keys: number[] = [];
  private readonly values: number[] = [];
  get size(): number { return this.keys.length; }
  push(key: number, value: number): void {
    let i = this.keys.length;
    this.keys.push(key);
    this.values.push(value);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent]! <= key) break;
      this.keys[i] = this.keys[parent]!;
      this.values[i] = this.values[parent]!;
      i = parent;
    }
    this.keys[i] = key;
    this.values[i] = value;
  }
  pop(): number {
    const top = this.values[0]!;
    const key = this.keys.pop()!;
    const value = this.values.pop()!;
    const n = this.keys.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= n) break;
        if (child + 1 < n && this.keys[child + 1]! < this.keys[child]!) child++;
        if (this.keys[child]! >= key) break;
        this.keys[i] = this.keys[child]!;
        this.values[i] = this.values[child]!;
        i = child;
      }
      this.keys[i] = key;
      this.values[i] = value;
    }
    return top;
  }
}

function buildPath(points: Vector3[], revision: number): SafePath {
  const cleaned: Vector3[] = [];
  for (const point of points) {
    const last = cleaned[cleaned.length - 1];
    if (!last || last.distanceToSquared(point) > 1e-18) cleaned.push(point);
  }
  if (cleaned.length === 1) cleaned.push(cleaned[0]!.clone());
  let length = 0;
  for (let i = 1; i < cleaned.length; i++) length += cleaned[i]!.distanceTo(cleaned[i - 1]!);
  return { points: cleaned, length, revision };
}

/**
 * Plans a collision-validated polyline for the camera eye.
 *
 * 1. Both end points must be clear (an embedded eye has no guaranteed safe exit).
 * 2. A straight segment is used when its swept sphere is clear.
 * 3. Otherwise a lattice detour is searched, string-pulled and re-validated.
 * 4. Otherwise the result is a failure; callers must keep the current pose.
 */
export function planEyePath(
  world: CollisionWorld,
  from: Vector3,
  to: Vector3,
  radius: number,
  options: EyePathOptions = {},
): Result<SafePath> {
  const exempt = options.exemptSolidIds;
  if (!(radius > 0) || !Number.isFinite(radius)) return fail("planEyePath: sweep radius must be positive.");
  if (!isEyeClear(world, from, radius, options)) return fail("planEyePath: start eye is embedded in a solid or outside the room shell.");
  if (!isEyeClear(world, to, radius, options)) return fail("planEyePath: target eye is embedded in a solid or outside the room shell.");
  if (sweepColumn(world, from, to, radius, 0, exempt) >= 1) {
    return ok(buildPath([from.clone(), to.clone()], world.revision));
  }

  // --- Lattice detour over the column spanning both eye heights. ---
  let minX = Infinity; let minZ = Infinity; let maxX = -Infinity; let maxZ = -Infinity;
  for (const patch of world.patches) {
    minX = Math.min(minX, patch.minX); minZ = Math.min(minZ, patch.minZ);
    maxX = Math.max(maxX, patch.maxX); maxZ = Math.max(maxZ, patch.maxZ);
  }
  const area = Math.max((maxX - minX) * (maxZ - minZ), 1e-6);
  const cell = Math.max(BASE_CELL_SIZE, Math.sqrt(area / MAX_LATTICE_CELLS));
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell));
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const midY = (from.y + to.y) / 2;
  const halfLength = Math.abs(from.y - to.y) / 2;
  const state = new Int8Array(nx * nz); // 0 unknown, 1 clear, 2 blocked
  const cellX = (i: number): number => minX + (i + 0.5) * cell;
  const cellZ = (j: number): number => minZ + (j + 0.5) * cell;
  const cellClear = (i: number, j: number): boolean => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    const index = j * nx + i;
    if (state[index] === 0) {
      state[index] = columnClearance(world, { x: cellX(i), y: midY, z: cellZ(j) }, radius, halfLength, exempt) >= 1e-4 ? 1 : 2;
    }
    return state[index] === 1;
  };

  // Entry/exit cells: clear column cells reachable by a level sphere sweep from each end point.
  const anchorsFor = (point: Vector3): number[] => {
    const ci = Math.floor((point.x - minX) / cell);
    const cj = Math.floor((point.z - minZ) / cell);
    const found: { index: number; distance: number }[] = [];
    // Search up to 1.5 m for an entry cell: an authored eye may hover above a low prop
    // whose column only clears beyond the prop's footprint.
    const reach = Math.ceil(1.5 / cell);
    for (let dj = -reach; dj <= reach; dj++) {
      for (let di = -reach; di <= reach; di++) {
        const i = ci + di;
        const j = cj + dj;
        if (!cellClear(i, j)) continue;
        const target = { x: cellX(i), y: point.y, z: cellZ(j) };
        if (sweepColumn(world, point, target, radius, 0, exempt) < 1) continue;
        found.push({ index: j * nx + i, distance: Math.hypot(target.x - point.x, target.z - point.z) });
      }
    }
    found.sort((a, b) => a.distance - b.distance || a.index - b.index);
    return found.slice(0, 12).map((f) => f.index);
  };
  const starts = anchorsFor(from);
  const goals = new Set(anchorsFor(to));
  if (starts.length === 0 || goals.size === 0) {
    return fail("planEyePath: straight sweep blocked and no clear lattice anchor exists near an end point.");
  }

  const cost = new Float64Array(nx * nz).fill(Infinity);
  const previous = new Int32Array(nx * nz).fill(-1);
  const closed = new Uint8Array(nx * nz);
  const heap = new MinHeap();
  const heuristic = (index: number): number =>
    Math.hypot(cellX(index % nx) - to.x, cellZ(Math.floor(index / nx)) - to.z);
  for (const index of starts) {
    const g = Math.hypot(cellX(index % nx) - from.x, cellZ(Math.floor(index / nx)) - from.z);
    if (g < cost[index]!) { cost[index] = g; heap.push(g + heuristic(index), index); }
  }
  let goal = -1;
  while (heap.size > 0) {
    const index = heap.pop();
    if (closed[index]) continue;
    closed[index] = 1;
    if (goals.has(index)) { goal = index; break; }
    const i = index % nx;
    const j = Math.floor(index / nx);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (di === 0 && dj === 0) continue;
        const ni = i + di;
        const nj = j + dj;
        if (!cellClear(ni, nj)) continue;
        // No corner cutting: a diagonal needs both orthogonal neighbours clear.
        if (di !== 0 && dj !== 0 && (!cellClear(i + di, j) || !cellClear(i, j + dj))) continue;
        const next = nj * nx + ni;
        if (closed[next]) continue;
        const g = cost[index]! + cell * (di !== 0 && dj !== 0 ? Math.SQRT2 : 1);
        if (g < cost[next]! - 1e-12) {
          cost[next] = g;
          previous[next] = index;
          heap.push(g + heuristic(next), next);
        }
      }
    }
  }
  if (goal < 0) return fail("planEyePath: no collision-safe detour exists between the two eyes.");

  const cells: number[] = [];
  for (let index = goal; index >= 0; index = previous[index]!) cells.push(index);
  cells.reverse();
  const waypoints = cells.map((index) => ({ x: cellX(index % nx), z: cellZ(Math.floor(index / nx)) }));

  // String-pull with column sweeps (height-independent, so any monotone height assignment stays safe).
  const pulled: { x: number; z: number }[] = [waypoints[0]!];
  let anchor = 0;
  while (anchor < waypoints.length - 1) {
    let next = anchor + 1;
    for (let candidate = waypoints.length - 1; candidate > anchor + 1; candidate--) {
      const a = waypoints[anchor]!;
      const b = waypoints[candidate]!;
      if (sweepColumn(world, { x: a.x, y: midY, z: a.z }, { x: b.x, y: midY, z: b.z }, radius, halfLength, exempt) >= 1) {
        next = candidate;
        break;
      }
    }
    pulled.push(waypoints[next]!);
    anchor = next;
  }

  // Heights: level at from.y into the first waypoint, linear by horizontal arc
  // length across the column-validated interior, level at to.y out of the last.
  let horizontal = 0;
  const cumulative = [0];
  for (let i = 1; i < pulled.length; i++) {
    horizontal += Math.hypot(pulled[i]!.x - pulled[i - 1]!.x, pulled[i]!.z - pulled[i - 1]!.z);
    cumulative.push(horizontal);
  }
  const points: Vector3[] = [from.clone()];
  if (pulled.length === 1 || horizontal < 1e-9) {
    const only = pulled[0]!;
    points.push(new Vector3(only.x, from.y, only.z), new Vector3(only.x, to.y, only.z));
  } else {
    pulled.forEach((point, i) => {
      const u = cumulative[i]! / horizontal;
      points.push(new Vector3(point.x, from.y + (to.y - from.y) * u, point.z));
    });
  }
  points.push(to.clone());

  const path = buildPath(points, world.revision);
  for (let i = 1; i < path.points.length; i++) {
    if (sweepColumn(world, path.points[i - 1]!, path.points[i]!, radius, 0, exempt) < 1) {
      return fail("planEyePath: detour failed exact re-validation; edge treated as unavailable.");
    }
  }
  return ok(path);
}
