import { STANDEE_CAPS } from "../src/art/standees-manifest.js";
import {
  computeTotalTrianglesPerSecond,
  GRAPHICS_QUALITY_HARD_CAPS,
  GRAPHICS_QUALITY_IDS,
  GRAPHICS_TIER_HARD_CAPS,
  GRAPHICS_TIER_IDS,
  HIGH_MAX_RENDER_PIXELS,
  tierForQuality,
  ZoneGraphicsBudgetManifestSchema,
  type ZoneGraphicsBudget,
} from "../src/contracts/graphics.js";
import { ZONE_IDS } from "../src/contracts/zones.js";
import rawBudgets from "../src/data/zone-graphics-budgets.json";
import { ZoneGpuDescriptorSchema } from "../src/scenes/gpu-descriptor.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { STANDEE_TRIANGLES_PER_FIGURE } from "../src/scenes/standee-material.js";
import type { ZoneSceneModule } from "../src/scenes/types.js";

function verifyDescriptor(scene: ZoneSceneModule, budget: ZoneGraphicsBudget): string[] {
  const descriptor = ZoneGpuDescriptorSchema.safeParse(scene.gpu);
  if (!descriptor.success) {
    return descriptor.error.issues.map(
      ({ path, message }) => `${scene.zoneId} ${path.join(".")}: ${message}`,
    );
  }

  const errors: string[] = [];
  for (const tierId of GRAPHICS_TIER_IDS) {
    const usage = descriptor.data[tierId];
    // The canonical manifest schema has already checked these limits against
    // GRAPHICS_TIER_HARD_CAPS. Use the tighter zone-specific limits here.
    const limit = budget.tiers[tierId];

    let triangles = usage.nonInstancedTriangles;
    let drawCalls = usage.nonInstancedDrawCalls;
    for (const mesh of usage.instancedMeshes) {
      triangles += mesh.instanceCount * mesh.trianglesPerInstance;
      drawCalls += mesh.drawCalls;
    }

    // Include the worst-case live staging overlay: one alpha-tested 1 x 8 strip per character
    // (16 triangles, one draw), plus two contact-decal triangles each in a single instanced
    // batch. No shadow pass, no light.
    triangles += STANDEE_CAPS[tierId] * (STANDEE_TRIANGLES_PER_FIGURE + 2);
    drawCalls += STANDEE_CAPS[tierId] + 1;

    const trianglesPerSecond = computeTotalTrianglesPerSecond({
      ...limit,
      maxVisibleTriangles: triangles,
      activeShadowSpotOrDirLights: usage.shadowCasterCount,
      maxShadowPassTrianglesPerLight: usage.shadowPassTrianglesPerLight,
    });

    const checks = [
      ["visible triangles (including instances)", triangles, limit.maxVisibleTriangles],
      ["draw calls (including instance batches)", drawCalls, limit.maxDrawCalls],
      ["active PointLights", usage.pointLights.length,
        Math.min(limit.maxActivePointLights, budget.pointLightPool.length)],
      ["shadow casters", usage.shadowCasterCount, limit.activeShadowSpotOrDirLights],
      ["shadow-pass triangles per light", usage.shadowPassTrianglesPerLight,
        limit.maxShadowPassTrianglesPerLight],
      ["triangles per second (including shadow passes)", trianglesPerSecond,
        limit.maxTrianglesPerSecond],
    ] as const;

    for (const [metric, actual, maximum] of checks) {
      if (actual > maximum) {
        errors.push(`${scene.zoneId} ${tierId}: ${metric} (${actual}) exceeds ${maximum}.`);
      }
    }
  }
  return errors;
}

function main(): void {
  const manifest = ZoneGraphicsBudgetManifestSchema.safeParse(rawBudgets);
  if (!manifest.success) {
    console.error("Invalid zone-graphics-budgets.json:");
    for (const { path, message } of manifest.error.issues) {
      console.error(`  ${path.join(".")}: ${message}`);
    }
    process.exitCode = 1;
    return;
  }

  const budgets = new Map(manifest.data.zones.map((budget) => [budget.zoneId, budget]));
  const errors: string[] = [];
  let registeredCount = 0;
  for (const zoneId of ZONE_IDS) {
    const scene = ZONE_SCENES[zoneId];
    const budget = budgets.get(zoneId);
    if (scene === undefined || !budget) {
      errors.push(`${zoneId}: missing registry slot or canonical budget.`);
    } else if (scene !== null) {
      registeredCount++;
      if (scene.zoneId !== zoneId) {
        errors.push(`${zoneId}: registered descriptor belongs to ${scene.zoneId}.`);
      } else {
        errors.push(...verifyDescriptor(scene, budget));
      }
    }
  }

  if (errors.length > 0) {
    console.error("GPU budget verification failed:");
    for (const error of errors) console.error(`  ${error}`);
    process.exitCode = 1;
    return;
  }

  for (let i = 0; i < GRAPHICS_QUALITY_IDS.length; i += 1) {
    const qualityId = GRAPHICS_QUALITY_IDS[i]!;
    const qCap = GRAPHICS_QUALITY_HARD_CAPS[qualityId];
    const tCap = GRAPHICS_TIER_HARD_CAPS[tierForQuality(qualityId)];
    if (qCap.quality !== qualityId || qCap.tier !== tierForQuality(qualityId)) {
      errors.push(`Quality cap "${qualityId}" mismatches tier mapping.`);
    }
    if (
      qCap.maxVisibleTriangles > tCap.maxVisibleTriangles ||
      qCap.maxTrianglesPerSecond > tCap.maxTrianglesPerSecond ||
      qCap.maxDrawCalls > tCap.maxDrawCalls ||
      qCap.maxActivePointLights > tCap.maxActivePointLights ||
      qCap.maxShadowSpotOrDirLights > tCap.maxShadowSpotOrDirLights ||
      qCap.maxShadowMapSizePx > tCap.maxShadowMapSizePx
    ) {
      errors.push(`Quality cap "${qualityId}" exceeds docs/06 hard tier caps.`);
    }
    if (i > 0) {
      const prev = GRAPHICS_QUALITY_HARD_CAPS[GRAPHICS_QUALITY_IDS[i - 1]!];
      if (qCap.maxVisibleTriangles < prev.maxVisibleTriangles || qCap.maxDrawCalls < prev.maxDrawCalls) {
        errors.push(`Quality cap "${qualityId}" is lower than "${prev.quality}".`);
      }
    }
  }
  if (GRAPHICS_QUALITY_HARD_CAPS.high.maxRenderPixels !== HIGH_MAX_RENDER_PIXELS) {
    errors.push(`High quality maxRenderPixels must equal ${HIGH_MAX_RENDER_PIXELS}.`);
  }
  if (errors.length > 0) {
    console.error("GPU quality cap verification failed:");
    for (const error of errors) console.error(`  ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log(`GPU budgets verified for all ${budgets.size} canonical zones and ${GRAPHICS_QUALITY_IDS.length} quality presets.`);
  console.log(`Scene GPU declarations checked: ${registeredCount}/${ZONE_IDS.length} (${ZONE_IDS.length - registeredCount} pending).`);
}

main();
