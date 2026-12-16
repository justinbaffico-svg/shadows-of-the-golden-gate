import type { Camera, Scene, WebGLRenderer } from "three";
import {
  ZoneGraphicsBudgetManifestSchema,
  type GraphicsQualityId,
  type GraphicsTierId,
  type ZoneGraphicsBudget,
  type ZoneGraphicsBudgetManifest,
} from "../../contracts/graphics.js";
import type { ZoneId } from "../../contracts/zones.js";
import rawZoneBudgets from "../../data/zone-graphics-budgets.json";
import {
  ceilingDprForState,
  createGovernorState,
  deriveGovernorSettings,
  effectiveTierBudget,
  resetGovernorForZone,
  resetGovernorWindow,
  updateGovernor,
  type FrameSample,
  type GovernorMetrics,
  type GovernorSettings,
  type GovernorState,
  type GraphicsPreset,
} from "./governor.js";
import type { RendererLike } from "./light-pool.js";

let cachedManifest: ZoneGraphicsBudgetManifest | undefined;

/** Parses `src/data/zone-graphics-budgets.json` through the locked contract schema (once). */
export function loadZoneGraphicsBudgets(): ZoneGraphicsBudgetManifest {
  cachedManifest ??= ZoneGraphicsBudgetManifestSchema.parse(rawZoneBudgets);
  return cachedManifest;
}

export interface PerformanceGovernorOptions {
  readonly zoneId: ZoneId;
  readonly preset?: GraphicsPreset;
  readonly initialTier?: GraphicsQualityId;
  readonly deviceDpr?: number;
  readonly viewportPixels?: number;
  readonly budgets?: ZoneGraphicsBudgetManifest;
  /** Millisecond clock used for construction and resets; defaults to `performance.now()`. */
  readonly now?: () => number;
  /** Display refresh ceiling when known (e.g. a 30 Hz low-power phone). */
  readonly refreshRateHz?: number;
  /**
   * Conservative total triangles/second the given tier would draw in the current zone
   * at its target FPS (see `predictTierTrianglesPerSecond`). Without it Auto never upgrades.
   */
  readonly predictTrianglesPerSecond?: (tier: GraphicsTierId, zoneId: ZoneId) => number | undefined;
  /** When true, `renderer.setPixelRatio` is called on DPR changes (off for R3F, which owns DPR). */
  readonly applyPixelRatio?: boolean;
}

/** A frame gap longer than this is a suspended tab / stall and restarts the window. */
const RESUME_GAP_SECONDS = 1;
const TIER_ORDER: readonly GraphicsTierId[] = ["mobile", "laptop", "ultra"];

function settingsEqual(a: GovernorSettings, b: GovernorSettings): boolean {
  return (
    a.tier === b.tier &&
    a.quality === b.quality &&
    a.dpr === b.dpr &&
    a.maxRenderPixels === b.maxRenderPixels &&
    a.maxPointLights === b.maxPointLights &&
    a.maxShadowLights === b.maxShadowLights &&
    a.shadowMapSizePx === b.shadowMapSizePx &&
    a.fogMode === b.fogMode &&
    a.postProcessingMode === b.postProcessingMode &&
    a.targetFps === b.targetFps &&
    a.fpsCap === b.fpsCap
  );
}

/**
 * Runtime wrapper around the pure governor: owns the `renderer.info` sampling lifecycle
 * (one reset before the complete displayed frame, one sample after the last pass) and
 * publishes tier / DPR / light-cap settings.
 *
 * Usage per displayed frame: `beginFrame(renderer)` → render every pass → `endFrame(...)`.
 */
export class PerformanceGovernor {
  private readonly budgets: ZoneGraphicsBudgetManifest;
  private readonly clock: () => number;
  private readonly predict: PerformanceGovernorOptions["predictTrianglesPerSecond"];
  private readonly applyPixelRatio: boolean;
  private readonly listeners = new Set<(settings: GovernorSettings) => void>();

  private zoneId: ZoneId;
  private budget: ZoneGraphicsBudget;
  private currentPreset: GraphicsPreset;
  private state: GovernorState;
  private currentSettings: GovernorSettings;
  private lastFrameMs: number | undefined;
  private lastRenderMs = Number.NEGATIVE_INFINITY;

  constructor(options: PerformanceGovernorOptions) {
    this.budgets = options.budgets ?? loadZoneGraphicsBudgets();
    this.clock = options.now ?? (() => (globalThis.performance ? globalThis.performance.now() : Date.now()));
    this.predict = options.predictTrianglesPerSecond;
    this.applyPixelRatio = options.applyPixelRatio ?? false;
    this.zoneId = options.zoneId;
    this.budget = this.lookupBudget(options.zoneId);
    this.currentPreset = options.preset ?? "auto";
    const initialQuality = this.currentPreset === "auto" ? options.initialTier ?? "laptop" : this.currentPreset;
    const stateOptions: { deviceDpr?: number; refreshRateHz?: number; viewportPixels?: number } = {};
    if (options.deviceDpr !== undefined) stateOptions.deviceDpr = options.deviceDpr;
    if (options.refreshRateHz !== undefined) stateOptions.refreshRateHz = options.refreshRateHz;
    if (options.viewportPixels !== undefined) stateOptions.viewportPixels = options.viewportPixels;
    const created = createGovernorState(initialQuality, this.clock() / 1000, stateOptions);
    // Clamp the starting DPR to this zone's (possibly tighter) ceiling.
    const ceiling = ceilingDprForState(
      created,
      effectiveTierBudget(this.budget, created.tier, created.refreshRateHz).maxDpr,
    );
    this.state = created.dpr > ceiling ? { ...created, dpr: ceiling } : created;
    this.currentSettings = deriveGovernorSettings(this.state, this.budget);
  }

  get preset(): GraphicsPreset {
    return this.currentPreset;
  }

  get settings(): GovernorSettings {
    return this.currentSettings;
  }

  get metrics(): GovernorMetrics {
    return this.state.metrics;
  }

  /** Read-only view of the pure state (diagnostics, tests, debug HUD). */
  get snapshot(): GovernorState {
    return this.state;
  }

  get activeZoneId(): ZoneId {
    return this.zoneId;
  }

  onChange(listener: (settings: GovernorSettings) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setViewport(width: number, height: number, deviceDpr?: number): void {
    const viewportPixels =
      Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
        ? Math.round(width * height)
        : undefined;
    const nextDeviceDpr =
      deviceDpr !== undefined && Number.isFinite(deviceDpr) && deviceDpr > 0
        ? deviceDpr
        : this.state.deviceDpr;
    if (viewportPixels === this.state.viewportPixels && nextDeviceDpr === this.state.deviceDpr) return;
    const effective = effectiveTierBudget(this.budget, this.state.tier, this.state.refreshRateHz);
    const oldCeiling = ceilingDprForState(this.state, effective.maxDpr);
    const wasAtCeiling = this.state.dpr >= oldCeiling - 1e-6;
    const updatedBase = { ...this.state, deviceDpr: nextDeviceDpr };
    const updated: GovernorState =
      viewportPixels !== undefined
        ? { ...updatedBase, viewportPixels }
        : (() => {
            const copy = { ...updatedBase };
            delete (copy as { viewportPixels?: number }).viewportPixels;
            return copy;
          })();
    const newCeiling = ceilingDprForState(updated, effective.maxDpr);
    const nextDpr = wasAtCeiling ? newCeiling : Math.min(updated.dpr, newCeiling);
    this.state = { ...updated, dpr: nextDpr };
    this.publish();
  }

  setPreset(preset: GraphicsPreset): void {
    if (preset === this.currentPreset) return;
    this.currentPreset = preset;
    const nowSeconds = this.clock() / 1000;
    if (preset === "high" || (preset !== "auto" && (this.state.tier !== preset || this.state.quality !== preset))) {
      // Reuse the pure manual-pin path so tier, DPR ceiling and window reset stay in one place.
      this.state = updateGovernor(
        this.state,
        { now: nowSeconds, dt: 1 / 60, totalTriangles: 0, visibleTriangles: 0, visibleDrawCalls: 0 },
        this.budget,
        preset,
        undefined,
      );
    } else {
      const resetBase: GovernorState =
        preset === "auto"
          ? (() => {
              const copy = { ...this.state, quality: this.state.tier };
              delete (copy as { presetMode?: GraphicsPreset }).presetMode;
              return copy;
            })()
          : this.state;
      this.state = resetGovernorWindow(resetBase, nowSeconds);
    }
    this.lastFrameMs = undefined;
    this.publish();
  }

  /** A changed zone clears the window and the failed-tier ban. */
  setZone(zoneId: ZoneId): void {
    if (zoneId === this.zoneId) return;
    this.zoneId = zoneId;
    this.budget = this.lookupBudget(zoneId);
    this.state = resetGovernorForZone(this.state, this.clock() / 1000);
    this.lastFrameMs = undefined;
    this.publish();
  }

  /** Call on hidden tab / resume, scene load, graphics change and entering or leaving a close-up. */
  resetWindow(_reason: string): void {
    this.state = resetGovernorWindow(this.state, this.clock() / 1000);
    this.lastFrameMs = undefined;
  }

  /**
   * `false` when an FPS cap asks the caller to skip rendering this animation frame.
   * (Only used on the lowest tier when geometry throughput alone exceeds the budget.)
   */
  shouldRender(nowMs: number): boolean {
    const cap = this.currentSettings.fpsCap;
    if (cap === undefined || cap <= 0) return true;
    // Half a 240 Hz frame of tolerance so a cap equal to the refresh rate never skips.
    return nowMs - this.lastRenderMs >= 1000 / cap - 2;
  }

  /** Before the first pass of a displayed frame: disable auto reset and reset the counters once. */
  beginFrame(renderer: RendererLike): void {
    renderer.info.autoReset = false;
    renderer.info.reset();
  }

  /**
   * Render the main scene and measure the shadow pass separately from visible geometry.
   *
   * `draw` replaces the plain `renderer.render(scene, camera)` (e.g. a post-processing
   * composer). Every pass it issues still counts toward the frame's total triangles; the
   * "visible" figures are taken from the FIRST render of `scene` in the frame (the composer's
   * scene pass), so full-screen effect quads and AO's normal pre-pass do not inflate them.
   */
  renderFrame(renderer: WebGLRenderer, scene: Scene, camera: Camera, nowMs: number, draw?: () => void): void {
    const shadowMap = renderer.shadowMap;
    const renderShadows = shadowMap.render;
    const counters = renderer.info.render;
    let shadowTriangles = 0;
    let shadowDrawCalls = 0;
    let shadowCastingPointLights = 0;
    let firstScenePass: { triangles: number; drawCalls: number } | undefined;

    // Three draws the shadow maps inside render(). Measure their actual contribution to
    // the counters so frustum culling and frozen shadow maps are reflected in telemetry.
    shadowMap.render = (lights, shadowScene, shadowCamera) => {
      const { triangles, calls } = counters;
      renderShadows.call(shadowMap, lights, shadowScene, shadowCamera);
      shadowTriangles += counters.triangles - triangles;
      shadowDrawCalls += counters.calls - calls;
      for (const light of lights) {
        if ("isPointLight" in light && light.isPointLight) shadowCastingPointLights += 1;
      }
    };
    const previousAfterRender = scene.onAfterRender;
    if (draw) {
      scene.onAfterRender = function onAfterRender(this: Scene, ...args) {
        firstScenePass ??= {
          triangles: counters.triangles - shadowTriangles,
          drawCalls: counters.calls - shadowDrawCalls,
        };
        previousAfterRender.apply(this, args);
      };
    }
    try {
      this.beginFrame(renderer);
      if (draw) draw();
      else renderer.render(scene, camera);
    } finally {
      shadowMap.render = renderShadows;
      if (draw) scene.onAfterRender = previousAfterRender;
    }

    this.endFrame(renderer, nowMs, {
      triangles: firstScenePass?.triangles ?? counters.triangles - shadowTriangles,
      drawCalls: firstScenePass?.drawCalls ?? counters.calls - shadowDrawCalls,
      shadowCastingPointLights,
    });
  }

  /**
   * After the last pass of a displayed frame. `visible` carries the visible-scene pass
   * counters; when omitted the all-pass totals are used, which overstates visible load
   * whenever shadow passes ran (a conservative fallback).
   */
  endFrame(
    renderer: RendererLike,
    nowMs: number,
    visible?: { triangles: number; drawCalls: number; shadowCastingPointLights?: number },
  ): void {
    this.lastRenderMs = nowMs;
    const previousMs = this.lastFrameMs;
    this.lastFrameMs = nowMs;
    if (previousMs === undefined) return; // First frame after a reset only anchors the clock.

    const dt = (nowMs - previousMs) / 1000;
    if (!(dt > 0)) return;
    if (dt > RESUME_GAP_SECONDS) {
      // Do not accumulate hidden-tab time into the window.
      this.state = resetGovernorWindow(this.state, nowMs / 1000);
      return;
    }

    const totalTriangles = renderer.info.render.triangles;
    const sample: FrameSample = {
      now: nowMs / 1000,
      dt,
      totalTriangles,
      visibleTriangles: visible?.triangles ?? totalTriangles,
      visibleDrawCalls: visible?.drawCalls ?? renderer.info.render.calls,
      ...(visible?.shadowCastingPointLights !== undefined
        ? { shadowCastingPointLights: visible.shadowCastingPointLights }
        : {}),
    };

    let prediction: number | undefined;
    if ((this.currentPreset === "auto" || this.currentPreset === "high") && this.predict) {
      const next = TIER_ORDER[TIER_ORDER.indexOf(this.state.tier) + 1];
      if (next) prediction = this.predict(next, this.zoneId);
    }

    this.state = updateGovernor(this.state, sample, this.budget, this.currentPreset, prediction);
    this.publish(renderer);
  }

  private lookupBudget(zoneId: ZoneId): ZoneGraphicsBudget {
    const budget = this.budgets.zones.find((entry) => entry.zoneId === zoneId);
    if (!budget) {
      throw new Error(`No ZoneGraphicsBudget for zone "${zoneId}".`);
    }
    return budget;
  }

  private publish(renderer?: RendererLike): void {
    const next = deriveGovernorSettings(this.state, this.budget);
    if (settingsEqual(next, this.currentSettings)) return;
    const dprChanged = next.dpr !== this.currentSettings.dpr;
    this.currentSettings = next;
    // A settings change invalidates frame pacing measured under the old settings.
    this.lastFrameMs = undefined;
    if (dprChanged && this.applyPixelRatio) renderer?.setPixelRatio?.(next.dpr);
    for (const listener of [...this.listeners]) listener(next);
  }
}
