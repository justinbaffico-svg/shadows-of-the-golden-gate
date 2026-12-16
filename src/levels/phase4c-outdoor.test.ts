import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getPbrMaterial, MACRO_VARIATION_KINDS } from "../scenes/shared/materials.js";
import { SURFACE_SPECS, generateSurfaceTextures } from "../scenes/shared/texture-gen.js";
import { resolveAtmosphere, unknownAtmosphereZones } from "./atmosphere.js";
import { levelZoneGpu, pooledLamps } from "./chunks.js";
import {
  getLampMaterial,
  getLevelLampGlow,
  getWindowMaterial,
  levelMaterialIssue,
  parseLevelMaterialName,
  resolveLevelMaterial,
  setLevelLampGlow,
} from "./materials.js";
import { LEVELS, LEVEL_ATMOSPHERES, MOON_KEY, OVERCAST_KEY, enclosedZone } from "./registry.js";
import { LevelMarkersSchema } from "./schema.js";
import type { LevelAtmosphere, LevelMarkers } from "./types.js";

const BASE: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.9,
  fog: { color: "#aaaaaa", density: 0.01 },
  ambient: { color: "#ffffff", intensity: 0.6 },
  hemisphere: { sky: "#ffffff", ground: "#444444", intensity: 0.7 },
  key: OVERCAST_KEY,
  night: {
    fog: { color: "#101820", density: 0.014 },
    ambient: { color: "#506080", intensity: 1.0 },
    key: MOON_KEY,
  },
  zones: {
    cave: enclosedZone({ fill: 0.3 }),
    porch: { ambient: { color: "#ffeecc", intensity: 0.8 }, night: { ambient: { color: "#332211", intensity: 0.4 } } },
  },
  colorGrade: "foggyWaterfront",
};

describe("resolveAtmosphere (zone-aware level look)", () => {
  it("uses the level look outdoors, with night overrides and lamps on only at night", () => {
    const day = resolveAtmosphere(BASE, "plaza", false);
    expect(day.ambient.intensity).toBe(0.6);
    expect(day.key.intensity).toBe(OVERCAST_KEY.intensity);
    expect(day.lampGlow).toBe(0);
    const night = resolveAtmosphere(BASE, "plaza", true);
    expect(night.ambient.intensity).toBe(1.0);
    expect(night.fog.color).toBe("#101820");
    expect(night.hemisphere.intensity).toBe(0.7); // not overridden at night: the day value holds
    expect(night.key.intensity).toBe(MOON_KEY.intensity);
    expect(night.lampGlow).toBe(1);
  });

  it("gives an enclosed zone its own fill, no key light, by day and by night alike", () => {
    for (const night of [false, true]) {
      const cave = resolveAtmosphere(BASE, "cave", night);
      expect(cave.key.intensity).toBe(0);
      // docs/11 A1: a fill under the enclosed minimum is raised to it, and the lamps are lit at any hour.
      expect(cave.ambient.intensity).toBe(0.5);
      expect(cave.lampGlow).toBe(1);
      expect(cave.fog.density).toBe(0.02);
    }
    // The key keeps a usable direction even when switched off (it is blended, not removed).
    expect(resolveAtmosphere(BASE, "cave", true).key.direction).toEqual(MOON_KEY.direction);
  });

  it("applies a zone's night values over its day values, over the level's", () => {
    expect(resolveAtmosphere(BASE, "porch", false).ambient.intensity).toBe(0.8);
    expect(resolveAtmosphere(BASE, "porch", true).ambient.intensity).toBe(0.4);
    expect(resolveAtmosphere(BASE, "porch", true).fog.color).toBe("#101820");
  });

  it("flags zone overrides for zones a level does not host", () => {
    expect(unknownAtmosphereZones(BASE, ["cave", "plaza"])).toEqual(["porch"]);
    for (const level of LEVELS) {
      const hosted = level.markers.zones.map((zone) => zone.zoneId);
      expect(unknownAtmosphereZones(LEVEL_ATMOSPHERES[level.levelId]!, hosted), level.levelId).toEqual([]);
    }
  });
});

describe("lamp and window level materials", () => {
  it("parses the lamp: and window: namespaces and rejects malformed names", () => {
    expect(parseLevelMaterialName("lamp:FFC98A")).toEqual({ kind: "lamp", color: "#ffc98a" });
    expect(parseLevelMaterialName("window:shop:ffd9a0")).toEqual({ kind: "window", style: "shop", color: "#ffd9a0" });
    expect(parseLevelMaterialName("window:frost:c8d8e0")).toEqual({ kind: "window", style: "frost", color: "#c8d8e0" });
    for (const bad of ["lamp:xyz", "window:shop", "window:attic:ffffff", "window:room:12"]) {
      expect(parseLevelMaterialName(bad).kind, bad).toBe("unknown");
      expect(levelMaterialIssue(bad)?.severity, bad).toBe("error");
    }
  });

  it("drives every lamp and window from one lamp glow value without new materials", () => {
    const lamp = getLampMaterial("#ffc98a");
    const flat = getWindowMaterial("room", "#ffd9a0", "mobile");
    setLevelLampGlow(0);
    const dayLamp = lamp.emissiveIntensity;
    const dayWindow = flat.emissiveIntensity;
    setLevelLampGlow(1);
    expect(getLevelLampGlow()).toBe(1);
    expect(lamp.emissiveIntensity).toBeGreaterThan(dayLamp * 3);
    expect(flat.emissiveIntensity).toBeGreaterThan(dayWindow);
    expect(getLampMaterial("#ffc98a")).toBe(lamp);
    expect(resolveLevelMaterial({ kind: "window", style: "room", color: "#ffd9a0" }, "mobile")).toBe(flat);
    // Laptop gets the interior-mapped variant, Mobile the flat pane.
    expect(getWindowMaterial("room", "#ffd9a0", "laptop")).not.toBe(flat);
  });
});

describe("outdoor surface kinds", () => {
  it("bakes a real cutout mask for the foliage card and none for opaque kinds", () => {
    const card = generateSurfaceTextures("foliageCard", 64);
    let clear = 0;
    let solid = 0;
    for (let o = 3; o < card.albedo.length; o += 4) {
      if (card.albedo[o] === 0) clear += 1;
      else if (card.albedo[o] === 255) solid += 1;
    }
    expect(clear).toBeGreaterThan(64 * 64 * 0.2);
    expect(solid).toBeGreaterThan(64 * 64 * 0.2);
    const rock = generateSurfaceTextures("rock", 32);
    for (let o = 3; o < rock.albedo.length; o += 4) expect(rock.albedo[o]).toBe(255);
    expect(SURFACE_SPECS.foliageCard.cutout).toBe(true);
  });

  it("keeps low-frequency contrast low on the large-area kinds (no camouflage blotches)", () => {
    // Mean of each quadrant of the tile: a blotchy texture has quadrants that differ a lot.
    for (const kind of ["rock", "grass", "asphalt", "concrete", "paving"] as const) {
      const size = 64;
      const { albedo } = generateSurfaceTextures(kind, size);
      const means = [0, 0, 0, 0];
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          means[(y < size / 2 ? 0 : 2) + (x < size / 2 ? 0 : 1)]! += albedo[(y * size + x) * 4 + 1]!;
        }
      }
      const quadrant = (size * size) / 4;
      const values = means.map((sum) => sum / quadrant);
      const spread = (Math.max(...values) - Math.min(...values)) / (values.reduce((a, b) => a + b, 0) / 4);
      expect(spread, kind).toBeLessThan(0.06);
    }
  });

  it("makes the foliage card an alpha-tested double-sided material; macro variation is Laptop and up", () => {
    const card = getPbrMaterial("foliageCard", "laptop");
    expect(card.alphaTest).toBeGreaterThan(0);
    expect(card.side).toBe(THREE.DoubleSide);
    expect(MACRO_VARIATION_KINDS.has("rock")).toBe(true);
    expect(getPbrMaterial("rock", "laptop").customProgramCacheKey()).toContain("macro");
    expect(getPbrMaterial("rock", "mobile").customProgramCacheKey()).not.toContain("macro");
  });
});

describe("lamp ground pools in the markers and the budget", () => {
  const level = LEVELS.find((entry) => entry.levelId === "level_5a_lands_end")!;

  it("accepts pool and nightOnly on point lights and refuses a pool on a spot", () => {
    const markers = structuredClone(level.markers) as unknown as { lights: Record<string, unknown>[] };
    expect(LevelMarkersSchema.safeParse(markers).success).toBe(true);
    const spot = markers.lights.find((light) => light.kind === "spot");
    if (spot) {
      spot.pool = { y: 0, radius: 4 };
      expect(LevelMarkersSchema.safeParse(markers).success).toBe(false);
    }
  });

  it("pools every lamp of a zone whatever its tier, and counts them as one instanced draw", () => {
    const markers = level.markers as LevelMarkers<string>;
    const zoneId = "zone_5a1_lands_end_terrace";
    const lamps = pooledLamps(markers, zoneId);
    expect(lamps.length).toBeGreaterThan(0);
    expect(lamps.every((lamp) => lamp.kind === "point" && lamp.nightOnly === true)).toBe(true);
    expect(lamps.some((lamp) => lamp.minTier !== "mobile")).toBe(true);
    const gpu = levelZoneGpu(markers, zoneId);
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const pools = gpu[tier].instancedMeshes.filter((mesh) => mesh.meshId === "level_lamp_pools");
      expect(pools).toHaveLength(1);
      expect(pools[0]).toMatchObject({ instanceCount: lamps.length, trianglesPerInstance: 2, drawCalls: 1 });
    }
  });
});
