import { Worker as NodeWorker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  DetailedPbrLibrary, getMaterialTextureSettings, getPbrMaterial, usesDetailedPbr,
} from "./materials.js";
import { SurfaceTextureBaker } from "./texture-baker.js";
import type { DetailedSurfaceData, SurfaceBakeRequest } from "./texture-bake.js";
import { generateSurfaceTextures } from "./texture-gen.js";

const request = { kind: "redBrick", seed: 37 } as const;

function bakeInNodeWorker(input: SurfaceBakeRequest): Promise<DetailedSurfaceData> {
  // Run the real browser entry in a separate thread, adapting only its message transport.
  const entry = fileURLToPath(new URL("./texture-worker.ts", import.meta.url));
  const worker = new NodeWorker(`
    const { parentPort, workerData } = require("node:worker_threads");
    require("tsx/cjs");
    globalThis.self = { postMessage: (...args) => parentPort.postMessage(...args) };
    require(workerData);
    parentPort.on("message", data => self.onmessage({ data }));
  `, { eval: true, workerData: entry });
  const result = new Promise<DetailedSurfaceData>((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.postMessage(input);
  });
  return result.finally(() => worker.terminate());
}

describe("detailed procedural PBR", () => {
  it("uses 1K only for explicit High/Ultra while they run on the Ultra tier", () => {
    const size = (preset: Parameters<typeof usesDetailedPbr>[0], tier: Parameters<typeof usesDetailedPbr>[1]) =>
      getMaterialTextureSettings(tier, usesDetailedPbr(preset, tier), 32).textureSize;
    expect(size("mobile", "mobile")).toBe(256);
    expect(size("laptop", "laptop")).toBe(512);
    expect(size("auto", "mobile")).toBe(256);
    expect(size("auto", "laptop")).toBe(512);
    expect(size("auto", "ultra")).toBe(512);
    expect(size("high", "laptop")).toBe(512);
    expect(size("high", "ultra")).toBe(1024);
    expect(size("ultra", "ultra")).toBe(1024);
  });

  it("caps detailed anisotropy at the renderer limit and 16, with 1 as the unfiltered value", () => {
    for (const [limit, expected] of [[0, 1], [4, 4], [8, 8], [16, 16], [32, 16]] as const) {
      const detail = new DetailedPbrLibrary(limit);
      const material = detail.getMaterial("redBrick", {});
      expect(material.map?.anisotropy).toBe(expected);
      expect(material.normalMap?.anisotropy).toBe(expected);
      expect(material.roughnessMap?.anisotropy).toBe(expected);
      expect(material.aoMap).toBe(material.roughnessMap);
      expect(material.aoMap?.channel).toBe(0);
      expect(material.aoMapIntensity).toBe(0.65);
      detail.dispose();
    }
    expect(getPbrMaterial("redBrick", "ultra").aoMap).toBeNull();
  });

  it("returns byte-identical seeded data in the real worker entry and the fallback", async () => {
    const fallback = new SurfaceTextureBaker(() => { throw new Error("Workers unavailable"); });
    let turns = 0;
    const pulse = setInterval(() => { turns++; }, 0);
    try {
      const mainThread = fallback.bake(request).then((data) => {
        expect(turns).toBeGreaterThan(1);
        return data;
      });
      const [main, worker] = await Promise.all([mainThread, bakeInNodeWorker(request)]);
      expect(worker.size).toBe(1024);
      expect(worker.meanLinearAlbedo).toBe(main.meanLinearAlbedo);
      for (const map of ["albedo", "normal", "orm"] as const) {
        expect(Buffer.from(worker[map]).equals(Buffer.from(main[map]))).toBe(true);
      }
      expect(worker.orm.some((value, index) => index % 4 === 0 && value < 160)).toBe(true);
      expect(generateSurfaceTextures("redBrick", 32).orm.every((value, i) => i % 4 !== 0 || value === 255)).toBe(true);
    } finally {
      clearInterval(pulse);
      fallback.dispose();
    }
  }, 15000);

  it("shares texture handles, swaps GPU storage and evicts an unloaded surface", async () => {
    const baker = new SurfaceTextureBaker(() => { throw new Error("Workers unavailable"); });
    const detail = new DetailedPbrLibrary(8, baker);
    const material = detail.getMaterial("porcelain", { color: "#ffda90" });
    const tint = detail.getMaterial("porcelain", { color: "#ffdddd" });
    const { map, normalMap, ormMap } = detail.getTextures("porcelain");
    expect(material.map).toBe(map);
    expect(tint.map).toBe(map);
    expect(map.image.width).toBe(1);
    const track = vi.fn();
    const trackBaker = vi.spyOn(baker, "bake");
    map.addEventListener("dispose", track);
    normalMap.addEventListener("dispose", track);
    ormMap.addEventListener("dispose", track);

    detail.setVisibleLevelSurfaces(new Set(["porcelain"]));
    map.onUpdate?.(map);
    normalMap.onUpdate?.(normalMap);
    await trackBaker.mock.results[0]!.value;
    expect(trackBaker).toHaveBeenCalledTimes(1);
    expect(map.image.width).toBe(1024);
    expect(track).toHaveBeenCalledTimes(3);
    const releaseProp = detail.retain("porcelain");
    detail.setVisibleLevelSurfaces(new Set());
    expect(map.image.width).toBe(1024);
    releaseProp();
    await Promise.resolve();

    expect(map.image.width).toBe(1);
    expect(track).toHaveBeenCalledTimes(6);
    const disposeMaterial = vi.fn();
    material.addEventListener("dispose", disposeMaterial);
    detail.dispose();
    expect(disposeMaterial).toHaveBeenCalledOnce();
    expect(track).toHaveBeenCalledTimes(9);
    expect(map.onUpdate).toBeNull();
    expect(map.image.data?.byteLength).toBe(0);
  });

  it("cancels pending work on scene teardown before it can install pixels", async () => {
    const baker = new SurfaceTextureBaker(() => { throw new Error("Workers unavailable"); });
    const detail = new DetailedPbrLibrary(16, baker);
    const bake = vi.spyOn(baker, "bake");
    const { map } = detail.getTextures("woodFloor");
    detail.setVisibleLevelSurfaces(new Set(["woodFloor"]));
    map.onUpdate?.(map);
    detail.dispose();
    await expect(bake.mock.results[0]!.value).rejects.toThrow("cancelled");
    expect(map.image.data?.byteLength).toBe(0);
  });
});
