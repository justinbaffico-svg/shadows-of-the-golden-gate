import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BACKDROP_PRESETS, buildBackdropGeometry } from "./backdrop.js";
import { ENVIRONMENT_PRESETS, ENVIRONMENT_RESOLUTION } from "./environment.js";
import { MATERIAL_TIER_SETTINGS, getPbrMaterial, getSurfaceTextureData } from "./materials.js";
import { createRng, tileableFbm } from "./noise.js";
import { SURFACE_KINDS, SURFACE_SPECS, generateSurfaceTextures, isPowerOfTwo, surfaceUvMode, type SurfaceKind } from "./texture-gen.js";
import { applyWorldUvs, applyWorldUvsToTree, boxFaceUvScales, cylinderUvScales, mergeWorldUvParts } from "./world-uv.js";

function checksum(bytes: Uint8Array): number {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i += 1) h = Math.imul(h ^ bytes[i]!, 16777619);
  return h >>> 0;
}

function uvMax(geometry: THREE.BufferGeometry, start: number, count: number): [number, number] {
  const uv = geometry.getAttribute("uv");
  let u = 0;
  let v = 0;
  for (let i = start; i < start + count; i += 1) {
    u = Math.max(u, uv.getX(i));
    v = Math.max(v, uv.getY(i));
  }
  return [u, v];
}

describe("procedural noise", () => {
  it("is deterministic and tiles seamlessly", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    // Period of 1 in unit space: x = 0 and x = 1 sample the same lattice.
    expect(tileableFbm(0, 0.37, 4, 4, 3, 9)).toBeCloseTo(tileableFbm(1, 0.37, 4, 4, 3, 9), 10);
  });
});

describe("procedural PBR texture generation", () => {
  it("produces deterministic, power-of-two RGBA8 sets for every surface", () => {
    for (const kind of SURFACE_KINDS) {
      const first = generateSurfaceTextures(kind, 32);
      const second = generateSurfaceTextures(kind, 32);
      expect(first.albedo.length).toBe(32 * 32 * 4);
      expect(first.normal.length).toBe(32 * 32 * 4);
      expect(first.orm.length).toBe(32 * 32 * 4);
      expect(checksum(first.albedo)).toBe(checksum(second.albedo));
      expect(checksum(first.normal)).toBe(checksum(second.normal));
      expect(checksum(first.orm)).toBe(checksum(second.orm));
    }
  });

  it("yields distinct surfaces and outward-facing normals", () => {
    const sums = new Set(SURFACE_KINDS.map((kind) => checksum(generateSurfaceTextures(kind, 16).albedo)));
    expect(sums.size).toBe(SURFACE_KINDS.length);
    const { normal } = generateSurfaceTextures("redBrick", 64);
    for (let o = 0; o < normal.length; o += 4) expect(normal[o + 2]!).toBeGreaterThan(127);
  });

  it("rejects non power-of-two sizes", () => {
    expect(() => generateSurfaceTextures("plaster", 100)).toThrow(/power of two/);
  });

  it("varies seed per surface and changes output when the seed changes", () => {
    const base = generateSurfaceTextures("concrete", 16);
    const other = generateSurfaceTextures("concrete", 16, 999);
    expect(checksum(base.albedo)).not.toBe(checksum(other.albedo));
  });
});

describe("world-scale UVs", () => {
  it("computes per-face box scales in three.js face order", () => {
    expect(boxFaceUvScales(2, 1, 0.5)).toEqual([
      [0.5, 1],
      [0.5, 1],
      [2, 0.5],
      [2, 0.5],
      [2, 1],
      [2, 1],
    ]);
    expect(cylinderUvScales(0.5, 0.5, 3).side[0]).toBeCloseTo(Math.PI);
  });

  it("rewrites primitive UVs to meters, idempotently and respecting world scale", () => {
    const box = new THREE.BoxGeometry(2, 1, 0.5);
    expect(applyWorldUvs(box)).toBe(true);
    applyWorldUvs(box); // second call is a no-op
    expect(uvMax(box, 16, 4)).toEqual([2, 1]); // +z face
    expect(uvMax(box, 0, 4)).toEqual([0.5, 1]); // +x face

    const plane = new THREE.PlaneGeometry(4, 3);
    applyWorldUvs(plane, new THREE.Vector3(2, 1, 1));
    expect(uvMax(plane, 0, 4)).toEqual([8, 3]);

    const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 2, 8, 1);
    applyWorldUvs(cylinder);
    const [u, v] = uvMax(cylinder, 0, 9 * 2);
    expect(u).toBeCloseTo(Math.PI);
    expect(v).toBeCloseTo(2);

    expect(applyWorldUvs(new THREE.SphereGeometry(1))).toBe(false);
  });

  it("merges trim parts into one non-indexed geometry with summed triangles", () => {
    const merged = mergeWorldUvParts([
      { geometry: new THREE.BoxGeometry(1, 1, 1), position: [0, 0, 0] },
      { geometry: new THREE.BoxGeometry(2, 0.1, 0.1), position: [0, 2, 0], rotation: [0, Math.PI / 2, 0] },
    ]);
    expect(merged.index).toBeNull();
    expect(merged.getAttribute("position").count / 3).toBe(24);
    expect(merged.groups).toEqual([]);
  });
});

describe("shared material library", () => {
  it("uses power-of-two textures that shrink on Mobile and anisotropy that grows by tier", () => {
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      expect(isPowerOfTwo(MATERIAL_TIER_SETTINGS[tier].textureSize)).toBe(true);
      expect(isPowerOfTwo(ENVIRONMENT_RESOLUTION[tier])).toBe(true);
    }
    expect(MATERIAL_TIER_SETTINGS.mobile.textureSize).toBeLessThan(MATERIAL_TIER_SETTINGS.laptop.textureSize);
    expect(MATERIAL_TIER_SETTINGS.ultra.anisotropy).toBeGreaterThan(MATERIAL_TIER_SETTINGS.laptop.anisotropy);
  });

  it("caches materials and texture data instead of building them per mesh", () => {
    const a = getPbrMaterial("varnishedWood", "mobile", { color: "#5c2e14" });
    const b = getPbrMaterial("varnishedWood", "mobile", { color: "#5c2e14" });
    const c = getPbrMaterial("varnishedWood", "mobile", { color: "#123456" });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a.map).toBe(c.map); // textures shared across tints
    expect(getSurfaceTextureData("varnishedWood", 256)).toBe(getSurfaceTextureData("varnishedWood", 256));
    expect((a.map?.image as { width: number } | undefined)?.width).toBe(MATERIAL_TIER_SETTINGS.mobile.textureSize);
    expect(a.map?.repeat.x).toBeCloseTo(1 / SURFACE_SPECS.varnishedWood.tileMeters[0]);
    // Kits dispose their meshes on unmount; shared materials must survive that.
    a.dispose();
    expect(getPbrMaterial("varnishedWood", "mobile", { color: "#5c2e14" })).toBe(a);
  });
});

/** sRGB-byte luminance (0..1) per texel. */
function lumas(albedo: Uint8Array): number[] {
  const out: number[] = [];
  for (let o = 0; o < albedo.length; o += 4) out.push((0.2126 * albedo[o]! + 0.7152 * albedo[o + 1]! + 0.0722 * albedo[o + 2]!) / 255);
  return out;
}

function mean(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: readonly number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

/** Mean luminance of a UV rectangle (v = 0 is the bottom row, as on the GPU). */
function regionLuma(kind: SurfaceKind, size: number, u0: number, v0: number, u1: number, v1: number): number {
  const { albedo } = generateSurfaceTextures(kind, size);
  const l = lumas(albedo);
  const picked: number[] = [];
  for (let y = Math.floor(v0 * size); y < Math.ceil(v1 * size); y += 1) {
    for (let x = Math.floor(u0 * size); x < Math.ceil(u1 * size); x += 1) picked.push(l[y * size + x]!);
  }
  return mean(picked);
}

/** Share of luminance variance carried by 8x8-texel block means: high = image structure, low = noise. */
function structureRatio(kind: SurfaceKind, size: number): number {
  const l = lumas(generateSurfaceTextures(kind, size).albedo);
  const blocks: number[] = [];
  for (let by = 0; by < size; by += 8) {
    for (let bx = 0; bx < size; bx += 8) {
      const cell: number[] = [];
      for (let y = by; y < by + 8; y += 1) for (let x = bx; x < bx + 8; x += 1) cell.push(l[y * size + x]!);
      for (let i = 0; i < 64; i += 1) blocks.push(mean(cell));
    }
  }
  return stdDev(blocks) ** 2 / stdDev(l) ** 2;
}

const NEW_KINDS: readonly SurfaceKind[] = [
  "bookSpines",
  "paintingLandscape",
  "paintingPortrait",
  "paintingSeascape",
  "leather",
  "velvet",
  "linen",
  "porcelain",
  "castIron",
  "tile",
  "sootBrick",
  "grass",
  "sand",
  "asphalt",
  "stucco",
  "rustedSteel",
];

describe("furnishing and outdoor surface kinds", () => {
  it("are all registered with a spec", () => {
    for (const kind of NEW_KINDS) {
      expect(SURFACE_KINDS).toContain(kind);
      expect(SURFACE_SPECS[kind]).toBeDefined();
    }
  });

  it("declare mesh-UV conventions only for book spines and paintings", () => {
    expect(surfaceUvMode("bookSpines")).toBe("meshRow");
    for (const kind of ["paintingLandscape", "paintingPortrait", "paintingSeascape"] as const) {
      expect(surfaceUvMode(kind)).toBe("meshCanvas");
      expect(SURFACE_SPECS[kind].tileMeters).toEqual([1, 1]);
    }
    expect(SURFACE_SPECS.bookSpines.tileMeters).toEqual([1, 1]);
    for (const kind of NEW_KINDS.filter((k) => !k.startsWith("painting") && k !== "bookSpines")) expect(surfaceUvMode(kind)).toBe("world");
  });

  it("clamps mesh-UV textures and flags their materials so the world-UV pass skips them", () => {
    const books = getPbrMaterial("bookSpines", "laptop");
    expect(books.map?.wrapS).toBe(THREE.RepeatWrapping);
    expect(books.map?.wrapT).toBe(THREE.ClampToEdgeWrapping);
    expect(books.map?.repeat.x).toBe(1);
    expect(books.normalMap?.wrapT).toBe(THREE.ClampToEdgeWrapping);
    expect(books.userData.meshUv).toBe(true);
    const painting = getPbrMaterial("paintingPortrait", "mobile");
    expect(painting.map?.wrapS).toBe(THREE.ClampToEdgeWrapping);
    expect(painting.map?.wrapT).toBe(THREE.ClampToEdgeWrapping);
    expect(painting.map?.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(painting.map?.generateMipmaps).toBe(true);
    const velvet = getPbrMaterial("velvet", "ultra");
    expect(velvet.userData.meshUv).toBeUndefined();
    expect(velvet.map?.wrapS).toBe(THREE.RepeatWrapping);
    expect(velvet.map?.anisotropy).toBe(MATERIAL_TIER_SETTINGS.ultra.anisotropy);

    const root = new THREE.Group();
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), painting);
    const shelf = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), books);
    const cushion = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), velvet);
    root.add(canvas, shelf, cushion);
    applyWorldUvsToTree(root);
    expect(uvMax(canvas.geometry, 0, 4)).toEqual([1, 1]);
    expect(uvMax(shelf.geometry, 0, 4)).toEqual([1, 1]);
    expect(uvMax(cushion.geometry, 0, 4)).toEqual([2, 1]);
  });

  it("tints like the rest of the library (detail kinds normalized, colour-carrying kinds cast)", () => {
    expect(getPbrMaterial("velvet", "laptop", { color: "#224466" })).not.toBe(getPbrMaterial("velvet", "laptop"));
    expect(SURFACE_SPECS.bookSpines.baseColor).toBe("#ffffff");
    expect(SURFACE_SPECS.sootBrick.baseColor).toBe("#ffffff");
    for (const kind of ["leather", "velvet", "linen", "porcelain", "tile", "stucco"] as const) {
      // Near-white detail so a tint sets the colour.
      expect(mean(lumas(generateSurfaceTextures(kind, 32).albedo))).toBeGreaterThan(0.8);
    }
  });

  it("book spines fill one metre of shelf with many books and dark shelf behind short ones", () => {
    const size = 256;
    const { albedo } = generateSurfaceTextures("bookSpines", size);
    const l = lumas(albedo);
    // Count spine boundaries along a line 40 % up the row.
    const row = Math.floor(size * 0.4);
    let edges = 0;
    for (let x = 1; x < size; x += 1) if (Math.abs(l[row * size + x]! - l[row * size + x - 1]!) > 0.06) edges += 1;
    expect(edges).toBeGreaterThan(20);
    // The top of the row is mostly dark shelf; the middle is books.
    expect(regionLuma("bookSpines", size, 0, 0.97, 1, 1)).toBeLessThan(regionLuma("bookSpines", size, 0, 0.3, 1, 0.6));
  });

  it("paintings read as images (large-scale structure), not noise", () => {
    for (const kind of ["paintingLandscape", "paintingPortrait", "paintingSeascape"] as const) {
      expect(structureRatio(kind, 128)).toBeGreaterThan(0.6);
    }
    // Landscape and seascape: sky brighter than the ground/sea. Portrait: oval vignette.
    expect(regionLuma("paintingLandscape", 128, 0, 0.7, 1, 1)).toBeGreaterThan(regionLuma("paintingLandscape", 128, 0, 0, 1, 0.3));
    expect(regionLuma("paintingSeascape", 128, 0, 0.6, 0.5, 1)).toBeGreaterThan(regionLuma("paintingSeascape", 128, 0, 0, 0.5, 0.4));
    expect(regionLuma("paintingPortrait", 128, 0.4, 0.55, 0.6, 0.75)).toBeGreaterThan(regionLuma("paintingPortrait", 128, 0, 0, 0.08, 0.08) * 3);
  });

  it("keeps plain fabrics plain, porcelain glossy and soot brick visible", () => {
    expect(stdDev(lumas(generateSurfaceTextures("velvet", 128).albedo))).toBeLessThan(0.04);
    expect(stdDev(lumas(generateSurfaceTextures("linen", 128).albedo))).toBeLessThan(0.04);
    const orm = generateSurfaceTextures("porcelain", 64).orm;
    let rough = 0;
    for (let o = 0; o < orm.length; o += 4) rough += orm[o + 1]! / 255;
    expect(rough / (orm.length / 4)).toBeLessThan(0.15);
    const soot = lumas(generateSurfaceTextures("sootBrick", 128).albedo);
    expect(mean(soot)).toBeGreaterThan(0.12); // never a black void
    expect(stdDev(soot)).toBeGreaterThan(0.04); // courses still read
    expect(mean(lumas(generateSurfaceTextures("castIron", 64).albedo))).toBeGreaterThan(0.5); // tint, not pure black
  });
});

describe("environment and backdrop presets", () => {
  it("defines day and night looks for every environment preset", () => {
    for (const preset of Object.values(ENVIRONMENT_PRESETS)) {
      expect(preset.day.panels.length).toBeGreaterThan(0);
      expect(preset.night.panels.length).toBeGreaterThan(0);
    }
  });

  it("builds a deterministic one-mesh backdrop that adds lights at night", () => {
    const layers = BACKDROP_PRESETS.sfNorthWaterfront;
    const day1 = buildBackdropGeometry(layers, { timeOfDay: "day", hazeColor: "#b8c7d4" });
    const day2 = buildBackdropGeometry(layers, { timeOfDay: "day", hazeColor: "#b8c7d4" });
    const night = buildBackdropGeometry(layers, { timeOfDay: "night", hazeColor: "#0d1826" });
    const tris = (g: THREE.BufferGeometry) => g.getAttribute("position").count / 3;
    expect(tris(day1)).toBe(tris(day2));
    expect(tris(night)).toBeGreaterThan(tris(day1));
    expect(tris(night)).toBeLessThan(1500);
    // Everything sits well beyond the walk bounds (< 15 m) and inside the far plane (260 m).
    day1.computeBoundingSphere();
    const position = day1.getAttribute("position");
    for (let i = 0; i < position.count; i += 1) {
      const r = Math.hypot(position.getX(i), position.getZ(i));
      expect(r).toBeGreaterThan(100);
      expect(r).toBeLessThan(240);
    }
  });
});

describe("S2 surface materials (docs/11-geometry-and-look-spec.md, A2 materials note and A4 siding)", () => {
  const meanRgb = (pixels: Uint8Array): [number, number, number] => {
    const sum = [0, 0, 0];
    for (let o = 0; o < pixels.length; o += 4) for (let c = 0; c < 3; c += 1) sum[c]! += pixels[o + c]!;
    const n = pixels.length / 4;
    return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
  };

  it("registers siding as a world-UV kind with 0.15 m laps", () => {
    expect(SURFACE_KINDS).toContain("siding");
    expect(surfaceUvMode("siding")).toBe("world");
    expect(SURFACE_SPECS.siding.tileMeters[1] / 8).toBeCloseTo(0.15, 5);
  });

  it("registers carPaint as a smooth, glossy world-UV kind (docs/13 Wayfarer)", () => {
    expect(SURFACE_KINDS).toContain("carPaint");
    expect(surfaceUvMode("carPaint")).toBe("world");
    expect(SURFACE_SPECS.carPaint.roughness).toBeCloseTo(0.3, 2);
    expect(SURFACE_SPECS.carPaint.metalness).toBe(0);
    const tex = generateSurfaceTextures("carPaint", 64);
    let lo = 255;
    let hi = 0;
    let rough = 0;
    for (let o = 0; o < tex.albedo.length; o += 4) {
      lo = Math.min(lo, tex.albedo[o]!);
      hi = Math.max(hi, tex.albedo[o]!);
      rough += tex.orm[o + 1]! / 255;
    }
    // no grain: the albedo stays within a few levels, and the mean roughness sits near 0.30
    expect(hi - lo).toBeLessThan(12);
    expect(rough / (tex.albedo.length / 4)).toBeGreaterThan(0.25);
    expect(rough / (tex.albedo.length / 4)).toBeLessThan(0.35);
  });

  it("gives concrete and rustedSteel 512 px per metre on Laptop (1 m tiles)", () => {
    expect(SURFACE_SPECS.concrete.tileMeters).toEqual([1, 1]);
    expect(SURFACE_SPECS.rustedSteel.tileMeters).toEqual([1, 1]);
  });

  it("sizes redBrick at 0.215 m x 0.075 m and keeps its mean near 8a4a3c", () => {
    expect(SURFACE_SPECS.redBrick.tileMeters[0] / 6).toBeCloseTo(0.215, 3);
    expect(SURFACE_SPECS.redBrick.tileMeters[1] / 12).toBeCloseTo(0.075, 3);
    const [r, g, b] = meanRgb(generateSurfaceTextures("redBrick", 128).albedo);
    // Brick faces average 8a4a3c (138, 74, 60); grey mortar pulls green and blue up a little.
    expect(Math.abs(r - 138)).toBeLessThan(14);
    expect(g).toBeGreaterThan(70);
    expect(g).toBeLessThan(100);
    expect(b).toBeLessThan(90);
    expect(r - g).toBeLessThan(75); // the old texture sat near (143, 56, 38)
  });

  it("has no single-texel hard speckle in concrete (neighbouring texels differ by a few percent at most)", () => {
    const size = 256;
    const { albedo } = generateSurfaceTextures("concrete", size);
    let worst = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const a = albedo[(y * size + x) * 4]!;
        const b = albedo[(y * size + ((x + 1) % size)) * 4]!;
        worst = Math.max(worst, Math.abs(a - b));
      }
    }
    // The old per-cell hash pits stepped 30 percent (about 60 of 255) between two texels.
    expect(worst).toBeLessThan(30);
  });

  it("keeps paintedTimber free of board grooves (no dark vertical lines)", () => {
    const size = 128;
    const { albedo } = generateSurfaceTextures("paintedTimber", size);
    const column = (x: number) => {
      let total = 0;
      for (let y = 0; y < size; y += 1) total += albedo[(y * size + x) * 4]!;
      return total / size;
    };
    const means = Array.from({ length: size }, (_, x) => column(x));
    expect(Math.max(...means) - Math.min(...means)).toBeLessThan(12);
  });
});
