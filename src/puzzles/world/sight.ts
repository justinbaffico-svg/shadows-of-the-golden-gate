import { Box3, Matrix4, Plane, Quaternion, Vector3, type Material, type Mesh, type Object3D, type WebGLRenderer } from "three";
import type { ModelBounds } from "./framing.js";
import type { PuzzleMount, Vec3 } from "./types.js";

/**
 * Clear line of sight to a mounted mechanism. Level geometry that hangs between the camera and
 * the device face (in the Hawthorne cellar, a lamp cord merged into the level's emissive batch,
 * which crossed the fuse box as a bright diagonal streak) is clipped away inside one box: the
 * device's face rectangle, grown a little, extruded from just in front of the face toward the
 * player. Nothing outside that box changes, and only meshes with a vertex inside it get the
 * clip, so the level files stay untouched and the rest of the room renders as before.
 *
 * Three.js keeps a fragment of a material with `clipIntersection` only when it is on the
 * positive side of at least one plane; the planes face out of the box, so exactly the inside
 * is removed.
 */

/** Grown around the face (metres), and how far toward the player the box reaches. */
export const SIGHT_MARGIN = 0.06;
export const SIGHT_DEPTH = 3.2;
/** Gap in front of the device face before clipping starts (the face itself is never clipped). */
export const SIGHT_GAP = 0.02;

/** The sight box in mount space (+Z out of the face). */
export function sightBox(bounds: ModelBounds, mountOffset: Vec3 = [0, 0, 0]): ModelBounds {
  const front = bounds.max[2] + mountOffset[2] + SIGHT_GAP;
  return {
    min: [bounds.min[0] + mountOffset[0] - SIGHT_MARGIN, bounds.min[1] + mountOffset[1] - SIGHT_MARGIN, front],
    max: [bounds.max[0] + mountOffset[0] + SIGHT_MARGIN, bounds.max[1] + mountOffset[1] + SIGHT_MARGIN, front + SIGHT_DEPTH],
  };
}

/** World-space planes facing out of the sight box (for `clipIntersection: true`). */
export function sightPlanes(mount: PuzzleMount, box: ModelBounds): Plane[] {
  const q = new Quaternion(...mount.quaternion);
  const origin = new Vector3(...mount.position);
  const toWorld = (v: Vector3) => v.applyQuaternion(q).add(origin);
  const axes: [Vector3, number, number][] = [
    [new Vector3(1, 0, 0), box.max[0], box.min[0]],
    [new Vector3(0, 1, 0), box.max[1], box.min[1]],
    [new Vector3(0, 0, 1), box.max[2], box.min[2]],
  ];
  const planes: Plane[] = [];
  for (const [axis, hi, lo] of axes) {
    const outward = axis.clone().applyQuaternion(q);
    planes.push(new Plane().setFromNormalAndCoplanarPoint(outward, toWorld(axis.clone().multiplyScalar(hi))));
    planes.push(new Plane().setFromNormalAndCoplanarPoint(outward.clone().negate(), toWorld(axis.clone().multiplyScalar(lo))));
  }
  // The coplanar points above only set each plane's offset along its own axis, which is all a
  // plane needs: a point on the face at any (u, v) gives the same constant.
  return planes;
}

function inside(point: Vector3, planes: readonly Plane[]): boolean {
  return planes.every((plane) => plane.distanceToPoint(point) < 0);
}

/** Does any vertex of `mesh` (world space) lie inside the box the planes bound? */
function meshEntersBox(mesh: Mesh, planes: readonly Plane[], worldBox: Box3): boolean {
  const geometry = mesh.geometry;
  const position = geometry?.attributes?.position;
  if (!position) return false;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox?.clone().applyMatrix4(mesh.matrixWorld);
  if (!box || !box.intersectsBox(worldBox)) return false;
  const p = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (inside(p, planes)) return true;
  }
  return false;
}

/**
 * Clip level meshes inside the sight box until the returned function is called. `exclude`
 * subtrees (the mechanism) are never touched. Returns the names of the clipped meshes too, for
 * QA.
 */
export function clearSight(options: {
  readonly scene: Object3D;
  readonly renderer: WebGLRenderer;
  readonly mount: PuzzleMount;
  readonly bounds: ModelBounds;
  readonly mountOffset?: Vec3;
  readonly exclude: readonly Object3D[];
}): { readonly restore: () => void; readonly clipped: readonly string[] } {
  const box = sightBox(options.bounds, options.mountOffset);
  const planes = sightPlanes(options.mount, box);
  const corners: Vector3[] = [];
  const q = new Matrix4().compose(new Vector3(...options.mount.position), new Quaternion(...options.mount.quaternion), new Vector3(1, 1, 1));
  for (const x of [box.min[0], box.max[0]]) for (const y of [box.min[1], box.max[1]]) for (const z of [box.min[2], box.max[2]]) {
    corners.push(new Vector3(x, y, z).applyMatrix4(q));
  }
  const worldBox = new Box3().setFromPoints(corners);
  const excluded = new Set<Object3D>();
  for (const root of options.exclude) root.traverse((object) => excluded.add(object));

  options.scene.updateMatrixWorld();
  const materials = new Map<Material, { planes: Material["clippingPlanes"]; intersection: boolean }>();
  const clipped: string[] = [];
  options.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || excluded.has(mesh) || (mesh as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    if ((mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) return;
    if (!meshEntersBox(mesh, planes, worldBox)) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!material || materials.has(material)) continue;
      // A raw shader opts in to clipping explicitly; leave those alone.
      if ((material as { isShaderMaterial?: boolean }).isShaderMaterial && !(material as { clipping?: boolean }).clipping) continue;
      materials.set(material, { planes: material.clippingPlanes, intersection: material.clipIntersection });
      material.clippingPlanes = planes;
      material.clipIntersection = true;
      material.needsUpdate = true;
    }
    clipped.push(mesh.name || mesh.parent?.name || mesh.type);
  });

  const wasLocal = options.renderer.localClippingEnabled;
  if (materials.size > 0) options.renderer.localClippingEnabled = true;
  return {
    clipped,
    restore: () => {
      for (const [material, saved] of materials) {
        material.clippingPlanes = saved.planes;
        material.clipIntersection = saved.intersection;
        material.needsUpdate = true;
      }
      if (materials.size > 0) options.renderer.localClippingEnabled = wasLocal;
    },
  };
}
