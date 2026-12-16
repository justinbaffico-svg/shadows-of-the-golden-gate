/**
 * World-scale UVs: rewrite primitive UVs so 1 UV unit = 1 meter. Library materials then set
 * `texture.repeat = 1 / tileMeters`, which keeps texel density roughly constant across boxes,
 * planes and cylinders of any size, with one shared material instance per surface.
 */
import * as THREE from "three";

export type Vec2Tuple = readonly [u: number, v: number];

/**
 * UV scale per BoxGeometry face, in three.js face order (+x, −x, +y, −y, +z, −z).
 * ±x faces span (depth, height), ±y faces span (width, depth), ±z faces span (width, height).
 */
export function boxFaceUvScales(width: number, height: number, depth: number): readonly Vec2Tuple[] {
  return [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
}

/** UV scale of a cylinder's side (circumference × height) and caps (diameter). */
export function cylinderUvScales(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  thetaLength = Math.PI * 2,
): { readonly side: Vec2Tuple; readonly topCap: number; readonly bottomCap: number } {
  const meanRadius = (radiusTop + radiusBottom) / 2;
  return {
    side: [meanRadius * thetaLength, height],
    topCap: radiusTop * 2,
    bottomCap: radiusBottom * 2,
  };
}

const WORLD_UV_FLAG = "worldUvApplied";

function scaleRange(uv: THREE.BufferAttribute, start: number, count: number, su: number, sv: number): void {
  const end = Math.min(uv.count, start + count);
  for (let i = start; i < end; i += 1) {
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
}

/**
 * Rescale a primitive geometry's UVs to meters, given the object's world scale. Supports
 * Box, Plane, Cylinder and Cone geometries; returns false (untouched) for anything else.
 * Idempotent per geometry instance.
 */
export function applyWorldUvs(geometry: THREE.BufferGeometry, scale: THREE.Vector3 = new THREE.Vector3(1, 1, 1)): boolean {
  if (geometry.userData[WORLD_UV_FLAG]) return true;
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute | undefined;
  if (!uv) return false;
  const sx = Math.abs(scale.x);
  const sy = Math.abs(scale.y);
  const sz = Math.abs(scale.z);

  if (geometry instanceof THREE.BoxGeometry) {
    const p = geometry.parameters;
    const faces = boxFaceUvScales(p.width * sx, p.height * sy, p.depth * sz);
    const ws = Math.floor(p.widthSegments);
    const hs = Math.floor(p.heightSegments);
    const ds = Math.floor(p.depthSegments);
    const counts = [
      (ds + 1) * (hs + 1),
      (ds + 1) * (hs + 1),
      (ws + 1) * (ds + 1),
      (ws + 1) * (ds + 1),
      (ws + 1) * (hs + 1),
      (ws + 1) * (hs + 1),
    ];
    let start = 0;
    faces.forEach(([su, sv], face) => {
      const count = counts[face]!;
      scaleRange(uv, start, count, su, sv);
      start += count;
    });
  } else if (geometry instanceof THREE.PlaneGeometry) {
    const p = geometry.parameters;
    scaleRange(uv, 0, uv.count, p.width * sx, p.height * sy);
  } else if (geometry instanceof THREE.CylinderGeometry) {
    // ConeGeometry extends CylinderGeometry (radiusTop = 0).
    const p = geometry.parameters;
    const radial = Math.floor(p.radialSegments);
    const rings = Math.floor(p.heightSegments);
    const horizontal = Math.max(sx, sz);
    const scales = cylinderUvScales(p.radiusTop * horizontal, p.radiusBottom * horizontal, p.height * sy, p.thetaLength);
    const sideCount = (radial + 1) * (rings + 1);
    scaleRange(uv, 0, sideCount, scales.side[0], scales.side[1]);
    if (!p.openEnded) {
      const capCount = radial * 2 + 1;
      let start = sideCount;
      if (p.radiusTop > 0) {
        scaleRange(uv, start, capCount, scales.topCap, scales.topCap);
        start += capCount;
      }
      if (p.radiusBottom > 0) scaleRange(uv, start, capCount, scales.bottomCap, scales.bottomCap);
    }
  } else {
    return false;
  }
  uv.needsUpdate = true;
  geometry.userData[WORLD_UV_FLAG] = true;
  return true;
}

const scratchScale = new THREE.Vector3();

/** Apply world-scale UVs to supported meshes below `root` that use library materials (instance scale is ignored). */
export function applyWorldUvsToTree(root: THREE.Object3D): number {
  let applied = 0;
  root.updateWorldMatrix(true, true);
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || mesh.userData.skipWorldUv) return;
    // Only library (tiling, meter-scaled) materials want meter UVs; authored textures such as
    // the stained-glass SVG keep their 0..1 mapping.
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (!materials.some((m) => m?.userData?.pbrLibrary)) return;
    // Mesh-UV library surfaces (book spines, paintings) own their UVs: never rescale them.
    if (materials.some((m) => m?.userData?.meshUv)) return;
    mesh.getWorldScale(scratchScale);
    if (applyWorldUvs(mesh.geometry, scratchScale)) applied += 1;
  });
  return applied;
}

export interface MergePart {
  readonly geometry: THREE.BufferGeometry;
  readonly position?: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
}

/**
 * Bakes world UVs into each part (at its own size), transforms it, and merges everything into
 * one non-indexed geometry, so a whole set of trim pieces costs a single draw call.
 * Input geometries are disposed.
 */
export function mergeWorldUvParts(parts: readonly MergePart[]): THREE.BufferGeometry {
  const prepared = parts.map(({ geometry, position, rotation }) => {
    applyWorldUvs(geometry);
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...(position ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rotation ?? [0, 0, 0]))),
      new THREE.Vector3(1, 1, 1),
    );
    g.applyMatrix4(matrix);
    geometry.dispose();
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
    }
    g.clearGroups();
    return g;
  });

  let vertexCount = 0;
  for (const g of prepared) vertexCount += g.getAttribute("position").count;
  const position = new Float32Array(vertexCount * 3);
  const normal = new Float32Array(vertexCount * 3);
  const uv = new Float32Array(vertexCount * 2);
  let offset = 0;
  for (const g of prepared) {
    const count = g.getAttribute("position").count;
    position.set((g.getAttribute("position") as THREE.BufferAttribute).array as Float32Array, offset * 3);
    normal.set((g.getAttribute("normal") as THREE.BufferAttribute).array as Float32Array, offset * 3);
    uv.set((g.getAttribute("uv") as THREE.BufferAttribute).array as Float32Array, offset * 2);
    offset += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(position, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  merged.userData[WORLD_UV_FLAG] = true;
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}
