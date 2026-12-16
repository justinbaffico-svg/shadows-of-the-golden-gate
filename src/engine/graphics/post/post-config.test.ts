import { describe, expect, it } from "vitest";
import { createGovernorState, updateGovernor } from "../governor.js";
import { loadZoneGraphicsBudgets } from "../PerformanceGovernor.js";
import {
  AO_PRESSURE_INITIAL,
  DOF_PRESSURE_INITIAL,
  closeUpDepthOfField,
  updateDofPressure,
  POST_FX_BY_TIER,
  aoRestoreDelaySeconds,
  colorGradeForZone,
  resolvePostFx,
  updateAoPressure,
  type AoPressureState,
} from "./post-config.js";

describe("post-processing tier gating", () => {
  it("is off on Mobile, bloom+vignette+grade on Laptop, and adds AO on Ultra", () => {
    expect(POST_FX_BY_TIER.mobile.enabled).toBe(false);
    expect(resolvePostFx("mobile").enabled).toBe(false);

    const laptop = resolvePostFx("laptop", { maxSamples: 4 });
    expect(laptop).toMatchObject({ enabled: true, bloom: true, vignette: true, colorGrade: true, ambientOcclusion: false, msaaSamples: 4, smaa: false });

    const ultra = resolvePostFx("ultra", { maxSamples: 8 });
    expect(ultra).toMatchObject({ enabled: true, bloom: true, ambientOcclusion: true, msaaSamples: 4, smaa: false });
  });

  it("lets the zone budget's postProcessingMode lower (never raise) the stack", () => {
    expect(resolvePostFx("ultra", { mode: "merged_bloom_vignette" }).ambientOcclusion).toBe(false);
    expect(resolvePostFx("ultra", { mode: "tonemap_only" }).enabled).toBe(false);
    expect(resolvePostFx("laptop", { mode: "bloom_grain_ssr" }).ambientOcclusion).toBe(false);
  });

  it("falls back to SMAA when MSAA is unavailable and sheds AO under pressure", () => {
    expect(resolvePostFx("ultra", { maxSamples: 0 })).toMatchObject({ msaaSamples: 0, smaa: true });
    expect(resolvePostFx("ultra", { aoSuppressed: true }).ambientOcclusion).toBe(false);
  });
});

describe("AO pressure hysteresis", () => {
  const step = (state: AoPressureState, now: number, fps: number) => updateAoPressure(state, { now, fps, targetFps: 60 });

  it("drops AO after sustained low FPS and restores only after sustained headroom", () => {
    let s = AO_PRESSURE_INITIAL;
    s = step(s, 0, 50);
    expect(s.suppressed).toBe(false);
    s = step(s, 0.6, 50);
    expect(s).toMatchObject({ suppressed: true, strikes: 1 });
    s = step(s, 1, 60);
    s = step(s, 5, 60);
    expect(s.suppressed).toBe(true);
    s = step(s, 9.1, 60);
    expect(s.suppressed).toBe(false);
  });

  it("ignores an empty FPS window and backs off restores after repeated drops", () => {
    expect(step(AO_PRESSURE_INITIAL, 0, 0)).toBe(AO_PRESSURE_INITIAL);
    expect(aoRestoreDelaySeconds(1)).toBe(8);
    expect(aoRestoreDelaySeconds(2)).toBe(16);
    expect(aoRestoreDelaySeconds(10)).toBe(60);
    expect(updateAoPressure(AO_PRESSURE_INITIAL, { now: 0, fps: 60, targetFps: 60, underPressure: true }).lowSince).toBe(0);
  });
});

describe("colour grade per location", () => {
  it("maps zones to their era grade", () => {
    expect(colorGradeForZone("zone_1a_parlor")).toBe("victorianGaslight");
    expect(colorGradeForZone("zone_3b_pier43_boardwalk")).toBe("foggyWaterfront");
    expect(colorGradeForZone("zone_5b1_1907_ocean_parlor")).toBe("throwback1907");
    expect(colorGradeForZone("zone_2a_military_archive")).toBe("neutral");
  });
});

describe("tier B close-up depth of field (docs/12 section 3.1)", () => {
  it("is built on Laptop and Ultra only and is on only in the open phase of a live world view", () => {
    expect(POST_FX_BY_TIER.mobile.depthOfField).toBe(false);
    expect(POST_FX_BY_TIER.laptop.depthOfField).toBe(true);
    expect(POST_FX_BY_TIER.ultra.depthOfField).toBe(true);
    const base = { tier: "laptop" as const, phase: "open", worldStageLive: true, suppressed: false };
    expect(closeUpDepthOfField(base)).toBe(true);
    expect(closeUpDepthOfField({ ...base, tier: "ultra" })).toBe(true);
    expect(closeUpDepthOfField({ ...base, tier: "mobile" })).toBe(false);
    for (const phase of ["idle", "pushing", "settling", "closing", "returning"]) {
      expect(closeUpDepthOfField({ ...base, phase })).toBe(false);
    }
    expect(closeUpDepthOfField({ ...base, worldStageLive: false })).toBe(false);
    expect(closeUpDepthOfField({ ...base, suppressed: true })).toBe(false);
  });

  it("under sustained pressure the governor sheds depth of field before it drops tier or resolution", () => {
    const parlor = loadZoneGraphicsBudgets().zones.find((zone) => zone.zoneId === "zone_1a_parlor")!;
    let governor = createGovernorState("laptop", 0, { deviceDpr: 2 });
    let dof = DOF_PRESSURE_INITIAL;
    let dofShedAt: number | undefined;
    let governorActedAt: number | undefined;
    const fps = 38;
    for (let frame = 1; frame <= fps * 12; frame += 1) {
      const now = frame / fps;
      const before = governor;
      governor = updateGovernor(
        before,
        { now, dt: 1 / fps, totalTriangles: 40_000, visibleTriangles: 40_000, visibleDrawCalls: 40 },
        parlor,
        "auto",
        undefined,
      );
      if (governorActedAt === undefined && (governor.tier !== before.tier || governor.dpr !== before.dpr)) governorActedAt = now;
      // The engine loop samples the governor's rolling FPS exactly like the AO monitor does.
      dof = updateDofPressure(dof, { now, fps: governor.metrics.fps, targetFps: 60, underPressure: governor.metrics.load > 1 });
      if (dofShedAt === undefined && dof.suppressed) dofShedAt = now;
    }
    expect(dofShedAt).toBeDefined();
    expect(governorActedAt).toBeDefined();
    expect(dofShedAt!).toBeLessThan(governorActedAt!);
    expect(closeUpDepthOfField({ tier: "laptop", phase: "open", worldStageLive: true, suppressed: dof.suppressed })).toBe(false);
  });
});
