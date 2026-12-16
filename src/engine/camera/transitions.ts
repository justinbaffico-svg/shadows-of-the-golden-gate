import { Quaternion, Vector3, type PerspectiveCamera } from "three";
import type { CameraNodeTransform, HotspotAnchor3D } from "../../scenes/types.js";
import { isEyeClear, planEyePath } from "../collision/eye-path.js";
import { nearestSafeFeet, walkComponentAt } from "../collision/placement.js";
import {
  DEFAULT_CAPSULE,
  fail,
  ok,
  type CapsuleSpec,
  type CapsuleState,
  type CollisionWorld,
  type Result,
  type SafePath,
} from "../collision/types.js";
import {
  MAX_PITCH,
  clampNodePan,
  forwardFromLook,
  horizonSlerp,
  lookFromQuaternion,
  nodePan,
  quaternionFromLook,
  smoothstep,
  wrapAngle,
  type Look,
  type Pose,
} from "./orientation.js";

/**
 * Transition planning (spec §2 glides, §4 mode changes, §5 close-up pose).
 *
 * Every plan snapshots its end points once. Sampling never lerps from the
 * current pose, so frame 0 always reproduces `plan.from` exactly (zero snap).
 */

/** Normal glide duration D (seconds). */
export const GLIDE_SECONDS = 0.35;
/** Average (not peak) speed limit for long detours, m/s. */
export const MAX_AVERAGE_GLIDE_SPEED = 6;

export interface Viewport {
  readonly aspect: number;
  readonly fovYRadians: number;
  readonly near: number;
}

export const DEFAULT_VIEWPORT: Viewport = Object.freeze({
  aspect: 16 / 9,
  fovYRadians: (60 * Math.PI) / 180,
  near: 0.1,
});

/**
 * Radius of a sphere around the eye that conservatively contains the near
 * plane for every orientation, plus skin (spec §5).
 */
export function cameraSweepRadius(viewport: Viewport, skin: number = DEFAULT_CAPSULE.skin): number {
  const tanV = Math.tan(viewport.fovYRadians / 2);
  const tanH = viewport.aspect * tanV;
  const corner = Math.sqrt(viewport.near ** 2 + (viewport.near * tanV) ** 2 + (viewport.near * tanH) ** 2);
  return Math.max(0.08, corner) + skin;
}

export interface TransitionPlan {
  readonly from: Pose;
  readonly to: Pose;
  readonly path: SafePath;
  readonly duration: number;
  readonly orientation: "preserve" | "horizon-slerp";
  readonly destination: "classic" | "free" | "inspect";
}

export interface NodeCandidate {
  readonly node: CameraNodeTransform;
  /** Legal supported capsule anchor near the node in the body's walk component. */
  readonly anchor: CapsuleState;
  readonly path: SafePath;
  /** Clamped relative pan (a′, b′) to store on arrival. */
  readonly relativeLook: Look;
  readonly score: number;
}

/** Engine-owned inspection metadata; `HotspotAnchor3D` alone carries no extent or view pose. */
export interface InspectionMeta {
  readonly focus: Vector3;
  readonly boundsRadius: number;
  readonly preferredViewDirection?: Vector3;
  /** Solid ids (`obstacle:<i>` / `extra:<i>`) that ARE the target, for the sight-line terminal hit only. */
  readonly targetColliderIds: readonly string[];
}

export interface PlanOptions {
  /** Camera sweep radius; defaults to `cameraSweepRadius(DEFAULT_VIEWPORT)`. */
  readonly radius?: number;
  /** Story/eligibility filter for nodes. */
  readonly isNodeAvailable?: (node: CameraNodeTransform) => boolean;
  /** Restrict capsule placements to this `walkComponentAt` component. */
  readonly component?: number;
  /**
   * Opt-in "trust-authored-shot" exemption for the START eye of this plan (see
   * `EyePathOptions.exemptSolidIds`). Destination eyes computed by the engine
   * (capsule eyes, close-up poses) are always validated against every solid.
   */
  readonly exemptSolidIds?: ReadonlySet<string>;
  /**
   * Horizontal recovery limit for Classic → Free placement (default 1 m). Raised only when
   * leaving an authored shot that sits inside a large prop's collision box.
   */
  readonly maxRecoveryMeters?: number;
  /** Opt-in exemptions for an authored node eye used as a Free → Classic target. */
  readonly exemptionsForNode?: (node: CameraNodeTransform) => ReadonlySet<string> | undefined;
}

function clonePose(pose: Pose): Pose {
  return { eye: pose.eye.clone(), quaternion: pose.quaternion.clone().normalize() };
}

function durationFor(length: number): number {
  return Math.max(GLIDE_SECONDS, length / MAX_AVERAGE_GLIDE_SPEED);
}

function defaultRadius(options: PlanOptions | undefined, world: CollisionWorld): number {
  return options?.radius ?? cameraSweepRadius(DEFAULT_VIEWPORT, world.spec.skin);
}

/**
 * Sweep radius for a body-anchored eye. The eye sits on the validated capsule
 * axis, so it is never closer than r to a solid; a near-plane sphere wider than
 * the capsule (very wide FOV/aspect) is capped at the capsule radius rather
 * than declaring every wall-adjacent body pose invalid.
 */
function bodyEyeRadius(radius: number, spec: CapsuleSpec): number {
  return Math.min(radius, spec.radius);
}

function pathPoint(path: SafePath, distance: number, target = new Vector3()): Vector3 {
  const points = path.points;
  if (distance <= 0 || path.length <= 1e-12) return target.copy(points[0]!);
  let remaining = distance;
  for (let i = 1; i < points.length; i++) {
    const segment = points[i]!.distanceTo(points[i - 1]!);
    if (remaining <= segment) {
      return target.copy(points[i - 1]!).lerp(points[i]!, segment > 0 ? remaining / segment : 0);
    }
    remaining -= segment;
  }
  return target.copy(points[points.length - 1]!);
}

/**
 * Samples a transition. `u = clamp(elapsed / D)`, `e = 3u² - 2u³`; the eye
 * follows the validated polyline by arc length `eL`; orientation is either
 * preserved exactly or horizon-projected shortest-arc SLERP.
 */
export function sampleTransition(plan: TransitionPlan, elapsed: number): Pose {
  const u = plan.duration > 0 ? Math.min(1, Math.max(0, elapsed / plan.duration)) : 1;
  if (u <= 0) return clonePose(plan.from);
  if (u >= 1) return clonePose(plan.to);
  const e = smoothstep(u);
  return {
    eye: pathPoint(plan.path, e * plan.path.length),
    quaternion: plan.orientation === "preserve"
      ? plan.from.quaternion.clone()
      : horizonSlerp(plan.from.quaternion, plan.to.quaternion, e),
  };
}

/** Node-to-node (or pose-to-node) Classic glide along a collision-validated eye path. */
export function planNodeGlide(
  world: CollisionWorld,
  from: Pose,
  target: CameraNodeTransform,
  options: PlanOptions & { readonly path?: SafePath; readonly relative?: Look } = {},
): Result<TransitionPlan> {
  const arrival = nodePan(target, options.relative ?? { yaw: 0, pitch: 0 });
  if (!arrival.ok) return arrival;
  let path = options.path;
  if (path && (path.revision !== world.revision
    || path.points[0]!.distanceTo(from.eye) > 1e-6
    || path.points[path.points.length - 1]!.distanceTo(arrival.value.eye) > 1e-6)) {
    path = undefined; // Stale or mismatched path: re-validate rather than trust it.
  }
  if (!path) {
    const planned = planEyePath(world, from.eye, arrival.value.eye, defaultRadius(options, world), {
      exemptSolidIds: options.exemptSolidIds,
    });
    if (!planned.ok) return fail(`Glide to "${target.nodeId}" disabled: ${planned.reason}`);
    path = planned.value;
  }
  return ok({
    from: clonePose(from),
    to: arrival.value,
    path,
    duration: durationFor(path.length),
    orientation: "horizon-slerp",
    destination: "classic",
  });
}

/**
 * Classic → Free-Roam (spec §4). Captures the RENDERED eye and quaternion,
 * finds the nearest valid capsule placement under it, and sweeps the eye to
 * the body's eye height while keeping the quaternion fixed (0° orientation
 * discontinuity, no position snap at t = 0).
 */
export function planClassicToFree(
  world: CollisionWorld,
  pose: Pose,
  spec: CapsuleSpec = world.spec,
  options: PlanOptions = {},
): Result<{ transition: TransitionPlan; body: CapsuleState }> {
  const radius = bodyEyeRadius(defaultRadius(options, world), spec);
  const exemption = { exemptSolidIds: options.exemptSolidIds };
  if (!isEyeClear(world, pose.eye, radius, exemption)) {
    return fail("Classic → Free: the rendered eye is embedded in a solid; no zero-snap exit is guaranteed.");
  }
  const body = nearestSafeFeet(world, pose.eye, spec, {
    component: options.component,
    ...(options.maxRecoveryMeters !== undefined ? { maxHorizontal: options.maxRecoveryMeters } : {}),
  });
  if (!body.ok) return fail(`Classic → Free: ${body.reason}`);
  const eye = body.value.feet.clone().add(new Vector3(0, spec.eyeHeight, 0));
  const path = planEyePath(world, pose.eye, eye, radius, exemption);
  if (!path.ok) return fail(`Classic → Free: no safe eye path to the capsule (${path.reason})`);
  const from = clonePose(pose);
  return ok({
    transition: {
      from,
      to: { eye, quaternion: from.quaternion.clone() },
      path: path.value,
      duration: durationFor(path.value.length),
      orientation: "preserve",
      destination: "free",
    },
    body: body.value,
  });
}

/**
 * Free-Roam → Classic node choice (spec §4): candidates need story access, a
 * legal supported capsule anchor in the body's walk component, a clear target
 * eye and a collision-valid eye path. `score = pathLength + 0.5 * angleError`;
 * ties resolve by lexical node id.
 */
export function selectReachableNode(
  world: CollisionWorld,
  state: CapsuleState,
  pose: Pose,
  nodes: readonly CameraNodeTransform[],
  spec: CapsuleSpec = world.spec,
  options: PlanOptions = {},
): Result<NodeCandidate> {
  const fullRadius = defaultRadius(options, world);
  const radius = bodyEyeRadius(fullRadius, spec);
  const component = options.component ?? walkComponentAt(world, state.feet, spec);
  if (component < 0) return fail("Free → Classic: the body is not on a validated walk component.");
  const look = lookFromQuaternion(pose.quaternion, 0);
  const currentForward = forwardFromLook(look);

  const ordered = nodes
    .map((node) => ({ node, eye: new Vector3(...node.position) }))
    .map((entry) => ({ ...entry, euclid: entry.eye.distanceTo(pose.eye) }))
    .sort((a, b) => a.euclid - b.euclid || (a.node.nodeId < b.node.nodeId ? -1 : 1));

  let best: NodeCandidate | undefined;
  for (const { node, eye, euclid } of ordered) {
    // score >= path length >= straight-line distance: nothing farther can win.
    if (best && euclid > best.score + 1e-9) break;
    if (options.isNodeAvailable && !options.isNodeAvailable(node)) continue;
    const base = clampNodePan(node, { yaw: 0, pitch: 0 });
    const exemption = { exemptSolidIds: options.exemptionsForNode?.(node) };
    if (!base.ok || !isEyeClear(world, eye, fullRadius, exemption)) continue;
    const anchor = nearestSafeFeet(world, eye, spec, { component });
    if (!anchor.ok) continue;
    const path = planEyePath(world, pose.eye, eye, radius, exemption);
    if (!path.ok) continue;

    const { base: baseLook, pitchRange } = base.value;
    const [yawMin, yawMax] = node.panBounds.yaw;
    const relPitch = Math.min(pitchRange[1], Math.max(pitchRange[0], look.pitch - baseLook.pitch));
    let relYaw = 0;
    let angleError = Infinity;
    for (const k of [0, -1, 1]) {
      const candidateYaw = Math.min(yawMax, Math.max(yawMin, wrapAngle(look.yaw - baseLook.yaw) + 2 * Math.PI * k));
      const targetForward = forwardFromLook({ yaw: baseLook.yaw + candidateYaw, pitch: baseLook.pitch + relPitch });
      const error = Math.acos(Math.min(1, Math.max(-1, currentForward.dot(targetForward))));
      if (error < angleError - 1e-12) { angleError = error; relYaw = candidateYaw; }
    }
    const score = path.value.length + 0.5 * angleError;
    if (!best || score < best.score - 1e-9
      || (Math.abs(score - best.score) <= 1e-9 && node.nodeId < best.node.nodeId)) {
      best = { node, anchor: anchor.value, path: path.value, relativeLook: { yaw: relYaw, pitch: relPitch }, score };
    }
  }
  if (!best) return fail("Free → Classic: no camera node is reachable from the current support component.");
  return ok(best);
}

/** Free-Roam → Classic transfer from the current eye/quaternion snapshot onto the selected node rail. */
export function planFreeToClassic(
  world: CollisionWorld,
  state: CapsuleState,
  pose: Pose,
  nodes: readonly CameraNodeTransform[],
  spec: CapsuleSpec = world.spec,
  options: PlanOptions = {},
): Result<{ transition: TransitionPlan; node: NodeCandidate }> {
  const selected = selectReachableNode(world, state, pose, nodes, spec, options);
  if (!selected.ok) return selected;
  const arrival = nodePan(selected.value.node, selected.value.relativeLook);
  if (!arrival.ok) return arrival;
  return ok({
    transition: {
      from: clonePose(pose),
      to: arrival.value,
      path: selected.value.path,
      duration: durationFor(selected.value.path.length),
      orientation: "horizon-slerp",
      destination: "classic",
    },
    node: selected.value,
  });
}

function lookAt(eye: Vector3, focus: Vector3, fallback: Quaternion): Quaternion {
  const direction = focus.clone().sub(eye);
  if (direction.lengthSq() < 1e-10) return fallback.clone();
  direction.normalize();
  const fallbackYaw = lookFromQuaternion(fallback, 0).yaw;
  const horizontal = Math.hypot(direction.x, direction.z);
  const yaw = horizontal < 1e-6 ? fallbackYaw : Math.atan2(-direction.x, -direction.z);
  const pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, Math.asin(Math.min(1, Math.max(-1, direction.y)))));
  return quaternionFromLook({ yaw, pitch });
}

/** A view within this angle of the face normal counts as "in front" of the device face. */
export const FRONT_CONE_RADIANS = (35 * Math.PI) / 180;
/**
 * In-front candidates rank by angle off the normal in 10 degree bands, then by travel, so a
 * straight-on view wins over a 30 degree one while near-equal angles still prefer the short move.
 */
export const FRONT_ANGLE_BAND_RADIANS = (10 * Math.PI) / 180;
/**
 * With a face normal, the close-up eye may rise at most this far above the higher of the start
 * eye and the focus. Level collision has no ceiling solids, so a tabletop normal on a portrait
 * view (about twice the landscape framing distance) would otherwise put the eye through the
 * ceiling. Inspections without a normal are not limited (unchanged behaviour).
 */
export const MAX_FACE_SHOT_RISE_METERS = 1.5;
/** Stand-point ring around a face normal: yaw offsets (degrees), tried in this order. */
const FRONT_YAW_OFFSETS_DEGREES = [0, 15, -15, 30, -30] as const;
/** Pitch offsets (degrees) around the normal; negative looks down from slightly above. */
const FRONT_PITCH_OFFSETS_DEGREES = [0, -15, 15] as const;

/** First solid hit along the open segment a→b, or undefined. */
function firstSolidHit(world: CollisionWorld, a: Vector3, b: Vector3): string | undefined {
  const d = b.clone().sub(a);
  let bestT = Infinity;
  let bestId: string | undefined;
  for (const solid of world.solids) {
    let tMin = 0;
    let tMax = 1;
    const axes: [number, number, number, number][] = [
      [a.x, d.x, solid.minX, solid.maxX], [a.y, d.y, solid.minY, solid.maxY], [a.z, d.z, solid.minZ, solid.maxZ],
    ];
    let miss = false;
    for (const [origin, delta, lo, hi] of axes) {
      if (Math.abs(delta) < 1e-12) {
        if (origin < lo || origin > hi) { miss = true; break; }
        continue;
      }
      let t0 = (lo - origin) / delta;
      let t1 = (hi - origin) / delta;
      if (t0 > t1) [t0, t1] = [t1, t0];
      tMin = Math.max(tMin, t0);
      tMax = Math.min(tMax, t1);
      if (tMin > tMax) { miss = true; break; }
    }
    if (!miss && tMin < bestT) { bestT = tMin; bestId = solid.id; }
  }
  return bestT < 1 - 1e-6 ? bestId : undefined;
}

/**
 * Close-up inspection pose (spec §5).
 *
 * With `InspectionMeta`: frame the target sphere at
 * `d = max(R / (0.85 sin(min(βv, βh))), R + near + 0.05)`: the bounding sphere is
 * fitted to the view's narrower half-angle, which is the limiting dimension
 * (height on a landscape view, width on a portrait one).
 *
 * Candidates: when a preferred view direction (the reversed face normal) is given,
 * a ring around it (yaw 0, ±15°, ±30° at pitch 0, -15°, +15° from the normal);
 * then the current sight direction with yaw offsets 0, ±15°, ±30°, ±60° at the
 * same elevation. Without a preferred direction: the valid candidate with the
 * least safe travel wins (dialogue and bark inspections). With one: candidates
 * within 35° of the normal are "in front" and win by least travel; an oblique
 * candidate is taken only when no in-front candidate is valid, by smallest angle
 * off the normal and then travel. With a normal, a candidate eye also may not rise more than
 * MAX_FACE_SHOT_RISE_METERS above the higher of the start eye and the focus. A candidate needs a clear end point, a swept-safe route and an
 * unobstructed eye-to-focus sight line (a terminal hit on the target's own
 * colliders is allowed; nothing is exempted from the eye sweep).
 *
 * Without metadata, or when no candidate is valid: keep the current safe eye
 * and only aim at the focus point (non-dolly fallback). `d` is never shortened
 * to hide a wall collision.
 */
export function planInspection(
  world: CollisionWorld,
  pose: Pose,
  target: HotspotAnchor3D,
  meta: InspectionMeta | undefined,
  camera: Pick<PerspectiveCamera, "fov" | "aspect" | "near">,
  options: PlanOptions = {},
): Result<TransitionPlan> {
  const from = clonePose(pose);
  const focus = meta ? meta.focus.clone() : new Vector3(...target.position);
  if (![focus.x, focus.y, focus.z].every((v) => Number.isFinite(v))) {
    return fail(`Inspection target "${target.hotspotId}" has a non-finite focus point.`);
  }
  const aimOnly = (): TransitionPlan => ({
    from,
    to: { eye: from.eye.clone(), quaternion: lookAt(from.eye, focus, from.quaternion) },
    path: { points: [from.eye.clone(), from.eye.clone()], length: 0, revision: world.revision },
    duration: GLIDE_SECONDS,
    orientation: "horizon-slerp",
    destination: "inspect",
  });
  if (!meta || !(meta.boundsRadius > 0)) return ok(aimOnly());

  const betaV = (camera.fov * Math.PI) / 360;
  const betaH = Math.atan(camera.aspect * Math.tan(betaV));
  const distance = Math.max(
    meta.boundsRadius / (0.85 * Math.sin(Math.min(betaV, betaH))),
    meta.boundsRadius + camera.near + 0.05,
  );
  const radius = options.radius ?? cameraSweepRadius(
    { aspect: camera.aspect, fovYRadians: 2 * betaV, near: camera.near },
    world.spec.skin,
  );

  const clampDirection = (direction: Vector3): Vector3 | undefined => {
    if (direction.lengthSq() < 1e-10) return undefined;
    const unit = direction.clone().normalize();
    const pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, Math.asin(Math.min(1, Math.max(-1, unit.y)))));
    const horizontal = Math.hypot(unit.x, unit.z);
    const yaw = horizontal < 1e-6 ? lookFromQuaternion(from.quaternion, 0).yaw : Math.atan2(-unit.x, -unit.z);
    return forwardFromLook({ yaw, pitch });
  };

  const directions: Vector3[] = [];
  const preferred = meta.preferredViewDirection ? clampDirection(meta.preferredViewDirection) : undefined;
  if (preferred) {
    // A ring of stand points in front of the face: yaw and pitch offsets around the normal.
    const preferredLook = lookFromQuaternion(lookAt(new Vector3(), preferred, from.quaternion), 0);
    for (const pitchDegrees of FRONT_PITCH_OFFSETS_DEGREES) {
      for (const yawDegrees of FRONT_YAW_OFFSETS_DEGREES) {
        directions.push(forwardFromLook({
          yaw: preferredLook.yaw + (yawDegrees * Math.PI) / 180,
          pitch: Math.min(MAX_PITCH, Math.max(-MAX_PITCH, preferredLook.pitch + (pitchDegrees * Math.PI) / 180)),
        }));
      }
    }
  }
  const sight = clampDirection(focus.clone().sub(from.eye))
    ?? new Vector3(0, 0, -1).applyQuaternion(from.quaternion);
  const sightLook = lookFromQuaternion(lookAt(new Vector3(), sight, from.quaternion), 0);
  for (const degrees of [0, 15, -15, 30, -30, 60, -60]) {
    directions.push(forwardFromLook({ yaw: sightLook.yaw + (degrees * Math.PI) / 180, pitch: sightLook.pitch }));
  }

  /**
   * Ranking. Without a face normal: least travel (unchanged). With one: a candidate within
   * FRONT_CONE of the normal is "in front"; in-front candidates rank by 10 degree angle band,
   * then travel, and an oblique candidate is used only when no in-front candidate is valid,
   * ranked by angle off the normal, then travel.
   */
  type Rank = readonly [tier: number, primary: number, secondary: number];
  const rankOf = (viewForward: Vector3, travel: number): Rank => {
    if (!preferred) return [0, travel, 0];
    const angle = viewForward.angleTo(preferred);
    return angle <= FRONT_CONE_RADIANS + 1e-9
      ? [0, Math.floor((angle + 1e-9) / FRONT_ANGLE_BAND_RADIANS), travel]
      : [1, angle, travel];
  };
  const better = (a: Rank, b: Rank): boolean => {
    for (let i = 0; i < a.length; i++) {
      if (a[i]! < b[i]! - 1e-9) return true;
      if (a[i]! > b[i]! + 1e-9) return false;
    }
    return false;
  };

  let best: { eye: Vector3; path: SafePath; rank: Rank } | undefined;
  // The collision data has no ceilings, so a face-normal shot is kept near head height instead.
  const maxEyeY = Math.max(from.eye.y, focus.y) + MAX_FACE_SHOT_RISE_METERS;
  for (const viewForward of directions) {
    const eye = focus.clone().addScaledVector(viewForward, -distance);
    if (preferred && eye.y > maxEyeY + 1e-9) continue;
    if (!isEyeClear(world, eye, radius)) continue;
    const hit = firstSolidHit(world, eye, focus);
    if (hit !== undefined && !meta.targetColliderIds.includes(hit)) continue;
    const path = planEyePath(world, from.eye, eye, bodyEyeRadius(radius, world.spec), {
      exemptSolidIds: options.exemptSolidIds,
    });
    if (!path.ok) continue;
    const rank = rankOf(viewForward, path.value.length);
    if (!best || better(rank, best.rank)) best = { eye, path: path.value, rank };
  }
  if (!best) return ok(aimOnly());
  return ok({
    from,
    to: { eye: best.eye, quaternion: lookAt(best.eye, focus, from.quaternion) },
    path: best.path,
    duration: durationFor(best.path.length),
    orientation: "horizon-slerp",
    destination: "inspect",
  });
}
