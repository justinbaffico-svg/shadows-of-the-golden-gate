/**
 * Pure post-processing policy (no three.js / WebGL): what each graphics tier renders, the
 * per-location colour grade, and the AO pressure hysteresis that lets the effects stack shed
 * its most expensive pass before the PerformanceGovernor has to drop tier or resolution.
 */
import type { GraphicsQualityId, GraphicsTierId, TierPerformanceBudget } from "../../../contracts/graphics.js";
import type { TimeOfDay } from "../../../contracts/zones.js";
import type { GraphicsPreset } from "../governor.js";

export type PostProcessingMode = TierPerformanceBudget["postProcessingMode"];
export type SsaoQualityMode = "off" | "legacy" | "grounded";

/** Renderer-level settings applied on every tier (Mobile renders straight to the canvas). */
export const RENDERER_LOOK = {
  /** "aces" chosen over AgX: keeps gaslight warm and saturated instead of AgX's desaturation. */
  toneMapping: "aces",
  exposure: 1.0,
} as const;

export interface PostFxSettings {
  /** False → render directly with renderer tone mapping (no composer at all). */
  readonly enabled: boolean;
  readonly bloom: boolean;
  readonly bloomIntensity: number;
  readonly bloomThreshold: number;
  readonly vignette: boolean;
  readonly colorGrade: boolean;
  readonly ambientOcclusion: boolean;
  readonly ssaoQuality: SsaoQualityMode;
  readonly filmGrain: boolean;
  /** MSAA samples requested for the composer's scene buffer (0 = none). */
  readonly msaaSamples: number;
  readonly smaa: boolean;
  /**
   * Tier B close-up depth of field (docs/12 section 3.1) is built into the stack. It stays
   * disabled except while a world-view puzzle is `open`; see `closeUpDepthOfField`.
   */
  readonly depthOfField: boolean;
}

export const POST_FX_OFF: PostFxSettings = {
  enabled: false,
  bloom: false,
  bloomIntensity: 0,
  bloomThreshold: 1,
  vignette: false,
  colorGrade: false,
  ambientOcclusion: false,
  ssaoQuality: "off",
  filmGrain: false,
  msaaSamples: 0,
  smaa: false,
  depthOfField: false,
};

/** Tier gating table (docs/06 §3 `postProcessingMode` names in the comments). */
export const POST_FX_BY_TIER: Readonly<Record<GraphicsTierId, PostFxSettings>> = {
  // tonemap_only
  mobile: POST_FX_OFF,
  // merged_bloom_vignette
  laptop: {
    enabled: true,
    bloom: true,
    bloomIntensity: 0.55,
    bloomThreshold: 0.62,
    vignette: true,
    colorGrade: true,
    ambientOcclusion: false,
    ssaoQuality: "off",
    filmGrain: false,
    msaaSamples: 4,
    smaa: false,
    depthOfField: true,
  },
  // bloom_grain_ssr (grounded SSAO + merged 1907/night film grain; wet sheen lives in PBR materials)
  ultra: {
    enabled: true,
    bloom: true,
    bloomIntensity: 0.7,
    bloomThreshold: 0.6,
    vignette: true,
    colorGrade: true,
    ambientOcclusion: true,
    ssaoQuality: "grounded",
    filmGrain: true,
    msaaSamples: 4,
    smaa: false,
    depthOfField: true,
  },
};

export interface QualityUpgradeEffects {
  readonly groundedAo: boolean;
  readonly filmGrain: boolean;
  readonly wetSheen: boolean;
}

/**
 * Desktop High/Ultra visual upgrades (grounded SSAO, merged film grain, waterfront wetness).
 * Web `"auto"` keeps today's look (`false`) so browser defaults stay visually identical.
 */
export function resolveQualityEffects(
  quality: GraphicsQualityId,
  options: { readonly preset?: GraphicsPreset; readonly aoSuppressed?: boolean } = {},
): QualityUpgradeEffects {
  const highOrUltra = (quality === "high" || quality === "ultra") && options.preset !== "auto";
  return {
    groundedAo: highOrUltra && !options.aoSuppressed,
    filmGrain: highOrUltra,
    wetSheen: highOrUltra,
  };
}

export const LEGACY_SSAO_CONFIG = {
  resolutionScale: 0.5,
  samples: 9,
  rings: 7,
  worldDistanceThreshold: 24,
  worldDistanceFalloff: 6,
  worldProximityThreshold: 0.35,
  worldProximityFalloff: 0.15,
  luminanceInfluence: 0.6,
  minRadiusScale: 0.33,
  radius: 0.06,
  intensity: 1.6,
  bias: 0.03,
  fade: 0.02,
} as const;

export const GROUNDED_SSAO_CONFIG = {
  resolutionScale: 0.5,
  samples: 16,
  // Prime spiral turn count coprime with 16 (avoids 4-spoke banding produced when samples % rings === 0).
  rings: 7,
  worldDistanceThreshold: 32,
  worldDistanceFalloff: 8,
  // Tight 20 cm + 8 cm world proximity cutoff grounds furniture/baseboard/casemate corners
  // while rejecting detached silhouettes and HUD-adjacent depth steps (> 28 cm gap).
  worldProximityThreshold: 0.2,
  worldProximityFalloff: 0.08,
  luminanceInfluence: 0.55,
  minRadiusScale: 0.3,
  // Screen-height fraction (~0.18–0.35 m in room views): wider contact grounding without HUD-edge darkening.
  radius: 0.12,
  intensity: 1.85,
  bias: 0.025,
  fade: 0.015,
} as const;

const MODE_RANK: Readonly<Record<PostProcessingMode, number>> = {
  tonemap_only: 0,
  merged_bloom_vignette: 1,
  bloom_grain_ssr: 2,
};

const TIER_FOR_RANK: readonly GraphicsTierId[] = ["mobile", "laptop", "ultra"];

export interface ResolvePostFxOptions {
  /** The zone budget's `postProcessingMode` for this tier; can only lower the tier's stack. */
  readonly mode?: PostProcessingMode;
  /** Active player quality preset (defaults to `tier`). */
  readonly quality?: GraphicsQualityId;
  /** Governor preset mode; `"auto"` preserves web's existing look even after tier promotion. */
  readonly preset?: GraphicsPreset;
  /** Set while the pressure monitor has shed AO. */
  readonly aoSuppressed?: boolean;
  /** `renderer.capabilities.maxSamples` (0 when MSAA is unavailable). */
  readonly maxSamples?: number;
}

/** Effective post settings for a tier, zone mode, pressure state and device MSAA support. */
export function resolvePostFx(tier: GraphicsTierId, options: ResolvePostFxOptions = {}): PostFxSettings {
  const tierRank = TIER_FOR_RANK.indexOf(tier);
  const rank = options.mode === undefined ? tierRank : Math.min(tierRank, MODE_RANK[options.mode]);
  const effectiveTier = TIER_FOR_RANK[rank]!;
  const base = POST_FX_BY_TIER[effectiveTier];
  if (!base.enabled) return base;
  const maxSamples = options.maxSamples ?? base.msaaSamples;
  const msaaSamples = Math.min(base.msaaSamples, Math.max(0, maxSamples));
  const ambientOcclusion = base.ambientOcclusion && !options.aoSuppressed;
  const quality = options.quality ?? effectiveTier;
  const highOrUltra = (quality === "high" || quality === "ultra") && options.preset !== "auto";
  return {
    ...base,
    ambientOcclusion,
    ssaoQuality: !ambientOcclusion ? "off" : highOrUltra ? "grounded" : "legacy",
    filmGrain: base.colorGrade && highOrUltra,
    msaaSamples,
    // SMAA stands in whenever hardware MSAA is lost.
    smaa: base.smaa || msaaSamples < 2,
  };
}

// ---------------------------------------------------------------------------------------
// Colour grade per location / era
// ---------------------------------------------------------------------------------------

export interface ColorGrade {
  /** Multiplier on shadows (lift-ish), midtones and highlights, linear RGB. */
  readonly shadowTint: readonly [number, number, number];
  readonly highlightTint: readonly [number, number, number];
  readonly saturation: number;
  readonly contrast: number;
}

export const NEUTRAL_GRADE: ColorGrade = {
  shadowTint: [1, 1, 1],
  highlightTint: [1, 1, 1],
  saturation: 1,
  contrast: 1,
};

export const COLOR_GRADES = {
  neutral: NEUTRAL_GRADE,
  /** 1880s gaslight: warm highlights, faintly plum shadows. */
  victorianGaslight: { shadowTint: [0.99, 0.98, 1.01], highlightTint: [1.03, 1.0, 0.95], saturation: 0.94, contrast: 1.03 },
  /** Foggy bay: cool, slightly desaturated, soft contrast, warm tungsten highlights. */
  foggyWaterfront: { shadowTint: [0.97, 0.99, 1.03], highlightTint: [1.02, 1.0, 0.97], saturation: 0.92, contrast: 1.03 },
  /** 1907 throwback: sepia-leaning. */
  throwback1907: { shadowTint: [1.02, 0.98, 0.92], highlightTint: [1.06, 1.0, 0.88], saturation: 0.8, contrast: 1.05 },
  /** Present-day tech: clean, cool. */
  modernTech: { shadowTint: [0.96, 1.0, 1.04], highlightTint: [1.0, 1.0, 1.02], saturation: 1.02, contrast: 1.05 },
} as const satisfies Record<string, ColorGrade>;

export type ColorGradeName = keyof typeof COLOR_GRADES;

/** Location/era grade by zone id prefix. */
export function colorGradeForZone(zoneId: string): ColorGradeName {
  if (zoneId.startsWith("zone_1")) return "victorianGaslight";
  if (zoneId.startsWith("zone_3")) return "foggyWaterfront";
  if (zoneId.startsWith("zone_5b")) return "throwback1907";
  if (zoneId.startsWith("zone_7") || zoneId.startsWith("zone_6c")) return "modernTech";
  return "neutral";
}

// ---------------------------------------------------------------------------------------
// AO pressure hysteresis (drop AO first, restore only after sustained headroom)
// ---------------------------------------------------------------------------------------

export const AO_PRESSURE_POLICY = {
  /** Shed AO when measured FPS stays below this fraction of target for `dropAfterSeconds`. */
  dropFpsFraction: 0.92,
  dropAfterSeconds: 0.5,
  /** Restore AO after FPS stays at/above this fraction for `restoreAfterSeconds`. */
  restoreFpsFraction: 0.98,
  restoreAfterSeconds: 8,
} as const;

export interface AoPressureState {
  readonly suppressed: boolean;
  readonly lowSince?: number;
  readonly highSince?: number;
  /** How many times AO has been shed; each strike doubles the restore delay (anti-flapping). */
  readonly strikes: number;
}

export const AO_PRESSURE_INITIAL: AoPressureState = { suppressed: false, strikes: 0 };

/** Restore delay after `strikes` drops: 8 s, 16 s, 32 s, capped at 60 s. */
export function aoRestoreDelaySeconds(strikes: number): number {
  return Math.min(60, AO_PRESSURE_POLICY.restoreAfterSeconds * 2 ** Math.max(0, strikes - 1));
}

/**
 * Pure hysteresis step. `fps` is the governor's rolling FPS (0 while the window is filling,
 * which is ignored); `underPressure` is any extra overload signal (e.g. governor load > 1).
 */
export function updateAoPressure(
  state: AoPressureState,
  sample: { readonly now: number; readonly fps: number; readonly targetFps: number; readonly underPressure?: boolean },
): AoPressureState {
  const { now, fps, targetFps } = sample;
  if (!(fps > 0) || !(targetFps > 0)) return state;
  const low = sample.underPressure === true || fps < AO_PRESSURE_POLICY.dropFpsFraction * targetFps;
  const high = !sample.underPressure && fps >= AO_PRESSURE_POLICY.restoreFpsFraction * targetFps;
  const { strikes } = state;

  if (!state.suppressed) {
    if (!low) return state.lowSince === undefined ? state : { suppressed: false, strikes };
    const lowSince = state.lowSince ?? now;
    if (now - lowSince >= AO_PRESSURE_POLICY.dropAfterSeconds) return { suppressed: true, strikes: strikes + 1 };
    return { suppressed: false, lowSince, strikes };
  }
  if (!high) return state.highSince === undefined ? state : { suppressed: true, strikes };
  const highSince = state.highSince ?? now;
  if (now - highSince >= aoRestoreDelaySeconds(strikes)) return { suppressed: false, strikes };
  return { suppressed: true, highSince, strikes };
}

// ---------------------------------------------------------------------------------------
// Tier B close-up depth of field
// ---------------------------------------------------------------------------------------

/**
 * Depth of field behind an in-world puzzle mechanism (docs/12 section 3.1 "Background focus"):
 * on only while a world view is live in the `open` phase, only on Laptop and Ultra (Mobile has
 * no composer), and never while the pressure monitor has shed it.
 */
export function closeUpDepthOfField(input: {
  readonly tier: GraphicsTierId;
  readonly phase: string;
  readonly worldStageLive: boolean;
  readonly suppressed: boolean;
}): boolean {
  return input.worldStageLive && input.phase === "open" && input.tier !== "mobile" && !input.suppressed;
}

/** Focus band around the device (metres either side of the focus distance). */
export const CLOSE_UP_DOF = { focusRange: 0.9, bokehScale: 2.2, resolutionScale: 0.5 } as const;

/**
 * Pressure policy for depth of field: the same hysteresis as AO (`updateAoPressure`), which
 * sheds within `dropAfterSeconds` (0.5 s). The governor needs a full window
 * (`GOVERNOR_POLICY.windowSeconds`, 2 s) plus `overloadPersistenceSeconds` (1 s) of overload
 * before it may drop tier or resolution, so depth of field always goes first.
 */
export const DOF_PRESSURE_INITIAL: AoPressureState = AO_PRESSURE_INITIAL;
export const updateDofPressure = updateAoPressure;

// ---------------------------------------------------------------------------------------
// Merged 1907 / night film grain & archival plate vignette (High/Ultra only)
// ---------------------------------------------------------------------------------------

export const FILM_GRAIN_STRENGTH = {
  throwback1907: 0.036,
  night: 0.012,
  day: 0,
} as const;

export const ARCHIVAL_1907_VIGNETTE = 0.12;
export const FILM_GRAIN_FPS = 24;

export function filmGrainStrength(input: {
  readonly quality: GraphicsQualityId;
  readonly preset?: GraphicsPreset;
  readonly grade: ColorGradeName;
  readonly timeOfDay: TimeOfDay;
}): number {
  const effects = resolveQualityEffects(
    input.quality,
    input.preset !== undefined ? { preset: input.preset } : {},
  );
  if (!effects.filmGrain) return 0;
  if (input.grade === "throwback1907" || input.timeOfDay === "storm_1907") {
    return FILM_GRAIN_STRENGTH.throwback1907;
  }
  if (input.timeOfDay === "night") return FILM_GRAIN_STRENGTH.night;
  return FILM_GRAIN_STRENGTH.day;
}

export function archivalVignetteStrength(input: {
  readonly quality: GraphicsQualityId;
  readonly preset?: GraphicsPreset;
  readonly grade: ColorGradeName;
}): number {
  const effects = resolveQualityEffects(
    input.quality,
    input.preset !== undefined ? { preset: input.preset } : {},
  );
  return effects.filmGrain && input.grade === "throwback1907" ? ARCHIVAL_1907_VIGNETTE : 0;
}

/** Quantized temporal seed at 24 fps, or strictly constant `0` when `reduceMotion` is enabled. */
export function filmGrainSeed(elapsedSeconds: number, reduceMotion: boolean): number {
  if (reduceMotion) return 0;
  return (Math.floor(Math.max(0, elapsedSeconds) * FILM_GRAIN_FPS) % 1024) + 1;
}
