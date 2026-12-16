import {
  GRAPHICS_TIER_HARD_CAPS,
  GRAPHICS_TIER_IDS,
  HIGH_MAX_RENDER_PIXELS,
  tierForQuality,
  type GraphicsQualityId,
  type GraphicsTierId,
  type TierPerformanceBudget,
  type ZoneGraphicsBudget,
} from "../../contracts/graphics.js";

/**
 * Pure two-second PerformanceGovernor with hysteresis
 * (docs/specs/step3a-camera-and-capsule-math.md §6, docs/06 §3).
 *
 * All times in this module are SECONDS. `FrameSample.dt` is real (unclamped)
 * visible-frame wall time, never the physics-clamped step.
 *
 * The governor only chooses a tier, a DPR and (on the lowest tier) an FPS cap.
 * It never changes collision dimensions, fixed-step timing, story state or camera
 * orientation.
 */

export type GraphicsPreset = "auto" | GraphicsQualityId;

export interface FrameSample {
  /** Timestamp of the end of the displayed frame, in seconds. */
  readonly now: number;
  /** Real wall time since the previous displayed frame, in seconds. */
  readonly dt: number;
  /** Triangles drawn by every pass of the frame (scene, shadow, close-up, post). */
  readonly totalTriangles: number;
  /** Triangles of the visible scene pass only (compared against the visible budget). */
  readonly visibleTriangles: number;
  readonly visibleDrawCalls: number;
  /** Visible PointLights submitted for shadows by the renderer. */
  readonly shadowCastingPointLights?: number;
}

export interface GovernorMetrics {
  readonly fps: number;
  readonly trianglesPerSecond: number;
  readonly meanTrianglesPerFrame: number;
  readonly peakVisibleTriangles: number;
  readonly peakVisibleDrawCalls: number;
  readonly peakShadowCastingPointLights: number;
  /** max(normalized TPS / budget, peak visible triangles / budget, peak draw calls / budget). */
  readonly load: number;
  /** Wall time currently covered by the rolling window. */
  readonly windowSeconds: number;
  /** The lowest settings still miss the budget (or a manual tier is overloaded). */
  readonly unmetBudget: boolean;
}

export type GovernorDecisionKind =
  | "downgrade"
  | "upgrade"
  | "dpr_down"
  | "dpr_up"
  | "fps_cap"
  | "fps_cap_clear"
  | "manual"
  | "reset";

export interface GovernorDecision {
  readonly at: number;
  readonly kind: GovernorDecisionKind;
  readonly detail: string;
}

export interface GovernorState {
  readonly tier: GraphicsTierId;
  readonly quality: GraphicsQualityId;
  /** Tracks `"high"` or pinned manual modes across runtime auto-downgrades. */
  readonly presetMode?: GraphicsPreset;
  readonly samples: readonly FrameSample[];
  readonly overloadSince?: number;
  readonly headroomSince?: number;
  /** Time of the last tier change; −Infinity until the first one. */
  readonly lastChange: number;
  readonly failedTierUntil: Partial<Record<GraphicsTierId, number>>;
  /** Current device pixel ratio, always ≤ the tier ceiling. */
  readonly dpr: number;
  /** Rendered-FPS ceiling applied when throughput alone exceeds the budget. */
  readonly fpsCap?: number;
  readonly lastEvaluation: number;
  /** Time of the last DPR / FPS-cap adjustment. */
  readonly lastFineChange: number;
  /** Set while the current tier was entered by an automatic upgrade. */
  readonly upgradedIntoTier?: GraphicsTierId;
  readonly deviceDpr: number;
  /** Optional viewport CSS pixel area (`width * height`) used to enforce High's 1440p ceiling. */
  readonly viewportPixels?: number;
  /** Display refresh ceiling, when known; the FPS target never exceeds it. */
  readonly refreshRateHz?: number;
  readonly metrics: GovernorMetrics;
  readonly lastDecision?: GovernorDecision;
}

export interface GovernorSettings {
  readonly tier: GraphicsTierId;
  readonly quality: GraphicsQualityId;
  readonly dpr: number;
  readonly maxRenderPixels?: number;
  readonly maxPointLights: number;
  readonly maxShadowLights: number;
  readonly shadowMapSizePx: number;
  readonly fogMode: TierPerformanceBudget["fogMode"];
  readonly postProcessingMode: TierPerformanceBudget["postProcessingMode"];
  readonly targetFps: number;
  readonly fpsCap?: number;
}

/** Chosen engineering defaults from spec §6. */
export const GOVERNOR_POLICY = {
  windowSeconds: 2,
  evaluationIntervalSeconds: 0.25,
  overloadFpsFraction: 0.85,
  overloadPersistenceSeconds: 1,
  changeLockoutSeconds: 5,
  headroomFpsFraction: 0.97,
  headroomLoad: 0.65,
  headroomPersistenceSeconds: 10,
  upgradeCooldownSeconds: 15,
  upgradePredictionFraction: 0.8,
  failedTierBanSeconds: 60,
  dprStep: 0.1,
  minDpr: 0.75,
  fineAdjustIntervalSeconds: 2,
  /** Below this the FPS cap stops helping; the budget is reported as unmet instead. */
  minFpsCap: 20,
} as const;

const EPSILON = 1e-9;
const EMPTY_METRICS: GovernorMetrics = {
  fps: 0,
  trianglesPerSecond: 0,
  meanTrianglesPerFrame: 0,
  peakVisibleTriangles: 0,
  peakVisibleDrawCalls: 0,
  peakShadowCastingPointLights: 0,
  load: 0,
  windowSeconds: 0,
  unmetBudget: false,
};

export interface EffectiveTierBudget {
  readonly tier: GraphicsTierId;
  readonly targetFps: number;
  readonly maxDpr: number;
  readonly maxVisibleTriangles: number;
  readonly maxTrianglesPerSecond: number;
  readonly maxDrawCalls: number;
  readonly maxPointLights: number;
  readonly maxShadowLights: number;
  readonly shadowMapSizePx: number;
  readonly fogMode: TierPerformanceBudget["fogMode"];
  readonly postProcessingMode: TierPerformanceBudget["postProcessingMode"];
}

/** The tighter of the zone's per-tier budget and the docs/06 global hard caps. */
export function effectiveTierBudget(
  budget: ZoneGraphicsBudget,
  tier: GraphicsTierId,
  refreshRateHz?: number,
): EffectiveTierBudget {
  const zone = budget.tiers[tier];
  const cap = GRAPHICS_TIER_HARD_CAPS[tier];
  const maxShadowLights = Math.min(zone.activeShadowSpotOrDirLights, cap.maxShadowSpotOrDirLights);
  let targetFps = Math.min(Math.max(zone.targetFps, cap.targetFpsRange[0]), cap.targetFpsRange[1]);
  if (refreshRateHz !== undefined && Number.isFinite(refreshRateHz) && refreshRateHz > 0) {
    targetFps = Math.min(targetFps, refreshRateHz);
  }
  return {
    tier,
    targetFps,
    maxDpr: Math.min(zone.maxDpr, cap.maxDpr),
    maxVisibleTriangles: Math.min(zone.maxVisibleTriangles, cap.maxVisibleTriangles),
    maxTrianglesPerSecond: Math.min(zone.maxTrianglesPerSecond, cap.maxTrianglesPerSecond),
    maxDrawCalls: Math.min(zone.maxDrawCalls, cap.maxDrawCalls),
    maxPointLights: Math.min(zone.maxActivePointLights, cap.maxActivePointLights),
    maxShadowLights,
    shadowMapSizePx:
      maxShadowLights === 0 ? 0 : Math.min(zone.shadowMapResolutionPx, cap.maxShadowMapSizePx),
    fogMode: zone.fogMode,
    postProcessingMode: zone.postProcessingMode,
  };
}

function tierIndex(tier: GraphicsTierId): number {
  return GRAPHICS_TIER_IDS.indexOf(tier);
}

function lowerTier(tier: GraphicsTierId): GraphicsTierId | undefined {
  const index = tierIndex(tier);
  return index > 0 ? GRAPHICS_TIER_IDS[index - 1] : undefined;
}

function higherTier(tier: GraphicsTierId): GraphicsTierId | undefined {
  return GRAPHICS_TIER_IDS[tierIndex(tier) + 1];
}

function roundDpr(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Clamps DPR against tier cap, host DPR, and High's 2560x1440 pixel ceiling. */
export function resolveViewportDpr(
  settings: Pick<GovernorSettings, "dpr" | "maxRenderPixels">,
  viewport: { readonly width: number; readonly height: number; readonly devicePixelRatio?: number },
): number {
  const deviceDpr =
    viewport.devicePixelRatio !== undefined &&
    Number.isFinite(viewport.devicePixelRatio) &&
    viewport.devicePixelRatio > 0
      ? viewport.devicePixelRatio
      : 1;
  let dpr = Math.min(settings.dpr, deviceDpr);
  if (
    settings.maxRenderPixels !== undefined &&
    settings.maxRenderPixels > 0 &&
    Number.isFinite(viewport.width) &&
    Number.isFinite(viewport.height) &&
    viewport.width > 0 &&
    viewport.height > 0
  ) {
    const pixelCeilingDpr = Math.max(
      GOVERNOR_POLICY.minDpr,
      Math.sqrt(settings.maxRenderPixels / (viewport.width * viewport.height)),
    );
    dpr = Math.min(dpr, pixelCeilingDpr);
  }
  return roundDpr(dpr);
}

export function ceilingDprForState(
  state: Pick<GovernorState, "deviceDpr" | "quality" | "viewportPixels">,
  maxDpr: number,
): number {
  let dpr = Math.min(state.deviceDpr, maxDpr);
  if (
    state.quality === "high" &&
    state.viewportPixels !== undefined &&
    Number.isFinite(state.viewportPixels) &&
    state.viewportPixels > 0
  ) {
    const pixelCeilingDpr = Math.max(
      GOVERNOR_POLICY.minDpr,
      Math.sqrt(HIGH_MAX_RENDER_PIXELS / state.viewportPixels),
    );
    dpr = Math.min(dpr, pixelCeilingDpr);
  }
  return roundDpr(dpr);
}

function ceilingDpr(
  state: Pick<GovernorState, "deviceDpr" | "quality" | "viewportPixels">,
  budget: EffectiveTierBudget,
): number {
  return ceilingDprForState(state, budget.maxDpr);
}

export function createGovernorState(
  tierOrQuality: GraphicsQualityId,
  now: number,
  options: { readonly deviceDpr?: number; readonly refreshRateHz?: number; readonly viewportPixels?: number } = {},
): GovernorState {
  const tier = tierForQuality(tierOrQuality);
  const quality = tierOrQuality;
  const deviceDpr =
    options.deviceDpr !== undefined && Number.isFinite(options.deviceDpr) && options.deviceDpr > 0
      ? options.deviceDpr
      : 1;
  const viewportPixels =
    options.viewportPixels !== undefined && Number.isFinite(options.viewportPixels) && options.viewportPixels > 0
      ? options.viewportPixels
      : undefined;
  const base: GovernorState = {
    tier,
    quality,
    ...(quality === "high" ? { presetMode: "high" as const } : {}),
    samples: [],
    // No change has happened yet, so the startup tier may be corrected without a lockout.
    lastChange: Number.NEGATIVE_INFINITY,
    failedTierUntil: {},
    dpr: ceilingDprForState({ deviceDpr, quality, ...(viewportPixels !== undefined ? { viewportPixels } : {}) }, GRAPHICS_TIER_HARD_CAPS[tier].maxDpr),
    lastEvaluation: now,
    lastFineChange: Number.NEGATIVE_INFINITY,
    deviceDpr,
    ...(viewportPixels !== undefined ? { viewportPixels } : {}),
    metrics: EMPTY_METRICS,
  };
  return options.refreshRateHz !== undefined && options.refreshRateHz > 0
    ? { ...base, refreshRateHz: options.refreshRateHz }
    : base;
}

/** Drops optional keys instead of storing `undefined` (exactOptionalPropertyTypes-safe). */
function withoutKeys<T extends object, K extends keyof T>(value: T, ...keys: K[]): T {
  const copy = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
}

/**
 * Clears the rolling window and persistence timers (hidden tab / resume, scene load,
 * graphics change, entering or leaving a close-up). Tier, DPR and bans are kept.
 */
export function resetGovernorWindow(state: GovernorState, now: number): GovernorState {
  return {
    ...withoutKeys(state, "overloadSince", "headroomSince"),
    samples: [],
    lastEvaluation: now,
    metrics: { ...EMPTY_METRICS, unmetBudget: state.metrics.unmetBudget },
  };
}

/** A changed zone clears the failed-tier ban but still needs a fresh window and eligibility period. */
export function resetGovernorForZone(state: GovernorState, now: number): GovernorState {
  return {
    ...withoutKeys(resetGovernorWindow(state, now), "upgradedIntoTier"),
    failedTierUntil: {},
    metrics: EMPTY_METRICS,
    lastDecision: { at: now, kind: "reset", detail: "zone changed" },
  };
}

function changeTier(
  state: GovernorState,
  tier: GraphicsTierId,
  budget: ZoneGraphicsBudget,
  now: number,
  kind: GovernorDecisionKind,
  detail: string,
  options: { readonly quality?: GraphicsQualityId; readonly presetMode?: GraphicsPreset | null } = {},
): GovernorState {
  const quality = options.quality ?? tier;
  const effective = effectiveTierBudget(budget, tier, state.refreshRateHz);
  let cleared = withoutKeys(state, "overloadSince", "headroomSince", "fpsCap", "upgradedIntoTier");
  if (options.presetMode === null) cleared = withoutKeys(cleared, "presetMode");
  else if (options.presetMode !== undefined) cleared = { ...cleared, presetMode: options.presetMode };
  const next: GovernorState = {
    ...cleared,
    tier,
    quality,
    samples: [],
    lastChange: now,
    lastEvaluation: now,
    lastFineChange: now,
    dpr: ceilingDpr({ ...state, quality }, effective),
    metrics: EMPTY_METRICS,
    lastDecision: { at: now, kind, detail },
  };
  return kind === "upgrade" ? { ...next, upgradedIntoTier: tier } : next;
}

function fineChange(
  state: GovernorState,
  now: number,
  kind: GovernorDecisionKind,
  detail: string,
  patch: { dpr?: number; fpsCap?: number | null },
): GovernorState {
  let next: GovernorState = {
    ...withoutKeys(state, "overloadSince", "headroomSince"),
    samples: [],
    lastEvaluation: now,
    lastFineChange: now,
    metrics: { ...EMPTY_METRICS, unmetBudget: state.metrics.unmetBudget },
    lastDecision: { at: now, kind, detail },
  };
  if (patch.dpr !== undefined) next = { ...next, dpr: patch.dpr };
  if (patch.fpsCap === null) next = withoutKeys(next, "fpsCap");
  else if (patch.fpsCap !== undefined) next = { ...next, fpsCap: patch.fpsCap };
  return next;
}

interface WindowMeasure {
  readonly frames: number;
  readonly seconds: number;
  readonly totalTriangles: number;
  readonly peakVisibleTriangles: number;
  readonly peakVisibleDrawCalls: number;
  readonly peakShadowCastingPointLights: number;
}

function measure(samples: readonly FrameSample[]): WindowMeasure {
  let seconds = 0;
  let totalTriangles = 0;
  let peakVisibleTriangles = 0;
  let peakVisibleDrawCalls = 0;
  let peakShadowCastingPointLights = 0;
  for (const sample of samples) {
    seconds += sample.dt;
    totalTriangles += sample.totalTriangles;
    if (sample.visibleTriangles > peakVisibleTriangles) peakVisibleTriangles = sample.visibleTriangles;
    if (sample.visibleDrawCalls > peakVisibleDrawCalls) peakVisibleDrawCalls = sample.visibleDrawCalls;
    peakShadowCastingPointLights = Math.max(peakShadowCastingPointLights, sample.shadowCastingPointLights ?? 0);
  }
  return {
    frames: samples.length,
    seconds,
    totalTriangles,
    peakVisibleTriangles,
    peakVisibleDrawCalls,
    peakShadowCastingPointLights,
  };
}

/** Keeps the latest complete frames covering approximately `windowSeconds`. */
function trimWindow(samples: readonly FrameSample[]): FrameSample[] {
  let seconds = 0;
  for (const sample of samples) seconds += sample.dt;
  let start = 0;
  while (start < samples.length - 1) {
    const oldest = samples[start];
    if (!oldest || seconds - oldest.dt < GOVERNOR_POLICY.windowSeconds - EPSILON) break;
    seconds -= oldest.dt;
    start += 1;
  }
  return start === 0 ? [...samples] : samples.slice(start);
}

function validSample(sample: FrameSample): boolean {
  return (
    Number.isFinite(sample.now) &&
    Number.isFinite(sample.dt) &&
    sample.dt > 0 &&
    Number.isFinite(sample.totalTriangles) &&
    Number.isFinite(sample.visibleTriangles) &&
    Number.isFinite(sample.visibleDrawCalls)
  );
}

/**
 * Feeds one displayed frame to the governor and returns the next state.
 *
 * `predictedNextTierTps` is a conservative estimate of the next-higher tier's total
 * triangles per second at its target FPS. Without a trustworthy prediction the
 * governor never auto-upgrades.
 */
export function updateGovernor(
  state: GovernorState,
  sample: FrameSample,
  budget: ZoneGraphicsBudget,
  mode: GraphicsPreset,
  predictedNextTierTps: number | undefined,
): GovernorState {
  if (!validSample(sample)) return state;
  const now = sample.now;
  const P = GOVERNOR_POLICY;
  const manualPinned = mode === "mobile" || mode === "laptop" || mode === "ultra";

  // Manual pinned presets (`mobile`/`laptop`/`ultra`) pin tier and ceilings; `"high"` boots at
  // desktop High (`ultra` tier + 1440p ceiling) once and allows guarded downgrade/recovery.
  if (manualPinned && (state.tier !== mode || state.quality !== mode)) {
    return changeTier(state, mode, budget, now, "manual", `preset ${mode}`, { quality: mode, presetMode: mode });
  }
  if (mode === "high" && state.presetMode !== "high") {
    return changeTier(state, "ultra", budget, now, "manual", "preset high", {
      quality: "high",
      presetMode: "high",
    });
  }

  let current = state;
  if (mode === "auto" && (current.presetMode !== undefined || current.quality !== current.tier)) {
    current = { ...withoutKeys(current, "presetMode"), quality: current.tier };
  }

  const effective = effectiveTierBudget(budget, current.tier, current.refreshRateHz);
  const maxDpr = ceilingDpr(current, effective);
  if (current.dpr > maxDpr + EPSILON) {
    current = { ...current, dpr: maxDpr };
  }
  if (manualPinned && (current.dpr !== maxDpr || current.fpsCap !== undefined)) {
    // A pinned manual preset keeps the requested tier at its full ceilings.
    current = fineChange(current, now, "manual", `preset ${mode} ceilings`, { dpr: maxDpr, fpsCap: null });
  }

  // A clock that runs backwards (reload, timer source change) invalidates the window.
  const last = current.samples[current.samples.length - 1];
  const history = last && now < last.now ? [] : current.samples;
  const samples = trimWindow([...history, sample]);
  const window = measure(samples);

  const fps = window.seconds > 0 ? window.frames / window.seconds : 0;
  const trianglesPerSecond = window.seconds > 0 ? window.totalTriangles / window.seconds : 0;
  const meanTrianglesPerFrame = window.frames > 0 ? window.totalTriangles / window.frames : 0;
  const targetFps =
    current.fpsCap !== undefined ? Math.min(effective.targetFps, current.fpsCap) : effective.targetFps;
  // Normalize per-frame triangle cost against `min(fps, targetFps)` so high-refresh displays
  // (e.g. 120 Hz ProMotion) that smoothly exceed 60 FPS never trip a 60-Hz TPS false overload.
  const budgetFps = Math.min(fps, targetFps);
  const tpsLoad =
    effective.maxTrianglesPerSecond > 0
      ? (meanTrianglesPerFrame * budgetFps) / effective.maxTrianglesPerSecond
      : 0;
  const geometryLoad = Math.max(
    window.peakVisibleTriangles / effective.maxVisibleTriangles,
    window.peakVisibleDrawCalls / effective.maxDrawCalls,
  );
  const load = Math.max(tpsLoad, geometryLoad);
  const metrics: GovernorMetrics = {
    fps,
    trianglesPerSecond,
    meanTrianglesPerFrame,
    peakVisibleTriangles: window.peakVisibleTriangles,
    peakVisibleDrawCalls: window.peakVisibleDrawCalls,
    peakShadowCastingPointLights: window.peakShadowCastingPointLights,
    load,
    windowSeconds: window.seconds,
    unmetBudget: current.metrics.unmetBudget,
  };
  current = { ...current, samples, metrics };

  // No decision until a full window exists, and only every 0.25 s after that.
  if (window.seconds < P.windowSeconds - EPSILON) return current;
  if (now - current.lastEvaluation < P.evaluationIntervalSeconds - EPSILON) return current;
  current = { ...current, lastEvaluation: now };

  const lowFps = fps < P.overloadFpsFraction * targetFps;
  const overloaded = lowFps || load > 1;
  const headroom = fps >= P.headroomFpsFraction * targetFps && load < P.headroomLoad;

  current = overloaded
    ? { ...current, overloadSince: current.overloadSince ?? now }
    : withoutKeys(current, "overloadSince");
  current = headroom
    ? { ...current, headroomSince: current.headroomSince ?? now }
    : withoutKeys(current, "headroomSince");

  const overloadPersisted =
    current.overloadSince !== undefined && now - current.overloadSince >= P.overloadPersistenceSeconds - EPSILON;
  const headroomPersisted =
    current.headroomSince !== undefined && now - current.headroomSince >= P.headroomPersistenceSeconds - EPSILON;
  const setUnmet = (value: GovernorState, unmetBudget: boolean): GovernorState =>
    value.metrics.unmetBudget === unmetBudget ? value : { ...value, metrics: { ...value.metrics, unmetBudget } };

  if (manualPinned) {
    return setUnmet(current, overloadPersisted);
  }

  // ---- Auto / Desktop High: overload ------------------------------------------------
  if (overloadPersisted) {
    const canAdjust = now - current.lastFineChange >= P.fineAdjustIntervalSeconds - EPSILON;
    if (
      mode === "high" &&
      lowFps &&
      tpsLoad <= 1 &&
      geometryLoad <= 1 &&
      current.quality === "high" &&
      current.dpr > 1 + EPSILON
    ) {
      if (!canAdjust) return current;
      const dpr = roundDpr(Math.max(1, current.dpr - P.dprStep));
      return setUnmet(
        fineChange(current, now, "dpr_down", `high dpr ${current.dpr} → ${dpr} at ${fps.toFixed(1)} fps`, { dpr }),
        false,
      );
    }

    const lower = lowerTier(current.tier);
    if (lower) {
      if (now - current.lastChange < P.changeLockoutSeconds - EPSILON) return current;
      const failedTier =
        current.upgradedIntoTier === current.tier || (mode === "high" && current.tier === "ultra")
          ? current.tier
          : undefined;
      const dropped = changeTier(
        current,
        lower,
        budget,
        now,
        "downgrade",
        `${current.quality} → ${lower}: fps ${fps.toFixed(1)}, load ${load.toFixed(2)}`,
        {
          quality: lower,
          presetMode: mode === "high" ? "high" : null,
        },
      );
      return failedTier
        ? {
            ...dropped,
            failedTierUntil: { ...dropped.failedTierUntil, [failedTier]: now + P.failedTierBanSeconds },
          }
        : dropped;
    }

    // Lowest tier: geometry/light caps stay; adjust FPS cap (throughput) or DPR (fill rate).
    const idealCap = meanTrianglesPerFrame > 0
      ? Math.floor(effective.maxTrianglesPerSecond / meanTrianglesPerFrame)
      : effective.targetFps;
    const capFloorBinding = tpsLoad > 1 && idealCap < P.minFpsCap;
    if (tpsLoad > 1) {
      // DPR cannot reduce geometry throughput; lower the rendered FPS instead. Because
      // TPS = mean × fps exceeds the budget, this cap is always below the measured fps.
      const cap = Math.max(P.minFpsCap, idealCap);
      const unmet = capFloorBinding || geometryLoad > 1;
      if (canAdjust && cap < fps && (current.fpsCap === undefined || cap < current.fpsCap)) {
        return setUnmet(
          fineChange(current, now, "fps_cap", `cap ${cap} fps for ${Math.round(meanTrianglesPerFrame)} tris/frame`, {
            fpsCap: cap,
          }),
          unmet,
        );
      }
      return setUnmet(current, unmet);
    }
    if (lowFps) {
      if (current.dpr > P.minDpr + EPSILON) {
        if (!canAdjust) return current;
        const dpr = roundDpr(Math.max(P.minDpr, current.dpr - P.dprStep));
        return setUnmet(
          fineChange(current, now, "dpr_down", `dpr ${current.dpr} → ${dpr} at ${fps.toFixed(1)} fps`, { dpr }),
          geometryLoad > 1,
        );
      }
      return setUnmet(current, true);
    }
    // Only the visible-geometry or draw-call budget is exceeded: nothing the governor
    // may change fixes that, so report it.
    return setUnmet(current, true);
  }
  if (!overloaded) {
    current = setUnmet(current, false);
  }

  // ---- Auto / Desktop High: sustained headroom --------------------------------------
  if (!headroomPersisted) return current;
  const sinceAnyChange = now - Math.max(current.lastChange, current.lastFineChange);
  if (sinceAnyChange < P.upgradeCooldownSeconds - EPSILON) return current;

  if (current.fpsCap !== undefined) {
    const idealCap = meanTrianglesPerFrame > 0
      ? Math.floor(effective.maxTrianglesPerSecond / meanTrianglesPerFrame)
      : effective.targetFps;
    if (idealCap >= effective.targetFps) {
      return fineChange(current, now, "fps_cap_clear", "throughput back within budget", { fpsCap: null });
    }
    if (idealCap > current.fpsCap) {
      return fineChange(current, now, "fps_cap", `cap raised to ${idealCap} fps`, { fpsCap: idealCap });
    }
    return current;
  }
  if (current.dpr < maxDpr - EPSILON) {
    const dpr = roundDpr(Math.min(maxDpr, current.dpr + P.dprStep));
    return fineChange(current, now, "dpr_up", `dpr ${current.dpr} → ${dpr}`, { dpr });
  }

  const higher = higherTier(current.tier);
  if (!higher) return current;
  const bannedUntil = current.failedTierUntil[higher];
  if (bannedUntil !== undefined && now < bannedUntil) return current;
  if (predictedNextTierTps === undefined || !Number.isFinite(predictedNextTierTps) || predictedNextTierTps < 0) {
    return current;
  }
  const nextBudget = effectiveTierBudget(budget, higher, current.refreshRateHz);
  const nextLimitsValid =
    nextBudget.maxVisibleTriangles > 0 &&
    nextBudget.maxDrawCalls > 0 &&
    nextBudget.maxTrianglesPerSecond > 0 &&
    nextBudget.maxPointLights >= 0 &&
    nextBudget.maxShadowLights >= 0 &&
    window.peakVisibleTriangles <= nextBudget.maxVisibleTriangles &&
    window.peakVisibleDrawCalls <= nextBudget.maxDrawCalls;
  if (!nextLimitsValid) return current;
  if (predictedNextTierTps >= P.upgradePredictionFraction * nextBudget.maxTrianglesPerSecond) return current;

  const nextQuality: GraphicsQualityId = mode === "high" && higher === "ultra" ? "high" : higher;
  return changeTier(
    current,
    higher,
    budget,
    now,
    "upgrade",
    `${current.quality} → ${nextQuality}: predicted ${Math.round(predictedNextTierTps)} tris/s`,
    {
      quality: nextQuality,
      presetMode: mode === "high" ? "high" : null,
    },
  );
}

export function deriveGovernorSettings(state: GovernorState, budget: ZoneGraphicsBudget): GovernorSettings {
  const effective = effectiveTierBudget(budget, state.tier, state.refreshRateHz);
  const settings: GovernorSettings = {
    tier: state.tier,
    quality: state.quality,
    dpr: Math.min(state.dpr, ceilingDpr(state, effective)),
    ...(state.quality === "high" ? { maxRenderPixels: HIGH_MAX_RENDER_PIXELS } : {}),
    maxPointLights: effective.maxPointLights,
    maxShadowLights: effective.maxShadowLights,
    shadowMapSizePx: effective.shadowMapSizePx,
    fogMode: effective.fogMode,
    postProcessingMode: effective.postProcessingMode,
    targetFps: effective.targetFps,
  };
  return state.fpsCap !== undefined ? { ...settings, fpsCap: state.fpsCap } : settings;
}

/**
 * Conservative next-tier throughput estimate from a scene's declared per-tier GPU usage
 * (structurally compatible with `ZoneGpuDescriptor[tier]`): every declared triangle is
 * assumed visible, plus one worst-case shadow pass per caster, at `targetFps`.
 */
export function predictTierTrianglesPerSecond(
  usage: {
    readonly nonInstancedTriangles: number;
    readonly instancedMeshes: readonly { readonly instanceCount: number; readonly trianglesPerInstance: number }[];
    readonly shadowCasterCount: number;
    readonly shadowPassTrianglesPerLight: number;
  },
  targetFps: number,
): number {
  let triangles = usage.nonInstancedTriangles;
  for (const mesh of usage.instancedMeshes) {
    triangles += mesh.instanceCount * mesh.trianglesPerInstance;
  }
  triangles += usage.shadowCasterCount * usage.shadowPassTrianglesPerLight;
  return triangles * targetFps;
}
