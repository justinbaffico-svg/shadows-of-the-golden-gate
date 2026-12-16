import { useEffect, useMemo, type ReactNode } from "react";
import * as THREE from "three";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";

/**
 * Tiny builder kit for story props: every piece that shares a material is merged into ONE
 * geometry (one draw call), with world-metre UVs baked per piece so library materials tile at
 * true scale. Builders return fresh geometries; `MergedMesh` merges them once per `deps` change.
 */

type Vec3 = readonly [number, number, number];

export function box(size: Vec3, position: Vec3, rotation?: Vec3): MergePart {
  return { geometry: new THREE.BoxGeometry(size[0], size[1], size[2]), position, ...(rotation ? { rotation } : {}) };
}

/** Box given by its min / max corners (handy for "never touch the floor / wall" clearances). */
export function span(min: Vec3, max: Vec3): MergePart {
  return box(
    [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
  );
}

export function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments: number,
  position: Vec3,
  rotation?: Vec3,
  openEnded = false,
): MergePart {
  return {
    geometry: new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, openEnded),
    position,
    ...(rotation ? { rotation } : {}),
  };
}

export function torus(radius: number, tube: number, radial: number, tubular: number, position: Vec3, rotation?: Vec3, arc = Math.PI * 2): MergePart {
  return { geometry: new THREE.TorusGeometry(radius, tube, radial, tubular, arc), position, ...(rotation ? { rotation } : {}) };
}

/** A rope / cable along a smooth curve through `points`. */
export function tube(points: readonly Vec3[], radius: number, tubular: number, radial = 5): MergePart {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  return { geometry: new THREE.TubeGeometry(curve, tubular, radius, radial, false) };
}

/** Moves a set of parts into another frame (a sub-assembly's position / yaw about +Y). */
export function placed(parts: readonly MergePart[], position: Vec3, yaw = 0): MergePart[] {
  const outer = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(1, 1, 1),
  );
  return parts.map((part) => {
    const inner = new THREE.Matrix4().compose(
      new THREE.Vector3(...(part.position ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.rotation ?? [0, 0, 0]))),
      new THREE.Vector3(1, 1, 1),
    );
    const matrix = outer.clone().multiply(inner);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    matrix.decompose(p, q, s);
    const e = new THREE.Euler().setFromQuaternion(q);
    return { geometry: part.geometry, position: [p.x, p.y, p.z] as const, rotation: [e.x, e.y, e.z] as const };
  });
}

/** Exact triangle count of what `build()` produces (for the `propsGpu` descriptors). */
export function countTriangles(build: () => readonly MergePart[]): number {
  let triangles = 0;
  for (const { geometry } of build()) {
    triangles += (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;
    geometry.dispose();
  }
  return triangles;
}

/** Lowest point of every vertex `build()` produces (tests: nothing lies in the floor plane). */
export function boundsOf(build: () => readonly MergePart[]): THREE.Box3 {
  const merged = mergeWorldUvParts(build());
  merged.computeBoundingBox();
  const bounds = merged.boundingBox!.clone();
  merged.dispose();
  return bounds;
}

export function MergedMesh({
  build,
  deps = [],
  name,
  castShadow = false,
  receiveShadow = true,
  children,
}: {
  readonly build: () => readonly MergePart[];
  readonly deps?: readonly unknown[];
  readonly name?: string;
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  /** The material element. */
  readonly children: ReactNode;
}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(() => mergeWorldUvParts(build()), deps);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name={name} geometry={geometry} castShadow={castShadow} receiveShadow={receiveShadow}>
      {children}
    </mesh>
  );
}
