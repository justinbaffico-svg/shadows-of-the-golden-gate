/**
 * Minimal glTF 2.0 binary (GLB) reading and writing for tier B checks, with no three.js and no
 * DOM, so `scripts/verify-puzzle-models.ts` runs in plain Node.
 *
 *  - `inspectGlb` reads node names, the scene graph, triangle and draw counts per node, and
 *    `KHR_lights_punctual` lights (checks B2 and B3).
 *  - `writeGlb` builds small test models from boxes and cylinders (the B0 fixture).
 */

const MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

interface GltfJson {
  readonly asset?: { readonly version?: string };
  readonly scene?: number;
  readonly scenes?: readonly { readonly nodes?: readonly number[] }[];
  readonly nodes?: readonly {
    readonly name?: string;
    readonly mesh?: number;
    readonly children?: readonly number[];
    readonly extensions?: {
      readonly KHR_lights_punctual?: { readonly light: number };
      readonly EXT_mesh_gpu_instancing?: { readonly attributes?: Readonly<Record<string, number>> };
    };
  }[];
  readonly meshes?: readonly {
    readonly primitives: readonly {
      readonly attributes: Readonly<Record<string, number>>;
      readonly indices?: number;
      readonly mode?: number;
    }[];
  }[];
  readonly accessors?: readonly { readonly count: number }[];
  readonly extensions?: {
    readonly KHR_lights_punctual?: { readonly lights?: readonly { readonly type: string; readonly name?: string }[] };
  };
}

export interface GlbNodeInfo {
  readonly name: string;
  /** Names of ancestors, root first. */
  readonly path: readonly string[];
  readonly triangles: number;
  readonly drawCalls: number;
  readonly instances: number;
  readonly light?: string;
}

export interface GlbReport {
  readonly nodes: readonly GlbNodeInfo[];
  readonly lights: readonly { readonly type: string; readonly node: string }[];
}

/** Parse the JSON chunk of a GLB. Throws on a malformed container. */
export function readGlbJson(bytes: Uint8Array): GltfJson {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== MAGIC) throw new Error("Not a GLB file.");
  const length = view.getUint32(12, true);
  const type = view.getUint32(16, true);
  if (type !== CHUNK_JSON) throw new Error("GLB has no JSON chunk first.");
  const text = new TextDecoder().decode(bytes.subarray(20, 20 + length));
  return JSON.parse(text) as GltfJson;
}

function primitiveTriangles(json: GltfJson, primitive: NonNullable<GltfJson["meshes"]>[number]["primitives"][number]): number {
  const mode = primitive.mode ?? 4;
  const count =
    primitive.indices !== undefined
      ? (json.accessors?.[primitive.indices]?.count ?? 0)
      : (json.accessors?.[primitive.attributes.POSITION ?? -1]?.count ?? 0);
  if (mode === 4) return Math.floor(count / 3);
  if (mode === 5 || mode === 6) return Math.max(0, count - 2);
  return 0;
}

/** Every node of the default scene with its mesh cost and any light. */
export function inspectGlb(bytes: Uint8Array): GlbReport {
  const json = readGlbJson(bytes);
  const nodes: GlbNodeInfo[] = [];
  const lights: { type: string; node: string }[] = [];
  const lightDefs = json.extensions?.KHR_lights_punctual?.lights ?? [];
  const scene = json.scenes?.[json.scene ?? 0];
  const roots = scene?.nodes ?? (json.nodes ?? []).map((_, index) => index);
  const visit = (index: number, path: readonly string[]) => {
    const node = json.nodes?.[index];
    if (!node) return;
    const name = node.name ?? `node_${index}`;
    let triangles = 0;
    let drawCalls = 0;
    let instances = 1;
    const instancing = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
    if (instancing) {
      const first = Object.values(instancing)[0];
      instances = first !== undefined ? (json.accessors?.[first]?.count ?? 1) : 1;
    }
    if (node.mesh !== undefined) {
      const mesh = json.meshes?.[node.mesh];
      for (const primitive of mesh?.primitives ?? []) {
        triangles += primitiveTriangles(json, primitive) * instances;
        drawCalls += 1;
      }
    }
    const lightIndex = node.extensions?.KHR_lights_punctual?.light;
    const light = lightIndex !== undefined ? lightDefs[lightIndex]?.type : undefined;
    if (light) lights.push({ type: light, node: name });
    nodes.push({ name, path, triangles, drawCalls, instances, ...(light ? { light } : {}) });
    for (const child of node.children ?? []) visit(child, [...path, name]);
  };
  for (const root of roots) visit(root, []);
  return { nodes, lights };
}

// ---------------------------------------------------------------------------------------
// Writing (test models only)
// ---------------------------------------------------------------------------------------

export interface GeometryData {
  readonly positions: readonly number[];
  readonly normals: readonly number[];
  readonly indices: readonly number[];
}

export interface WriteNode {
  readonly name: string;
  readonly translation?: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number, number];
  readonly geometry?: GeometryData;
  /** sRGB hex for the base colour. */
  readonly color?: string;
  readonly metallic?: number;
  readonly roughness?: number;
  readonly children?: readonly WriteNode[];
}

/** Axis-aligned box centred on `centre`. */
export function boxGeometry(size: readonly [number, number, number], centre: readonly [number, number, number] = [0, 0, 0]): GeometryData {
  const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const faces: [number[], number[], number[]][] = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [0, 0, -1], [1, 0, 0]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const half = [hx, hy, hz];
  for (const [n, u, v] of faces) {
    const base = positions.length / 3;
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      for (let axis = 0; axis < 3; axis += 1) {
        positions.push(centre[axis]! + (n[axis]! + su * u[axis]! + sv * v[axis]!) * half[axis]!);
      }
      normals.push(n[0]!, n[1]!, n[2]!);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { positions, normals, indices };
}

/** Closed cylinder along Z (a dial, wheel or gauge body), front cap at +depth/2. */
export function cylinderGeometry(radius: number, depth: number, segments = 24, centre: readonly [number, number, number] = [0, 0, 0]): GeometryData {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const z0 = centre[2] - depth / 2;
  const z1 = centre[2] + depth / 2;
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    positions.push(centre[0] + c * radius, centre[1] + s * radius, z0, centre[0] + c * radius, centre[1] + s * radius, z1);
    normals.push(c, s, 0, c, s, 0);
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  for (const [z, nz] of [[z1, 1], [z0, -1]] as const) {
    const centreIndex = positions.length / 3;
    positions.push(centre[0], centre[1], z);
    normals.push(0, 0, nz);
    for (let i = 0; i <= segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      positions.push(centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius, z);
      normals.push(0, 0, nz);
    }
    for (let i = 0; i < segments; i += 1) {
      const a = centreIndex + 1 + i;
      if (nz > 0) indices.push(centreIndex, a, a + 1);
      else indices.push(centreIndex, a + 1, a);
    }
  }
  return { positions, normals, indices };
}

function srgbToLinear(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  const channel = (shift: number) => {
    const c = ((value >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(16), channel(8), channel(0)];
}

/** Build a GLB from a node tree. Deterministic: same input, same bytes. */
export function writeGlb(roots: readonly WriteNode[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  const bufferViews: Record<string, unknown>[] = [];
  const accessors: Record<string, unknown>[] = [];
  const meshes: Record<string, unknown>[] = [];
  const materials: Record<string, unknown>[] = [];
  const materialIndex = new Map<string, number>();
  const nodes: Record<string, unknown>[] = [];

  const pushView = (data: ArrayBufferView, target: number): number => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const padding = (4 - (byteLength % 4)) % 4;
    if (padding) {
      chunks.push(new Uint8Array(padding));
      byteLength += padding;
    }
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.byteLength, target });
    chunks.push(bytes);
    byteLength += bytes.byteLength;
    return bufferViews.length - 1;
  };

  const material = (node: WriteNode): number => {
    const key = `${node.color ?? "#9a9a9a"}|${node.metallic ?? 0}|${node.roughness ?? 0.6}`;
    const existing = materialIndex.get(key);
    if (existing !== undefined) return existing;
    materials.push({
      name: `mat_${materials.length}`,
      pbrMetallicRoughness: {
        baseColorFactor: [...srgbToLinear(node.color ?? "#9a9a9a"), 1],
        metallicFactor: node.metallic ?? 0,
        roughnessFactor: node.roughness ?? 0.6,
      },
    });
    materialIndex.set(key, materials.length - 1);
    return materials.length - 1;
  };

  const addNode = (node: WriteNode): number => {
    const entry: Record<string, unknown> = { name: node.name };
    if (node.translation) entry.translation = [...node.translation];
    if (node.rotation) entry.rotation = [...node.rotation];
    if (node.geometry) {
      const { positions, normals, indices } = node.geometry;
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < positions.length; i += 3) {
        for (let axis = 0; axis < 3; axis += 1) {
          min[axis] = Math.min(min[axis]!, positions[i + axis]!);
          max[axis] = Math.max(max[axis]!, positions[i + axis]!);
        }
      }
      const position = pushView(new Float32Array(positions), 34962);
      accessors.push({ bufferView: position, componentType: 5126, count: positions.length / 3, type: "VEC3", min, max });
      const positionAccessor = accessors.length - 1;
      const normal = pushView(new Float32Array(normals), 34962);
      accessors.push({ bufferView: normal, componentType: 5126, count: normals.length / 3, type: "VEC3" });
      const normalAccessor = accessors.length - 1;
      const index = pushView(new Uint16Array(indices), 34963);
      accessors.push({ bufferView: index, componentType: 5123, count: indices.length, type: "SCALAR" });
      const indexAccessor = accessors.length - 1;
      meshes.push({
        name: node.name,
        primitives: [
          { attributes: { POSITION: positionAccessor, NORMAL: normalAccessor }, indices: indexAccessor, material: material(node) },
        ],
      });
      entry.mesh = meshes.length - 1;
    }
    const nodeIndex = nodes.length;
    nodes.push(entry);
    const children = (node.children ?? []).map(addNode);
    if (children.length) entry.children = children;
    return nodeIndex;
  };

  const rootIndices = roots.map(addNode);
  const binPadding = (4 - (byteLength % 4)) % 4;
  if (binPadding) {
    chunks.push(new Uint8Array(binPadding));
    byteLength += binPadding;
  }
  const json = {
    asset: { version: "2.0", generator: "sotgg tier B fixture writer" },
    scene: 0,
    scenes: [{ nodes: rootIndices }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };
  let jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPadding = (4 - (jsonBytes.byteLength % 4)) % 4;
  if (jsonPadding) {
    const padded = new Uint8Array(jsonBytes.byteLength + jsonPadding).fill(0x20);
    padded.set(jsonBytes);
    jsonBytes = padded;
  }
  const total = 12 + 8 + jsonBytes.byteLength + 8 + byteLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBytes.byteLength, true);
  view.setUint32(16, CHUNK_JSON, true);
  out.set(jsonBytes, 20);
  let offset = 20 + jsonBytes.byteLength;
  view.setUint32(offset, byteLength, true);
  view.setUint32(offset + 4, CHUNK_BIN, true);
  offset += 8;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
