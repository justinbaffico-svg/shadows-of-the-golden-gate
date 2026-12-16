import { OVERHEAD_TOLERANCE } from "./world.js";
import { Vector3 } from "three";
import {
  fail,
  ok,
  type CapsuleSpec,
  type CapsuleState,
  type CollisionWorld,
  type CompiledPatch,
  type CompiledSolid,
  type Contact,
  type Result,
  type WalkBox,
} from "./types.js";
import {
  HOLD_SLACK,
  TOUCH_EPSILON,
  edgeDistance,
  findSupport,
  footRadius,
  inflatedRadius,
  isFeetValid,
  patchDistance,
  solidDistance,
} from "./world.js";

/**
 * Upright capsule collision: exact MTV, conservative sweeps, multi-contact
 * sliding and the fixed-tick grounded mover with explicit stepping (spec §3).
 *
 * Sweep rule. Every obstacle used here is convex (an AABB, or one exposed
 * boundary segment of the floor union). For a convex obstacle with current
 * closest-point normal `n` and clearance `c`, the obstacle lies inside the
 * half-space behind its supporting plane, so translating by `tΔ` keeps the
 * clearance >= `c + t (n·Δ)`. The sweep therefore advances by
 * `c / (-n·Δ)` per obstacle (unbounded for tangent/outward motion) and takes the
 * minimum over all obstacles. This is a rigorous refinement of the spec's
 * 1-Lipschitz bound `c / |Δ|` (it is never smaller, never unsafe) and is what
 * lets tangent or outward motion continue from a touching contact. It is capped
 * at 32 iterations; exhaustion is a conservative stop.
 *
 * Numerical note: an approach rate below `NEGLIGIBLE_APPROACH × |Δ|` is treated
 * as tangent. After the strict cone projection a touching contact's residual
 * inward rate is pure rounding noise; without this a body sliding around a
 * convex corner converges geometrically onto the tangent point and stalls. The
 * worst-case drift it admits is ~1e-13 m per tick, far inside the 1e-6 m
 * validity tolerance, and any outward motion restores the clearance.
 */

const MAX_ADVANCEMENT_ITERATIONS = 32;
const MAX_SLIDE_CONTACTS = 4;
const MAX_STEP_UPS_PER_TICK = 2;
const ACCELERATION_RATE = 12;
const NEGLIGIBLE_APPROACH = 1e-11;

function solidFromBox(box: WalkBox, id: string): CompiledSolid {
  return { id, minX: box.min[0], minY: box.min[1], minZ: box.min[2], maxX: box.max[0], maxY: box.max[1], maxZ: box.max[2] };
}

/**
 * Exact minimum translation vector for an upright capsule against one
 * axis-aligned solid box (spec §3). Returns `null` when separated by at least
 * R = r + s (a residual <= ε counts as contact, not penetration).
 */
export function capsuleBoxMtv(
  feet: Vector3,
  box: WalkBox,
  spec: CapsuleSpec,
  attemptedMotion: Vector3,
  solidId = "box",
): Contact | null {
  const solid = solidFromBox(box, solidId);
  const halfLength = spec.height / 2 - spec.radius;
  const radius = inflatedRadius(spec);
  const cx = feet.x;
  const cy = feet.y + spec.height / 2;
  const cz = feet.z;
  const loY = solid.minY - halfLength;
  const hiY = solid.maxY + halfLength;
  const dx = cx - Math.min(solid.maxX, Math.max(solid.minX, cx));
  const dy = cy - Math.min(hiY, Math.max(loY, cy));
  const dz = cz - Math.min(solid.maxZ, Math.max(solid.minZ, cz));
  const rho = Math.hypot(dx, dy, dz);
  if (rho >= radius - 1e-6) return null;
  if (rho > 1e-12) {
    return { normal: new Vector3(dx / rho, dy / rho, dz / rho), depth: radius - rho, solidId };
  }
  // Centre inside/on the expanded box: smallest face distance + R. Ties: the
  // normal most opposing the attempted motion, then fixed X/Y/Z and -/+ order.
  const faces: [number, Vector3][] = [
    [cx - solid.minX, new Vector3(-1, 0, 0)], [solid.maxX - cx, new Vector3(1, 0, 0)],
    [cy - loY, new Vector3(0, -1, 0)], [hiY - cy, new Vector3(0, 1, 0)],
    [cz - solid.minZ, new Vector3(0, 0, -1)], [solid.maxZ - cz, new Vector3(0, 0, 1)],
  ];
  let best = faces[0]!;
  for (const face of faces.slice(1)) {
    if (face[0] < best[0] - 1e-9) {
      best = face;
    } else if (Math.abs(face[0] - best[0]) <= 1e-9
      && face[1].dot(attemptedMotion) < best[1].dot(attemptedMotion) - 1e-12) {
      best = face;
    }
  }
  return { normal: best[1], depth: best[0] + radius, solidId };
}

/**
 * Closest vector `w` to `delta` with `n·w >= 0` for every contact normal
 * (spec §3 sliding). Enumerates active sets of up to three independent normals
 * and returns the nearest feasible projection; the zero vector is always
 * feasible, so a result always exists.
 */
export function projectOntoContactCone(delta: Vector3, normals: readonly Vector3[]): Vector3 {
  // Strict up to floating-point noise: a looser tolerance lets a grazing contact
  // keep a sliver of inward motion, which stalls conservative advancement.
  const tolerance = 1e-13 * delta.length();
  const feasible = (w: Vector3): boolean => normals.every((n) => n.dot(w) >= -tolerance);
  if (feasible(delta)) return delta.clone();
  let best = new Vector3(0, 0, 0);
  let bestError = delta.lengthSq();
  const consider = (w: Vector3): void => {
    if (!feasible(w)) return;
    const error = w.distanceToSquared(delta);
    if (error < bestError - 1e-18) { best = w; bestError = error; }
  };
  for (const n of normals) {
    consider(delta.clone().addScaledVector(n, -n.dot(delta)));
  }
  for (let i = 0; i < normals.length; i++) {
    for (let j = i + 1; j < normals.length; j++) {
      const axis = new Vector3().crossVectors(normals[i]!, normals[j]!);
      if (axis.lengthSq() < 1e-18) continue;
      axis.normalize();
      consider(axis.multiplyScalar(axis.dot(delta)));
    }
  }
  return best;
}

interface Constraint {
  /** Full outward normal (from the obstacle toward the capsule). */
  nx: number;
  ny: number;
  nz: number;
  clearance: number;
  kind: "solid" | "edge" | "step";
  id: string;
  /** For "step": the higher patch and its rise above the current level. */
  patch?: CompiledPatch;
  rise?: number;
}

interface Ground {
  x: number;
  z: number;
  /** Support surface height; feet rest at `level + skin`. */
  level: number;
  group: number;
}

function solidConstraints(world: CollisionWorld, x: number, feetY: number, z: number, spec: CapsuleSpec, out: Constraint[]): void {
  const halfLength = spec.height / 2 - spec.radius;
  const radius = inflatedRadius(spec);
  const cy = feetY + spec.height / 2;
  for (const solid of world.solids) {
    const hit = solidDistance(solid, x, cy, z, halfLength);
    out.push({ nx: hit.nx, ny: hit.ny, nz: hit.nz, clearance: hit.distance - radius, kind: "solid", id: solid.id });
  }
}

function groundConstraints(world: CollisionWorld, ground: Ground, spec: CapsuleSpec): Constraint[] {
  const out: Constraint[] = [];
  solidConstraints(world, ground.x, ground.level + spec.skin, ground.z, spec, out);
  const radius = inflatedRadius(spec);
  const edges = world.groupEdges[ground.group] ?? [];
  for (let i = 0; i < edges.length; i++) {
    const hit = edgeDistance(edges[i]!, ground.x, ground.z);
    out.push({ nx: hit.nx, ny: 0, nz: hit.nz, clearance: hit.distance - radius, kind: "edge", id: `edge:${ground.group}:${i}` });
  }
  const foot = footRadius(spec);
  for (const patch of world.patches) {
    if (patch.group !== ground.group || patch.y <= ground.level + 1e-6) continue;
    // A walking surface above head height is a storey overhead, not a riser (multi-floor levels).
    if (patch.y >= ground.level + spec.height - OVERHEAD_TOLERANCE) continue;
    const cx = Math.min(patch.maxX, Math.max(patch.minX, ground.x));
    const cz = Math.min(patch.maxZ, Math.max(patch.minZ, ground.z));
    const dx = ground.x - cx;
    const dz = ground.z - cz;
    const distance = Math.hypot(dx, dz);
    if (distance <= 1e-12) continue; // Centre already over the higher tread; lateral motion is unconstrained by it.
    out.push({
      nx: dx / distance, ny: 0, nz: dz / distance, clearance: distance - foot,
      kind: "step", id: `step:${patch.id}`, patch, rise: patch.y - ground.level,
    });
  }
  return out;
}

function touchesLevel(world: CollisionWorld, ground: Ground, x: number, z: number, spec: CapsuleSpec): boolean {
  const reach = footRadius(spec) + HOLD_SLACK;
  for (const patch of world.patches) {
    if (patch.group !== ground.group || Math.abs(patch.y - ground.level) > 1e-6) continue;
    if (patchDistance(patch, x, z) <= reach) return true;
  }
  return false;
}

/** Conservative vertical/arbitrary sweep of the capsule against solids only. Returns the safe fraction. */
function sweepSolids(
  world: CollisionWorld,
  x: number,
  feetY: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  spec: CapsuleSpec,
): number {
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-12) return 1;
  let t = 0;
  const constraints: Constraint[] = [];
  for (let i = 0; i < MAX_ADVANCEMENT_ITERATIONS; i++) {
    constraints.length = 0;
    solidConstraints(world, x + dx * t, feetY + dy * t, z + dz * t, spec, constraints);
    let bound = Infinity;
    for (const c of constraints) {
      const approach = -(c.nx * dx + c.ny * dy + c.nz * dz);
      if (approach > NEGLIGIBLE_APPROACH * length) bound = Math.min(bound, Math.max(c.clearance, 0) / approach);
    }
    if (t + bound >= 1) return 1;
    t += bound;
    if (bound * length < 1e-9) break;
  }
  return t;
}

export interface SweepResult {
  /** Largest proven-safe fraction of `delta` in [0, 1]. */
  readonly t: number;
  /** Blocking contact when `t < 1`. */
  readonly contact?: Contact;
}

/**
 * Conservative-advancement sweep of the capsule along `delta` against every
 * solid and, when the start pose is supported, the exposed boundary of its
 * support group. Never tunnels through a thin wall; a `t < 1` result is the
 * last safe fraction, not an estimate of the first contact beyond it.
 */
export function sweepCapsule(
  world: CollisionWorld,
  feet: Vector3,
  delta: Vector3,
  spec: CapsuleSpec = world.spec,
): SweepResult {
  const length = delta.length();
  if (length < 1e-12) return { t: 1 };
  const support = findSupport(world, feet.x, feet.y, feet.z, spec);
  const radius = inflatedRadius(spec);
  let t = 0;
  let blocker: Constraint | undefined;
  for (let i = 0; i < MAX_ADVANCEMENT_ITERATIONS; i++) {
    const x = feet.x + delta.x * t;
    const y = feet.y + delta.y * t;
    const z = feet.z + delta.z * t;
    const constraints: Constraint[] = [];
    solidConstraints(world, x, y, z, spec, constraints);
    if (support) {
      const edges = world.groupEdges[support.group] ?? [];
      for (let e = 0; e < edges.length; e++) {
        const hit = edgeDistance(edges[e]!, x, z);
        constraints.push({ nx: hit.nx, ny: 0, nz: hit.nz, clearance: hit.distance - radius, kind: "edge", id: `edge:${support.group}:${e}` });
      }
    }
    let bound = Infinity;
    blocker = undefined;
    for (const c of constraints) {
      const approach = -(c.nx * delta.x + c.ny * delta.y + c.nz * delta.z);
      if (approach <= NEGLIGIBLE_APPROACH * length) continue;
      const limit = Math.max(c.clearance, 0) / approach;
      if (limit < bound) { bound = limit; blocker = c; }
    }
    if (t + bound >= 1) return { t: 1 };
    t += bound;
    if (bound * length < 1e-9) break;
  }
  return {
    t,
    contact: blocker
      ? { normal: new Vector3(blocker.nx, blocker.ny, blocker.nz), depth: 0, solidId: blocker.id }
      : undefined,
  };
}

function project2D(rx: number, rz: number, normals: readonly [number, number][]): [number, number] {
  const projected = projectOntoContactCone(
    new Vector3(rx, 0, rz),
    normals.map(([nx, nz]) => new Vector3(nx, 0, nz)),
  );
  return [projected.x, projected.z];
}

interface MoveOutcome {
  ground: Ground;
  /** Horizontal unit normals of every contact that removed motion this tick. */
  blocked: [number, number][];
}

function moveGrounded(
  world: CollisionWorld,
  start: Ground,
  dx: number,
  dz: number,
  spec: CapsuleSpec,
  allowStep: boolean,
  depth: number,
): MoveOutcome {
  const ground: Ground = { ...start };
  const blocked: [number, number][] = [];
  let rx = dx;
  let rz = dz;

  for (let slide = 0; slide < MAX_SLIDE_CONTACTS; slide++) {
    const remaining = Math.hypot(rx, rz);
    if (remaining < 1e-10) break;
    const constraints = groundConstraints(world, ground, spec);
    const touching = constraints.filter((c) => c.clearance <= TOUCH_EPSILON);

    // Blocking contact with a linked higher tread: evaluate BOTH the step
    // candidate and the plain slide from this same pre-contact pose (spec §3).
    if (allowStep && depth < MAX_STEP_UPS_PER_TICK) {
      let stepContact: Constraint | undefined;
      let strongest = 1e-12;
      for (const c of touching) {
        if (c.kind !== "step" || (c.rise ?? Infinity) > spec.maxStepHeight + 1e-9) continue;
        const approach = -(c.nx * rx + c.nz * rz);
        if (approach > strongest) { strongest = approach; stepContact = c; }
      }
      if (stepContact?.patch) {
        const rise = stepContact.patch.y - ground.level;
        const feetY = ground.level + spec.skin;
        // Sweep the full capsule upward; any ceiling contact rejects the step.
        if (sweepSolids(world, ground.x, feetY, ground.z, 0, rise, 0, spec) >= 1) {
          const raised: Ground = { x: ground.x, z: ground.z, level: stepContact.patch.y, group: ground.group };
          const stepped = moveGrounded(world, raised, rx, rz, spec, true, depth + 1);
          const slid = moveGrounded(world, ground, rx, rz, spec, false, depth);
          const ux = rx / remaining;
          const uz = rz / remaining;
          const stepProgress = (stepped.ground.x - ground.x) * ux + (stepped.ground.z - ground.z) * uz;
          const slideProgress = (slid.ground.x - ground.x) * ux + (slid.ground.z - ground.z) * uz;
          const chosen = stepProgress > slideProgress + 1e-9 ? stepped : slid;
          return { ground: chosen.ground, blocked: [...blocked, ...chosen.blocked] };
        }
      }
    }

    const normals: [number, number][] = [];
    for (const c of touching) {
      const horizontal = Math.hypot(c.nx, c.nz);
      if (horizontal < 1e-9) continue;
      const nx = c.nx / horizontal;
      const nz = c.nz / horizontal;
      normals.push([nx, nz]);
      if (nx * rx + nz * rz < -1e-12) blocked.push([nx, nz]);
    }
    const [wx, wz] = project2D(rx, rz, normals);
    const length = Math.hypot(wx, wz);
    if (length < 1e-10) break;

    // Conservative advancement along the projected displacement.
    let s = 0;
    let leftSupport = false;
    for (let i = 0; i < MAX_ADVANCEMENT_ITERATIONS; i++) {
      const probe: Ground = { x: ground.x + wx * s, z: ground.z + wz * s, level: ground.level, group: ground.group };
      const current = i === 0 ? constraints : groundConstraints(world, probe, spec);
      let bound = Infinity;
      for (const c of current) {
        const approach = -(c.nx * wx + c.nz * wz);
        if (approach > NEGLIGIBLE_APPROACH * length) bound = Math.min(bound, Math.max(c.clearance, 0) / approach);
      }
      // Sub-step cap so a support/portal crossing is always seen as an event.
      bound = Math.min(bound, (footRadius(spec) * 0.5) / length);
      let next = Math.min(1, s + bound);
      if (!touchesLevel(world, ground, ground.x + wx * next, ground.z + wz * next, spec)) {
        let lo = s;
        let hi = next;
        for (let k = 0; k < 48; k++) {
          const mid = (lo + hi) / 2;
          if (touchesLevel(world, ground, ground.x + wx * mid, ground.z + wz * mid, spec)) lo = mid; else hi = mid;
        }
        next = lo;
        leftSupport = true;
      }
      const advanced = next - s;
      s = next;
      if (leftSupport || s >= 1 || advanced * length < 1e-9) break;
    }
    ground.x += wx * s;
    ground.z += wz * s;
    rx = wx * (1 - s);
    rz = wz * (1 - s);

    if (leftSupport) {
      // The foot disk is leaving its level: snap down at most maxStepDown onto
      // the highest linked support under the disk, validated by a swept landing.
      const ux = wx / length;
      const uz = wz / length;
      const px = ground.x + ux * 2e-6;
      const pz = ground.z + uz * 2e-6;
      const reach = footRadius(spec) + HOLD_SLACK;
      let landing: CompiledPatch | undefined;
      for (const patch of world.patches) {
        if (patch.group !== ground.group || patch.y >= ground.level - 1e-6) continue;
        if (patchDistance(patch, px, pz) > reach) continue;
        if (!landing || patch.y > landing.y) landing = patch;
      }
      const drop = landing ? ground.level - landing.y : Infinity;
      if (landing && drop <= spec.maxStepDown + 1e-9
        && sweepSolids(world, px, ground.level + spec.skin, pz, 0, -drop, 0, spec) >= 1) {
        ground.x = px;
        ground.z = pz;
        ground.level = landing.y;
        continue;
      }
      // Unsupported ledge (or blocked landing): stop here (spec §3).
      blocked.push([-ux, -uz]);
      break;
    }
    if (s >= 1 - 1e-12) break;
  }
  return { ground, blocked };
}

/**
 * One fixed physics tick for a grounded capsule (spec §3 "Frame integration").
 *
 * `desiredVelocity` is the horizontal ground-velocity goal; camera pitch must
 * never be folded into it. Velocity eases toward the goal with rate 12 s⁻¹, the
 * displacement is swept, slid and stepped, and the result is re-validated. On
 * any invalid outcome the previous proven-valid pose is kept and a failure is
 * returned — an invalid state is never accepted.
 */
export function advanceCapsule(
  world: CollisionWorld,
  state: CapsuleState,
  desiredVelocity: Vector3,
  fixedDt: number,
  spec: CapsuleSpec = world.spec,
): Result<CapsuleState> {
  if (!(fixedDt > 0) || !Number.isFinite(fixedDt)) return fail("advanceCapsule requires a positive finite tick.");
  const support = findSupport(world, state.feet.x, state.feet.y, state.feet.z, spec);
  if (!support || !isFeetValid(world, state.feet, spec)) {
    return fail("advanceCapsule: start pose is not a valid supported capsule pose.");
  }
  const blend = 1 - Math.exp(-ACCELERATION_RATE * fixedDt);
  let vx = state.velocity.x + blend * (desiredVelocity.x - state.velocity.x);
  let vz = state.velocity.z + blend * (desiredVelocity.z - state.velocity.z);
  if (!Number.isFinite(vx) || !Number.isFinite(vz)) return fail("advanceCapsule: non-finite velocity.");

  const start: Ground = { x: state.feet.x, z: state.feet.z, level: support.y, group: support.group };
  const outcome = moveGrounded(world, start, vx * fixedDt, vz * fixedDt, spec, true, 0);

  if (outcome.blocked.length > 0) {
    [vx, vz] = project2D(vx, vz, outcome.blocked);
  }
  const feet = new Vector3(outcome.ground.x, outcome.ground.level + spec.skin, outcome.ground.z);
  const landed = findSupport(world, feet.x, feet.y, feet.z, spec);
  if (!landed || !isFeetValid(world, feet, spec)) {
    return fail("advanceCapsule: resolved pose failed validation; previous pose retained.");
  }
  return ok({ feet, velocity: new Vector3(vx, 0, vz), supportId: landed.id });
}

/**
 * Bounded MTV recovery for a slightly penetrating pose: at most eight passes of
 * single-box MTVs, rechecking every solid and floor feasibility after each.
 * Sequential MTVs are not a global nearest-free-point solver; large recoveries
 * must use `nearestSafeFeet`.
 */
export function depenetrateCapsule(
  world: CollisionWorld,
  feet: Vector3,
  attemptedMotion: Vector3,
  spec: CapsuleSpec = world.spec,
): Result<Vector3> {
  const current = feet.clone();
  for (let pass = 0; pass < 8; pass++) {
    if (isFeetValid(world, current, spec)) return ok(current);
    let deepest: Contact | null = null;
    for (const solid of world.solids) {
      const contact = capsuleBoxMtv(
        current,
        { min: [solid.minX, solid.minY, solid.minZ], max: [solid.maxX, solid.maxY, solid.maxZ] },
        spec,
        attemptedMotion,
        solid.id,
      );
      if (contact && (!deepest || contact.depth > deepest.depth)) deepest = contact;
    }
    if (!deepest) break;
    // Grounded recovery: never push the body off its support plane.
    const horizontal = new Vector3(deepest.normal.x, 0, deepest.normal.z);
    if (horizontal.lengthSq() < 1e-12) break;
    const scale = (deepest.depth + 1e-6) / horizontal.length();
    current.addScaledVector(horizontal.normalize(), scale);
  }
  return isFeetValid(world, current, spec)
    ? ok(current)
    : fail("depenetrateCapsule: overlap unresolved after eight MTV passes; previous pose must be restored.");
}
