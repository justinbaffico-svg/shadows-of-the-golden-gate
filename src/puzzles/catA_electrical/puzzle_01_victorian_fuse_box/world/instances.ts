import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, InstancedMesh, Matrix4, type Material, type Mesh, type Object3D } from "three";

/**
 * Run-time instancing for the model's repeated parts (docs/12 section 3.3: "PART_fuse, one mesh,
 * instanced at runtime"). The file carries one source (`PART_fuse`, `PART_blade`, `PART_lamp`)
 * and an empty per seat; here each source primitive becomes one `InstancedMesh` (one draw for
 * all six fuses), placed every frame at the seats' current transforms. The source is hidden.
 */

export interface NodeInstances {
  /** One instanced mesh per source primitive, in source order. */
  readonly meshes: readonly InstancedMesh[];
}

const scratch = new Matrix4();
const local = new Matrix4();

/** Transform of `node` relative to `root` (both under the same model), from local matrices. */
function relativeMatrix(node: Object3D, root: Object3D, out: Matrix4): Matrix4 {
  out.identity();
  let current: Object3D | null = node;
  while (current && current !== root) {
    current.updateMatrix();
    out.premultiply(current.matrix);
    current = current.parent;
  }
  return out;
}

function sourceMeshes(source: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  source.traverse((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });
  return meshes;
}

/**
 * Instance `source` onto `seats` under `root`. `material(index, original)` may swap the
 * material of source primitive `index` (it is disposed with the instances when it differs).
 * Call after `usePartPoses` in the same component so the seats are posed first each frame.
 */
export function useNodeInstances(
  root: Object3D,
  source: Object3D | undefined,
  seats: readonly (Object3D | undefined)[],
  material?: (index: number, original: Material) => Material,
): NodeInstances {
  const built = useMemo(() => {
    if (!source) return { meshes: [] as InstancedMesh[], offsets: [] as Matrix4[], owned: [] as Material[] };
    const owned: Material[] = [];
    const meshes: InstancedMesh[] = [];
    const offsets: Matrix4[] = [];
    for (const [index, mesh] of sourceMeshes(source).entries()) {
      const original = Array.isArray(mesh.material) ? mesh.material[0]! : mesh.material;
      const chosen = material ? material(index, original) : original;
      if (chosen !== original) owned.push(chosen);
      const instanced = new InstancedMesh(mesh.geometry, chosen, seats.length);
      instanced.name = `INST_${source.name}_${index}`;
      instanced.castShadow = mesh.castShadow;
      instanced.receiveShadow = mesh.receiveShadow;
      // Seats move (a fuse lifts, a blade swings); bounds are not worth tracking for a few parts.
      instanced.frustumCulled = false;
      meshes.push(instanced);
      // Primitive offset inside the source node (identity for a single-primitive source).
      offsets.push(mesh === source ? new Matrix4() : relativeMatrix(mesh, source, new Matrix4()));
    }
    return { meshes, offsets, owned };
    // Seats and source come from one loaded model and never change for a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, root]);

  useEffect(() => {
    if (!source) return undefined;
    source.visible = false;
    for (const mesh of built.meshes) root.add(mesh);
    return () => {
      for (const mesh of built.meshes) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      for (const owned of built.owned) owned.dispose();
    };
  }, [built, root, source]);

  useFrame(() => {
    built.meshes.forEach((mesh, primitive) => {
      seats.forEach((seat, index) => {
        if (!seat) return;
        relativeMatrix(seat, root, scratch);
        local.multiplyMatrices(scratch, built.offsets[primitive]!);
        mesh.setMatrixAt(index, local);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  return { meshes: built.meshes };
}

const tint = new Color();

/** Per-instance colour (multiplies the material colour). */
export function setInstanceColors(mesh: InstancedMesh | undefined, colors: readonly string[]): void {
  if (!mesh) return;
  const first = mesh.instanceColor === null;
  colors.forEach((color, index) => mesh.setColorAt(index, tint.set(color)));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  // The colour attribute changes the shader variant the first time it appears.
  if (first) for (const material of [mesh.material].flat()) material.needsUpdate = true;
}
