import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  GRAPHICS_QUALITY_HARD_CAPS,
  type GraphicsQualityId,
} from "../src/contracts/graphics.js";
import { CANONICAL_ZONES, ZONE_IDS, type ZoneId } from "../src/contracts/zones.js";
import {
  createGovernorState,
  deriveGovernorSettings,
  enforceLightPool,
  loadZoneGraphicsBudgets,
} from "../src/engine/graphics/index.js";
import { activeLights } from "../src/levels/chunks.js";
import { LEVELS, levelForZone } from "../src/levels/registry.js";
import {
  OUTDOOR_KEY_SHADOW_CONFIG,
  computeSnappedDirectionalShadowPose,
  isOutdoorKeyShadowEligible,
  spotShadowConfigForTier,
} from "../src/levels/shadows.js";
import { ZONE_SCENES } from "../src/scenes/index.js";

const budgetsByZone = new Map(loadZoneGraphicsBudgets().zones.map((z) => [z.zoneId, z]));

function settingsForQuality(quality: GraphicsQualityId, zoneId: ZoneId = "zone_1a_parlor") {
  const budget = budgetsByZone.get(zoneId)!;
  const state = createGovernorState(quality, 0, { deviceDpr: 2, viewportPixels: 1920 * 1080 });
  return deriveGovernorSettings(state, budget);
}

describe("crisp shadows on High/Ultra (review item 2)", () => {
  it("resolves shadow-map size per quality (mobile 0, laptop 1024, high 2048, ultra 2048)", () => {
    expect(GRAPHICS_QUALITY_HARD_CAPS.mobile.maxShadowMapSizePx).toBe(0);
    expect(GRAPHICS_QUALITY_HARD_CAPS.laptop.maxShadowMapSizePx).toBe(1024);
    expect(GRAPHICS_QUALITY_HARD_CAPS.high.maxShadowMapSizePx).toBe(2048);
    expect(GRAPHICS_QUALITY_HARD_CAPS.ultra.maxShadowMapSizePx).toBe(2048);

    expect(settingsForQuality("mobile").shadowMapSizePx).toBe(0);
    expect(settingsForQuality("laptop").shadowMapSizePx).toBe(1024);
    expect(settingsForQuality("high").shadowMapSizePx).toBe(2048);
    expect(settingsForQuality("ultra").shadowMapSizePx).toBe(2048);

    // Laptop keeps exact pre-change shadow parameters; High/Ultra upgrade to 2048 + soft penumbra.
    expect(spotShadowConfigForTier("mobile").mapSizePx).toBe(0);
    expect(spotShadowConfigForTier("laptop")).toEqual({
      mapSizePx: 1024,
      radius: 1,
      bias: -0.0004,
      normalBias: 0.02,
    });
    expect(spotShadowConfigForTier("ultra")).toEqual({
      mapSizePx: 2048,
      radius: 2.5,
      bias: -0.00025,
      normalBias: 0.025,
    });
  });

  it("removes the silent 1024 px clamp in enforceLightPool and disposes stale shadow maps on resize", () => {
    const scene = new THREE.Scene();
    const spot = new THREE.SpotLight("#fff0dd", 20, 14, 0.7);
    spot.castShadow = true;
    // Start with the old hardcoded 1024 mapSize and an allocated mock render target.
    spot.shadow.mapSize.set(1024, 1024);
    const dispose1024 = vi.fn();
    spot.shadow.map = { dispose: dispose1024, width: 1024, height: 1024 } as unknown as THREE.WebGLRenderTarget;

    const dir = new THREE.DirectionalLight("#fff1de", 0.9);
    dir.castShadow = true;
    dir.shadow.mapSize.set(512, 512);

    scene.add(dir, spot);
    const origin = { x: 0, y: 1.6, z: 0 };

    // High (2048) must scale both casters up to 2048 without clamping to authored 1024 / 512.
    const high = enforceLightPool(scene, origin, settingsForQuality("high"));
    expect(high.activeShadowLights).toBe(2);
    expect(spot.castShadow).toBe(true);
    expect(dir.castShadow).toBe(true);
    expect(spot.shadow.mapSize.x).toBe(2048);
    expect(spot.shadow.mapSize.y).toBe(2048);
    expect(dir.shadow.mapSize.x).toBe(2048);
    expect(dir.shadow.mapSize.y).toBe(2048);
    expect(dispose1024).toHaveBeenCalledTimes(1);
    expect(spot.shadow.map).toBeNull();

    // Stepping down to Laptop clamps to 1 caster at 1024 and disposes an allocated 2048 map.
    const dispose2048 = vi.fn();
    dir.shadow.map = { dispose: dispose2048, width: 2048, height: 2048 } as unknown as THREE.WebGLRenderTarget;
    const laptop = enforceLightPool(scene, origin, settingsForQuality("laptop"));
    expect(laptop.activeShadowLights).toBe(1);
    expect(dir.castShadow).toBe(true);
    expect(spot.castShadow).toBe(false);
    expect(dir.shadow.mapSize.x).toBe(1024);
    expect(dispose2048).toHaveBeenCalledTimes(1);
    expect(dir.shadow.map).toBeNull();

    // Mobile disables all shadow casters.
    const mobile = enforceLightPool(scene, origin, settingsForQuality("mobile"));
    expect(mobile.activeShadowLights).toBe(0);
    expect(dir.castShadow).toBe(false);
    expect(spot.castShadow).toBe(false);

    // Rising back to Ultra restores both casters at 2048.
    const ultra = enforceLightPool(scene, origin, settingsForQuality("ultra"));
    expect(ultra.activeShadowLights).toBe(2);
    expect(dir.castShadow).toBe(true);
    expect(spot.castShadow).toBe(true);
    expect(dir.shadow.mapSize.x).toBe(2048);
    expect(spot.shadow.mapSize.x).toBe(2048);
  });

  it("enforces zero shadow-casting PointLights across all canonical levels, GPU descriptors, and live light pool", () => {
    for (const level of LEVELS) {
      for (const light of level.markers.lights) {
        if (light.kind === "point") {
          expect(light.castShadow, `${level.levelId}:${light.id}`).toBe(false);
        }
      }
    }

    for (const zoneId of ZONE_IDS) {
      const mod = ZONE_SCENES[zoneId];
      expect(mod).toBeTruthy();
      for (const tier of ["mobile", "laptop", "ultra"] as const) {
        for (const pl of mod!.gpu[tier].pointLights) {
          expect(pl.castShadow, `${zoneId}:${tier}:${pl.lightId}`).toBe(false);
        }
      }
    }

    const scene = new THREE.Scene();
    const pt = new THREE.PointLight("#ffd6a0", 5, 10, 1);
    pt.castShadow = true;
    scene.add(pt);
    for (const quality of ["mobile", "laptop", "high", "ultra"] as const) {
      pt.castShadow = true;
      enforceLightPool(scene, { x: 0, y: 0, z: 0 }, settingsForQuality(quality));
      expect(pt.castShadow).toBe(false);
    }
  });

  it("gates the new Alcatraz and Basalt Sea Cave hero shadow spotlights strictly to High/Ultra", () => {
    const alcatraz = levelForZone("zone_7a_alcatraz_powerhouse")!;
    const expectedAlcatrazSpots: Record<string, ZoneId> = {
      dock_security_spot: "zone_7a_alcatraz_powerhouse",
      ph_crane_spot: "zone_7a_alcatraz_powerhouse",
      broadway_catwalk_spot: "zone_7b_cellhouse_broadway",
      citadel_assay_spot: "zone_7c_brick_citadel_vault",
      citadel_casemate_spot: "zone_7c_brick_citadel_vault",
    };

    for (const [id, zoneId] of Object.entries(expectedAlcatrazSpots)) {
      const light = alcatraz.markers.lights.find((l) => l.id === id);
      expect(light, `missing ${id}`).toBeDefined();
      expect(light!.kind).toBe("spot");
      expect(light!.castShadow).toBe(true);
      expect(light!.minTier).toBe("ultra");
      expect(light!.zoneIds).toContain(zoneId);
    }

    for (const [zoneId, ultraExpected] of [
      ["zone_7a_alcatraz_powerhouse", 2],
      ["zone_7b_cellhouse_broadway", 1],
      ["zone_7c_brick_citadel_vault", 2],
    ] as const) {
      const mobileSpots = activeLights(alcatraz.markers, zoneId, "mobile").filter((l) => l.kind === "spot" && l.castShadow);
      const laptopSpots = activeLights(alcatraz.markers, zoneId, "laptop").filter((l) => l.kind === "spot" && l.castShadow);
      const ultraSpots = activeLights(alcatraz.markers, zoneId, "ultra").filter((l) => l.kind === "spot" && l.castShadow);
      expect(mobileSpots).toHaveLength(0);
      expect(laptopSpots).toHaveLength(0);
      expect(ultraSpots).toHaveLength(ultraExpected);

      const gpu = ZONE_SCENES[zoneId]!.gpu;
      expect(gpu.mobile.shadowCasterCount).toBe(0);
      expect(gpu.laptop.shadowCasterCount).toBe(0);
      expect(gpu.ultra.shadowCasterCount).toBe(ultraExpected);
      expect(gpu.ultra.shadowCasterCount).toBeLessThanOrEqual(
        budgetsByZone.get(zoneId)!.tiers.ultra.activeShadowSpotOrDirLights,
      );
      expect(gpu.ultra.shadowPassTrianglesPerLight).toBeLessThanOrEqual(
        budgetsByZone.get(zoneId)!.tiers.ultra.maxShadowPassTrianglesPerLight,
      );
    }

    // Basalt Sea Cave: blowhole hero spot exists only on High/Ultra; Laptop keeps its non-shadow shaft only.
    const landsEnd = levelForZone("zone_5a3_basalt_sea_cave")!;
    const caveHero = landsEnd.markers.lights.find((l) => l.id === "cave_blowhole_hero_spot");
    expect(caveHero).toBeDefined();
    expect(caveHero!.kind).toBe("spot");
    expect(caveHero!.castShadow).toBe(true);
    expect(caveHero!.minTier).toBe("ultra");
    expect(activeLights(landsEnd.markers, "zone_5a3_basalt_sea_cave", "mobile").filter((l) => l.castShadow)).toHaveLength(0);
    expect(activeLights(landsEnd.markers, "zone_5a3_basalt_sea_cave", "laptop").filter((l) => l.castShadow)).toHaveLength(0);
    expect(activeLights(landsEnd.markers, "zone_5a3_basalt_sea_cave", "ultra").filter((l) => l.castShadow)).toHaveLength(1);
    const caveGpu = ZONE_SCENES.zone_5a3_basalt_sea_cave!.gpu;
    expect(caveGpu.mobile.shadowCasterCount).toBe(0);
    expect(caveGpu.laptop.shadowCasterCount).toBe(0);
    expect(caveGpu.ultra.shadowCasterCount).toBe(1);
  });

  it("enables the tight ±18 m outdoor directional key shadow only on High/Ultra in outdoor zones without a shadow spot", () => {
    expect(OUTDOOR_KEY_SHADOW_CONFIG.halfExtentMeters).toBe(18);
    expect(OUTDOOR_KEY_SHADOW_CONFIG.mapSizePx).toBe(2048);

    for (const zoneId of ZONE_IDS) {
      const level = levelForZone(zoneId)!;
      // Never active on Mobile or Laptop.
      expect(isOutdoorKeyShadowEligible(level.markers, zoneId, "mobile", level.atmosphere, false)).toBe(false);
      expect(isOutdoorKeyShadowEligible(level.markers, zoneId, "laptop", level.atmosphere, false)).toBe(false);
      expect(isOutdoorKeyShadowEligible(level.markers, zoneId, "laptop", level.atmosphere, true)).toBe(false);

      const ultraDay = isOutdoorKeyShadowEligible(level.markers, zoneId, "ultra", level.atmosphere, false);
      const ultraNight = isOutdoorKeyShadowEligible(level.markers, zoneId, "ultra", level.atmosphere, true);
      if (zoneId === "zone_5a1_lands_end_terrace" || zoneId === "zone_5a2_sutro_baths_ruins") {
        expect(ultraDay, `${zoneId} day`).toBe(true);
        expect(ultraNight, `${zoneId} night`).toBe(true);
        const gpu = ZONE_SCENES[zoneId]!.gpu;
        expect(gpu.laptop.shadowCasterCount).toBe(0);
        expect(gpu.ultra.shadowCasterCount).toBe(1);
        expect(gpu.ultra.shadowPassTrianglesPerLight).toBeGreaterThan(0);
        expect(gpu.ultra.shadowPassTrianglesPerLight).toBeLessThanOrEqual(
          budgetsByZone.get(zoneId)!.tiers.ultra.maxShadowPassTrianglesPerLight,
        );
      } else {
        // Every other outdoor zone already has a shadow-casting spot; enclosed zones are not outdoor.
        expect(ultraDay, `${zoneId} day`).toBe(false);
        expect(ultraNight, `${zoneId} night`).toBe(false);
        if (CANONICAL_ZONES[zoneId].isOutdoor) {
          expect(
            activeLights(level.markers, zoneId, "ultra").some((l) => l.kind === "spot" && l.castShadow),
            `${zoneId} expected an existing spot caster`,
          ).toBe(true);
        }
      }
    }
  });

  it("texel-snaps the outdoor directional shadow target to eliminate sub-texel shimmer", () => {
    const dir = new THREE.Vector3(-0.5, -0.76, -0.42).normalize();
    const halfExtent = OUTDOOR_KEY_SHADOW_CONFIG.halfExtentMeters;
    const mapSize = OUTDOOR_KEY_SHADOW_CONFIG.mapSizePx;
    const texelSize = (2 * halfExtent) / mapSize;

    const targetA = new THREE.Vector3();
    const posA = new THREE.Vector3();
    computeSnappedDirectionalShadowPose({ x: 10.0, y: 13.6, z: -5.0 }, dir, {}, targetA, posA);

    // Target stays within 1 texel of camera focus in the light plane; light sits 40 m back along -dir.
    expect(targetA.distanceTo(new THREE.Vector3(10.0, 13.6, -5.0))).toBeLessThanOrEqual(texelSize);
    expect(posA.distanceTo(targetA)).toBeCloseTo(OUTDOOR_KEY_SHADOW_CONFIG.lightDistanceMeters, 4);
    expect(targetA.clone().sub(posA).normalize().distanceTo(dir)).toBeLessThan(1e-5);

    // Moving laterally by 0.1 * texelSize keeps the exact same snapped light-plane position (zero shimmer).
    const zAxis = dir.clone().negate();
    const xAxis = new THREE.Vector3(0, 1, 0).cross(zAxis).normalize();
    const jittered = targetA.clone().addScaledVector(xAxis, texelSize * 0.1);
    const targetB = new THREE.Vector3();
    const posB = new THREE.Vector3();
    computeSnappedDirectionalShadowPose(jittered, dir, {}, targetB, posB);
    expect(targetB.distanceTo(targetA)).toBeLessThan(1e-6);
    expect(posB.distanceTo(posA)).toBeLessThan(1e-6);
  });

  it("never leaves a stale key-light shadow on Laptop after High -> Mobile -> Laptop (pool and React write in the same frame)", () => {
    const scene = new THREE.Scene();
    const key = new THREE.DirectionalLight();
    key.name = "level_key_light";
    key.castShadow = true;
    key.userData.shadowAuthored = true; // High/Ultra outdoor zone: React wants the key shadow
    scene.add(key);
    const origin = { x: 0, y: 0, z: 0 };

    expect(enforceLightPool(scene, origin, settingsForQuality("high")).activeShadowLights).toBe(1);
    expect(key.castShadow).toBe(true);

    // Mobile pressed: the pool runs with cap 0 before React commits...
    enforceLightPool(scene, origin, settingsForQuality("mobile"));
    expect(key.castShadow).toBe(false);
    // ...then React commits the non-eligible tier: no key shadow wanted any more.
    key.userData.shadowAuthored = false;
    key.castShadow = false;

    // Laptop (or an Auto upgrade) must not resurrect it.
    const laptop = enforceLightPool(scene, origin, settingsForQuality("laptop"));
    expect(key.castShadow).toBe(false);
    expect(laptop.activeShadowLights).toBe(0);

    // Back on High the declared intent brings it back.
    key.userData.shadowAuthored = true;
    expect(enforceLightPool(scene, origin, settingsForQuality("high")).activeShadowLights).toBe(1);
    expect(key.castShadow).toBe(true);
  });

  it("frees the shadow map of a caster the pool switches off", () => {
    const scene = new THREE.Scene();
    const first = new THREE.SpotLight();
    const second = new THREE.SpotLight();
    first.castShadow = true;
    second.castShadow = true;
    scene.add(first, second);
    const origin = { x: 0, y: 0, z: 0 };
    enforceLightPool(scene, origin, settingsForQuality("high"));
    const dispose = vi.fn();
    second.shadow.map = { dispose, width: 2048, height: 2048 } as unknown as THREE.WebGLRenderTarget;
    enforceLightPool(scene, origin, settingsForQuality("laptop")); // cap 1: second stops casting
    expect(second.castShadow).toBe(false);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(second.shadow.map).toBeNull();
  });
});
