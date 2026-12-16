/**
 * Step 3A — camera rig and capsule collision math
 * (docs/specs/step3a-camera-and-capsule-math.md §1–§5, §8 "Required implementation tests").
 *
 * Synthetic fixtures isolate the math; the final suite audits all 29 real
 * zones and reports unresolved authored geometry separately from passing math.
 */
import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  BRISK_SPEED_MPS,
  DualNavController,
  MAX_PITCH,
  WALK_SPEED_MPS,
  cardinalBucket,
  horizonSlerp,
  lookFromQuaternion,
  nodePan,
  planClassicToFree,
  planFreeToClassic,
  planInspection,
  quaternionFromLook,
  rollOfQuaternion,
  sampleTransition,
  selectFacingNeighbor,
  selectReachableNode,
  smoothstep,
  wrapAngle,
  type NavFrameInput,
  type NavZone,
  type Pose,
} from "../src/engine/camera/index.js";
import {
  AUTHORED_NAVIGATION,
  DEFAULT_CAPSULE,
  advanceCapsule,
  capsuleBoxMtv,
  compileCollisionWorld,
  deriveNavigationGeometry,
  inflatedRadius,
  isEyeClear,
  isFeetValid,
  nearestSafeFeet,
  planEyePath,
  projectOntoContactCone,
  sweepCapsule,
  unionBoundaryEdges,
  walkComponentAt,
  type CapsuleState,
  type CollisionWorld,
  type WalkBox,
} from "../src/engine/collision/index.js";
// Authored zone-local modules (Phase 3 level-hosted zones are covered by tests/phase3-hawthorne-house.test.ts).
import { LEGACY_ZONE_SCENES as ZONE_SCENES } from "../src/scenes/legacy.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition } from "../src/scenes/types.js";

const SPEC = DEFAULT_CAPSULE;
const R = inflatedRadius(SPEC);
const IDLE: NavFrameInput = { walk: { forward: 0, strafe: 0 }, brisk: false, lookDelta: { yaw: 0, pitch: 0 } };
const DEG = Math.PI / 180;

type RectDef = readonly [minX: number, minZ: number, maxX: number, maxZ: number, y?: number];

interface WorldDef {
  readonly floors: readonly RectDef[];
  readonly obstacles?: readonly WalkBox[];
  readonly links?: readonly (readonly [number, number])[];
  readonly extraSolids?: readonly WalkBox[];
  readonly spawn?: readonly [number, number, number];
}

function boundsOf(def: WorldDef): WalkBoundsDefinition {
  return {
    spawn: def.spawn ?? [0, 0, 0],
    floors: def.floors.map(([minX, minZ, maxX, maxZ, y = 0]) => ({ min: [minX, y - 0.2, minZ], max: [maxX, y + 0.2, maxZ] })),
    obstacles: def.obstacles ?? [],
  };
}

function makeWorld(def: WorldDef): CollisionWorld {
  const bounds = boundsOf(def);
  const compiled = compileCollisionWorld(bounds, {
    supports: def.floors.map(([minX, minZ, maxX, maxZ, y = 0], i) => ({
      id: `s${i}`, floorIndex: i, y, minXZ: [minX, minZ], maxXZ: [maxX, maxZ],
    })),
    stepLinks: (def.links ?? []).map(([a, b]) => [`s${a}`, `s${b}`] as const),
    extraSolids: def.extraSolids ?? [],
  }, SPEC);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function box(min: [number, number, number], max: [number, number, number]): WalkBox {
  return { min, max };
}

function bodyAt(world: CollisionWorld, x: number, z: number, y = 0): CapsuleState {
  const feet = new Vector3(x, y + SPEC.skin, z);
  expect(isFeetValid(world, feet)).toBe(true);
  return { feet, velocity: new Vector3(), supportId: "s0" };
}

/** Walks with a constant goal velocity, asserting validity after every tick. */
function walk(world: CollisionWorld, start: CapsuleState, vx: number, vz: number, seconds: number): CapsuleState {
  let state = start;
  const goal = new Vector3(vx, 0, vz);
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    const next = advanceCapsule(world, state, goal, 1 / 120, SPEC);
    expect(next.ok).toBe(true);
    if (!next.ok) break;
    state = next.value;
    expect(isFeetValid(world, state.feet)).toBe(true);
  }
  return state;
}

function node(
  nodeId: string,
  position: [number, number, number],
  yaw = 0,
  pitch = 0,
  neighbors: CameraNodeTransform["neighbors"] = {},
  panBounds: CameraNodeTransform["panBounds"] = { yaw: [-1, 1], pitch: [-0.4, 0.4] },
): CameraNodeTransform {
  const q = quaternionFromLook({ yaw, pitch });
  return { nodeId, position, quaternion: [q.x, q.y, q.z, q.w], panBounds, neighbors };
}

function zoneOf(def: WorldDef, cameraNodes: CameraNodeTransform[], hotspots: HotspotAnchor3D[] = [], zoneId = "zone_test"): NavZone {
  return { zoneId, cameraNodes, walkBounds: boundsOf(def), hotspots };
}

function settle(controller: DualNavController, frameDt = 1 / 60): void {
  for (let i = 0; i < 2000 && controller.state === "transition"; i++) controller.update(frameDt, IDLE);
  expect(controller.state).not.toBe("transition");
}

function snapshotPose(pose: Pose): Pose {
  return { eye: pose.eye.clone(), quaternion: pose.quaternion.clone() };
}

function quaternionDistance(a: Quaternion, b: Quaternion): number {
  return Math.abs(1 - Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w));
}

// ---------------------------------------------------------------------------

describe("horizon-locked orientation (spec §2)", () => {
  it("uses the documented axis signs and round-trips yaw/pitch", () => {
    const forward = new Vector3(0, 0, -1);
    // Positive yaw turns left toward -X; positive pitch looks up.
    expect(forward.clone().applyQuaternion(quaternionFromLook({ yaw: 0.5, pitch: 0 })).x).toBeLessThan(0);
    expect(forward.clone().applyQuaternion(quaternionFromLook({ yaw: 0, pitch: 0.5 })).y).toBeGreaterThan(0);
    let worst = 0;
    for (let i = 0; i < 1000; i++) {
      const yaw = -Math.PI + 0.001 + ((i * 0.61803398875) % 1) * (2 * Math.PI - 0.002);
      const pitch = -MAX_PITCH + ((i * 0.41421356237) % 1) * 2 * MAX_PITCH;
      const q = quaternionFromLook({ yaw, pitch });
      const look = lookFromQuaternion(q, 0);
      worst = Math.max(worst, quaternionDistance(q, quaternionFromLook(look)));
      expect(Math.abs(rollOfQuaternion(q))).toBeLessThan(1e-9);
    }
    expect(worst).toBeLessThan(1e-12);
  });

  it("wraps angles, eases with exact smoothstep end points and buckets cardinals clockwise on ties", () => {
    expect(wrapAngle(Math.PI + 0.1)).toBeCloseTo(-Math.PI + 0.1, 12);
    expect(wrapAngle(-3 * Math.PI + 0.2)).toBeCloseTo(-Math.PI + 0.2, 12);
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(0.5)).toBeCloseTo(0.5, 15);
    expect(smoothstep(-3)).toBe(0);
    expect(cardinalBucket({ x: 0, z: -1 })).toBe("north");
    expect(cardinalBucket({ x: 1, z: 0 })).toBe("east");
    expect(cardinalBucket({ x: 0, z: 1 })).toBe("south");
    expect(cardinalBucket({ x: -1, z: 0 })).toBe("west");
    expect(cardinalBucket({ x: 1, z: -1 })).toBe("east"); // exact 45° tie goes clockwise
    expect(cardinalBucket({ x: -1, z: -1 })).toBe("north");
  });

  it("pans a pitched base node to both bounds without introducing roll", () => {
    const base = { yaw: 0.55, pitch: -0.3 };
    const pitched = node("pitched", [0, 1.6, 0], base.yaw, base.pitch, {}, { yaw: [-0.8, 0.6], pitch: [-0.4, 0.35] });
    for (const [requestYaw, requestPitch, yaw, pitch] of [
      [5, 5, 0.6, 0.35], [-5, -5, -0.8, -0.4], [0.2, -0.1, 0.2, -0.1],
    ] as const) {
      const pose = nodePan(pitched, { yaw: requestYaw, pitch: requestPitch });
      expect(pose.ok).toBe(true);
      if (!pose.ok) continue;
      const expected = quaternionFromLook({ yaw: base.yaw + yaw, pitch: base.pitch + pitch });
      expect(quaternionDistance(pose.value.quaternion, expected)).toBeLessThan(1e-12);
      expect(Math.abs(rollOfQuaternion(pose.value.quaternion))).toBeLessThan(1e-9);
    }
    // Multiplying on the wrong side (Qbase * Qy * Qx) yaws about the pitched axis and rolls.
    const wrong = quaternionFromLook(base)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.6))
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.35));
    expect(Math.abs(rollOfQuaternion(wrong))).toBeGreaterThan(0.05);
  });

  it("intersects pan pitch with the ±85° limit and rejects invalid node orientations", () => {
    const steep = node("steep", [0, 1.6, 0], 0, 80 * DEG, {}, { yaw: [-1, 1], pitch: [-0.4, 0.4] });
    const up = nodePan(steep, { yaw: 0, pitch: 1 });
    expect(up.ok).toBe(true);
    if (up.ok) expect(lookFromQuaternion(up.value.quaternion, 0).pitch).toBeCloseTo(MAX_PITCH, 9);

    const rolled = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.2);
    expect(nodePan({ ...steep, quaternion: [rolled.x, rolled.y, rolled.z, rolled.w] }, { yaw: 0, pitch: 0 }).ok).toBe(false);
    expect(nodePan({ ...steep, quaternion: [0, 0, 0, 0] }, { yaw: 0, pitch: 0 }).ok).toBe(false);
    expect(nodePan({ ...steep, quaternion: [Number.NaN, 0, 0, 1] }, { yaw: 0, pitch: 0 }).ok).toBe(false);
    const empty = node("empty", [0, 1.6, 0], 0, 84 * DEG, {}, { yaw: [-1, 1], pitch: [0.2, 0.4] });
    expect(nodePan(empty, { yaw: 0, pitch: 0.3 }).ok).toBe(false);
  });

  it("keeps a level horizon at every horizon-slerp sample where raw SLERP rolls 5.97°", () => {
    const a = quaternionFromLook({ yaw: 0, pitch: 0.3 });
    const b = quaternionFromLook({ yaw: 90 * DEG, pitch: -0.2 });
    const rawMid = a.clone().slerp(b, 0.5);
    expect(Math.abs(rollOfQuaternion(rawMid)) / DEG).toBeCloseTo(5.966294, 3);
    for (let i = 0; i <= 100; i++) {
      const q = horizonSlerp(a, b, i / 100);
      expect(Math.abs(rollOfQuaternion(q))).toBeLessThan(1e-9);
      expect(Math.abs(q.length() - 1)).toBeLessThan(1e-12);
    }
    expect(quaternionDistance(horizonSlerp(a, b, 0), a)).toBeLessThan(1e-12);
    expect(quaternionDistance(horizonSlerp(a, b, 1), b)).toBeLessThan(1e-12);
    // The projected look direction equals the SLERP look direction while the pitch limit is inactive.
    const forward = new Vector3(0, 0, -1);
    expect(forward.clone().applyQuaternion(horizonSlerp(a, b, 0.5))
      .distanceTo(forward.clone().applyQuaternion(rawMid))).toBeLessThan(1e-9);
  });

  it("takes the shortest arc across ±π and treats q and -q as one orientation", () => {
    const a = quaternionFromLook({ yaw: 179 * DEG, pitch: 0 });
    const b = quaternionFromLook({ yaw: -179 * DEG, pitch: 0 });
    const mid = lookFromQuaternion(horizonSlerp(a, b, 0.5), 0);
    expect(Math.abs(Math.abs(mid.yaw) - Math.PI)).toBeLessThan(1e-9);
    const quarter = lookFromQuaternion(horizonSlerp(a, b, 0.25), 0);
    // 2° apart is inside the d > 0.9995 normalised-lerp branch: on the short arc, within nlerp accuracy.
    expect(Math.abs(wrapAngle(quarter.yaw - 179.5 * DEG))).toBeLessThan(1e-6);

    const flipped = new Quaternion(-b.x, -b.y, -b.z, -b.w);
    for (const t of [0, 0.3, 0.5, 0.9, 1]) {
      expect(quaternionDistance(horizonSlerp(a, b, t), horizonSlerp(a, flipped, t))).toBeLessThan(1e-12);
    }
    // Near-identical input uses normalised lerp and stays finite.
    const near = quaternionFromLook({ yaw: 179 * DEG + 1e-5, pitch: 0 });
    const nlerp = horizonSlerp(a, near, 0.5);
    expect(Number.isFinite(nlerp.x + nlerp.y + nlerp.z + nlerp.w)).toBe(true);
  });
});

describe("facing-aware neighbor selection (spec §2)", () => {
  const room: WorldDef = { floors: [[-6, -6, 6, 6]] };
  const world = makeWorld(room);
  // Reversed labels (the Alcatraz fixture): the port named "north" travels +Z.
  const center = node("center", [0, 1.6, 0], 0, 0, { north: "far_south", south: "far_north", east: "west_side" });
  const nodes = new Map<string, CameraNodeTransform>([
    ["center", center],
    ["far_south", node("far_south", [0, 1.6, 4])],
    ["far_north", node("far_north", [0, 1.6, -4])],
    ["west_side", node("west_side", [-4, 1.6, 0])],
  ]);
  const facing = (yaw: number): Pose => ({ eye: new Vector3(0, 1.6, 0), quaternion: quaternionFromLook({ yaw, pitch: -0.2 }) });

  it("returns the EXISTING key of the target that actually lies ahead, not the compass bucket", () => {
    const forward = selectFacingNeighbor(center, facing(0), nodes, world);
    expect(forward.ok && forward.value).toMatchObject({ port: "south", targetId: "far_north" });
    const back = selectFacingNeighbor(center, facing(0), nodes, world, { direction: "back" });
    expect(back.ok && back.value).toMatchObject({ port: "north", targetId: "far_south" });
    const left = selectFacingNeighbor(center, facing(0), nodes, world, { direction: "left" });
    expect(left.ok && left.value).toMatchObject({ port: "east", targetId: "west_side" });
    // Facing +X (yaw -90°): nothing is within 45°, so Forward does nothing.
    expect(selectFacingNeighbor(center, facing(-90 * DEG), nodes, world).ok).toBe(false);
    // Facing +Z, Forward follows the port labelled "north".
    const turned = selectFacingNeighbor(center, facing(Math.PI), nodes, world);
    expect(turned.ok && turned.value.port).toBe("north");
  });

  it("rejects an edge whose swept eye path is blocked and with no detour", () => {
    const sealed = makeWorld({ floors: [[-6, -6, 6, 6]], obstacles: [box([-6, 0, -2.2], [6, 4, -1.8])] });
    expect(selectFacingNeighbor(center, facing(0), nodes, sealed).ok).toBe(false);
  });
});

describe("floor union and capsule collision (spec §3)", () => {
  it("cancels internal seams, keeping only exposed union edges, holes and components", () => {
    expect(unionBoundaryEdges([
      { minX: 0, minZ: 0, maxX: 2, maxZ: 2 }, { minX: 2, minZ: 0, maxX: 4, maxZ: 2 },
    ])).toHaveLength(4);
    expect(unionBoundaryEdges([
      { minX: 0, minZ: 0, maxX: 2.5, maxZ: 2 }, { minX: 2, minZ: 0, maxX: 4, maxZ: 2 },
    ])).toHaveLength(4);
    // Ring of four rectangles around a 2 × 2 hole: 4 outer + 4 inner edges.
    expect(unionBoundaryEdges([
      { minX: 0, minZ: 0, maxX: 6, maxZ: 2 }, { minX: 0, minZ: 4, maxX: 6, maxZ: 6 },
      { minX: 0, minZ: 2, maxX: 2, maxZ: 4 }, { minX: 4, minZ: 2, maxX: 6, maxZ: 4 },
    ])).toHaveLength(8);
    // Two disconnected components keep both boundaries.
    expect(unionBoundaryEdges([
      { minX: 0, minZ: 0, maxX: 1, maxZ: 1 }, { minX: 3, minZ: 0, maxX: 4, maxZ: 1 },
    ])).toHaveLength(8);
  });

  it("crosses adjacent and overlapping rectangles at full radius with no seam blocking", () => {
    for (const second of [[2, -1, 6, 1], [1.4, -1, 6, 1]] as const) {
      const world = makeWorld({ floors: [[-2, -1, 2, 1], second] });
      const end = walk(world, bodyAt(world, -1, 0), 1.8, 0, 2.5);
      expect(end.feet.x).toBeGreaterThan(3);
      // Hugging the side wall across the seam is equally unobstructed.
      const hugging = walk(world, bodyAt(world, -1, 1 - R), 1.8, 0, 2.5);
      expect(hugging.feet.x).toBeGreaterThan(3);
      expect(hugging.feet.z).toBeCloseTo(1 - R, 6);
    }
  });

  it("erodes by a disk: an L-corner clears along an arc, not a square, and a union hole stays closed", () => {
    const ell = makeWorld({ floors: [[0, 0, 4, 2], [0, 2, 2, 4]] });
    const feet = (x: number, z: number): Vector3 => new Vector3(x, SPEC.skin, z);
    // Re-entrant vertex at (2, 2). 0.283 m away diagonally is clear although both axis offsets are < R.
    expect(isFeetValid(ell, feet(1.8, 1.8))).toBe(true);
    expect(isFeetValid(ell, feet(1.85, 1.85))).toBe(false);
    // Rounding the corner keeps the capsule valid and gets it into the other arm.
    const around = walk(ell, bodyAt(ell, 3.2, 1.6), -1.2, 1.2, 4);
    expect(around.feet.z).toBeGreaterThan(2.5);
    expect(around.feet.x).toBeLessThan(2 - R + 1e-6);

    const ring = makeWorld({ floors: [[0, 0, 6, 2], [0, 4, 6, 6], [0, 2, 2, 4], [4, 2, 6, 4]] });
    expect(isFeetValid(ring, feet(3, 3))).toBe(false);
    const stopped = walk(ring, bodyAt(ring, 3, 1), 0, 1.8, 2);
    expect(stopped.feet.z).toBeLessThanOrEqual(2 - R + 1e-6);
    expect(stopped.feet.z).toBeGreaterThan(2 - R - 1e-4);
  });

  it("treats a too-narrow or corner-only connection as no portal", () => {
    // Two rooms joined by a corridor narrower than the capsule diameter.
    const narrow = makeWorld({ floors: [[-4, -2, -1, 2], [1, -2, 4, 2], [-1, -0.2, 1, 0.2]] });
    const blocked = walk(narrow, bodyAt(narrow, -2.5, 0), 1.8, 0, 3);
    expect(blocked.feet.x).toBeLessThan(-1);
    expect(walkComponentAt(narrow, new Vector3(-2.5, SPEC.skin, 0)))
      .not.toBe(walkComponentAt(narrow, new Vector3(2.5, SPEC.skin, 0)));

    const wide = makeWorld({ floors: [[-4, -2, -1, 2], [1, -2, 4, 2], [-1, -0.35, 1, 0.35]] });
    expect(walk(wide, bodyAt(wide, -2.5, 0), 1.8, 0, 3).feet.x).toBeGreaterThan(1.5);
    expect(walkComponentAt(wide, new Vector3(-2.5, SPEC.skin, 0)))
      .toBe(walkComponentAt(wide, new Vector3(2.5, SPEC.skin, 0)));

    // Rooms touching at a single corner point: disconnected.
    const corner = makeWorld({ floors: [[-3, -3, 0, 0], [0, 0, 3, 3]] });
    expect(walk(corner, bodyAt(corner, -1, -1), 1.3, 1.3, 3).feet.x).toBeLessThan(0);
  });

  it("blocks under a low ceiling and passes under sufficient headroom", () => {
    const low = makeWorld({ floors: [[-4, -1, 4, 1]], obstacles: [box([0, 1.5, -1], [1, 2.6, 1])] });
    expect(walk(low, bodyAt(low, -2, 0), 1.8, 0, 3).feet.x).toBeLessThanOrEqual(-R + 1e-6);
    const high = makeWorld({ floors: [[-4, -1, 4, 1]], obstacles: [box([0, 1.85, -1], [1, 2.6, 1])] });
    expect(walk(high, bodyAt(high, -2, 0), 1.8, 0, 3).feet.x).toBeGreaterThan(2);
  });

  it("computes the exact capsule–AABB MTV including the centre-inside (d = 0) case", () => {
    const solid = box([0, 0, 0], [1, 2, 1]);
    expect(capsuleBoxMtv(new Vector3(-1, 0, 0.5), solid, SPEC, new Vector3())).toBeNull();
    // Just touching within ε is contact, not penetration.
    expect(capsuleBoxMtv(new Vector3(-R, 0, 0.5), solid, SPEC, new Vector3())).toBeNull();

    const shallow = capsuleBoxMtv(new Vector3(-0.1, 0, 0.5), solid, SPEC, new Vector3())!;
    expect(shallow.normal.x).toBeCloseTo(-1, 12);
    expect(shallow.depth).toBeCloseTo(R - 0.1, 12);

    // Capsule centre inside the Y-expanded box: nearest face distance + R.
    const inside = capsuleBoxMtv(new Vector3(0.2, 0, 0.5), solid, SPEC, new Vector3())!;
    expect(inside.normal.toArray()).toEqual([-1, 0, 0]);
    expect(inside.depth).toBeCloseTo(0.2 + R, 12);
    // Exact tie between -X and -Z faces resolves to the normal most opposing the attempted motion.
    const tieTowardZ = capsuleBoxMtv(new Vector3(0.2, 0, 0.2), solid, SPEC, new Vector3(0, 0, 1))!;
    expect(tieTowardZ.normal.toArray()).toEqual([0, 0, -1]);
    const tieTowardX = capsuleBoxMtv(new Vector3(0.2, 0, 0.2), solid, SPEC, new Vector3(1, 0, 0))!;
    expect(tieTowardX.normal.toArray()).toEqual([-1, 0, 0]);
    // No motion: fixed X/Y/Z, -/+ order.
    expect(capsuleBoxMtv(new Vector3(0.2, 0, 0.2), solid, SPEC, new Vector3())!.normal.toArray()).toEqual([-1, 0, 0]);
    // Applying the MTV separates the capsule.
    const resolved = new Vector3(0.2, 0, 0.5).addScaledVector(inside.normal, inside.depth + 1e-9);
    expect(capsuleBoxMtv(resolved, solid, SPEC, new Vector3())).toBeNull();

    // Rounded corner: diagonal approach to a vertical box edge is measured radially.
    const cornerHit = capsuleBoxMtv(new Vector3(-0.1, 0, -0.1), solid, SPEC, new Vector3())!;
    expect(cornerHit.depth).toBeCloseTo(R - Math.hypot(0.1, 0.1), 12);
  });

  it("projects multi-contact slides onto the feasible cone and never re-penetrates a two-wall corner", () => {
    const nx = new Vector3(1, 0, 0);
    const nz = new Vector3(0, 0, 1);
    expect(projectOntoContactCone(new Vector3(-1, 0, -1), [nx, nz]).length()).toBeLessThan(1e-12);
    expect(projectOntoContactCone(new Vector3(-1, 0, 2), [nx, nz]).toArray()).toEqual([0, 0, 2]);
    expect(projectOntoContactCone(new Vector3(1, 0, 2), [nx, nz]).toArray()).toEqual([1, 0, 2]);
    const oblique = new Vector3(1, 0, 1).normalize();
    const slid = projectOntoContactCone(new Vector3(-1, 0, 0), [oblique]);
    expect(slid.dot(oblique)).toBeCloseTo(0, 12);

    const world = makeWorld({
      floors: [[-4, -4, 4, 4]],
      obstacles: [box([-4, 0, -4], [-2, 3, 4]), box([-4, 0, -4], [4, 3, -2])],
    });
    const cornered = walk(world, bodyAt(world, 0, 0), -1.5, -1.5, 3);
    expect(cornered.feet.x).toBeCloseTo(-2 + R, 5);
    expect(cornered.feet.z).toBeCloseTo(-2 + R, 5);
    expect(cornered.velocity.length()).toBeLessThan(1e-6);
    // Leaving the corner along one wall is not blocked by the other.
    const escaped = walk(world, cornered, 1.8, -1.8, 1);
    expect(escaped.feet.x).toBeGreaterThan(-1);
    expect(escaped.feet.z).toBeCloseTo(-2 + R, 5);
  });

  it("never tunnels through a thin wall, in a sweep or in one oversized tick", () => {
    const world = makeWorld({ floors: [[-5, -2, 5, 2]], obstacles: [box([1, 0, -2], [1.02, 3, 2])] });
    const sweep = sweepCapsule(world, new Vector3(-2, SPEC.skin, 0), new Vector3(6, 0, 0), SPEC);
    expect(sweep.t).toBeLessThan(1);
    expect(-2 + 6 * sweep.t).toBeLessThanOrEqual(1 - R + 1e-9);
    expect(-2 + 6 * sweep.t).toBeGreaterThan(1 - R - 1e-6);
    expect(sweep.contact?.solidId).toBe("obstacle:0");
    expect(sweepCapsule(world, new Vector3(-2, SPEC.skin, 0), new Vector3(0, 0, 1), SPEC).t).toBe(1);

    const start: CapsuleState = { feet: new Vector3(-2, SPEC.skin, 0), velocity: new Vector3(50, 0, 0), supportId: "s0" };
    const jumped = advanceCapsule(world, start, new Vector3(50, 0, 0), 0.5, SPEC);
    expect(jumped.ok).toBe(true);
    if (jumped.ok) expect(jumped.value.feet.x).toBeLessThanOrEqual(1 - R + 1e-9);
  });

  it("slides along a wall, keeps tangent motion from a touching contact and removes inward velocity", () => {
    const world = makeWorld({ floors: [[-5, -3, 5, 3]], obstacles: [box([2, 0, -3], [3, 3, 3])] });
    const slid = walk(world, bodyAt(world, 0, 0), 1.6, 1.2, 1.5);
    expect(slid.feet.x).toBeCloseTo(2 - R, 5);
    expect(slid.feet.z).toBeGreaterThan(1.2);
    expect(slid.velocity.x).toBeLessThan(1e-6);
    const tangent = walk(world, slid, 0, -1.8, 0.5);
    expect(tangent.feet.x).toBeCloseTo(2 - R, 5);
    expect(tangent.feet.z).toBeLessThan(slid.feet.z - 0.5);
  });

  it("climbs a legal 0.28 m step, rejects a 0.31 m step, and steps back down", () => {
    const legal = makeWorld({ floors: [[-3, -1, 0, 1, 0], [0, -1, 3, 1, 0.28]], links: [[0, 1]] });
    expect(legal.diagnostics).toEqual([]);
    const up = walk(legal, bodyAt(legal, -2, 0), 1.8, 0, 2);
    expect(up.feet.x).toBeGreaterThan(1);
    expect(up.feet.y).toBeCloseTo(0.28 + SPEC.skin, 9);
    expect(up.supportId).toBe("s1");
    const down = walk(legal, up, -1.8, 0, 2);
    expect(down.feet.x).toBeLessThan(-1);
    expect(down.feet.y).toBeCloseTo(SPEC.skin, 9);

    // A declared physical riser solid does not defeat the step.
    const withRiser = makeWorld({
      floors: [[-3, -1, 0, 1, 0], [0, -1, 3, 1, 0.28]], links: [[0, 1]],
      extraSolids: [box([0, 0, -1], [3, 0.28, 1])],
    });
    expect(walk(withRiser, bodyAt(withRiser, -2, 0), 1.8, 0, 2).feet.y).toBeCloseTo(0.28 + SPEC.skin, 9);

    const tall = makeWorld({ floors: [[-3, -1, 0, 1, 0], [0, -1, 3, 1, 0.31]], links: [[0, 1]] });
    expect(tall.diagnostics.some((d) => d.includes("exceeds") && d.includes("step limit"))).toBe(true);
    const refused = walk(tall, bodyAt(tall, -2, 0), 1.8, 0, 2);
    expect(refused.feet.x).toBeLessThanOrEqual(-R + 1e-6);
    expect(refused.feet.y).toBeCloseTo(SPEC.skin, 9);
    // From the top of the too-tall step the ledge is not walked off either.
    const top = walk(tall, bodyAt(tall, 2, 0, 0.31), -1.8, 0, 2);
    expect(top.feet.x).toBeGreaterThanOrEqual(R - 1e-6);
    expect(top.feet.y).toBeCloseTo(0.31 + SPEC.skin, 9);

    // A legal rise under a ceiling that leaves no headroom on the tread is rejected.
    const capped = makeWorld({
      floors: [[-3, -1, 0, 1, 0], [0, -1, 3, 1, 0.28]], links: [[0, 1]],
      obstacles: [box([-1, 1.9, -1], [3, 2.6, 1])],
    });
    const stuck = walk(capped, bodyAt(capped, -2, 0), 1.8, 0, 2);
    expect(stuck.feet.y).toBeCloseTo(SPEC.skin, 9);
    expect(stuck.feet.x).toBeLessThan(0);
  });

  it("rejects supports outside their floor envelope and unsupported start poses", () => {
    const bounds = boundsOf({ floors: [[-2, -2, 2, 2]] });
    const bad = compileCollisionWorld(bounds, {
      supports: [{ id: "floating", floorIndex: 0, y: 1.5, minXZ: [-2, -2], maxXZ: [2, 2] }],
      stepLinks: [], extraSolids: [],
    });
    expect(bad.ok).toBe(false);
    const world = makeWorld({ floors: [[-2, -2, 2, 2]] });
    const airborne: CapsuleState = { feet: new Vector3(0, 0.5, 0), velocity: new Vector3(), supportId: "s0" };
    expect(advanceCapsule(world, airborne, new Vector3(1, 0, 0), 1 / 120).ok).toBe(false);
    expect(isFeetValid(world, new Vector3(Number.NaN, 0, 0))).toBe(false);
  });
});

describe("global placement and eye paths (spec §3–§4)", () => {
  const blocked: WorldDef = { floors: [[-5, -5, 5, 5]], obstacles: [box([-0.5, 0, -0.5], [0.5, 1.2, 0.5])] };

  it("projects an obstructed eye to the nearest feasible capsule placement within 1 m", () => {
    const world = makeWorld(blocked);
    const centre = nearestSafeFeet(world, new Vector3(0.1, 1.65, 0));
    expect(centre.ok).toBe(true);
    if (centre.ok) {
      // Nearest exit of the rounded forbidden region is through the +X face.
      expect(centre.value.feet.x).toBeCloseTo(0.5 + R, 3);
      expect(centre.value.feet.z).toBeCloseTo(0, 6);
      expect(isFeetValid(world, centre.value.feet)).toBe(true);
    }
    // Outside the rectangle but inside its rounded corner: pushed radially from the corner.
    const corner = nearestSafeFeet(world, new Vector3(0.6, 1.65, 0.6));
    expect(corner.ok).toBe(true);
    if (corner.ok) {
      expect(Math.hypot(corner.value.feet.x - 0.5, corner.value.feet.z - 0.5)).toBeCloseTo(R, 3);
      expect(corner.value.feet.x).toBeCloseTo(corner.value.feet.z, 6);
    }
    // Unobstructed projection is returned unchanged with the skin offset.
    const free = nearestSafeFeet(world, new Vector3(3, 1.65, 3));
    expect(free.ok && free.value.feet.toArray()).toEqual([3, SPEC.skin, 3]);
  });

  it("uses boundary intersections when two forbidden regions overlap, and fails beyond the limits", () => {
    // Eye in the notch between an obstacle and the wall: the answer lies on both boundaries.
    const world = makeWorld({ floors: [[-5, -5, 5, 5]], obstacles: [box([-1, 0, 4.2], [1, 2, 5])] });
    const wedged = nearestSafeFeet(world, new Vector3(1.1, 1.65, 4.9));
    expect(wedged.ok).toBe(true);
    if (wedged.ok) {
      expect(isFeetValid(world, wedged.value.feet)).toBe(true);
      expect(wedged.value.feet.z).toBeLessThanOrEqual(5 - R + 1e-3);
      expect(wedged.value.feet.x).toBeGreaterThanOrEqual(1 + R - 1e-3);
      expect(wedged.value.feet.distanceTo(new Vector3(1.1, SPEC.skin, 4.9))).toBeLessThan(0.26);
    }
    const big = makeWorld({ floors: [[-6, -6, 6, 6]], obstacles: [box([-2, 0, -2], [2, 2, 2])] });
    expect(nearestSafeFeet(big, new Vector3(0, 1.65, 0)).ok).toBe(false); // > 1 m horizontal recovery
    expect(nearestSafeFeet(big, new Vector3(4, 2.6, 4)).ok).toBe(false); // > 0.75 m eye-height correction
    expect(nearestSafeFeet(big, new Vector3(40, 1.65, 0)).ok).toBe(false);
  });

  it("plans straight, detoured and failed camera paths with exact re-validation", () => {
    const radius = 0.16;
    const open = makeWorld({ floors: [[-5, -5, 5, 5]] });
    const straight = planEyePath(open, new Vector3(-3, 1.6, 0), new Vector3(3, 1.8, 0), radius);
    expect(straight.ok && straight.value.points).toHaveLength(2);

    // A pillar on the line forces a detour around it; over a low table the straight line is kept.
    const pillar = makeWorld({ floors: [[-5, -5, 5, 5]], obstacles: [box([-0.5, 0, -1], [0.5, 3, 1])] });
    const detour = planEyePath(pillar, new Vector3(-3, 1.6, 0), new Vector3(3, 1.6, 0), radius);
    expect(detour.ok).toBe(true);
    if (detour.ok) {
      expect(detour.value.points.length).toBeGreaterThan(2);
      expect(detour.value.length).toBeGreaterThan(6);
      expect(detour.value.length).toBeLessThan(7.5);
      expect(detour.value.revision).toBe(pillar.revision);
      for (const point of detour.value.points) expect(isEyeClear(pillar, point, radius)).toBe(true);
    }
    const table = makeWorld({ floors: [[-5, -5, 5, 5]], obstacles: [box([-0.5, 0, -1], [0.5, 1, 1])] });
    const over = planEyePath(table, new Vector3(-3, 1.6, 0), new Vector3(3, 1.6, 0), radius);
    expect(over.ok && over.value.points).toHaveLength(2);

    // A full-width wall: no path. An embedded end point: no path.
    const wall = makeWorld({ floors: [[-5, -5, 5, 5]], obstacles: [box([-0.1, 0, -5], [0.1, 4, 5])] });
    expect(planEyePath(wall, new Vector3(-3, 1.6, 0), new Vector3(3, 1.6, 0), radius).ok).toBe(false);
    expect(planEyePath(pillar, new Vector3(0, 1.6, 0), new Vector3(3, 1.6, 0), radius).ok).toBe(false);
    expect(planEyePath(open, new Vector3(-3, 1.6, 0), new Vector3(30, 1.6, 0), radius).ok).toBe(false);
  });
});

describe("zero-snap mode transitions (spec §4)", () => {
  const room: WorldDef = { floors: [[-5, -5, 5, 5]], obstacles: [box([-0.6, 0, -0.6], [0.6, 1.1, 0.6])], spawn: [3, 0, 3] };

  it("Classic → Free keeps the rendered pose on frame 0, preserves yaw AND pitch, and converts eye height", () => {
    // Node above the table at an elevated eye: its vertical projection is obstructed.
    const zone = zoneOf(room, [
      node("over_table", [0.2, 2.1, 0], 0.4, -0.25, { east: "side" }),
      node("side", [3, 1.6, 0], 0, 0, { west: "over_table" }),
    ]);
    const controller = new DualNavController({ zone, startNodeId: "over_table" });
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: 0.3, pitch: 0.1 } });
    const before = snapshotPose(controller.pose);
    expect(before.eye.toArray()).toEqual([0.2, 2.1, 0]);

    const toggled = controller.toggleMode();
    expect(toggled).toEqual({ ok: true, value: "free" });
    expect(controller.state).toBe("transition");
    expect(controller.navMode).toBe("free");
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
    expect(controller.pose.quaternion.toArray()).toEqual(before.quaternion.toArray());
    controller.update(0, IDLE);
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);

    let previous = controller.pose.eye.clone();
    for (let i = 0; i < 400 && controller.state === "transition"; i++) {
      controller.update(1 / 120, IDLE);
      // Orientation is preserved exactly; the eye moves continuously (no snap).
      expect(quaternionDistance(controller.pose.quaternion, before.quaternion)).toBeLessThan(1e-15);
      expect(controller.pose.eye.distanceTo(previous)).toBeLessThan(0.05);
      previous = controller.pose.eye.clone();
    }
    expect(controller.state).toBe("free");
    const body = controller.capsuleState!;
    expect(isFeetValid(controller.collisionWorld!, body.feet)).toBe(true);
    expect(body.feet.y).toBeCloseTo(SPEC.skin, 12);
    expect(controller.pose.eye.y).toBeCloseTo(SPEC.skin + SPEC.eyeHeight, 12);
    // Obstructed projection resolved to the nearest clear spot within the 1 m limit.
    const recovered = Math.hypot(body.feet.x - 0.2, body.feet.z);
    expect(recovered).toBeGreaterThan(0.3);
    expect(recovered).toBeLessThanOrEqual(1);
    expect(quaternionDistance(controller.pose.quaternion, before.quaternion)).toBeLessThan(1e-15);
  });

  it("refuses Classic → Free when no placement exists and stays in Classic", () => {
    const zone = zoneOf(
      { floors: [[-6, -6, 6, 6]], obstacles: [box([-2, 0, -2], [2, 1.2, 2])], spawn: [4, 0, 4] },
      [node("island", [0, 1.7, 0])],
    );
    const controller = new DualNavController({ zone });
    const before = snapshotPose(controller.pose);
    const result = controller.toggleMode();
    expect(result.ok).toBe(false);
    expect(controller.state).toBe("classic");
    expect(controller.navMode).toBe("classic");
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
    expect(controller.diagnostics.some((d) => d.includes("Classic → Free"))).toBe(true);
  });

  it("refuses Classic → Free from an eye embedded in a solid", () => {
    const world = makeWorld(room);
    const embedded: Pose = { eye: new Vector3(0, 0.8, 0), quaternion: new Quaternion() };
    expect(planClassicToFree(world, embedded).ok).toBe(false);
  });

  it("Free → Classic skips the nearest node through a wall and picks a reachable one by score", () => {
    // Wall at x in [1, 1.2] with a doorway far to the north; the body stands just west of it.
    const def: WorldDef = {
      floors: [[-6, -6, 6, 6]],
      obstacles: [box([1, 0, -4], [1.2, 3, 6])],
      spawn: [-3, 0, 0],
    };
    const world = makeWorld(def);
    const nodes = [
      node("behind_wall", [1.8, 1.62, 0], 0, 0),
      node("same_side", [-3.5, 1.62, 0.5], 0, 0),
    ];
    const body: CapsuleState = { feet: new Vector3(0.4, SPEC.skin, 0), velocity: new Vector3(), supportId: "s0" };
    const pose: Pose = { eye: new Vector3(0.4, SPEC.skin + SPEC.eyeHeight, 0), quaternion: quaternionFromLook({ yaw: 0, pitch: 0 }) };
    // Euclidean nearest is behind_wall (1.4 m) but its validated path detours through the doorway.
    const picked = selectReachableNode(world, body, pose, nodes);
    expect(picked.ok && picked.value.node.nodeId).toBe("same_side");
    if (picked.ok) expect(picked.value.score).toBeLessThan(4.5);

    // A node sealed in a pocket the capsule cannot reach is never selected.
    const sealedDef: WorldDef = {
      floors: [[-6, -6, 6, 6]],
      obstacles: [box([1, 0, -6], [1.2, 3, 6])],
      spawn: [-3, 0, 0],
    };
    const sealed = makeWorld(sealedDef);
    const onlyBehind = selectReachableNode(sealed, body, pose, [nodes[0]!]);
    expect(onlyBehind.ok).toBe(false);
    expect(planFreeToClassic(sealed, body, pose, [nodes[0]!]).ok).toBe(false);
  });

  it("Free → Classic never snaps on frame 0, clamps on arrival and stores the relative pan", () => {
    const zone = zoneOf({ floors: [[-5, -5, 5, 5]], spawn: [0, 0, 2] }, [
      node("rail", [0, 1.7, 0], 0, -0.1, {}, { yaw: [-0.5, 0.5], pitch: [-0.3, 0.3] }),
    ]);
    const controller = new DualNavController({ zone, initialMode: "free" });
    expect(controller.state).toBe("free");
    // Look far outside the node's yaw range (120° left) and steeply up, then walk a little.
    controller.update(1 / 60, { walk: { forward: 0, strafe: 0 }, brisk: false, lookDelta: { yaw: 120 * DEG, pitch: 0.9 } });
    for (let i = 0; i < 30; i++) controller.update(1 / 60, { ...IDLE, walk: { forward: 1, strafe: 0 } });
    const before = snapshotPose(controller.pose);

    expect(controller.toggleMode()).toEqual({ ok: true, value: "classic" });
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
    expect(controller.pose.quaternion.toArray()).toEqual(before.quaternion.toArray());
    let previous = snapshotPose(controller.pose);
    for (let i = 0; i < 400 && controller.state === "transition"; i++) {
      controller.update(1 / 120, IDLE);
      expect(Math.abs(rollOfQuaternion(controller.pose.quaternion))).toBeLessThan(1e-9);
      expect(controller.pose.eye.distanceTo(previous.eye)).toBeLessThan(0.08);
      expect(quaternionDistance(controller.pose.quaternion, previous.quaternion)).toBeLessThan(0.002);
      previous = snapshotPose(controller.pose);
    }
    expect(controller.state).toBe("classic");
    expect(controller.currentNodeId).toBe("rail");
    expect(controller.pose.eye.toArray()).toEqual([0, 1.7, 0]);
    const arrived = lookFromQuaternion(controller.pose.quaternion, 0);
    expect(arrived.yaw).toBeCloseTo(0.5, 9); // clamped to the yaw bound
    expect(arrived.pitch).toBeCloseTo(-0.1 + 0.3, 9); // clamped to the pitch bound
    expect(controller.snapshot().pan).toEqual({ yaw: 0.5, pitch: 0.3 });
    // The stored pan is stable: idle frames do not drift.
    controller.update(1 / 60, IDLE);
    expect(lookFromQuaternion(controller.pose.quaternion, 0).yaw).toBeCloseTo(0.5, 9);
  });

  it("selects the equivalent yaw (±2π) that minimises orientation error for an offset pan range", () => {
    const world = makeWorld({ floors: [[-5, -5, 5, 5]] });
    // Range does not contain the principal wrapped difference: base yaw 170°, range [0.2, 0.6].
    const offset = node("offset", [0, 1.62, 0], 170 * DEG, 0, {}, { yaw: [0.2, 0.6], pitch: [-0.3, 0.3] });
    const body: CapsuleState = { feet: new Vector3(1, SPEC.skin, 1), velocity: new Vector3(), supportId: "s0" };
    const pose: Pose = { eye: new Vector3(1, SPEC.skin + SPEC.eyeHeight, 1), quaternion: quaternionFromLook({ yaw: -160 * DEG, pitch: 0 }) };
    const picked = selectReachableNode(world, body, pose, [offset]);
    expect(picked.ok).toBe(true);
    // wrap(-160° - 170°) = 30° = 0.5236 rad lies inside [0.2, 0.6]: no clamping, zero error.
    if (picked.ok) expect(picked.value.relativeLook.yaw).toBeCloseTo(30 * DEG, 9);
  });

  it("samples transitions from immutable end points along the path by smoothstep arc length", () => {
    const from: Pose = { eye: new Vector3(0, 1.6, 0), quaternion: quaternionFromLook({ yaw: 0, pitch: 0.3 }) };
    const to: Pose = { eye: new Vector3(4, 1.6, 3), quaternion: quaternionFromLook({ yaw: 90 * DEG, pitch: -0.2 }) };
    const plan = {
      from, to,
      path: { points: [from.eye.clone(), new Vector3(4, 1.6, 0), to.eye.clone()], length: 7, revision: 1 },
      duration: 0.35, orientation: "horizon-slerp" as const, destination: "classic" as const,
    };
    expect(sampleTransition(plan, 0).eye.toArray()).toEqual([0, 1.6, 0]);
    expect(sampleTransition(plan, 0.35).eye.toArray()).toEqual([4, 1.6, 3]);
    expect(sampleTransition(plan, 99).eye.toArray()).toEqual([4, 1.6, 3]);
    const mid = sampleTransition(plan, 0.175);
    expect(mid.eye.x).toBeCloseTo(3.5, 12); // e = 0.5 → 3.5 m along the polyline, before the corner
    expect(mid.eye.z).toBeCloseTo(0, 12);
    const late = sampleTransition(plan, 0.3);
    expect(late.eye.x).toBeCloseTo(4, 12); // past the corner, never cutting it
    expect(late.eye.z).toBeGreaterThan(0);
    for (let i = 0; i <= 35; i++) {
      expect(Math.abs(rollOfQuaternion(sampleTransition(plan, i / 100).quaternion))).toBeLessThan(1e-9);
    }
    // Mutating the live pose after planning cannot change a sample.
    from.eye.set(9, 9, 9);
    expect(sampleTransition(plan, 0).eye.toArray()).toEqual([9, 9, 9]); // caller-owned plan objects are the snapshot…
    const controllerPlan = planClassicToFree(makeWorld({ floors: [[-5, -5, 5, 5]] }), to);
    expect(controllerPlan.ok).toBe(true);
    if (controllerPlan.ok) {
      to.eye.set(0, 0, 0); // …while engine-built plans clone their end points.
      expect(controllerPlan.value.transition.from.eye.toArray()).toEqual([4, 1.6, 3]);
    }
  });
});

describe("DualNavController state machine (spec §2, §4, §5)", () => {
  const def: WorldDef = { floors: [[-6, -6, 6, 6]], spawn: [0, 0, 4] };
  const hotspot: HotspotAnchor3D = {
    hotspotId: "hotspot_test_clue", position: [0, 1.0, -5], interactionRadiusMeters: 2,
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
  };
  const far: HotspotAnchor3D = { ...hotspot, hotspotId: "hotspot_far", position: [5, 1, 5] };
  const nodes = (): CameraNodeTransform[] => [
    node("a", [0, 1.65, 4], 0, 0, { north: "b", east: "c" }, { yaw: [-0.6, 0.6], pitch: [-0.4, 0.4] }),
    node("b", [0, 1.65, -3.5], 0, -0.1, { south: "a" }),
    node("c", [4, 1.65, 4], -90 * DEG, 0, { west: "a" }),
  ];
  const make = (options: Partial<ConstructorParameters<typeof DualNavController>[0]> = {}): DualNavController =>
    new DualNavController({ zone: zoneOf(def, nodes(), [hotspot, far]), startNodeId: "a", ...options });

  it("glides node to node with facing-aware steps, 0.35 s minimum and a 6 m/s average cap", () => {
    const controller = make();
    expect(controller.availableSteps()).toEqual([
      { direction: "forward", port: "north", targetId: "b" },
      { direction: "right", port: "east", targetId: "c" },
    ]);
    expect(controller.step("back").ok).toBe(false);
    const stepped = controller.step("forward");
    expect(stepped).toEqual({ ok: true, value: { targetId: "b" } });
    expect(controller.state).toBe("transition");
    expect(controller.step("forward").ok).toBe(false); // edge-triggered: no re-entry mid-glide
    // 7.5 m path → D = max(0.35, 7.5 / 6) = 1.25 s.
    let elapsed = 0;
    while (controller.state === "transition") { controller.update(1 / 60, IDLE); elapsed += 1 / 60; }
    expect(elapsed).toBeGreaterThan(1.24);
    expect(elapsed).toBeLessThan(1.3);
    expect(controller.currentNodeId).toBe("b");
    expect(controller.pose.eye.toArray()).toEqual([0, 1.65, -3.5]);
    expect(lookFromQuaternion(controller.pose.quaternion, 0).pitch).toBeCloseTo(-0.1, 12);

    expect(controller.goToNode("c").ok).toBe(false); // not an authored neighbor of b
    expect(controller.goToNode("a").ok).toBe(true);
    settle(controller);
    expect(controller.currentNodeId).toBe("a");
  });

  it("applies pan input and quarter turns inside the authored bounds", () => {
    const controller = make();
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: 0.2, pitch: -0.1 } });
    let look = lookFromQuaternion(controller.pose.quaternion, 0);
    expect(look.yaw).toBeCloseTo(0.2, 9);
    expect(look.pitch).toBeCloseTo(-0.1, 9);
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: 5, pitch: -5 } });
    look = lookFromQuaternion(controller.pose.quaternion, 0);
    expect(look.yaw).toBeCloseTo(0.6, 9);
    expect(look.pitch).toBeCloseTo(-0.4, 9);
    // R1 (right) is a full quarter turn: the facing rotates 90° toward negative yaw and the
    // free pan recentres, even though the authored pan range alone stops at -0.6.
    controller.turnQuarter(1);
    for (let i = 0; i < 120; i++) controller.update(1 / 60, IDLE);
    look = lookFromQuaternion(controller.pose.quaternion, 0);
    expect(look.yaw).toBeCloseTo(-Math.PI / 2, 5);
    expect(look.pitch).toBeCloseTo(-0.4, 6);
    expect(rollOfQuaternion(controller.pose.quaternion)).toBeLessThan(1e-9);
    expect(controller.snapshot().quarterTurns).toBe(-1);
    // Free pan is still limited to the authored range, now around the new facing.
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: 5, pitch: 0 } });
    expect(lookFromQuaternion(controller.pose.quaternion, 0).yaw).toBeCloseTo(-Math.PI / 2 + 0.6, 6);
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: -0.6, pitch: 0 } });
    // Facing east, the "east" neighbor (at +X) is now straight ahead.
    expect(controller.step("forward")).toEqual({ ok: true, value: { targetId: "c" } });
  });

  it("records only one pending mode for toggles during a transition", () => {
    const controller = make();
    expect(controller.toggleMode().ok).toBe(true);
    expect(controller.state).toBe("transition");
    // Two more toggles mid-transition: pending flips classic → free; net effect is "stay free".
    expect(controller.toggleMode()).toEqual({ ok: true, value: "classic" });
    expect(controller.toggleMode()).toEqual({ ok: true, value: "free" });
    settle(controller);
    expect(controller.state).toBe("free");
    expect(controller.navMode).toBe("free");

    // One toggle mid-transition: the running transition completes, then exactly one return transfer runs.
    expect(controller.toggleMode()).toEqual({ ok: true, value: "classic" });
    expect(controller.toggleMode()).toEqual({ ok: true, value: "free" });
    let changes = 0;
    const off = controller.onChange(() => { changes++; });
    settle(controller);
    off();
    expect(controller.state).toBe("free");
    expect(isFeetValid(controller.collisionWorld!, controller.capsuleState!.feet)).toBe(true);
    expect(changes).toBe(3); // arrive classic, start the one return transfer, arrive free — never a third trip
    // Step requests are refused while a transition runs and in Free-Roam.
    expect(controller.step("forward").ok).toBe(false);
  });

  it("invalidates a pending transition on zone load and restores validated snapshots only", () => {
    const controller = make();
    controller.toggleMode();
    controller.update(1 / 60, IDLE);
    expect(controller.state).toBe("transition");
    const revision = controller.revision;
    const other = zoneOf({ floors: [[-3, -3, 3, 3]], spawn: [0, 0, 1] }, [node("solo", [0, 1.6, 1])], [], "zone_other");
    controller.loadZone(other);
    expect(controller.revision).toBe(revision + 1);
    expect(controller.state).toBe("classic");
    expect(controller.zoneId).toBe("zone_other");
    expect(controller.currentNodeId).toBe("solo");
    controller.update(1, IDLE);
    expect(controller.pose.eye.toArray()).toEqual([0, 1.6, 1]);

    // Snapshots: wrong zone, missing node and invalid feet are rejected without mutating state.
    expect(controller.restore({ zoneId: "zone_test", mode: "classic", nodeId: "a", pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 }).ok).toBe(false);
    expect(controller.restore({ zoneId: "zone_other", mode: "classic", nodeId: "nope", pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 }).ok).toBe(false);
    expect(controller.restore({ zoneId: "zone_other", mode: "free", feet: [50, 0, 50], pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 }).ok).toBe(false);
    expect(controller.currentNodeId).toBe("solo");

    const free = controller.restore({ zoneId: "zone_other", mode: "free", feet: [1, SPEC.skin, -1], pan: { yaw: 0, pitch: 0 }, yaw: 0.7, pitch: 0.2 });
    expect(free.ok).toBe(true);
    expect(controller.state).toBe("free");
    const roundTrip = JSON.parse(JSON.stringify(controller.snapshot())) as ReturnType<DualNavController["snapshot"]>;
    expect(roundTrip).toMatchObject({ zoneId: "zone_other", mode: "free", feet: [1, SPEC.skin, -1], yaw: 0.7, pitch: 0.2 });
    controller.loadZone(other);
    expect(controller.restore(roundTrip).ok).toBe(true);
    expect(controller.pose.eye.toArray()).toEqual([1, SPEC.skin + SPEC.eyeHeight, -1]);
  });

  it("inspects with the non-dolly aim fallback and restores the full navigation snapshot", () => {
    const controller = make();
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: 0.3, pitch: 0.1 } });
    const before = snapshotPose(controller.pose);
    expect(controller.beginInspection("missing").ok).toBe(false);
    expect(controller.beginInspection("hotspot_test_clue").ok).toBe(true);
    expect(controller.inspectingHotspotId).toBe("hotspot_test_clue");
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0); // frame 0
    // Races: no mode toggle, no second inspection, no stepping while inspecting.
    expect(controller.toggleMode().ok).toBe(false);
    expect(controller.beginInspection("hotspot_far").ok).toBe(false);
    settle(controller);
    expect(controller.state).toBe("inspect");
    expect(controller.toggleMode().ok).toBe(false);
    expect(controller.step("forward").ok).toBe(false);
    // Point-only target: the eye does not dolly, it aims at the focus point.
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
    const aim = new Vector3(0, 0, -1).applyQuaternion(controller.pose.quaternion);
    const expected = new Vector3(0, 1.0, -5).sub(before.eye).normalize();
    expect(aim.distanceTo(expected)).toBeLessThan(1e-9);
    expect(Math.abs(rollOfQuaternion(controller.pose.quaternion))).toBeLessThan(1e-9);
    expect(controller.snapshot()).toMatchObject({ mode: "classic", nodeId: "a" });

    expect(controller.endInspection().ok).toBe(true);
    settle(controller);
    expect(controller.state).toBe("classic");
    expect(controller.inspectingHotspotId).toBeUndefined();
    expect(controller.currentNodeId).toBe("a");
    expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
    expect(quaternionDistance(controller.pose.quaternion, before.quaternion)).toBeLessThan(1e-12);
    expect(controller.endInspection().ok).toBe(false);
  });

  it("defers endInspection requested mid-transition and parks the Free-Roam capsule", () => {
    const controller = make({ initialMode: "free" });
    for (let i = 0; i < 20; i++) controller.update(1 / 60, { ...IDLE, walk: { forward: 1, strafe: 0.4 } });
    const feet = controller.capsuleState!.feet.clone();
    const before = snapshotPose(controller.pose);
    expect(controller.beginInspection("hotspot_test_clue").ok).toBe(true);
    expect(controller.endInspection().ok).toBe(true); // deferred until the close-up is reached
    expect(controller.state).toBe("transition");
    for (let i = 0; i < 2000 && (controller.state === "transition" || controller.state === "inspect"); i++) {
      controller.update(1 / 60, { ...IDLE, walk: { forward: 1, strafe: 0 } });
    }
    expect(controller.state).toBe("free");
    expect(controller.capsuleState!.feet.distanceTo(feet)).toBe(0); // parked for the whole close-up
    expect(controller.pose.eye.distanceTo(before.eye)).toBeLessThan(1e-12);
    expect(quaternionDistance(controller.pose.quaternion, before.quaternion)).toBeLessThan(1e-12);
  });

  it("frames a target with InspectionMeta at the fit distance through a swept-safe route", () => {
    const world = makeWorld({ floors: [[-6, -6, 6, 6]], obstacles: [box([-0.5, 0, -5.5], [0.5, 0.9, -4.5])] });
    const pose: Pose = { eye: new Vector3(0, 1.65, 2), quaternion: quaternionFromLook({ yaw: 0, pitch: 0 }) };
    const camera = { fov: 60, aspect: 16 / 9, near: 0.1 };
    const focus = new Vector3(0, 1.0, -5);
    const plan = planInspection(world, pose, hotspot, {
      focus, boundsRadius: 0.25, targetColliderIds: ["obstacle:0"],
    }, camera);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      const distance = 0.25 / (0.85 * Math.sin(30 * DEG));
      expect(plan.value.to.eye.distanceTo(focus)).toBeCloseTo(distance, 9);
      expect(plan.value.destination).toBe("inspect");
      expect(isEyeClear(world, plan.value.to.eye, 0.16)).toBe(true);
      const aim = new Vector3(0, 0, -1).applyQuaternion(plan.value.to.quaternion);
      expect(aim.distanceTo(focus.clone().sub(plan.value.to.eye).normalize())).toBeLessThan(1e-9);
      expect(plan.value.duration).toBeCloseTo(Math.max(0.35, plan.value.path.length / 6), 12);
    }
    // A blocking non-target solid on the sight line forces another candidate or the aim-only fallback;
    // the framing distance is never shortened.
    const occluded = makeWorld({
      floors: [[-6, -6, 6, 6]],
      obstacles: [box([-6, 0, -4.4], [6, 3, -4.2])],
    });
    const fallback = planInspection(occluded, pose, hotspot, { focus, boundsRadius: 0.25, targetColliderIds: [] }, camera);
    expect(fallback.ok).toBe(true);
    if (fallback.ok) {
      expect(fallback.value.to.eye.distanceTo(pose.eye)).toBe(0);
      expect(fallback.value.path.length).toBe(0);
    }
    // A partial wall is routed around through a validated detour instead of being ignored.
    const partial = makeWorld({ floors: [[-6, -6, 6, 6]], obstacles: [box([-3, 0, -4.4], [3, 3, -4.2])] });
    const around = planInspection(partial, pose, hotspot, { focus, boundsRadius: 0.25, targetColliderIds: [] }, camera);
    expect(around.ok).toBe(true);
    if (around.ok) {
      expect(around.value.path.points.length).toBeGreaterThan(2);
      expect(around.value.to.eye.z).toBeLessThan(-4.4 - 0.16);
      expect(around.value.to.eye.distanceTo(focus)).toBeCloseTo(0.25 / (0.85 * Math.sin(30 * DEG)), 9);
    }
  });

  it("reports nearby hotspots by activation radius and view, honouring eligibility", () => {
    const controller = make({ isHotspotEligible: (h) => h.hotspotId !== "hotspot_far" });
    expect(controller.nearbyHotspots()).toEqual([]); // 9 m away from node a
    expect(controller.visibleHotspots().map((h) => h.hotspot.hotspotId)).toEqual(["hotspot_test_clue"]);
    controller.step("forward");
    settle(controller);
    const near = controller.nearbyHotspots();
    expect(near.map((h) => h.hotspot.hotspotId)).toEqual(["hotspot_test_clue"]);
    expect(near[0]!.inView).toBe(true);
    expect(near[0]!.distance).toBeCloseTo(Math.hypot(0.65, 1.5), 9);
  });

  it("integrates the same simulated time at 30/60/120 Hz and discards stalled wall time", () => {
    const distanceAt = (hz: number): number => {
      const controller = make({ initialMode: "free" });
      const start = controller.capsuleState!.feet.clone();
      for (let i = 0; i < hz; i++) controller.update(1 / hz, { ...IDLE, walk: { forward: 1, strafe: 0 } });
      return controller.capsuleState!.feet.distanceTo(start);
    };
    const d30 = distanceAt(30);
    const d60 = distanceAt(60);
    const d120 = distanceAt(120);
    expect(Math.abs(d30 - d60)).toBeLessThan(0.02);
    expect(Math.abs(d120 - d60)).toBeLessThan(0.02);
    expect(d60).toBeGreaterThan(WALK_SPEED_MPS - 0.35);
    expect(d60).toBeLessThanOrEqual(WALK_SPEED_MPS + 1e-9);

    // A 5 s stall integrates at most 12 ticks (0.1 s) and leaves no backlog.
    const stalled = make({ initialMode: "free" });
    for (let i = 0; i < 60; i++) stalled.update(1 / 60, { ...IDLE, walk: { forward: 1, strafe: 0 } });
    const before = stalled.capsuleState!.feet.clone();
    stalled.update(5, { ...IDLE, walk: { forward: 1, strafe: 0 } });
    const jump = stalled.capsuleState!.feet.distanceTo(before);
    expect(jump).toBeLessThanOrEqual(WALK_SPEED_MPS * 0.1 + 1e-9);
    const afterStall = stalled.capsuleState!.feet.clone();
    stalled.update(0, IDLE);
    expect(stalled.capsuleState!.feet.distanceTo(afterStall)).toBe(0);
    // clearInput drops velocity so no hidden-tab motion resumes.
    stalled.clearInput();
    expect(stalled.capsuleState!.velocity.length()).toBe(0);
    // Diagonal input is radially normalised; brisk raises the speed to the run speed; pitch adds no speed.
    const diagonal = make({ initialMode: "free" });
    diagonal.update(1 / 60, { ...IDLE, lookDelta: { yaw: 0, pitch: 1.2 } });
    // 0.9 s: long enough to reach the run speed, short enough not to reach the 12 m room's wall.
    for (let i = 0; i < 54; i++) diagonal.update(1 / 60, { walk: { forward: 1, strafe: 1 }, brisk: true, lookDelta: { yaw: 0, pitch: 0 } });
    expect(diagonal.capsuleState!.velocity.length()).toBeCloseTo(BRISK_SPEED_MPS, 3);
    expect(diagonal.capsuleState!.velocity.y).toBe(0);
    expect(diagonal.capsuleState!.feet.y).toBeCloseTo(SPEC.skin, 12);
  });

  it("falls back safely for unusable start nodes and zones with no usable node", () => {
    const embedded = zoneOf(
      { floors: [[-4, -4, 4, 4]], obstacles: [box([-1, 0, -1], [1, 3, 1])], spawn: [3, 0, 3] },
      [node("inside_prop", [0, 1.6, 0], 0, 0, { east: "clear" }), node("clear", [3, 1.6, 0], 0, 0, { west: "inside_prop" })],
    );
    const strict = new DualNavController({ zone: embedded, startNodeId: "inside_prop" });
    expect(strict.currentNodeId).toBe("clear");
    expect(strict.diagnostics.some((d) => d.includes("inside_prop") && d.includes("disabled"))).toBe(true);
    expect(strict.goToNode("inside_prop").ok).toBe(false);
    expect(strict.availableSteps()).toEqual([]);

    // Explicit opt-in keeps the authored shot on the rail, exempting only the solid its eye overlaps.
    const trusted = new DualNavController({ zone: embedded, startNodeId: "inside_prop", embeddedNodePolicy: "trust-authored-shot" });
    expect(trusted.currentNodeId).toBe("inside_prop");
    expect(trusted.diagnostics.some((d) => d.includes("trust-authored-shot"))).toBe(true);
    expect(trusted.goToNode("clear").ok).toBe(true);
    settle(trusted);
    expect(trusted.currentNodeId).toBe("clear");

    const none = new DualNavController({
      zone: zoneOf({ floors: [[-4, -4, 4, 4]], obstacles: [box([-1, 0, -1], [1, 3, 1])], spawn: [3, 0, 3] }, [
        node("inside_prop", [0, 1.6, 0]),
      ]),
    });
    expect(none.currentNodeId).toBeUndefined();
    expect(none.pose.eye.toArray()).toEqual([3, SPEC.skin + SPEC.eyeHeight, 3]);
    expect(none.diagnostics.some((d) => d.includes("spawn-derived"))).toBe(true);
    none.update(1 / 60, IDLE);
    expect(none.toggleMode().ok).toBe(true); // Free-Roam is still reachable from the spawn-derived pose
  });
});

describe("real-zone audit across all 29 registered scenes (spec §8)", () => {
  const zones = Object.values(ZONE_SCENES).filter((zone): zone is NonNullable<typeof zone> => zone !== null);

  interface Audit { nodes: number; usable: number; edges: number; disabled: number; zonesFree: number; nodesFree: number; roundTrips: number }

  function audit(policy: "disable" | "trust-authored-shot"): Audit {
    const totals: Audit = { nodes: 0, usable: 0, edges: 0, disabled: 0, zonesFree: 0, nodesFree: 0, roundTrips: 0 };
    for (const zone of zones) {
      const controller = new DualNavController({ zone, embeddedNodePolicy: policy });
      const world = controller.collisionWorld;
      expect(world, `${zone.zoneId} must compile a collision world`).toBeDefined();
      if (!world) continue;
      let zoneFree = false;
      const home = (nodeId: string) =>
        controller.restore({ zoneId: zone.zoneId, mode: "classic", nodeId, pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 });
      for (const cameraNode of zone.cameraNodes) {
        totals.nodes++;
        const neighbors = Object.values(cameraNode.neighbors);
        totals.edges += neighbors.length;
        if (!home(cameraNode.nodeId).ok) { totals.disabled += neighbors.length; continue; }
        totals.usable++;
        for (const targetId of neighbors) {
          const glide = controller.goToNode(targetId);
          if (!glide.ok) { totals.disabled++; expect(controller.currentNodeId).toBe(cameraNode.nodeId); continue; }
          for (let i = 0; i < 1000 && controller.state === "transition"; i++) {
            controller.update(1 / 60, IDLE);
            expect(Math.abs(rollOfQuaternion(controller.pose.quaternion))).toBeLessThan(1e-6);
          }
          expect(controller.currentNodeId).toBe(targetId);
          expect(home(cameraNode.nodeId).ok).toBe(true);
        }
        // Classic → Free → Classic from every usable node; never commit an invalid pose.
        const before = snapshotPose(controller.pose);
        const toFree = controller.toggleMode();
        if (!toFree.ok) {
          expect(controller.state).toBe("classic");
          expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
          continue;
        }
        expect(controller.pose.eye.distanceTo(before.eye)).toBe(0);
        settle(controller);
        expect(controller.state).toBe("free");
        const body = controller.capsuleState!;
        expect(isFeetValid(world, body.feet), `${zone.zoneId}/${cameraNode.nodeId} free pose`).toBe(true);
        // Ordinary nodes recover within 1 m; an authored shot inside a prop's collision box may
        // need up to 3 m to clear that prop (still a validated, eased glide).
        const embedded = controller.diagnostics.some((d) => d.includes(`"${cameraNode.nodeId}" eye overlaps`));
        expect(Math.hypot(body.feet.x - cameraNode.position[0], body.feet.z - cameraNode.position[2]))
          .toBeLessThanOrEqual((embedded ? 3 : 1) + 1e-6);
        totals.nodesFree++;
        zoneFree = true;
        for (let i = 0; i < 30; i++) {
          controller.update(1 / 60, { ...IDLE, walk: { forward: 1, strafe: i % 2 ? 0.5 : -0.5 } });
          expect(isFeetValid(world, controller.capsuleState!.feet)).toBe(true);
        }
        if (controller.toggleMode().ok) {
          settle(controller);
          expect(controller.state).toBe("classic");
          expect(controller.currentNodeId).toBeDefined();
          totals.roundTrips++;
        } else {
          expect(controller.state).toBe("free");
        }
      }
      if (zoneFree) totals.zonesFree++;
    }
    return totals;
  }

  it("derives a reviewed flat support sidecar for every zone, plus authored treads where a zone has them", () => {
    expect(zones).toHaveLength(29);
    for (const zone of zones) {
      const geometry = deriveNavigationGeometry(zone.walkBounds, zone.zoneId);
      expect(geometry.ok, zone.zoneId).toBe(true);
      if (!geometry.ok) continue;
      const authored = AUTHORED_NAVIGATION[zone.zoneId];
      const derived = geometry.value.supports.filter((support) => /^floor\d+$/.test(support.id));
      const replaced = authored?.replacesDerivedFloors?.length ?? 0;
      expect(derived, zone.zoneId).toHaveLength(zone.walkBounds.floors.length - replaced);
      for (const support of derived) expect(support.y).toBe(zone.walkBounds.spawn[1]);
      if (!authored) {
        expect(geometry.value.supports).toHaveLength(zone.walkBounds.floors.length);
        expect(geometry.value.stepLinks).toEqual([]);
        continue;
      }
      // Hand-authored treads: every one compiles (inside its floor envelope) and every link is
      // an honoured step of at most 0.30 m.
      const compiled = compileCollisionWorld(zone.walkBounds, geometry.value);
      expect(compiled.ok, zone.zoneId).toBe(true);
      if (!compiled.ok) continue;
      expect(compiled.value.diagnostics.filter((d) => /rejected|ignored/.test(d)), zone.zoneId).toEqual([]);
      expect(compiled.value.patches).toHaveLength(geometry.value.supports.length);
      expect(new Set(compiled.value.patches.map((patch) => patch.group)).size, zone.zoneId).toBe(1);
    }
    expect(Object.keys(AUTHORED_NAVIGATION).sort()).toEqual([
      "zone_5a1_lands_end_terrace",
      "zone_6a_lagoon_pavilion",
    ]);
  });

  it("fails safe on the spec's known authored-geometry fixtures", () => {
    const strict = (zoneId: keyof typeof ZONE_SCENES): DualNavController => new DualNavController({ zone: ZONE_SCENES[zoneId]! });
    const classicAt = (controller: DualNavController, nodeId: string) =>
      controller.restore({ zoneId: controller.zoneId, mode: "classic", nodeId, pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 });

    // Eyes embedded in prop colliders: disabled with a diagnostic, never entered.
    for (const [zoneId, nodeId] of [
      ["zone_3a_cable_turnaround", "node_3a_turntable_center"],
      ["zone_5b2_1907_camera_obscura", "node_5b2_pneumatic_receiver_desk"],
      ["zone_1e_hidden_staircase", "staircase_dumbwaiter_access"],
    ] as const) {
      const controller = strict(zoneId);
      expect(classicAt(controller, nodeId).ok, nodeId).toBe(false);
      expect(controller.diagnostics.some((d) => d.includes(nodeId) && d.includes("disabled")), nodeId).toBe(true);
      expect(controller.currentNodeId).not.toBe(nodeId);
    }

    // Elevated stair shot over a broad floor envelope: the eye converts to standing height, no stair is inferred.
    const stairs = strict("zone_1e_hidden_staircase");
    expect(classicAt(stairs, "staircase_mid_landing").ok).toBe(true);
    expect(stairs.pose.eye.y).toBe(2.25);
    expect(stairs.toggleMode().ok).toBe(true);
    settle(stairs);
    expect(stairs.capsuleState!.feet.y).toBeCloseTo(SPEC.skin, 12);
    expect(stairs.pose.eye.y).toBeCloseTo(SPEC.skin + SPEC.eyeHeight, 12);

    // Node whose floor projection is inside the settee collider: nearest feasible placement, not the node point.
    const parlor = strict("zone_1a_parlor");
    expect(classicAt(parlor, "parlor_center_rug").ok).toBe(true);
    expect(parlor.toggleMode().ok).toBe(true);
    settle(parlor);
    const feet = parlor.capsuleState!.feet;
    expect(isFeetValid(parlor.collisionWorld!, feet)).toBe(true);
    const offset = Math.hypot(feet.x - 0, feet.z - 0.4);
    expect(offset).toBeGreaterThan(0.2);
    expect(offset).toBeLessThanOrEqual(1);
  });

  it("glides or disables every authored edge and round-trips Classic ↔ Free without an invalid pose", () => {
    const strict = audit("disable");
    const trusted = audit("trust-authored-shot");
    console.info(`[step3a audit] strict (default): ${JSON.stringify(strict)}`);
    console.info(`[step3a audit] trust-authored-shot: ${JSON.stringify(trusted)}`);

    // Palace (+2 nodes / +5 edges), Wharf (-1 edge), Alcatraz (+5 road nodes / +10 edges).
    // The legacy 7a room has no road, so those five are honestly disabled here; tests/find-standard-alcatraz.test.ts drives them on the level.
    expect(strict.nodes).toBe(199);
    expect(strict.edges).toBe(558);
    expect(strict.zonesFree).toBe(29);
    expect(strict.usable).toBeLessThan(strict.nodes); // authored eyes inside prop AABBs are honestly disabled
    expect(strict.disabled).toBeGreaterThan(0);
    expect(strict.roundTrips).toBe(strict.nodesFree);

    expect(trusted.usable).toBe(199 - 5);
    expect(trusted.zonesFree).toBe(29);
    expect(trusted.disabled).toBeLessThan(strict.disabled);
    expect(trusted.roundTrips).toBe(trusted.nodesFree);
  });

  it("free-roams from every spawn for five seconds without leaving a valid pose", () => {
    for (const zone of zones) {
      const controller = new DualNavController({ zone, initialMode: "free" });
      expect(controller.state, `${zone.zoneId} spawn free-roam`).toBe("free");
      const world = controller.collisionWorld!;
      for (let i = 0; i < 300; i++) {
        controller.update(1 / 60, {
          walk: { forward: 1, strafe: Math.sin(i / 20) },
          brisk: i % 90 < 45,
          lookDelta: { yaw: 0.02, pitch: 0.005 * Math.cos(i / 15) },
        });
        expect(isFeetValid(world, controller.capsuleState!.feet), `${zone.zoneId} tick ${i}`).toBe(true);
      }
      expect(controller.diagnostics.filter((d) => d.includes("advanceCapsule"))).toEqual([]);
    }
  });
});
