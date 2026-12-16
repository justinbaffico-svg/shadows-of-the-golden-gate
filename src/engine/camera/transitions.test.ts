import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CAPSULE,
  compileCollisionWorld,
  isEyeClear,
  type CollisionWorld,
  type WalkBox,
} from "../collision/index.js";
import type { HotspotAnchor3D } from "../../scenes/types.js";
import { quaternionFromLook } from "./orientation.js";
import { FRONT_CONE_RADIANS, MAX_FACE_SHOT_RISE_METERS, planInspection, type InspectionMeta } from "./transitions.js";
import type { Pose } from "./orientation.js";

/**
 * Phase 5 tier A: a face normal steers the close-up (preferredViewDirection). Without one the
 * planner keeps its old least-travel rule, which dialogue and bark inspections rely on.
 */

const SPEC = DEFAULT_CAPSULE;
const DEG = Math.PI / 180;
const CAMERA = { fov: 60, aspect: 16 / 9, near: 0.1 };
const FOCUS = new Vector3(0, 1, 0);
const RADIUS = 0.25;
const FIT = RADIUS / (0.85 * Math.sin(30 * DEG));

function makeWorld(obstacles: WalkBox[] = []): CollisionWorld {
  const compiled = compileCollisionWorld(
    { spawn: [0, 0, 0], floors: [{ min: [-6, -0.2, -6], max: [6, 0.2, 6] }], obstacles },
    { supports: [{ id: "s0", floorIndex: 0, y: 0, minXZ: [-6, -6], maxXZ: [6, 6] }], stepLinks: [], extraSolids: [] },
    SPEC,
  );
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

const hotspot = {
  hotspotId: "hotspot_device",
  position: [0, 1, 0],
  interactionRadiusMeters: 2,
} as unknown as HotspotAnchor3D;

/** The player stands well off to the device's side (+x), about 80 degrees off its +z face normal. */
function sidePose(z = 0.5): Pose {
  const eye = new Vector3(3, 1.65, z);
  const d = FOCUS.clone().sub(eye);
  const look = { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y / d.length()) };
  return { eye, quaternion: quaternionFromLook(look) };
}

const faceMeta = (): InspectionMeta => ({
  focus: FOCUS.clone(),
  boundsRadius: RADIUS,
  preferredViewDirection: new Vector3(0, 0, -1), // face normal +z
  targetColliderIds: [],
});

function offNormal(eye: Vector3): number {
  return eye.clone().sub(FOCUS).normalize().angleTo(new Vector3(0, 0, 1));
}

describe("planInspection with a face normal", () => {
  it("prefers a stand point in front of the face over the shorter sight-line move", () => {
    const world = makeWorld();
    const plan = planInspection(world, sidePose(), hotspot, faceMeta(), CAMERA);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const to = plan.value.to.eye;
    expect(offNormal(to)).toBeLessThan(1e-6); // straight on: the 0 degree band wins
    expect(to.distanceTo(FOCUS)).toBeCloseTo(FIT, 9);
    expect(isEyeClear(world, to, 0.16)).toBe(true);
    const aim = new Vector3(0, 0, -1).applyQuaternion(plan.value.to.quaternion);
    expect(aim.distanceTo(FOCUS.clone().sub(to).normalize())).toBeLessThan(1e-9);
  });

  it("accepts an oblique stand point only when every in-front candidate is blocked", () => {
    // A wall right in front of the face blocks every candidate within 35 degrees of the normal.
    const world = makeWorld([{ min: [-1.5, 0, 0.3], max: [1.5, 3, 0.4] }]);
    const plan = planInspection(world, sidePose(-0.5), hotspot, faceMeta(), CAMERA);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const to = plan.value.to.eye;
    expect(to.distanceTo(sidePose(-0.5).eye)).toBeGreaterThan(0.2); // still a dolly, not aim-only
    expect(offNormal(to)).toBeGreaterThan(FRONT_CONE_RADIANS);
    expect(to.distanceTo(FOCUS)).toBeCloseTo(FIT, 9); // never shortened to dodge the wall
    expect(isEyeClear(world, to, 0.16)).toBe(true);
  });

  it("keeps a face-normal shot within MAX_FACE_SHOT_RISE_METERS of head height (no ceiling solids exist)", () => {
    const world = makeWorld();
    const pose = sidePose();
    // A large tabletop face seen from straight above: the in-front eye would sit about 3 m up.
    const meta: InspectionMeta = {
      focus: new Vector3(0, 0.9, 0),
      boundsRadius: 1.3,
      preferredViewDirection: new Vector3(0, -1, 0),
      targetColliderIds: [],
    };
    const plan = planInspection(world, pose, hotspot, meta, CAMERA);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.value.to.eye.y).toBeLessThanOrEqual(pose.eye.y + MAX_FACE_SHOT_RISE_METERS + 1e-9);
    // Without a normal the same target keeps the old least-travel rule, unlimited.
    const legacy = planInspection(world, pose, hotspot, { ...meta, preferredViewDirection: undefined }, CAMERA);
    expect(legacy.ok).toBe(true);
  });

  it("falls back to aim-only when nothing in front or oblique is safe", () => {
    const world = makeWorld([{ min: [-0.8, 0, -0.8], max: [0.8, 3, -0.7] }, { min: [-0.8, 0, 0.3], max: [0.8, 3, 0.4] },
      { min: [0.3, 0, -0.8], max: [0.4, 3, 0.4] }, { min: [-0.8, 0, -0.8], max: [-0.7, 3, 0.4] }]);
    const pose = sidePose();
    const plan = planInspection(world, pose, hotspot, faceMeta(), CAMERA);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.value.to.eye.distanceTo(pose.eye)).toBe(0);
    expect(plan.value.path.length).toBe(0);
  });
});

describe("planInspection without a face normal (dialogue and bark inspections)", () => {
  it("keeps the least-travel rule: the eye lands on the player's own sight line", () => {
    const world = makeWorld();
    const pose = sidePose();
    const meta: InspectionMeta = { focus: FOCUS.clone(), boundsRadius: RADIUS, targetColliderIds: [] };
    const plan = planInspection(world, pose, hotspot, meta, CAMERA);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const expected = FOCUS.clone().addScaledVector(pose.eye.clone().sub(FOCUS).normalize(), FIT);
    expect(plan.value.to.eye.distanceTo(expected)).toBeLessThan(1e-9);
  });

  it("only aims, from the same eye, when no metadata is passed", () => {
    const world = makeWorld();
    const pose = sidePose();
    const plan = planInspection(world, pose, hotspot, undefined, CAMERA);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.value.to.eye.distanceTo(pose.eye)).toBe(0);
    expect(plan.value.path.length).toBe(0);
    const aim = new Vector3(0, 0, -1).applyQuaternion(plan.value.to.quaternion);
    expect(aim.distanceTo(new Vector3(0, 1, 0).sub(pose.eye).normalize())).toBeLessThan(1e-9);
  });
});
