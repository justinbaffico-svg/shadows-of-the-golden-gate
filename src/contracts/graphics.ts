import { z } from "zod";
import { ZONE_IDS, ZoneIdSchema, type ZoneId } from "./zones.js";

/**
 * Canonical 3D Graphics, Lighting & Triangle-Per-Second Budget Contracts
 * (`docs/06-sound-voice-and-graphics-budgets.md`).
 *
 * Non-Negotiable Guardrails (`AGENTS.md` Section 3.2):
 * 1. NEVER set `castShadow = true` on a `THREE.PointLight` (6x cubemap shadow multiplier).
 * 2. PointLights must be strictly distance-clamped (`distance <= 6m`, `decay = 2`)
 *    and capped per tier (`<= 2` Mobile, `<= 4` Laptop, `<= 6` Ultra).
 * 3. Enforce per-frame visible triangle caps (`<= 75k` / `<= 180k` / `<= 400k`),
 *    total triangles/sec incl. shadow passes (`<= 5M` / `<= 18M` / `<= 45M`),
 *    and draw-call caps (`<= 75` / `<= 140` / `<= 240`).
 */

export const GRAPHICS_TIER_IDS = ["mobile", "laptop", "ultra"] as const;
export type GraphicsTierId = (typeof GRAPHICS_TIER_IDS)[number];
export const GraphicsTierIdSchema = z.enum(GRAPHICS_TIER_IDS);

/**
 * Player-facing graphics quality presets. `"high"` is a desktop-tuned preset backed by the
 * `"ultra"` rendering tier (`tierForQuality`) with a `2560x1440` internal pixel ceiling and
 * `18 m` door-peek reach so mid-range desktop GPUs hold 60 FPS comfortably.
 */
export const GRAPHICS_QUALITY_IDS = ["mobile", "laptop", "high", "ultra"] as const;
export type GraphicsQualityId = (typeof GRAPHICS_QUALITY_IDS)[number];
export const HIGH_MAX_RENDER_PIXELS = 2560 * 1440;

export const DOOR_PEEK_METERS_BY_QUALITY: Readonly<Record<GraphicsQualityId, number>> = {
  mobile: 10,
  laptop: 10,
  high: 18,
  ultra: 24,
};

export function tierForQuality(quality: GraphicsQualityId): GraphicsTierId {
  return quality === "high" ? "ultra" : quality;
}

export interface GraphicsTierHardCap {
  readonly tier: GraphicsTierId;
  readonly targetFpsRange: readonly [number, number];
  readonly maxDpr: number;
  readonly maxVisibleTriangles: number;
  readonly maxTrianglesPerSecond: number;
  readonly maxDrawCalls: number;
  readonly maxActivePointLights: number;
  readonly maxShadowSpotOrDirLights: number;
  readonly maxShadowMapSizePx: number;
  readonly maxTextureAtlasPx: number;
}

export interface GraphicsQualityHardCap extends GraphicsTierHardCap {
  readonly quality: GraphicsQualityId;
  readonly maxRenderPixels?: number;
  readonly doorPeekMeters: number;
}

export const GRAPHICS_TIER_HARD_CAPS: Readonly<Record<GraphicsTierId, GraphicsTierHardCap>> = {
  mobile: {
    tier: "mobile",
    targetFpsRange: [30, 60],
    maxDpr: 1.5,
    maxVisibleTriangles: 75_000,
    maxTrianglesPerSecond: 5_000_000,
    maxDrawCalls: 75,
    maxActivePointLights: 2,
    maxShadowSpotOrDirLights: 0,
    maxShadowMapSizePx: 0,
    maxTextureAtlasPx: 1024,
  },
  laptop: {
    tier: "laptop",
    targetFpsRange: [60, 60],
    maxDpr: 1.75,
    maxVisibleTriangles: 180_000,
    maxTrianglesPerSecond: 18_000_000,
    maxDrawCalls: 140,
    maxActivePointLights: 4,
    maxShadowSpotOrDirLights: 1,
    maxShadowMapSizePx: 1024,
    maxTextureAtlasPx: 2048,
  },
  ultra: {
    tier: "ultra",
    targetFpsRange: [60, 120],
    maxDpr: 2.0,
    maxVisibleTriangles: 400_000,
    maxTrianglesPerSecond: 45_000_000,
    maxDrawCalls: 240,
    maxActivePointLights: 6,
    maxShadowSpotOrDirLights: 2,
    maxShadowMapSizePx: 2048,
    maxTextureAtlasPx: 4096,
  },
};

export const GRAPHICS_QUALITY_HARD_CAPS: Readonly<Record<GraphicsQualityId, GraphicsQualityHardCap>> = {
  mobile: {
    ...GRAPHICS_TIER_HARD_CAPS.mobile,
    quality: "mobile",
    doorPeekMeters: DOOR_PEEK_METERS_BY_QUALITY.mobile,
  },
  laptop: {
    ...GRAPHICS_TIER_HARD_CAPS.laptop,
    quality: "laptop",
    doorPeekMeters: DOOR_PEEK_METERS_BY_QUALITY.laptop,
  },
  high: {
    ...GRAPHICS_TIER_HARD_CAPS.ultra,
    quality: "high",
    maxRenderPixels: HIGH_MAX_RENDER_PIXELS,
    doorPeekMeters: DOOR_PEEK_METERS_BY_QUALITY.high,
  },
  ultra: {
    ...GRAPHICS_TIER_HARD_CAPS.ultra,
    quality: "ultra",
    doorPeekMeters: DOOR_PEEK_METERS_BY_QUALITY.ultra,
  },
};

export const PointLightPoolEntrySchema = z.object({
  lightId: z.string().min(1),
  type: z.literal("PointLight"),
  castShadow: z.literal(false, {
    error: "PointLight.castShadow MUST ALWAYS be false (6x cubemap shadow multiplier forbidden).",
  }),
  maxDistanceMeters: z.number().gt(0).lte(6.0, {
    error: "PointLight distance must be clamped to <= 6.0 meters per docs/06.",
  }),
  decay: z.literal(2, {
    error: "PointLight decay must equal 2 (physically-based inverse-square) per docs/06.",
  }),
  usesEmissiveHaloSprite: z.boolean(),
});

export type PointLightPoolEntry = z.infer<typeof PointLightPoolEntrySchema>;

export const ShadowCasterLightEntrySchema = z.object({
  lightId: z.string().min(1),
  type: z.enum(["SpotLight", "DirectionalLight"]),
  castShadow: z.literal(true),
  enabledOnTiers: z.array(z.enum(["laptop", "ultra"])).min(1),
  shadowFilter: z.enum(["PCF", "PCFSoft"]),
  estimatedShadowFrustumTriangles: z.number().int().min(0).max(200_000),
});

export type ShadowCasterLightEntry = z.infer<typeof ShadowCasterLightEntrySchema>;

export const TierPerformanceBudgetSchema = z.object({
  tier: GraphicsTierIdSchema,
  targetFps: z.number().int().min(30).max(120),
  maxDpr: z.number().gt(0).lte(2.0),
  maxVisibleTriangles: z.number().int().min(1_000).max(400_000),
  maxShadowPassTrianglesPerLight: z.number().int().min(0).max(200_000),
  maxTrianglesPerSecond: z.number().int().min(100_000).max(45_000_000),
  maxDrawCalls: z.number().int().min(5).max(240),
  maxActivePointLights: z.number().int().min(0).max(6),
  activeShadowSpotOrDirLights: z.number().int().min(0).max(2),
  shadowMapResolutionPx: z.union([z.literal(0), z.literal(512), z.literal(1024), z.literal(2048)]),
  fogMode: z.enum([
    "fog_exp2_2d_planes",
    "fog_exp2_simplex_drift",
    "multi_layer_depth_godrays",
  ]),
  postProcessingMode: z.enum([
    "tonemap_only",
    "merged_bloom_vignette",
    "bloom_grain_ssr",
  ]),
  textureCompressionFormat: z.enum(["basis_ktx2_1k", "ktx2_webp_2k", "ktx2_hero_4k"]),
  maxTextureAtlasPx: z.union([z.literal(1024), z.literal(2048), z.literal(4096)]),
});

export type TierPerformanceBudget = z.infer<typeof TierPerformanceBudgetSchema>;

export const CloseUpInspectionBudgetSchema = z.object({
  maxCloseUpTriangles: z.number().int().min(1_000).max(40_000),
  freezeBackgroundShadowUpdates: z.literal(true),
  maxCloseUpSpotLights: z.number().int().min(0).max(1),
});

export type CloseUpInspectionBudget = z.infer<typeof CloseUpInspectionBudgetSchema>;

/**
 * Computes worst-case total triangles rendered per second, including dynamic shadow passes.
 */
export function computeTotalTrianglesPerSecond(budget: TierPerformanceBudget): number {
  const trianglesPerFrame =
    budget.maxVisibleTriangles +
    budget.activeShadowSpotOrDirLights * budget.maxShadowPassTrianglesPerLight;
  return budget.targetFps * trianglesPerFrame;
}

export const ZoneGraphicsBudgetSchema = z
  .object({
    zoneId: ZoneIdSchema,
    usesBakedLightmaps: z.literal(true),
    usesInstancedArchitectureMeshes: z.literal(true),
    instancedPropExamples: z.array(z.string().min(1)).min(1),
    pointLightPool: z.array(PointLightPoolEntrySchema).max(12),
    shadowCasterLights: z.array(ShadowCasterLightEntrySchema).max(2),
    closeUpInspectionRig: CloseUpInspectionBudgetSchema,
    tiers: z.object({
      mobile: TierPerformanceBudgetSchema,
      laptop: TierPerformanceBudgetSchema,
      ultra: TierPerformanceBudgetSchema,
    }),
  })
  .superRefine((zoneBudget, ctx) => {
    for (const tierId of GRAPHICS_TIER_IDS) {
      const cap = GRAPHICS_TIER_HARD_CAPS[tierId];
      const b = zoneBudget.tiers[tierId];

      if (b.tier !== tierId) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "tier"],
          message: `Tier key "${tierId}" must match budget.tier "${b.tier}".`,
        });
      }
      if (b.targetFps < cap.targetFpsRange[0] || b.targetFps > cap.targetFpsRange[1]) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "targetFps"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} targetFps (${b.targetFps}) outside [${cap.targetFpsRange[0]}, ${cap.targetFpsRange[1]}].`,
        });
      }
      if (b.maxDpr > cap.maxDpr) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxDpr"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} maxDpr (${b.maxDpr}) exceeds cap (${cap.maxDpr}).`,
        });
      }
      if (b.maxVisibleTriangles > cap.maxVisibleTriangles) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxVisibleTriangles"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} maxVisibleTriangles (${b.maxVisibleTriangles}) exceeds cap (${cap.maxVisibleTriangles}).`,
        });
      }
      if (b.maxDrawCalls > cap.maxDrawCalls) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxDrawCalls"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} maxDrawCalls (${b.maxDrawCalls}) exceeds cap (${cap.maxDrawCalls}).`,
        });
      }
      if (b.maxActivePointLights > cap.maxActivePointLights) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxActivePointLights"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} maxActivePointLights (${b.maxActivePointLights}) exceeds cap (${cap.maxActivePointLights}).`,
        });
      }
      if (b.activeShadowSpotOrDirLights > cap.maxShadowSpotOrDirLights) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "activeShadowSpotOrDirLights"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} activeShadowSpotOrDirLights (${b.activeShadowSpotOrDirLights}) exceeds cap (${cap.maxShadowSpotOrDirLights}).`,
        });
      }
      if (b.shadowMapResolutionPx > cap.maxShadowMapSizePx) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "shadowMapResolutionPx"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} shadowMapResolutionPx (${b.shadowMapResolutionPx}) exceeds cap (${cap.maxShadowMapSizePx}).`,
        });
      }
      if (b.activeShadowSpotOrDirLights === 0 && b.shadowMapResolutionPx !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "shadowMapResolutionPx"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} has 0 shadow lights so shadowMapResolutionPx must be 0.`,
        });
      }
      if (b.maxTextureAtlasPx > cap.maxTextureAtlasPx) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxTextureAtlasPx"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} maxTextureAtlasPx (${b.maxTextureAtlasPx}) exceeds cap (${cap.maxTextureAtlasPx}).`,
        });
      }
      if (b.maxTrianglesPerSecond > cap.maxTrianglesPerSecond) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxTrianglesPerSecond"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} maxTrianglesPerSecond (${b.maxTrianglesPerSecond}) exceeds cap (${cap.maxTrianglesPerSecond}).`,
        });
      }

      const computedTrisPerSec = computeTotalTrianglesPerSecond(b);
      if (computedTrisPerSec > b.maxTrianglesPerSecond) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxTrianglesPerSecond"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} computed triangles/sec (${computedTrisPerSec.toLocaleString()}) exceeds declared maxTrianglesPerSecond (${b.maxTrianglesPerSecond.toLocaleString()}).`,
        });
      }
      if (computedTrisPerSec > cap.maxTrianglesPerSecond) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", tierId, "maxTrianglesPerSecond"],
          message: `Zone "${zoneBudget.zoneId}" ${tierId} computed triangles/sec (${computedTrisPerSec.toLocaleString()}) exceeds hard tier cap (${cap.maxTrianglesPerSecond.toLocaleString()}).`,
        });
      }
    }

    // Ensure progressive monotonic scaling across tiers (mobile <= laptop <= ultra).
    if (zoneBudget.tiers.mobile.maxVisibleTriangles > zoneBudget.tiers.laptop.maxVisibleTriangles) {
      ctx.addIssue({
        code: "custom",
        path: ["tiers", "mobile", "maxVisibleTriangles"],
        message: `Mobile visible triangles should not exceed Laptop visible triangles.`,
      });
    }
    if (zoneBudget.tiers.laptop.maxVisibleTriangles > zoneBudget.tiers.ultra.maxVisibleTriangles) {
      ctx.addIssue({
        code: "custom",
        path: ["tiers", "laptop", "maxVisibleTriangles"],
        message: `Laptop visible triangles should not exceed Ultra visible triangles.`,
      });
    }
  });

export type ZoneGraphicsBudget = z.infer<typeof ZoneGraphicsBudgetSchema>;

export const ZoneGraphicsBudgetManifestSchema = z
  .object({
    schemaVersion: z.literal("1.0.0"),
    zones: z.array(ZoneGraphicsBudgetSchema).length(ZONE_IDS.length),
  })
  .superRefine((manifest, ctx) => {
    const seen = new Set<ZoneId>();
    for (const zBudget of manifest.zones) {
      if (seen.has(zBudget.zoneId)) {
        ctx.addIssue({
          code: "custom",
          path: ["zones"],
          message: `Duplicate ZoneGraphicsBudget entry for "${zBudget.zoneId}".`,
        });
      }
      seen.add(zBudget.zoneId);
    }
    for (const expectedZone of ZONE_IDS) {
      if (!seen.has(expectedZone)) {
        ctx.addIssue({
          code: "custom",
          path: ["zones"],
          message: `Missing ZoneGraphicsBudget entry for canonical zone "${expectedZone}".`,
        });
      }
    }
  });

export type ZoneGraphicsBudgetManifest = z.infer<typeof ZoneGraphicsBudgetManifestSchema>;
