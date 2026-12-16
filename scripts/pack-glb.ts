/**
 * Losslessly pack Blender GLBs without rewriting their scene graph or accessors.
 * The unpack operation lets the Blender geometry checker keep reading ordinary GLB views.
 */
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const EXT = "EXT_meshopt_compression";
const GLB = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;

interface CompressedView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride: number;
  count: number;
  mode: "ATTRIBUTES" | "INDICES";
  filter?: string;
}

interface BufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
  extensions?: Record<string, unknown> & { [EXT]?: CompressedView };
}

interface Gltf {
  buffers: { byteLength: number; uri?: string; extensions?: Record<string, unknown> }[];
  bufferViews: BufferView[];
  accessors: {
    bufferView?: number;
    byteOffset?: number;
    componentType: number;
    count: number;
    type: string;
  }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
}

function readGlb(bytes: Buffer): { json: Gltf; bin: Buffer } {
  if (bytes.length < 28 || bytes.readUInt32LE(0) !== GLB || bytes.readUInt32LE(4) !== 2
    || bytes.readUInt32LE(8) !== bytes.length || bytes.readUInt32LE(16) !== JSON_CHUNK) {
    throw new Error("Expected a glTF 2 GLB");
  }
  const binStart = 20 + bytes.readUInt32LE(12);
  if (binStart + 8 > bytes.length || bytes.readUInt32LE(binStart + 4) !== BIN_CHUNK
    || binStart + 8 + bytes.readUInt32LE(binStart) !== bytes.length) {
    throw new Error("Expected a single GLB binary chunk");
  }
  return { json: JSON.parse(bytes.toString("utf8", 20, binStart)) as Gltf, bin: bytes.subarray(binStart + 8) };
}

function padding(length: number): number {
  return (4 - length % 4) % 4;
}

function append(chunks: Uint8Array[], data: Uint8Array): number {
  chunks.push(data, Buffer.alloc(padding(data.length)));
  return data.length + padding(data.length);
}

function writeGlb(json: Gltf, chunks: Uint8Array[], binLength: number): Buffer {
  json.buffers[0]!.byteLength = binLength;
  const document = Buffer.from(JSON.stringify(json));
  const jsonPadding = Buffer.alloc(padding(document.length), 0x20);
  const jsonLength = document.length + jsonPadding.length;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(GLB, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonLength + binLength, 8);
  header.writeUInt32LE(jsonLength, 12);
  header.writeUInt32LE(JSON_CHUNK, 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binLength, 0);
  binHeader.writeUInt32LE(BIN_CHUNK, 4);
  return Buffer.concat([header, document, jsonPadding, binHeader, ...chunks]);
}

function viewBytes(bin: Buffer, view: Pick<BufferView, "buffer" | "byteOffset" | "byteLength">): Buffer {
  const start = view.byteOffset ?? 0;
  if (view.buffer !== 0 || start < 0 || start + view.byteLength > bin.length) {
    throw new Error("Buffer view is outside the GLB binary chunk");
  }
  return bin.subarray(start, start + view.byteLength);
}

function decode(bin: Buffer, view: CompressedView): Buffer {
  const decoded = Buffer.alloc(view.count * view.byteStride);
  MeshoptDecoder.decodeGltfBuffer(decoded, view.count, view.byteStride, viewBytes(bin, view), view.mode, view.filter ?? "NONE");
  return decoded;
}

function layout(view: BufferView, accessors: Gltf["accessors"]): Pick<CompressedView, "count" | "byteStride" | "mode"> | undefined {
  const [accessor] = accessors;
  if (accessors.length !== 1 || !accessor || accessor.byteOffset || accessor.count < 1) return;
  const { count, componentType, type } = accessor;
  const byteStride = view.byteLength / count;
  if (view.byteStride !== undefined && view.byteStride !== byteStride) return;
  if (view.target === ARRAY_BUFFER && byteStride >= 4 && byteStride <= 256 && byteStride % 4 === 0) {
    return { count, byteStride, mode: "ATTRIBUTES" };
  }
  // INDICES preserves the exact order, including which vertex starts each triangle.
  if (view.target === ELEMENT_ARRAY_BUFFER && type === "SCALAR"
    && ((componentType === 5123 && byteStride === 2) || (componentType === 5125 && byteStride === 4))) {
    return { count, byteStride, mode: "INDICES" };
  }
}

async function packGlb(bytes: Buffer): Promise<Buffer> {
  const { json, bin } = readGlb(bytes);
  if (json.extensionsRequired?.includes(EXT)) return bytes;
  if (json.buffers.length !== 1 || json.buffers[0]?.uri || json.extensionsUsed?.includes(EXT)) {
    throw new Error("Expected an unpacked GLB with a single embedded buffer");
  }
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);

  const accessorsByView = new Map<number, Gltf["accessors"]>();
  for (const accessor of json.accessors) {
    if (accessor.bufferView === undefined) continue;
    const users = accessorsByView.get(accessor.bufferView) ?? [];
    users.push(accessor);
    accessorsByView.set(accessor.bufferView, users);
  }
  const chunks: Uint8Array[] = [];
  let binLength = 0;
  let fallbackLength = 0;
  for (const [index, view] of json.bufferViews.entries()) {
    const data = viewBytes(bin, view);
    const shape = layout(view, accessorsByView.get(index) ?? []);
    const packed = shape && MeshoptEncoder.encodeGltfBuffer(data, shape.count, shape.byteStride, shape.mode);
    // Keep small or poorly compressible views raw when the extra metadata would cost more.
    if (shape && packed && packed.length + 160 < data.length) {
      const compressed: CompressedView = { ...shape, buffer: 0, byteOffset: binLength, byteLength: packed.length };
      binLength += append(chunks, packed);
      if (!decode(Buffer.from(packed), { ...compressed, byteOffset: 0 }).equals(data)) {
        throw new Error(`Meshopt round-trip changed buffer view ${index}`);
      }
      view.extensions = { ...view.extensions, [EXT]: compressed };
      view.buffer = 1;
      view.byteOffset = fallbackLength;
      fallbackLength += data.length + padding(data.length);
    } else {
      view.byteOffset = binLength;
      binLength += append(chunks, data);
    }
  }
  if (!fallbackLength) return bytes;
  json.buffers.push({ byteLength: fallbackLength, extensions: { [EXT]: { fallback: true } } });
  (json.extensionsUsed ??= []).push(EXT);
  (json.extensionsRequired ??= []).push(EXT);
  const packed = writeGlb(json, chunks, binLength);
  return packed.length < bytes.length ? packed : bytes;
}

export async function unpackGlb(bytes: Buffer): Promise<Buffer> {
  const { json, bin } = readGlb(bytes);
  if (!json.extensionsRequired?.includes(EXT)) return bytes;
  await MeshoptDecoder.ready;
  const chunks: Uint8Array[] = [];
  let binLength = 0;
  for (const view of json.bufferViews) {
    const compressed = view.extensions?.[EXT];
    const data = compressed ? decode(bin, compressed) : viewBytes(bin, view);
    if (data.length !== view.byteLength) throw new Error("Decoded buffer view has the wrong length");
    if (view.extensions && compressed) {
      delete view.extensions[EXT];
      if (!Object.keys(view.extensions).length) delete view.extensions;
    }
    view.buffer = 0;
    view.byteOffset = binLength;
    binLength += append(chunks, data);
  }
  json.buffers.splice(1);
  json.extensionsUsed = json.extensionsUsed?.filter((name) => name !== EXT);
  json.extensionsRequired = json.extensionsRequired.filter((name) => name !== EXT);
  if (!json.extensionsUsed?.length) delete json.extensionsUsed;
  if (!json.extensionsRequired.length) delete json.extensionsRequired;
  return writeGlb(json, chunks, binLength);
}

async function main(args: string[]): Promise<void> {
  if (args[0] === "--unpack" && args.length === 2) {
    process.stdout.write(await unpackGlb(readFileSync(args[1]!)));
    return;
  }
  if (!args.length || args.some((path) => !path.endsWith(".glb"))) {
    throw new Error("Usage: tsx scripts/pack-glb.ts <file.glb> [...] | --unpack <file.glb>");
  }
  for (const path of args) {
    const original = readFileSync(path);
    const packed = await packGlb(original);
    if (packed !== original) {
      const temp = `${path}.${process.pid}.tmp`;
      writeFileSync(temp, packed, { flag: "wx" });
      renameSync(temp, path);
    }
    console.log(`GLB pack: ${path} (${original.length} → ${packed.length} bytes)`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
