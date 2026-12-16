import type { LevelBox, LevelMarkers, LevelZoneMarker, Quat, Vec3, YawQuarterTurns } from "./types.js";

/**
 * Zone-local <-> level-space transforms (spec P4, §2). A zone origin is a translation plus a
 * yaw in exact quarter turns about +Y (positive = counter-clockwise seen from above, the
 * three.js `makeRotationY` sense), so no floating-point drift is introduced by cos/sin.
 */

type Origin = LevelZoneMarker["origin"];

/** [cos, sin] of q * 90 degrees, exact. */
const QUARTER: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

function quarter(turns: number): readonly [number, number] {
  return QUARTER[((Math.round(turns) % 4) + 4) % 4]!;
}

/** Rotate a vector about +Y by `turns` quarter turns (three.js rotation sense). */
export function rotateQuarter(v: Vec3, turns: number): Vec3 {
  const [c, s] = quarter(turns);
  // Matrix4.makeRotationY: x' = c x + s z ; z' = -s x + c z. `+ 0` folds -0 to 0.
  return [c * v[0] + s * v[2] + 0, v[1], -s * v[0] + c * v[2] + 0];
}

/** Zone-local point -> level space. */
export function localToLevel(origin: Origin, local: Vec3): Vec3 {
  const r = rotateQuarter(local, origin.yawQuarterTurns);
  return [r[0] + origin.position[0], r[1] + origin.position[1], r[2] + origin.position[2]];
}

/** Level-space point -> zone-local. */
export function levelToLocal(origin: Origin, level: Vec3): Vec3 {
  const d: Vec3 = [level[0] - origin.position[0], level[1] - origin.position[1], level[2] - origin.position[2]];
  return rotateQuarter(d, -origin.yawQuarterTurns);
}

/** Yaw offset of an origin in radians. */
export function originYawRad(origin: Origin): number {
  return (origin.yawQuarterTurns * Math.PI) / 2;
}

/** Level-space orientation of a zone-local quaternion: q_level = q_yaw * q_local. */
export function localQuaternionToLevel(origin: Origin, q: Quat): Quat {
  const turns = origin.yawQuarterTurns as YawQuarterTurns;
  if (turns === 0) return [q[0], q[1], q[2], q[3]];
  const half = (turns * Math.PI) / 4;
  const ys = Math.sin(half);
  const yw = Math.cos(half);
  // (0, ys, 0, yw) * (x, y, z, w)
  const [x, y, z, w] = q;
  return [yw * x + ys * z, yw * y + ys * w, yw * z - ys * x, yw * w - ys * y];
}

export function boxContains(box: LevelBox, p: Vec3, tolerance = 1e-6): boolean {
  return (
    p[0] >= box.min[0] - tolerance && p[0] <= box.max[0] + tolerance
    && p[1] >= box.min[1] - tolerance && p[1] <= box.max[1] + tolerance
    && p[2] >= box.min[2] - tolerance && p[2] <= box.max[2] + tolerance
  );
}

/** Zone whose volumes contain the point, or undefined (volumes never overlap, spec §4). */
export function zoneAt<Z extends string>(markers: LevelMarkers<Z>, p: Vec3): Z | undefined {
  for (const zone of markers.zones) {
    if (zone.volumes.some((volume) => boxContains(volume, p))) return zone.zoneId;
  }
  return undefined;
}

export function boxesOverlap(a: LevelBox, b: LevelBox, tolerance = 1e-6): boolean {
  return (
    a.min[0] < b.max[0] - tolerance && b.min[0] < a.max[0] - tolerance
    && a.min[1] < b.max[1] - tolerance && b.min[1] < a.max[1] - tolerance
    && a.min[2] < b.max[2] - tolerance && b.min[2] < a.max[2] - tolerance
  );
}
