import { OVERHEAD_TOLERANCE } from "./world.js";
import { Vector3 } from "three";
import {
  fail,
  ok,
  type CapsuleSpec,
  type CapsuleState,
  type CollisionWorld,
  type CompiledPatch,
  type Result,
} from "./types.js";
import {
  HOLD_SLACK,
  feetValidatorAtX,
  findSupport,
  footRadius,
  inflatedRadius,
  isFeetValid,
  patchContains,
  patchDistance,
} from "./world.js";

/**
 * Global nearest-feasible placement and walk reachability (spec §3 "feasible
 * feet polygon", §4 "Classic → Free-Roam").
 *
 * Placement is solved against the exact planar geometry on one support level:
 * every forbidden region is "convex set ⊕ disk" —
 *   - each exposed floor-union edge dilated by R = r + s (a stadium),
 *   - each solid's XZ rectangle dilated by sqrt(R² - g²), where g is the gap
 *     between the capsule centre height and the solid's Y-expanded interval,
 *   - each higher tread of the same link group dilated by the foot radius.
 * The nearest feasible point to the query is the query itself, a boundary
 * projection of a region containing it, or an intersection of two region
 * boundaries (offset segments and corner circles), or lies on the edge of the
 * level's own rectangles. All of those candidates are enumerated and EVERY one
 * is validated against all solids/boundaries, so MTV iteration is never trusted
 * for the optimum. Corner arcs are intersected as full circles and offset
 * segments as finite segments; the surplus candidates are simply rejected by
 * validation.
 *
 * Reachability (simplification): "same reachable support component" is decided
 * on a lazily built 0.125 m lattice of exactly validated capsule poses with
 * 8-connected flood fill (no corner cutting). It can under-report a connection
 * through a gap barely wider than the capsule, never over-report one across a
 * solid thicker than a cell; it is used only to filter candidates, never to
 * certify a pose.
 */

const PLACEMENT_MARGIN = 1e-4;
const MAX_LATTICE_CELLS = 90_000;
const BASE_CELL_SIZE = 0.125;

interface Segment { kind: "segment"; ax: number; az: number; bx: number; bz: number }
interface Circle { kind: "circle"; cx: number; cz: number; r: number }
type Primitive = Segment | Circle;

interface Region {
  /** Convex core: a segment (ax..bx) or a rectangle. */
  core: { kind: "segment"; ax: number; az: number; bx: number; bz: number }
    | { kind: "rect"; minX: number; minZ: number; maxX: number; maxZ: number };
  rho: number;
}

function regionPrimitives(region: Region, out: Primitive[]): void {
  const { core, rho } = region;
  if (core.kind === "segment") {
    const ex = core.bx - core.ax;
    const ez = core.bz - core.az;
    const length = Math.hypot(ex, ez) || 1;
    const px = (-ez / length) * rho;
    const pz = (ex / length) * rho;
    out.push({ kind: "segment", ax: core.ax + px, az: core.az + pz, bx: core.bx + px, bz: core.bz + pz });
    out.push({ kind: "segment", ax: core.ax - px, az: core.az - pz, bx: core.bx - px, bz: core.bz - pz });
    out.push({ kind: "circle", cx: core.ax, cz: core.az, r: rho }, { kind: "circle", cx: core.bx, cz: core.bz, r: rho });
    return;
  }
  out.push(
    { kind: "segment", ax: core.minX - rho, az: core.minZ, bx: core.minX - rho, bz: core.maxZ },
    { kind: "segment", ax: core.maxX + rho, az: core.minZ, bx: core.maxX + rho, bz: core.maxZ },
    { kind: "segment", ax: core.minX, az: core.minZ - rho, bx: core.maxX, bz: core.minZ - rho },
    { kind: "segment", ax: core.minX, az: core.maxZ + rho, bx: core.maxX, bz: core.maxZ + rho },
    { kind: "circle", cx: core.minX, cz: core.minZ, r: rho }, { kind: "circle", cx: core.maxX, cz: core.minZ, r: rho },
    { kind: "circle", cx: core.minX, cz: core.maxZ, r: rho }, { kind: "circle", cx: core.maxX, cz: core.maxZ, r: rho },
  );
}

function intersect(a: Primitive, b: Primitive, out: [number, number][]): void {
  if (a.kind === "segment" && b.kind === "segment") {
    const r1x = a.bx - a.ax; const r1z = a.bz - a.az;
    const r2x = b.bx - b.ax; const r2z = b.bz - b.az;
    const denominator = r1x * r2z - r1z * r2x;
    if (Math.abs(denominator) < 1e-12) return;
    const qx = b.ax - a.ax; const qz = b.az - a.az;
    const t = (qx * r2z - qz * r2x) / denominator;
    const u = (qx * r1z - qz * r1x) / denominator;
    if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return;
    out.push([a.ax + r1x * t, a.az + r1z * t]);
    return;
  }
  if (a.kind === "circle" && b.kind === "segment") { intersect(b, a, out); return; }
  if (a.kind === "segment" && b.kind === "circle") {
    const dx = a.bx - a.ax; const dz = a.bz - a.az;
    const fx = a.ax - b.cx; const fz = a.az - b.cz;
    const qa = dx * dx + dz * dz;
    if (qa < 1e-18) return;
    const qb = 2 * (fx * dx + fz * dz);
    const qc = fx * fx + fz * fz - b.r * b.r;
    const discriminant = qb * qb - 4 * qa * qc;
    if (discriminant < 0) return;
    const root = Math.sqrt(discriminant);
    for (const t of [(-qb - root) / (2 * qa), (-qb + root) / (2 * qa)]) {
      if (t >= -1e-9 && t <= 1 + 1e-9) out.push([a.ax + dx * t, a.az + dz * t]);
    }
    return;
  }
  if (a.kind === "circle" && b.kind === "circle") {
    const dx = b.cx - a.cx; const dz = b.cz - a.cz;
    const d = Math.hypot(dx, dz);
    if (d < 1e-12 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return;
    const along = (d * d + a.r * a.r - b.r * b.r) / (2 * d);
    const h = Math.sqrt(Math.max(a.r * a.r - along * along, 0));
    const mx = a.cx + (dx / d) * along; const mz = a.cz + (dz / d) * along;
    out.push([mx - (dz / d) * h, mz + (dx / d) * h], [mx + (dz / d) * h, mz - (dx / d) * h]);
  }
}

function primitiveDistance(primitive: Primitive, x: number, z: number): number {
  if (primitive.kind === "circle") return Math.max(Math.hypot(x - primitive.cx, z - primitive.cz) - primitive.r, 0);
  const ex = primitive.bx - primitive.ax; const ez = primitive.bz - primitive.az;
  const lengthSq = ex * ex + ez * ez;
  const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - primitive.ax) * ex + (z - primitive.az) * ez) / lengthSq)) : 0;
  return Math.hypot(x - (primitive.ax + ex * t), z - (primitive.az + ez * t));
}

function regionProjections(region: Region, x: number, z: number, out: [number, number][]): void {
  const { core, rho } = region;
  if (core.kind === "segment") {
    const ex = core.bx - core.ax; const ez = core.bz - core.az;
    const lengthSq = ex * ex + ez * ez;
    const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - core.ax) * ex + (z - core.az) * ez) / lengthSq)) : 0;
    const cx = core.ax + ex * t; const cz = core.az + ez * t;
    const d = Math.hypot(x - cx, z - cz);
    if (d > 1e-12) {
      out.push([cx + ((x - cx) / d) * rho, cz + ((z - cz) / d) * rho]);
    } else {
      const length = Math.sqrt(lengthSq) || 1;
      out.push([cx + (-ez / length) * rho, cz + (ex / length) * rho], [cx - (-ez / length) * rho, cz - (ex / length) * rho]);
    }
    return;
  }
  const cx = Math.min(core.maxX, Math.max(core.minX, x));
  const cz = Math.min(core.maxZ, Math.max(core.minZ, z));
  const d = Math.hypot(x - cx, z - cz);
  if (d > 1e-12) {
    out.push([cx + ((x - cx) / d) * rho, cz + ((z - cz) / d) * rho]);
    return;
  }
  // Query inside the rectangle: every face push is a local minimum of the boundary distance.
  out.push([core.minX - rho, z], [core.maxX + rho, z], [x, core.minZ - rho], [x, core.maxZ + rho]);
}

interface Lattice {
  group: number;
  minX: number;
  minZ: number;
  cell: number;
  nx: number;
  nz: number;
  /**
   * Validated capsule poses per cell, one per distinct support height containing the cell
   * centre (a single layer for single-storey zones; stacked storeys in continuous levels).
   * `cellStart[c] .. cellStart[c + 1]` index `layerLevel` / `layerComponent`.
   */
  cellStart: Int32Array;
  layerLevel: Float32Array;
  layerComponent: Int32Array;
}

const latticeCache = new WeakMap<CollisionWorld, Map<number, Lattice>>();

function buildLattice(world: CollisionWorld, group: number, spec: CapsuleSpec): Lattice {
  const patches = world.patches.filter((p) => p.group === group);
  let minX = Infinity; let minZ = Infinity; let maxX = -Infinity; let maxZ = -Infinity;
  for (const patch of patches) {
    minX = Math.min(minX, patch.minX); minZ = Math.min(minZ, patch.minZ);
    maxX = Math.max(maxX, patch.maxX); maxZ = Math.max(maxZ, patch.maxZ);
  }
  const area = Math.max((maxX - minX) * (maxZ - minZ), 1e-6);
  const cell = Math.max(BASE_CELL_SIZE, Math.sqrt(area / MAX_LATTICE_CELLS));
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell));
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const cellStart = new Int32Array(nx * nz + 1);
  const levels: number[] = [];
  const validateColumn = Array.from({ length: nx }, (_, i) =>
    feetValidatorAtX(world, minX + (i + 0.5) * cell, spec));
  // Bucket patches by column so each cell only tests the patches over it.
  const columns: CompiledPatch[][] = Array.from({ length: nx }, () => []);
  for (const patch of patches) {
    const i0 = Math.max(0, Math.floor((patch.minX - minX) / cell - 0.5));
    const i1 = Math.min(nx - 1, Math.ceil((patch.maxX - minX) / cell - 0.5));
    for (let i = i0; i <= i1; i++) columns[i]!.push(patch);
  }
  const heights: number[] = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const index = j * nx + i;
      cellStart[index] = levels.length;
      const x = minX + (i + 0.5) * cell;
      const z = minZ + (j + 0.5) * cell;
      heights.length = 0;
      for (const patch of columns[i]!) {
        if (!patchContains(patch, x, z)) continue;
        if (!heights.some((y) => Math.abs(y - patch.y) <= 1e-6)) heights.push(patch.y);
      }
      // Top surface first (the single-storey behaviour); a lower surface only joins as its own
      // layer when there is a full storey of headroom above it (stacked floors of a level).
      heights.sort((a, b) => b - a);
      const cellLevels: number[] = [];
      let above = Infinity;
      for (const y of heights) {
        if (above !== Infinity && above - y <= spec.height) continue;
        above = y;
        if (validateColumn[i]!(y + spec.skin, z)) cellLevels.push(y);
      }
      for (let k = cellLevels.length - 1; k >= 0; k--) levels.push(cellLevels[k]!);
    }
  }
  cellStart[nx * nz] = levels.length;
  const layerLevel = Float32Array.from(levels);
  const layerComponent = new Int32Array(levels.length).fill(-1);
  const step = Math.min(spec.maxStepHeight, spec.maxStepDown) + 1e-6;
  const layerNear = (cellIndex: number, y: number): number => {
    for (let k = cellStart[cellIndex]!; k < cellStart[cellIndex + 1]!; k++) {
      if (Math.abs(layerLevel[k]! - y) <= step) return k;
    }
    return -1;
  };
  let label = 0;
  const stack: number[] = [];
  const cellOf = new Int32Array(levels.length);
  for (let c = 0; c < nx * nz; c++) for (let k = cellStart[c]!; k < cellStart[c + 1]!; k++) cellOf[k] = c;
  for (let seed = 0; seed < levels.length; seed++) {
    if (layerComponent[seed] !== -1) continue;
    layerComponent[seed] = label;
    stack.push(seed);
    while (stack.length > 0) {
      const layer = stack.pop()!;
      const c = cellOf[layer]!;
      const y = layerLevel[layer]!;
      const i = c % nx;
      const j = Math.floor(c / nx);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const ni = i + di; const nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
          const next = layerNear(nj * nx + ni, y);
          if (next < 0 || layerComponent[next] !== -1) continue;
          if (di !== 0 && dj !== 0 && (layerNear(j * nx + ni, y) < 0 || layerNear(nj * nx + i, y) < 0)) continue;
          layerComponent[next] = label;
          stack.push(next);
        }
      }
    }
    label++;
  }
  return { group, minX, minZ, cell, nx, nz, cellStart, layerLevel, layerComponent };
}

function latticeFor(world: CollisionWorld, group: number, spec: CapsuleSpec): Lattice {
  let byGroup = latticeCache.get(world);
  if (!byGroup) { byGroup = new Map(); latticeCache.set(world, byGroup); }
  let lattice = byGroup.get(group);
  if (!lattice) { lattice = buildLattice(world, group, spec); byGroup.set(group, lattice); }
  return lattice;
}

/**
 * Walk-reachability component of a grounded pose: `group * 1e6 + label`, or -1
 * when no validated lattice pose lies within two cells of it.
 */
export function walkComponentAt(world: CollisionWorld, feet: Vector3, spec: CapsuleSpec = world.spec): number {
  const support = findSupport(world, feet.x, feet.y, feet.z, spec);
  if (!support) return -1;
  const lattice = latticeFor(world, support.group, spec);
  const ci = Math.floor((feet.x - lattice.minX) / lattice.cell);
  const cj = Math.floor((feet.z - lattice.minZ) / lattice.cell);
  const step = Math.min(spec.maxStepHeight, spec.maxStepDown) + 1e-6;
  let best = -1;
  // Prefer the storey the feet are on (a layer within one step of the support); a single-storey
  // zone has one layer per cell, so the fallback pass keeps its nearest-cell behaviour.
  for (const sameStorey of [true, false]) {
    let bestDistance = Infinity;
    for (let dj = -2; dj <= 2; dj++) {
      for (let di = -2; di <= 2; di++) {
        const i = ci + di; const j = cj + dj;
        if (i < 0 || j < 0 || i >= lattice.nx || j >= lattice.nz) continue;
        const c = j * lattice.nx + i;
        const x = lattice.minX + (i + 0.5) * lattice.cell;
        const z = lattice.minZ + (j + 0.5) * lattice.cell;
        const distance = Math.hypot(x - feet.x, z - feet.z);
        let chosen = -1;
        let chosenRise = Infinity;
        for (let k = lattice.cellStart[c]!; k < lattice.cellStart[c + 1]!; k++) {
          const rise = Math.abs(lattice.layerLevel[k]! - support.y);
          if (sameStorey && rise > step) continue;
          if (rise < chosenRise) { chosenRise = rise; chosen = lattice.layerComponent[k]!; }
        }
        if (chosen >= 0 && distance < bestDistance) { bestDistance = distance; best = chosen; }
      }
    }
    if (best >= 0) break;
  }
  return best < 0 ? -1 : support.group * 1_000_000 + best;
}

export interface NearestSafeFeetOptions {
  /** Maximum horizontal recovery from the eye's vertical projection (default 1 m). */
  readonly maxHorizontal?: number;
  /** Maximum eye-height correction (default 0.75 m). */
  readonly maxEyeCorrection?: number;
  /** Restrict results to this `walkComponentAt` component. */
  readonly component?: number;
}

/**
 * Nearest valid supported capsule placement to the vertical projection of
 * `eye` (spec §4). Tests the projection first, then the exact boundary
 * candidates of the feasible region. Fails — never teleports — when nothing
 * valid lies within the recovery limits.
 */
export function nearestSafeFeet(
  world: CollisionWorld,
  eye: Vector3,
  spec: CapsuleSpec = world.spec,
  options: NearestSafeFeetOptions = {},
): Result<CapsuleState> {
  const maxHorizontal = options.maxHorizontal ?? 1;
  const maxEyeCorrection = options.maxEyeCorrection ?? 0.75;
  if (!Number.isFinite(eye.x) || !Number.isFinite(eye.y) || !Number.isFinite(eye.z)) {
    return fail("nearestSafeFeet: eye is not finite.");
  }
  const radius = inflatedRadius(spec);
  const foot = footRadius(spec);
  const qx = eye.x;
  const qz = eye.z;

  // Eligible (group, level) layers: supports below the eye within the height-correction limit.
  const layers = new Map<string, { group: number; y: number; patches: CompiledPatch[] }>();
  for (const patch of world.patches) {
    const eyeAfter = patch.y + spec.skin + spec.eyeHeight;
    if (patch.y > eye.y + 1e-9 || Math.abs(eyeAfter - eye.y) > maxEyeCorrection + 1e-9) continue;
    if (patchDistance(patch, qx, qz) > maxHorizontal + 1e-9) continue;
    const key = `${patch.group}:${patch.y.toFixed(6)}`;
    const layer = layers.get(key) ?? { group: patch.group, y: patch.y, patches: [] };
    layer.patches.push(patch);
    layers.set(key, layer);
  }
  if (layers.size === 0) {
    return fail("nearestSafeFeet: no support patch lies below the eye within the 1 m / 0.75 m recovery limits.");
  }

  interface Candidate { x: number; z: number; y: number; distance: number; eyeError: number; supportId: string }
  let best: Candidate | undefined;
  const probe = new Vector3();
  const better = (a: Candidate, b: Candidate): boolean => {
    if (Math.abs(a.distance - b.distance) > 1e-9) return a.distance < b.distance;
    if (Math.abs(a.eyeError - b.eyeError) > 1e-9) return a.eyeError < b.eyeError;
    if (a.supportId !== b.supportId) return a.supportId < b.supportId;
    return a.x !== b.x ? a.x < b.x : a.z < b.z;
  };

  for (const layer of layers.values()) {
    const feetY = layer.y + spec.skin;
    const tryCandidate = (x: number, z: number): void => {
      const distance = Math.hypot(x - qx, z - qz);
      if (distance > maxHorizontal + 1e-9) return;
      if (!layer.patches.some((p) => patchContains(p, x, z))) return;
      // A placement must be unambiguous: no step-reachable higher tread under the foot disk.
      for (const patch of world.patches) {
        if (patch.group === layer.group && patch.y > layer.y + 1e-6 && patch.y < layer.y + spec.height - OVERHEAD_TOLERANCE
          && patchDistance(patch, x, z) <= foot + HOLD_SLACK) return;
      }
      probe.set(x, feetY, z);
      if (!isFeetValid(world, probe, spec)) return;
      const support = findSupport(world, x, feetY, z, spec);
      if (!support) return;
      if (options.component !== undefined && walkComponentAt(world, probe, spec) !== options.component) return;
      const candidate: Candidate = {
        x, z, y: feetY, distance,
        eyeError: Math.abs(feetY + spec.eyeHeight - eye.y),
        supportId: support.id,
      };
      if (!best || better(candidate, best)) best = candidate;
    };

    // 1. Vertical projection.
    tryCandidate(qx, qz);
    if (best && best.distance <= 1e-12) continue;

    // 2. Forbidden regions on this level.
    const regions: Region[] = [];
    for (const edge of world.groupEdges[layer.group] ?? []) {
      regions.push({ core: { kind: "segment", ax: edge.ax, az: edge.az, bx: edge.bx, bz: edge.bz }, rho: radius + PLACEMENT_MARGIN });
    }
    const centreY = feetY + spec.height / 2;
    const halfLength = spec.height / 2 - spec.radius;
    for (const solid of world.solids) {
      const gap = Math.max(solid.minY - halfLength - centreY, 0, centreY - (solid.maxY + halfLength));
      if (gap >= radius) continue;
      regions.push({
        core: { kind: "rect", minX: solid.minX, minZ: solid.minZ, maxX: solid.maxX, maxZ: solid.maxZ },
        rho: Math.sqrt(radius * radius - gap * gap) + PLACEMENT_MARGIN,
      });
    }
    for (const patch of world.patches) {
      if (patch.group !== layer.group || patch.y <= layer.y + 1e-6) continue;
      if (patch.y >= layer.y + spec.height - OVERHEAD_TOLERANCE) continue; // a storey overhead, not a riser
      regions.push({
        core: { kind: "rect", minX: patch.minX, minZ: patch.minZ, maxX: patch.maxX, maxZ: patch.maxZ },
        rho: foot + HOLD_SLACK + PLACEMENT_MARGIN,
      });
    }

    const points: [number, number][] = [];
    const primitives: Primitive[] = [];
    for (const patch of layer.patches) {
      points.push([Math.min(patch.maxX, Math.max(patch.minX, qx)), Math.min(patch.maxZ, Math.max(patch.minZ, qz))]);
      primitives.push(
        { kind: "segment", ax: patch.minX, az: patch.minZ, bx: patch.maxX, bz: patch.minZ },
        { kind: "segment", ax: patch.minX, az: patch.maxZ, bx: patch.maxX, bz: patch.maxZ },
        { kind: "segment", ax: patch.minX, az: patch.minZ, bx: patch.minX, bz: patch.maxZ },
        { kind: "segment", ax: patch.maxX, az: patch.minZ, bx: patch.maxX, bz: patch.maxZ },
      );
    }
    for (const region of regions) {
      regionProjections(region, qx, qz, points);
      regionPrimitives(region, primitives);
    }
    const nearby = primitives.filter((p) => primitiveDistance(p, qx, qz) <= maxHorizontal + 1e-6);
    for (let i = 0; i < nearby.length; i++) {
      for (let j = i + 1; j < nearby.length; j++) intersect(nearby[i]!, nearby[j]!, points);
    }
    // A circle of radius maxHorizontal is not a candidate source: anything on it is no better than failing the limit.
    for (const [x, z] of points) tryCandidate(x, z);
  }

  if (!best) {
    // Stair fallback: on a flight whose run is shorter than the foot disk every tread point is
    // "ambiguous" (the next tread is under the disk), so the strict search finds nothing. The
    // exact projection is still accepted when it is a fully valid pose on the tread below the
    // eye. Only reached when the strict search failed, so existing placements are unchanged.
    for (const layer of [...layers.values()].sort((a, b) => b.y - a.y)) {
      const feetY = layer.y + spec.skin;
      if (!layer.patches.some((p) => patchContains(p, qx, qz))) continue;
      probe.set(qx, feetY, qz);
      if (!isFeetValid(world, probe, spec)) continue;
      const support = findSupport(world, qx, feetY, qz, spec);
      if (!support || Math.abs(support.y - layer.y) > 1e-6) continue;
      if (options.component !== undefined && walkComponentAt(world, probe, spec) !== options.component) continue;
      best = { x: qx, z: qz, y: feetY, distance: 0, eyeError: Math.abs(feetY + spec.eyeHeight - eye.y), supportId: support.id };
      break;
    }
  }
  if (!best) {
    return fail(
      "nearestSafeFeet: no valid supported capsule placement within 1 m horizontally / 0.75 m eye height of the eye.",
    );
  }
  const chosen: Candidate = best;
  return ok({
    feet: new Vector3(chosen.x, chosen.y, chosen.z),
    velocity: new Vector3(0, 0, 0),
    supportId: chosen.supportId,
  });
}
