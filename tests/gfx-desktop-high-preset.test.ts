import { afterEach, describe, expect, it } from "vitest";
import {
  GRAPHICS_QUALITY_HARD_CAPS,
  HIGH_MAX_RENDER_PIXELS,
  tierForQuality,
} from "../src/contracts/graphics.js";
import type { ZoneId } from "../src/contracts/zones.js";
import {
  AO_PRESSURE_INITIAL,
  GOVERNOR_POLICY,
  PerformanceGovernor,
  createGovernorState,
  deriveGovernorSettings,
  loadZoneGraphicsBudgets,
  resolveViewportDpr,
  suggestInitialTier,
  updateAoPressure,
  updateGovernor,
  type FrameSample,
  type GraphicsPreset,
} from "../src/engine/graphics/index.js";
import { computeLevelVisibility, nodeAllowedOnTier, visibleChunkIds, zoneVisibleStats } from "../src/levels/chunks.js";
import { LEVELS, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import type { LevelMarkers, Vec3 } from "../src/levels/types.js";
import { isDesktopShell } from "../src/platform/desktop.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import {
  GRAPHICS_PRESET_SETTINGS,
  createSettingsStore,
  defaultGraphicsPreset,
  parseGraphicsPresetParam,
  resolveInitialGraphicsPreset,
} from "../src/state/settings.js";

const PARLOR_BUDGET = loadZoneGraphicsBudgets().zones.find((z) => z.zoneId === "zone_1a_parlor")!;

const origDesktop = Object.getOwnPropertyDescriptor(globalThis, "sotggDesktop");
const origNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function setDesktopGlobals(opts: { sotggDesktop?: unknown; userAgent?: string }): void {
  if ("sotggDesktop" in opts) {
    Object.defineProperty(globalThis, "sotggDesktop", {
      value: opts.sotggDesktop,
      configurable: true,
      writable: true,
    });
  } else {
    delete (globalThis as { sotggDesktop?: unknown }).sotggDesktop;
  }
  if ("userAgent" in opts) {
    Object.defineProperty(globalThis, "navigator", {
      value: { userAgent: opts.userAgent },
      configurable: true,
      writable: true,
    });
  }
}

function restoreGlobals(): void {
  if (origDesktop) Object.defineProperty(globalThis, "sotggDesktop", origDesktop);
  else delete (globalThis as { sotggDesktop?: unknown }).sotggDesktop;
  if (origNavigator) Object.defineProperty(globalThis, "navigator", origNavigator);
  else delete (globalThis as { navigator?: unknown }).navigator;
}

function makeMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    storage: {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => {
        map.set(key, value);
      },
    },
  };
}

afterEach(() => {
  restoreGlobals();
});

describe("Desktop shell detection & preset resolution", () => {
  it("detects Electron desktop shells via sotggDesktop.isDesktop or Electron UA", () => {
    setDesktopGlobals({ sotggDesktop: undefined, userAgent: "Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36" });
    expect(isDesktopShell()).toBe(false);

    setDesktopGlobals({ sotggDesktop: { isDesktop: true }, userAgent: "Mozilla/5.0 Chrome/131.0.0.0" });
    expect(isDesktopShell()).toBe(true);

    setDesktopGlobals({ sotggDesktop: { isDesktop: false }, userAgent: "Mozilla/5.0 Chrome/131.0.0.0" });
    expect(isDesktopShell()).toBe(false);

    setDesktopGlobals({
      sotggDesktop: undefined,
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X) Electron/34.0.0 Chrome/132.0.0.0",
    });
    expect(isDesktopShell()).toBe(true);
  });

  it("defaults desktop to high, web to auto (today's default), lets saved choices win, and supports ?gfx=high", () => {
    expect(GRAPHICS_PRESET_SETTINGS).toEqual(["auto", "mobile", "laptop", "high", "ultra"]);

    // Web defaults to auto -> today's suggestInitialTier (laptop on desktop browser, mobile on mobile)
    setDesktopGlobals({ sotggDesktop: undefined, userAgent: "Mozilla/5.0 Chrome/131.0.0.0" });
    expect(defaultGraphicsPreset()).toBe("auto");
    expect(resolveInitialGraphicsPreset()).toBe("auto");
    expect(suggestInitialTier({ hardwareConcurrency: 16, deviceMemoryGb: 16, coarsePointer: false })).toBe("laptop");
    expect(suggestInitialTier({ coarsePointer: true })).toBe("mobile");

    // Desktop defaults to high
    setDesktopGlobals({ sotggDesktop: { isDesktop: true }, userAgent: "Mozilla/5.0 Electron/34.0.0" });
    expect(defaultGraphicsPreset()).toBe("high");
    expect(resolveInitialGraphicsPreset()).toBe("high");

    // Explicit saved choice wins over platform default on both desktop and web
    expect(
      resolveInitialGraphicsPreset({
        persistedRaw: JSON.stringify({ graphicsPreset: "laptop" }),
      }),
    ).toBe("laptop");
    expect(
      resolveInitialGraphicsPreset({
        persistedRaw: JSON.stringify({ graphicsPreset: "ultra" }),
      }),
    ).toBe("ultra");

    setDesktopGlobals({ sotggDesktop: undefined, userAgent: "Mozilla/5.0 Chrome/131.0.0.0" });
    expect(
      resolveInitialGraphicsPreset({
        persistedRaw: JSON.stringify({ graphicsPreset: "mobile" }),
      }),
    ).toBe("mobile");

    // ?gfx=high URL override wins on web (even over saved choice) without overwriting saved preset
    expect(parseGraphicsPresetParam("?foo=1&gfx=HIGH")).toBe("high");
    expect(
      resolveInitialGraphicsPreset({
        persistedRaw: JSON.stringify({ graphicsPreset: "mobile" }),
        search: "?gfx=high",
      }),
    ).toBe("high");

    const { storage, map } = makeMemoryStorage({
      "sotgg.settings.v1": JSON.stringify({ graphicsPreset: "laptop" }),
    });
    const store = createSettingsStore({ storage, search: "?gfx=high" });
    expect(store.getState().graphicsPreset).toBe("high");
    store.getState().setBusVolume("music", 0.3);
    expect(JSON.parse(map.get("sotgg.settings.v1")!).graphicsPreset).toBe("laptop");

    // Explicit user choice in Settings still persists cleanly
    store.getState().setGraphicsPreset("ultra");
    expect(JSON.parse(map.get("sotgg.settings.v1")!).graphicsPreset).toBe("ultra");
  });
});

describe("Desktop High preset budgets, pixel ceiling & guarded downgrade", () => {
  it("maps high to ultra tier budgets with a 2560x1440 pixel ceiling while ultra stays uncapped", () => {
    expect(tierForQuality("high")).toBe("ultra");
    expect(GRAPHICS_QUALITY_HARD_CAPS.high).toMatchObject({
      tier: "ultra",
      quality: "high",
      maxRenderPixels: HIGH_MAX_RENDER_PIXELS,
      maxVisibleTriangles: 400_000,
      maxTrianglesPerSecond: 45_000_000,
      maxActivePointLights: 6,
      maxShadowSpotOrDirLights: 2,
      maxShadowMapSizePx: 2048,
      doorPeekMeters: 18,
    });

    const gov = new PerformanceGovernor({
      zoneId: "zone_1a_parlor",
      preset: "high",
      deviceDpr: 2,
      viewportPixels: 1920 * 1080,
      now: () => 0,
    });
    expect(gov.settings).toMatchObject({
      tier: "ultra",
      quality: "high",
      maxRenderPixels: HIGH_MAX_RENDER_PIXELS,
      maxPointLights: 6,
      maxShadowLights: 2,
      shadowMapSizePx: 2048,
    });
    const highSettings = deriveGovernorSettings(createGovernorState("high", 0, { deviceDpr: 2 }), PARLOR_BUDGET);
    expect(resolveViewportDpr(highSettings, { width: 1920, height: 1080, devicePixelRatio: 2 })).toBe(1.33);
    expect(resolveViewportDpr(highSettings, { width: 2560, height: 1440, devicePixelRatio: 2 })).toBe(1);
    expect(resolveViewportDpr(highSettings, { width: 1280, height: 720, devicePixelRatio: 2 })).toBe(2);

    const ultraSettings = deriveGovernorSettings(createGovernorState("ultra", 0, { deviceDpr: 2 }), PARLOR_BUDGET);
    expect(ultraSettings.maxRenderPixels).toBeUndefined();
    expect(resolveViewportDpr(ultraSettings, { width: 1920, height: 1080, devicePixelRatio: 2 })).toBe(2);
  });

  it("steps high DPR down and downgrades to laptop under sustained overload, recovering only to high", () => {
    let state = createGovernorState("high", 0, { deviceDpr: 2, viewportPixels: 1280 * 720 });
    let now = 0;
    const step = (
      seconds: number,
      fps: number,
      triangles: number,
      mode: GraphicsPreset = "high",
      predicted?: number,
      draws = 30,
    ) => {
      const dt = 1 / fps;
      const frames = Math.round(seconds / dt);
      for (let i = 0; i < frames; i += 1) {
        now += dt;
        const sample: FrameSample = {
          now,
          dt,
          totalTriangles: triangles,
          visibleTriangles: triangles,
          visibleDrawCalls: draws,
        };
        state = updateGovernor(state, sample, PARLOR_BUDGET, mode, predicted);
      }
    };

    // Sustained 40 fps (< 0.85 * 60 = 51 fps) steps high DPR down toward 1.0 first.
    step(4, 40, 120_000);
    expect(state.tier).toBe("ultra");
    expect(state.quality).toBe("high");
    expect(state.dpr).toBeLessThan(2);

    // Continued overload steps DPR down to 1.0 (~30 s across 10 x 0.1 steps) and then drops high -> laptop.
    step(30, 40, 120_000);
    expect(state.tier).toBe("laptop");
    expect(state.quality).toBe("laptop");

    // Once headroom holds past the 60 s failed-tier ban, recovers back to high (never uncapped ultra).
    step(70, 60, 40_000, "high", 15_000_000);
    expect(state.tier).toBe("ultra");
    expect(state.quality).toBe("high");
  });
});

describe("120 Hz ProMotion governor behavior", () => {
  it("does not false-overload or suppress AO when smoothly running at 120 fps", () => {
    for (const preset of ["laptop", "high", "ultra"] as const) {
      const tier = tierForQuality(preset);
      const limit = PARLOR_BUDGET.tiers[tier];
      // Total per-frame triangles legal at 60 Hz (`~85%` of 60 Hz budget) exceed the raw 60 Hz
      // TPS figure once multiplied by 120 fps (`~170%`).
      const perFrameTotalTris = Math.floor((limit.maxTrianglesPerSecond / 60) * 0.85);
      const visibleTris = Math.floor(limit.maxVisibleTriangles * 0.75);
      const gov = new PerformanceGovernor({
        zoneId: "zone_1a_parlor",
        preset: preset === "laptop" ? "auto" : preset,
        initialTier: tier,
        deviceDpr: 2,
        now: () => 0,
      });

      let aoState = AO_PRESSURE_INITIAL;
      let nowMs = 0;
      const renderer = {
        info: {
          autoReset: true,
          reset() {},
          render: { triangles: perFrameTotalTris, calls: 90 },
        },
      };

      for (let frame = 0; frame < 120 * 6; frame += 1) {
        nowMs += 1000 / 120;
        gov.endFrame(renderer, nowMs, { triangles: visibleTris, drawCalls: 90 });
        aoState = updateAoPressure(aoState, {
          now: nowMs / 1000,
          fps: gov.metrics.fps,
          targetFps: gov.settings.targetFps,
          underPressure: gov.metrics.load > 1,
        });
      }

      expect(gov.metrics.fps).toBeCloseTo(120, 0);
      expect(gov.metrics.trianglesPerSecond).toBeGreaterThan(limit.maxTrianglesPerSecond);
      expect(gov.metrics.load).toBeLessThanOrEqual(1);
      expect(gov.settings.tier).toBe(tier);
      expect(gov.snapshot.overloadSince).toBeUndefined();
      expect(aoState.suppressed).toBe(false);
    }
  });

  it("still downgrades at 120 Hz when per-frame geometry exceeds visible caps or FPS drops", () => {
    let state = createGovernorState("laptop", 0, { deviceDpr: 2 });
    let now = 0;
    const overVisible = PARLOR_BUDGET.tiers.laptop.maxVisibleTriangles + 5_000;
    for (let frame = 0; frame < 120 * 4; frame += 1) {
      const dt = 1 / 120;
      now += dt;
      state = updateGovernor(
        state,
        { now, dt, totalTriangles: overVisible, visibleTriangles: overVisible, visibleDrawCalls: 80 },
        PARLOR_BUDGET,
        "auto",
        undefined,
      );
    }
    expect(state.tier).toBe("mobile");
    expect(GOVERNOR_POLICY.overloadPersistenceSeconds).toBe(1);
  });
});

describe("Chunk culling on High and Ultra", () => {
  it("culls non-visible chunks and enforces eye bands on Ultra/High across canonical levels", () => {
    const house = LEVELS.find((l) => l.levelId === "level_1_hawthorne_house")!;
    const houseMarkers = house.markers as LevelMarkers<ZoneId>;
    const houseConfig = LEVEL_VISIBILITY.level_1_hawthorne_house!;

    const parlorUltra = visibleChunkIds(houseMarkers, "zone_1a_parlor", "ultra", 1.62, houseConfig);
    expect(parlorUltra.has("house")).toBe(true);
    expect(parlorUltra.has("library")).toBe(false);
    expect(parlorUltra.has("bedroom")).toBe(false);
    expect(parlorUltra.has("cellar")).toBe(false);
    expect(zoneVisibleStats(houseMarkers, "zone_1a_parlor", "ultra", 1.62, houseConfig).triangles).toBeLessThan(
      houseMarkers.stats.ultra.triangles,
    );

    // Tier nodes inside visible chunks stay allowed on Ultra.
    for (const node of houseMarkers.tierNodes.ultraOnly) {
      expect(nodeAllowedOnTier(houseMarkers, node, "ultra")).toBe(true);
    }

    const cliff = LEVELS.find((l) => l.levelId === "level_5b_cliff_house_1907")!;
    const cliffMarkers = cliff.markers as LevelMarkers<ZoneId>;
    const cliffConfig = LEVEL_VISIBILITY.level_5b_cliff_house_1907!;
    const oceanParlorUltra = visibleChunkIds(
      cliffMarkers,
      "zone_5b1_1907_ocean_parlor",
      "ultra",
      18.0,
      cliffConfig,
    );
    expect(oceanParlorUltra.has("turret")).toBe(false);
    expect(oceanParlorUltra.has("cellar")).toBe(false);

    const alcatraz = LEVELS.find((l) => l.levelId === "level_7_alcatraz")!;
    const alcatrazMarkers = alcatraz.markers as LevelMarkers<ZoneId>;
    const alcatrazConfig = LEVEL_VISIBILITY.level_7_alcatraz!;
    const dockUltra = visibleChunkIds(
      alcatrazMarkers,
      "zone_7a_alcatraz_powerhouse",
      "ultra",
      1.62,
      alcatrazConfig,
    );
    expect(dockUltra.has("vault")).toBe(false);
    expect(dockUltra.has("cellhouse")).toBe(false);
  });

  it("peeks through open doors out to 18 m on High and 24 m on Ultra", () => {
    const house = LEVELS.find((l) => l.levelId === "level_1_hawthorne_house")!;
    const houseMarkers = house.markers as LevelMarkers<ZoneId>;
    const houseConfig = LEVEL_VISIBILITY.level_1_hawthorne_house!;
    const door = houseMarkers.doors.find((entry) => entry.doorId === "cellar_door_1d")!;
    const solid = houseMarkers.nav.solids.find((entry) => entry.id === door.solidId)!;
    const doorCenter: Vec3 = [
      (solid.min[0] + solid.max[0]) / 2,
      solid.min[1] + 1.62,
      (solid.min[2] + solid.max[2]) / 2,
    ];
    // Stand 14 m from the cellar door: beyond laptop's 8 m doorPeekMeters, inside High's 18 m.
    const farEye: Vec3 = [doorCenter[0] + 14, doorCenter[1], doorCenter[2]];
    const budgets = loadZoneGraphicsBudgets().zones.find((z) => z.zoneId === "zone_1a_parlor")!;

    const laptop = computeLevelVisibility({
      markers: houseMarkers,
      config: houseConfig,
      zoneId: "zone_1a_parlor",
      tier: "laptop",
      quality: "laptop",
      eye: farEye,
      doorOpen: { [door.doorId]: 1 },
      budget: budgets.tiers.laptop,
      propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    expect(laptop.chunks.has("cellar")).toBe(false);

    const high = computeLevelVisibility({
      markers: houseMarkers,
      config: houseConfig,
      zoneId: "zone_1a_parlor",
      tier: "ultra",
      quality: "high",
      eye: farEye,
      doorOpen: { [door.doorId]: 1 },
      budget: budgets.tiers.ultra,
      propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    expect(high.chunks.has("cellar")).toBe(true);
    expect(high.peekDoors).toContain(door.doorId);

    // 20 m away: beyond High's 18 m reach, inside Ultra's 24 m reach.
    const ultraFarEye: Vec3 = [doorCenter[0] + 20, doorCenter[1], doorCenter[2]];
    const highOut = computeLevelVisibility({
      markers: houseMarkers,
      config: houseConfig,
      zoneId: "zone_1a_parlor",
      tier: "ultra",
      quality: "high",
      eye: ultraFarEye,
      doorOpen: { [door.doorId]: 1 },
      budget: budgets.tiers.ultra,
      propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    expect(highOut.chunks.has("cellar")).toBe(false);

    const ultraIn = computeLevelVisibility({
      markers: houseMarkers,
      config: houseConfig,
      zoneId: "zone_1a_parlor",
      tier: "ultra",
      quality: "ultra",
      eye: ultraFarEye,
      doorOpen: { [door.doorId]: 1 },
      budget: budgets.tiers.ultra,
      propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    expect(ultraIn.chunks.has("cellar")).toBe(true);
  });
});
