import type { Vector3 } from "three";
import type { HotspotAnchor3D } from "../../scenes/types.js";

const DEFAULT_HALF_ANGLE_DEG = 70;

/** The eye must lie on the authored face's front side, using only the horizontal plane. */
export function isOnHotspotFront(hotspot: HotspotAnchor3D, eye: Vector3): boolean {
  const facing = hotspot.facing;
  if (!facing) return true;
  const [nx, , nz] = facing.normal;
  const dx = eye.x - hotspot.position[0];
  const dz = eye.z - hotspot.position[2];
  const dot = dx * nx + dz * nz;
  if (!(dot > 0)) return false;

  const halfAngle = Math.min(90, Math.max(0, facing.halfAngleDeg ?? DEFAULT_HALF_ANGLE_DEG));
  const cosine = dot / (Math.hypot(dx, dz) * Math.hypot(nx, nz));
  return cosine + 1e-12 >= Math.cos(halfAngle * Math.PI / 180);
}
