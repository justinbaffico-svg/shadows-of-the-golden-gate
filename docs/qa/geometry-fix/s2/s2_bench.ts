/**
 * S2 load-cost check: generation time and GPU texture memory of the library surfaces per tier.
 *
 *   npx tsx docs/qa/geometry-fix/s2/s2_bench.ts
 *
 * Time is the median of 5 bakes per kind (pure CPU, the same code the game runs at load).
 * Memory is what the tier uploads: albedo and normal on Mobile, plus the roughness and
 * metalness map on Laptop and Ultra, RGBA8 with a full mip chain (4/3).
 */
import { MATERIAL_TIER_SETTINGS } from "../../../../src/scenes/shared/materials.js";
import { SURFACE_KINDS, generateSurfaceTextures, type SurfaceKind } from "../../../../src/scenes/shared/texture-gen.js";

const FOCUS = ["concrete", "concreteBoard", "paintedTimber", "siding", "redBrick", "rustedSteel"].filter((kind) =>
  (SURFACE_KINDS as readonly string[]).includes(kind),
) as SurfaceKind[];

function medianMs(kind: SurfaceKind, size: number): number {
  const runs: number[] = [];
  for (let i = 0; i < 5; i += 1) {
    const start = performance.now();
    generateSurfaceTextures(kind, size);
    runs.push(performance.now() - start);
  }
  return runs.sort((a, b) => a - b)[2]!;
}

for (const tier of ["mobile", "laptop"] as const) {
  const settings = MATERIAL_TIER_SETTINGS[tier];
  const maps = settings.roughnessMetalnessMap ? 3 : 2;
  const perKindMb = (settings.textureSize ** 2 * 4 * (4 / 3) * maps) / (1024 * 1024);
  console.log(`\n${tier}: ${settings.textureSize} px, ${maps} maps, ${perKindMb.toFixed(2)} MB per kind`);
  let focusMs = 0;
  for (const kind of FOCUS) {
    const ms = medianMs(kind, settings.textureSize);
    focusMs += ms;
    console.log(`  ${kind.padEnd(14)} ${ms.toFixed(1)} ms`);
  }
  let allMs = 0;
  for (const kind of SURFACE_KINDS) allMs += medianMs(kind, settings.textureSize);
  console.log(`  S2 kinds (${FOCUS.length}): ${focusMs.toFixed(0)} ms, ${(perKindMb * FOCUS.length).toFixed(2)} MB`);
  console.log(`  all ${SURFACE_KINDS.length} kinds: ${allMs.toFixed(0)} ms, ${(perKindMb * SURFACE_KINDS.length).toFixed(2)} MB`);
}
