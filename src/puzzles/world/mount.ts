import { Matrix4, Quaternion, Vector3 } from "three";
import type { ResolvedDeviceAnchor } from "../presentation/inspection-meta.js";
import type { PuzzleMount, Quat, Vec3, WorldSubFrame } from "./types.js";

/**
 * Mount resolver (docs/12 section 3.1 "What the level script must export"). Until a level
 * exports a `PZL_<puzzleId>` empty, the mount is derived from the tier A anchor: position at the
 * anchor's `focus`, model +Z along `faceNormal`. Without a normal the device is faced to the
 * camera, horizontally. Nothing in the level is hidden in that case.
 */

const UP = new Vector3(0, 1, 0);

/** Rotation taking model +Z onto `normal` with model +Y as close to world up as possible. */
export function faceQuaternion(normal: Vec3): Quat {
  const z = new Vector3(...normal);
  if (z.lengthSq() < 1e-10) return [0, 0, 0, 1];
  z.normalize();
  const up = Math.abs(z.dot(UP)) > 0.99 ? new Vector3(0, 0, z.y > 0 ? -1 : 1) : UP.clone();
  const x = new Vector3().crossVectors(up, z).normalize();
  const y = new Vector3().crossVectors(z, x).normalize();
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  return [q.x, q.y, q.z, q.w];
}

/**
 * The mount for a resolved tier A anchor. `eye` (the camera at open time) faces a normal-less
 * device toward the player.
 */
export function mountFromAnchor(
  anchor: Pick<ResolvedDeviceAnchor, "focus" | "faceNormal" | "hotspotId">,
  eye: Vec3,
): PuzzleMount {
  if (anchor.faceNormal) {
    return {
      position: anchor.focus,
      quaternion: faceQuaternion(anchor.faceNormal),
      source: "anchor",
      hotspotId: anchor.hotspotId,
    };
  }
  const toward: Vec3 = [eye[0] - anchor.focus[0], 0, eye[2] - anchor.focus[2]];
  const flat = Math.hypot(toward[0], toward[2]) > 1e-6 ? toward : ([0, 0, 1] as Vec3);
  return { position: anchor.focus, quaternion: faceQuaternion(flat), source: "camera", hotspotId: anchor.hotspotId };
}

/** A point given in mount space (metres; +Z out of the face) in world space. */
export function mountToWorld(mount: PuzzleMount, local: Vec3): Vec3 {
  const v = new Vector3(...local).applyQuaternion(new Quaternion(...mount.quaternion));
  return [v.x + mount.position[0], v.y + mount.position[1], v.z + mount.position[2]];
}

/** The model origin in world space: the mount plus the manifest's `mountOffset`. */
export function modelOrigin(mount: PuzzleMount, offset: Vec3 = [0, 0, 0]): Vec3 {
  return mountToWorld(mount, offset);
}

/** World-space camera pose of a sub-frame: eye and a look rotation toward its target, +Y up. */
export function subFramePose(mount: PuzzleMount, frame: WorldSubFrame): { eye: Vec3; quaternion: Quat } {
  const eye = mountToWorld(mount, frame.eye);
  const target = mountToWorld(mount, frame.target);
  const m = new Matrix4().lookAt(new Vector3(...eye), new Vector3(...target), UP);
  const q = new Quaternion().setFromRotationMatrix(m);
  return { eye, quaternion: [q.x, q.y, q.z, q.w] };
}
