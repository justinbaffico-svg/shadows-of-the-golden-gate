import { Quaternion, Vector3 } from "three";
import type { CameraNodeTransform } from "../../scenes/types.js";
import { fail, ok, type Result } from "../collision/types.js";

/**
 * Horizon-locked orientation math (spec §2).
 *
 * Convention: right-handed, +Y up, camera forward -Z, Three.js multiplication
 * order. `Q(ψ, θ) = Qy(ψ) Qx(θ)` (Euler order YXZ, roll = 0):
 *   forward = (-sinψ cosθ, sinθ, -cosψ cosθ),  right = (cosψ, 0, -sinψ).
 * Positive yaw turns left toward -X; positive pitch looks up.
 */

export interface Look {
  /** Yaw ψ in radians (unwrapped while accumulating input). */
  yaw: number;
  /** Pitch θ in radians. */
  pitch: number;
}

export interface Pose {
  eye: Vector3;
  quaternion: Quaternion;
}

export type Port = "north" | "east" | "south" | "west";

/** Hard pitch limit for every rendered orientation. */
export const MAX_PITCH = (85 * Math.PI) / 180;
const ROLL_TOLERANCE = 1e-5;

const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);

/** `wrap(a) = atan2(sin a, cos a)`, in (-π, π]. */
export function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Smoothstep easing `e = 3u² - 2u³` with `u` clamped to [0, 1]. */
export function smoothstep(u: number): number {
  const c = Math.min(1, Math.max(0, u));
  return c * c * (3 - 2 * c);
}

/** `Q(ψ, θ) = Qy(ψ) Qx(θ)`: a roll-free orientation. */
export function quaternionFromLook(look: Look, target = new Quaternion()): Quaternion {
  const qy = new Quaternion().setFromAxisAngle(AXIS_Y, look.yaw);
  const qx = new Quaternion().setFromAxisAngle(AXIS_X, look.pitch);
  return target.copy(qy).multiply(qx).normalize();
}

/** Unit forward vector for a look direction. */
export function forwardFromLook(look: Look, target = new Vector3()): Vector3 {
  const cosPitch = Math.cos(look.pitch);
  return target.set(-Math.sin(look.yaw) * cosPitch, Math.sin(look.pitch), -Math.cos(look.yaw) * cosPitch);
}

/** Horizontal unit right vector for a yaw. */
export function rightFromYaw(yaw: number, target = new Vector3()): Vector3 {
  return target.set(Math.cos(yaw), 0, -Math.sin(yaw));
}

function isValidQuaternion(q: { x: number; y: number; z: number; w: number }): boolean {
  const lengthSq = q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w;
  return Number.isFinite(lengthSq) && lengthSq > 1e-12;
}

/**
 * Extracts (yaw, pitch) from a quaternion's forward vector. At a
 * vertical-forward degeneracy the last valid yaw (`fallbackYaw`) is retained.
 * A non-finite or zero quaternion yields `{ yaw: fallbackYaw, pitch: 0 }`.
 */
export function lookFromQuaternion(q: Quaternion, fallbackYaw: number): Look {
  if (!isValidQuaternion(q)) return { yaw: fallbackYaw, pitch: 0 };
  const forward = new Vector3(0, 0, -1).applyQuaternion(q.clone().normalize());
  const pitch = Math.asin(Math.min(1, Math.max(-1, forward.y)));
  const horizontal = Math.hypot(forward.x, forward.z);
  const yaw = horizontal < 1e-6 ? fallbackYaw : Math.atan2(-forward.x, -forward.z);
  return { yaw, pitch };
}

/** Roll about the view axis in Euler order YXZ (0 for a level horizon). */
export function rollOfQuaternion(q: Quaternion): number {
  const n = q.clone().normalize();
  const right = new Vector3(1, 0, 0).applyQuaternion(n);
  const up = new Vector3(0, 1, 0).applyQuaternion(n);
  // R = Ry Rx Rz: right.y = cosθ sinφ, up.y = cosθ cosφ.
  return Math.atan2(right.y, up.y);
}

export interface NodePanState {
  /** Base (ψ₀, θ₀) of the authored node orientation. */
  readonly base: Look;
  /** Clamped relative pan (a′, b′). */
  readonly relative: Look;
  /** Effective relative pitch interval after intersecting with the ±85° limit. */
  readonly pitchRange: readonly [number, number];
}

/**
 * Validates a node's authored orientation and clamps a requested relative pan
 * to its bounds (spec §2): normalised, finite, zero roll within 1e-5 rad and
 * |θ₀| <= 85°. Rejects an empty pitch interval.
 */
export function clampNodePan(node: CameraNodeTransform, relative: Look): Result<NodePanState> {
  const [x, y, z, w] = node.quaternion;
  if (!isValidQuaternion({ x, y, z, w })) {
    return fail(`Node "${node.nodeId}" has a non-finite or zero quaternion.`);
  }
  if (!node.position.every((v) => Number.isFinite(v))) {
    return fail(`Node "${node.nodeId}" has a non-finite position.`);
  }
  const q = new Quaternion(x, y, z, w).normalize();
  if (Math.abs(rollOfQuaternion(q)) > ROLL_TOLERANCE) {
    return fail(`Node "${node.nodeId}" orientation has non-zero roll; horizon-locked panning is undefined.`);
  }
  const base = lookFromQuaternion(q, 0);
  if (Math.abs(base.pitch) > MAX_PITCH + 1e-9) {
    return fail(`Node "${node.nodeId}" base pitch exceeds the 85° limit.`);
  }
  const [yawMin, yawMax] = node.panBounds.yaw;
  const [pitchMin, pitchMax] = node.panBounds.pitch;
  if (![yawMin, yawMax, pitchMin, pitchMax].every((v) => Number.isFinite(v)) || yawMin > yawMax) {
    return fail(`Node "${node.nodeId}" has invalid pan bounds.`);
  }
  const lo = Math.max(pitchMin, -MAX_PITCH - base.pitch);
  const hi = Math.min(pitchMax, MAX_PITCH - base.pitch);
  if (lo > hi) return fail(`Node "${node.nodeId}" has an empty effective pitch interval.`);
  return ok({
    base,
    relative: {
      yaw: Math.min(yawMax, Math.max(yawMin, relative.yaw)),
      pitch: Math.min(hi, Math.max(lo, relative.pitch)),
    },
    pitchRange: [lo, hi],
  });
}

/**
 * Pose of a node for a requested relative pan:
 * `Qpan = Qy(a′) Qbase Qx(b′) = Qy(ψ₀ + a′) Qx(θ₀ + b′)` — yaw on the
 * left/world-Y side, pitch on the right/local-X side, so no roll is introduced.
 */
export function nodePan(node: CameraNodeTransform, relative: Look): Result<Pose> {
  const state = clampNodePan(node, relative);
  if (!state.ok) return state;
  const { base, relative: clamped } = state.value;
  return ok({
    eye: new Vector3(node.position[0], node.position[1], node.position[2]),
    quaternion: quaternionFromLook({ yaw: base.yaw + clamped.yaw, pitch: base.pitch + clamped.pitch }),
  });
}

/**
 * Shortest-arc SLERP followed by horizon projection (spec §2). `t` is the
 * already-eased parameter. SLERP alone rolls between pitched end points, so
 * the result is rebuilt from the interpolated forward vector's azimuth and
 * elevation (clamped to ±85°). This is not an exact geodesic after projection;
 * it preserves the SLERP look direction, removes twist, and returns both valid
 * end points exactly.
 */
export function horizonSlerp(a: Quaternion, b: Quaternion, t: number): Quaternion {
  const q0 = a.clone().normalize();
  const q1 = b.clone().normalize();
  let dot = q0.x * q1.x + q0.y * q1.y + q0.z * q1.z + q0.w * q1.w;
  if (dot < 0) {
    // q and -q are the same orientation: negate all four components.
    q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
    dot = -dot;
  }
  const d = Math.min(1, Math.max(0, dot));
  const e = Math.min(1, Math.max(0, t));
  let w0: number;
  let w1: number;
  if (d > 0.9995) {
    w0 = 1 - e;
    w1 = e;
  } else {
    const omega = Math.acos(d);
    const sinOmega = Math.sin(omega);
    w0 = Math.sin((1 - e) * omega) / sinOmega;
    w1 = Math.sin(e * omega) / sinOmega;
  }
  const raw = new Quaternion(
    w0 * q0.x + w1 * q1.x,
    w0 * q0.y + w1 * q1.y,
    w0 * q0.z + w1 * q1.z,
    w0 * q0.w + w1 * q1.w,
  ).normalize();
  const fallbackYaw = lookFromQuaternion(e < 0.5 ? q0 : q1, 0).yaw;
  const look = lookFromQuaternion(raw, fallbackYaw);
  look.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, look.pitch));
  return quaternionFromLook(look);
}

const PORTS: readonly Port[] = ["north", "east", "south", "west"];

/**
 * Mathematical cardinal bucket of a horizontal forward vector: clockwise
 * azimuth α = atan2(f.x, -f.z), `k = floor(((α + π/4) mod 2π) / (π/2))`; exact
 * 45° ties go clockwise. North is -Z, east +X. This is NOT a valid index into
 * authored `neighbors` (port labels disagree with bearings); use
 * `selectFacingNeighbor` for navigation.
 */
export function cardinalBucket(forward: { x: number; z: number }): Port {
  const alpha = Math.atan2(forward.x, -forward.z);
  const twoPi = 2 * Math.PI;
  const shifted = (((alpha + Math.PI / 4) % twoPi) + twoPi) % twoPi;
  const k = Math.min(3, Math.floor(shifted / (Math.PI / 2)));
  return PORTS[k]!;
}
