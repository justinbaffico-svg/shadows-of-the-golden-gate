import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BufferAttribute, BufferGeometry, DoubleSide, Euler, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { unpackGlb } from "../../scripts/pack-glb.js";

/**
 * A level glb as plain three.js meshes in level space, for ray tests in Node (no loader, no DOM).
 * Reads every mesh node's POSITION and indices (float or KHR_mesh_quantization normalized ints)
 * and bakes its node transform. Each mesh keeps its node name (`STATIC_<chunk>_<tier>_<material>`,
 * `DOOR_*`, `PZLSTAND_*` or a story node).
 */

interface GltfAccessor { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }
interface GltfJson {
  nodes: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[]; children?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; mode?: number }[] }[];
  accessors: GltfAccessor[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  scenes: { nodes: number[] }[];
  scene?: number;
}

const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const READERS: Record<number, { size: number; read: (view: DataView, at: number) => number; max: number }> = {
  5120: { size: 1, read: (v, at) => v.getInt8(at), max: 127 },
  5121: { size: 1, read: (v, at) => v.getUint8(at), max: 255 },
  5122: { size: 2, read: (v, at) => v.getInt16(at, true), max: 32767 },
  5123: { size: 2, read: (v, at) => v.getUint16(at, true), max: 65535 },
  5125: { size: 4, read: (v, at) => v.getUint32(at, true), max: 4294967295 },
  5126: { size: 4, read: (v, at) => v.getFloat32(at, true), max: 1 },
};

function readAccessor(json: GltfJson, bin: Buffer, index: number): number[] {
  const accessor = json.accessors[index]!;
  const view = json.bufferViews[accessor.bufferView ?? 0]!;
  const reader = READERS[accessor.componentType]!;
  const components = COMPONENTS[accessor.type]!;
  const stride = view.byteStride ?? reader.size * components;
  const data = new DataView(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0));
  const out: number[] = [];
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < components; c++) {
      const value = reader.read(data, i * stride + c * reader.size);
      out.push(accessor.normalized ? Math.max(value / reader.max, -1) : value);
    }
  }
  return out;
}

export interface LevelMeshes {
  readonly meshes: readonly Mesh[];
  readonly nodeNames: readonly string[];
}

export async function loadLevelMeshes(glbPath: string): Promise<LevelMeshes> {
  const bytes = await unpackGlb(readFileSync(resolve(glbPath)));
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8")) as GltfJson;
  const binStart = 20 + jsonLength;
  const bin = bytes.subarray(binStart + 8, binStart + 8 + bytes.readUInt32LE(binStart));
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const meshes: Mesh[] = [];

  const visit = (index: number, parent: Matrix4) => {
    const node = json.nodes[index]!;
    const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3(...(node.translation ?? [0, 0, 0])),
      new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
      new Vector3(...(node.scale ?? [1, 1, 1])));
    const world = parent.clone().multiply(local);
    if (node.mesh !== undefined) {
      for (const primitive of json.meshes[node.mesh]!.primitives) {
        if ((primitive.mode ?? 4) !== 4 || primitive.attributes.POSITION === undefined) continue;
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new BufferAttribute(new Float32Array(readAccessor(json, bin, primitive.attributes.POSITION)), 3));
        if (primitive.indices !== undefined) geometry.setIndex(readAccessor(json, bin, primitive.indices));
        geometry.applyMatrix4(world);
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        const mesh = new Mesh(geometry, material);
        mesh.name = node.name ?? "";
        mesh.updateMatrixWorld(true);
        meshes.push(mesh);
      }
    }
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const root of json.scenes[json.scene ?? 0]!.nodes) visit(root, new Matrix4());
  return { meshes, nodeNames: json.nodes.map((node) => node.name ?? "").filter(Boolean) };
}

/** Plain meshes from story-prop builder parts (zone-local), moved into level space by `toLevel`. */
export function partsToMeshes(name: string, parts: readonly { geometry: BufferGeometry; position?: readonly number[]; rotation?: readonly number[] }[],
  toLevel: Matrix4): Mesh[] {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  return parts.map((part) => {
    const geometry = part.geometry.clone();
    const [x = 0, y = 0, z = 0] = part.position ?? [];
    const [rx = 0, ry = 0, rz = 0] = part.rotation ?? [];
    const local = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1));
    geometry.applyMatrix4(toLevel.clone().multiply(local));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.updateMatrixWorld(true);
    return mesh;
  });
}
