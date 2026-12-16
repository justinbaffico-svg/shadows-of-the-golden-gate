import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CANONICAL_ZONES, ZONE_IDS } from "../src/contracts/zones.js";
import {
  AO_PRESSURE_INITIAL,
  ARCHIVAL_1907_VIGNETTE,
  FILM_GRAIN_STRENGTH,
  GROUNDED_SSAO_CONFIG,
  LEGACY_SSAO_CONFIG,
  PerformanceGovernor,
  archivalVignetteStrength,
  createGovernorState,
  filmGrainSeed,
  filmGrainStrength,
  loadZoneGraphicsBudgets,
  resolvePostFx,
  resolveQualityEffects,
  resolveZoneWetness,
  updateAoPressure,
  updateGovernor,
  type FrameSample,
} from "../src/engine/graphics/index.js";
import { ColorGradeEffect } from "../src/engine/graphics/post/PostPipeline.js";
import { levelPbrVariant } from "../src/levels/materials.js";
import {
  WETTABLE_SURFACE_KINDS,
  getMaterialWetness,
  getPbrMaterial,
  setMaterialWetness,
} from "../src/scenes/shared/materials.js";

const PARLOR_BUDGET = loadZoneGraphicsBudgets().zones.find((z) => z.zoneId === "zone_1a_parlor")!;

function compileStandardShader(material: THREE.Material) {
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.physical.vertexShader,
    fragmentShader: THREE.ShaderLib.physical.fragmentShader,
  };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}

describe("Post-FX & surface upgrade gating by quality", () => {
  it("keeps Mobile, Laptop, and web Auto visually untouched while enabling grounded AO, grain, and wetness on High/Ultra", () => {
    expect(resolvePostFx("mobile")).toMatchObject({
      enabled: false,
      ambientOcclusion: false,
      ssaoQuality: "off",
      filmGrain: false,
    });
    expect(resolvePostFx("laptop", { quality: "laptop", preset: "laptop", maxSamples: 4 })).toMatchObject({
      enabled: true,
      ambientOcclusion: false,
      ssaoQuality: "off",
      filmGrain: false,
    });
    expect(resolveQualityEffects("mobile", { preset: "mobile" })).toEqual({
      groundedAo: false,
      filmGrain: false,
      wetSheen: false,
    });
    expect(resolveQualityEffects("laptop", { preset: "laptop" })).toEqual({
      groundedAo: false,
      filmGrain: false,
      wetSheen: false,
    });

    expect(resolvePostFx("ultra", { quality: "high", preset: "high", maxSamples: 4 })).toMatchObject({
      enabled: true,
      ambientOcclusion: true,
      ssaoQuality: "grounded",
      filmGrain: true,
    });
    expect(resolvePostFx("ultra", { quality: "ultra", preset: "ultra", maxSamples: 4 })).toMatchObject({
      enabled: true,
      ambientOcclusion: true,
      ssaoQuality: "grounded",
      filmGrain: true,
    });
    expect(resolveQualityEffects("high", { preset: "high" })).toEqual({
      groundedAo: true,
      filmGrain: true,
      wetSheen: true,
    });

    // Web `"auto"` preserves today's look even if the governor later promotes to tier `"ultra"`.
    expect(resolvePostFx("ultra", { quality: "ultra", preset: "auto", maxSamples: 4 })).toMatchObject({
      ambientOcclusion: true,
      ssaoQuality: "legacy",
      filmGrain: false,
    });
    expect(resolveQualityEffects("ultra", { preset: "auto" })).toEqual({
      groundedAo: false,
      filmGrain: false,
      wetSheen: false,
    });
  });

  it("uses coprime SSAO spiral sample/ring counts and tight proximity cutoffs to avoid banding and halos", () => {
    expect(GROUNDED_SSAO_CONFIG.samples).toBe(16);
    expect(GROUNDED_SSAO_CONFIG.samples % GROUNDED_SSAO_CONFIG.rings).not.toBe(0);
    expect(GROUNDED_SSAO_CONFIG.resolutionScale).toBe(0.5);
    expect(GROUNDED_SSAO_CONFIG.worldProximityThreshold).toBeLessThan(LEGACY_SSAO_CONFIG.worldProximityThreshold);
    expect(GROUNDED_SSAO_CONFIG.radius).toBeGreaterThan(LEGACY_SSAO_CONFIG.radius);
  });

  it("sheds AO first under low FPS before stepping DPR down and downgrading High -> Laptop", () => {
    let gov = createGovernorState("high", 0, { deviceDpr: 2, viewportPixels: 1280 * 720 });
    let ao = AO_PRESSURE_INITIAL;
    let aoShedAt: number | undefined;
    let dprDropAt: number | undefined;
    let tierDropAt: number | undefined;
    let now = 0;

    for (let frame = 1; frame <= 45 * 40; frame += 1) {
      const dt = 1 / 45;
      now += dt;
      const prev = gov;
      const sample: FrameSample = {
        now,
        dt,
        totalTriangles: 120_000,
        visibleTriangles: 120_000,
        visibleDrawCalls: 50,
      };
      gov = updateGovernor(prev, sample, PARLOR_BUDGET, "high", undefined);
      ao = updateAoPressure(ao, {
        now,
        fps: gov.metrics.fps,
        targetFps: 60,
        underPressure: gov.metrics.load > 1,
      });
      if (aoShedAt === undefined && ao.suppressed) aoShedAt = now;
      if (dprDropAt === undefined && gov.dpr < prev.dpr) dprDropAt = now;
      if (tierDropAt === undefined && gov.tier === "laptop") tierDropAt = now;
    }

    expect(aoShedAt).toBeDefined();
    expect(dprDropAt).toBeDefined();
    expect(tierDropAt).toBeDefined();
    expect(aoShedAt!).toBeLessThan(dprDropAt!);
    expect(dprDropAt!).toBeLessThan(tierDropAt!);
    expect(resolvePostFx(gov.tier, { quality: gov.quality, preset: "high" })).toMatchObject({
      ambientOcclusion: false,
      ssaoQuality: "off",
      filmGrain: false,
    });
    expect(
      resolveZoneWetness({ quality: gov.quality, preset: "high", zoneId: "zone_3b_pier43_boardwalk", timeOfDay: "night" }),
    ).toBe(0);
  });
});

describe("Merged 1907 / storm / night film grain & reduceMotion", () => {
  it("enables 1907 grain & archival vignette and night grain only on High/Ultra", () => {
    expect(
      filmGrainStrength({ quality: "high", preset: "high", grade: "throwback1907", timeOfDay: "storm_1907" }),
    ).toBe(FILM_GRAIN_STRENGTH.throwback1907);
    expect(
      archivalVignetteStrength({ quality: "high", preset: "high", grade: "throwback1907" }),
    ).toBe(ARCHIVAL_1907_VIGNETTE);
    expect(
      filmGrainStrength({ quality: "ultra", preset: "ultra", grade: "foggyWaterfront", timeOfDay: "night" }),
    ).toBe(FILM_GRAIN_STRENGTH.night);
    expect(
      filmGrainStrength({ quality: "high", preset: "high", grade: "victorianGaslight", timeOfDay: "day" }),
    ).toBe(0);

    // Mobile, Laptop, and web Auto keep grain & archival vignette strictly off.
    expect(
      filmGrainStrength({ quality: "laptop", preset: "laptop", grade: "throwback1907", timeOfDay: "storm_1907" }),
    ).toBe(0);
    expect(
      filmGrainStrength({ quality: "ultra", preset: "auto", grade: "throwback1907", timeOfDay: "storm_1907" }),
    ).toBe(0);
    expect(archivalVignetteStrength({ quality: "laptop", preset: "auto", grade: "throwback1907" })).toBe(0);
  });

  it("keeps film grain static (seed = 0, zero temporal flicker) when reduceMotion is on", () => {
    expect(filmGrainSeed(0, true)).toBe(0);
    expect(filmGrainSeed(0.042, true)).toBe(0);
    expect(filmGrainSeed(12.5, true)).toBe(0);

    const animatedSeeds = new Set([filmGrainSeed(0, false), filmGrainSeed(0.05, false), filmGrainSeed(0.1, false)]);
    expect(animatedSeeds.size).toBe(3);

    const effect = new ColorGradeEffect("throwback1907");
    effect.setFilmGrain(FILM_GRAIN_STRENGTH.throwback1907, filmGrainSeed(5, true), ARCHIVAL_1907_VIGNETTE);
    expect(effect.grainStrength).toBe(FILM_GRAIN_STRENGTH.throwback1907);
    expect(effect.grainSeed).toBe(0);
    expect(effect.archivalVignette).toBe(ARCHIVAL_1907_VIGNETTE);
  });
});

describe("Data-driven waterfront wetness across all 29 canonical zones", () => {
  it("keeps every interior zone dry (0) and drives waterfront wetness from zone/atmosphere metadata", () => {
    for (const zoneId of ZONE_IDS) {
      const zone = CANONICAL_ZONES[zoneId];
      for (const timeOfDay of zone.supportedTimesOfDay) {
        const highWet = resolveZoneWetness({ quality: "high", preset: "high", zoneId, timeOfDay });
        const ultraWet = resolveZoneWetness({ quality: "ultra", preset: "ultra", zoneId, timeOfDay });
        const laptopWet = resolveZoneWetness({ quality: "laptop", preset: "laptop", zoneId, timeOfDay });
        const mobileWet = resolveZoneWetness({ quality: "mobile", preset: "mobile", zoneId, timeOfDay });
        const autoWet = resolveZoneWetness({ quality: "ultra", preset: "auto", zoneId, timeOfDay });

        expect(highWet).toBe(ultraWet);
        expect(laptopWet).toBe(0);
        expect(mobileWet).toBe(0);
        expect(autoWet).toBe(0);

        if (!zone.isOutdoor) {
          expect(highWet).toBe(0);
        }
      }
    }

    // Waterfront foggy/night exteriors receive wetness without hardcoded zone lists.
    const wharfDay = resolveZoneWetness({
      quality: "high",
      preset: "high",
      zoneId: "zone_3b_pier43_boardwalk",
      timeOfDay: "day",
    });
    const wharfNight = resolveZoneWetness({
      quality: "high",
      preset: "high",
      zoneId: "zone_3b_pier43_boardwalk",
      timeOfDay: "night",
    });
    const fortNight = resolveZoneWetness({
      quality: "high",
      preset: "high",
      zoneId: "zone_4a_fort_courtyard",
      timeOfDay: "night",
    });
    const landsEndNight = resolveZoneWetness({
      quality: "high",
      preset: "high",
      zoneId: "zone_5a1_lands_end_terrace",
      timeOfDay: "night",
    });
    const palaceDay = resolveZoneWetness({
      quality: "high",
      preset: "high",
      zoneId: "zone_6a_lagoon_pavilion",
      timeOfDay: "day",
    });
    const palaceNight = resolveZoneWetness({
      quality: "high",
      preset: "high",
      zoneId: "zone_6a_lagoon_pavilion",
      timeOfDay: "night",
    });

    expect(wharfDay).toBeGreaterThan(0);
    expect(wharfNight).toBeGreaterThan(wharfDay);
    expect(fortNight).toBeGreaterThan(0);
    expect(landsEndNight).toBeGreaterThan(0);
    expect(palaceDay).toBe(0);
    expect(palaceNight).toBeGreaterThan(0);

    // Explicit interior sanity checks (including 1907 parlor and Alcatraz vault/broadway).
    expect(
      resolveZoneWetness({ quality: "high", preset: "high", zoneId: "zone_1a_parlor", timeOfDay: "night" }),
    ).toBe(0);
    expect(
      resolveZoneWetness({ quality: "high", preset: "high", zoneId: "zone_5b1_1907_ocean_parlor", timeOfDay: "storm_1907" }),
    ).toBe(0);
    expect(
      resolveZoneWetness({ quality: "high", preset: "high", zoneId: "zone_7c_brick_citadel_vault", timeOfDay: "night" }),
    ).toBe(0);
  });

  it("injects uWetness only into ultra wettable ground materials after normals and before physical lighting", () => {
    setMaterialWetness(0);
    expect(getMaterialWetness()).toBe(0);

    for (const kind of WETTABLE_SURFACE_KINDS) {
      const mobileMat = getPbrMaterial(kind, "mobile");
      const laptopMat = getPbrMaterial(kind, "laptop");
      const ultraMat = getPbrMaterial(kind, "ultra");
      const bakedUltraMat = levelPbrVariant(ultraMat, { lampBake: true, vertexColors: false });

      expect(mobileMat.customProgramCacheKey()).not.toContain("|wet");
      expect(laptopMat.customProgramCacheKey()).not.toContain("|wet");
      expect(ultraMat.customProgramCacheKey()).toContain("|wet");
      expect(bakedUltraMat.customProgramCacheKey()).toContain("|wet");

      const laptopShader = compileStandardShader(laptopMat);
      expect(laptopShader.fragmentShader).not.toContain("uWetness");

      const ultraShader = compileStandardShader(ultraMat);
      expect(ultraShader.vertexShader).toContain("vSotggWorld");
      expect(ultraShader.fragmentShader).toContain("uniform float uWetness;");
      expect(ultraShader.fragmentShader).toContain("sotggNoise");
      expect(ultraShader.fragmentShader).toContain("sotggPuddle");
      const wetIdx = ultraShader.fragmentShader.indexOf("if ( uWetness > 0.0 )");
      const normalIdx = ultraShader.fragmentShader.indexOf("#include <normal_fragment_maps>");
      const physIdx = ultraShader.fragmentShader.indexOf("#include <lights_physical_fragment>");
      expect(wetIdx).toBeGreaterThan(normalIdx);
      expect(physIdx).toBeGreaterThan(wetIdx);

      const bakedShader = compileStandardShader(bakedUltraMat);
      expect(bakedShader.fragmentShader).toContain("uniform float uWetness;");
      expect(bakedShader.fragmentShader).toContain("sotggLampBake");

      setMaterialWetness(0.85);
      expect(ultraShader.uniforms.uWetness?.value).toBe(0.85);
      expect(bakedShader.uniforms.uWetness?.value).toBe(0.85);
    }

    // Interior surfaces never receive uWetness, even on Ultra.
    for (const interiorKind of ["woodFloor", "plaster", "wallpaper", "varnishedWood", "rug"] as const) {
      const mat = getPbrMaterial(interiorKind, "ultra");
      expect(mat.customProgramCacheKey()).not.toContain("|wet");
      expect(compileStandardShader(mat).fragmentShader).not.toContain("uWetness");
    }

    setMaterialWetness(0);
    // Governor sanity: PerformanceGovernor keeps preset tracking for high.
    const gov = new PerformanceGovernor({ zoneId: "zone_3b_pier43_boardwalk", preset: "high", now: () => 0 });
    expect(gov.settings.quality).toBe("high");
  });
});
