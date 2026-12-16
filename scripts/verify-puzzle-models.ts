/**
 * Tier B model checks (docs/12 section 3.6):
 *
 *   B2  every control in a world view's focus order has a `PART_` and a `HIT_` node in its
 *       model, and every `PART_` / `HIT_` node is a declared control or display part.
 *   B3  visible triangles and draw calls within the manifest budget and under 40k triangles;
 *       no PointLight, at most one SpotLight in the file.
 *
 * Checks every registered world view whose model exists in `public/`, and always the B0
 * fixture. A registered view whose model is missing fails (the host would fall back to the
 * panel, but a shipped row must have its model).
 *
 *   npx tsx scripts/verify-puzzle-models.ts                  check
 *   npx tsx scripts/verify-puzzle-models.ts --write-fixture  rebuild the fixture model first
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURE_MANIFEST, FIXTURE_MODEL_FILE } from "../src/puzzles/world/__fixtures__/fixture-manifest.js";
import { buildFixtureModel } from "../src/puzzles/world/__fixtures__/fixture-model.js";
import { inspectGlb, type GlbReport } from "../src/puzzles/world/glb.js";
import { staticWorldViews } from "../src/puzzles/world/registry.js";
import type { WorldViewManifest } from "../src/puzzles/world/types.js";
import { unpackGlb } from "./pack-glb.js";

/** docs/12 section 3.1 close-up budget: hero model ceiling on every tier. */
export const HERO_TRIANGLE_CEILING = 40_000;

export interface ModelCheck {
  readonly puzzleId: string;
  readonly file: string;
  readonly triangles: number;
  readonly drawCalls: number;
  readonly errors: readonly string[];
}

function isHidden(node: GlbReport["nodes"][number]): boolean {
  return node.name.startsWith("HIT_") || node.path.some((name) => name.startsWith("HIT_"));
}

/** Checks B2 and B3 for one manifest against one model's bytes. Pure. */
export function checkWorldModel(manifest: WorldViewManifest, bytes: Uint8Array, file: string): ModelCheck {
  const errors: string[] = [];
  let report: GlbReport;
  try {
    report = inspectGlb(bytes);
  } catch (error) {
    return { puzzleId: manifest.puzzleId, file, triangles: 0, drawCalls: 0, errors: [`unreadable model: ${String(error)}`] };
  }
  const names = new Set(report.nodes.map((node) => node.name));
  const controlIds = new Set(manifest.controls.map((control) => control.id));
  const display = new Set(manifest.displayParts ?? []);

  // B2
  for (const id of controlIds) {
    if (!names.has(`PART_${id}`)) errors.push(`B2: control "${id}" has no PART_${id} node`);
    if (!names.has(`HIT_${id}`)) errors.push(`B2: control "${id}" has no HIT_${id} node`);
  }
  for (const id of display) {
    if (!names.has(`PART_${id}`)) errors.push(`B2: display part "${id}" has no PART_${id} node`);
  }
  for (const name of names) {
    if (name.startsWith("PART_")) {
      const id = name.slice(5);
      if (!controlIds.has(id) && !display.has(id)) errors.push(`B2: ${name} is neither a control nor a display part`);
    } else if (name.startsWith("HIT_")) {
      const id = name.slice(4);
      if (!controlIds.has(id)) errors.push(`B2: ${name} has no control in the focus order`);
    }
  }
  const order = manifest.controls.map((control) => control.id);
  if (new Set(order).size !== order.length) errors.push("B2: duplicate control id in the focus order");
  for (const control of manifest.controls) {
    if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(control.id)) errors.push(`B2: control id "${control.id}" is not lower snake case`);
    if (control.subFrame && !(manifest.subFrames ?? []).some((frame) => frame.id === control.subFrame)) {
      errors.push(`B2: control "${control.id}" names unknown sub-frame "${control.subFrame}"`);
    }
  }

  // B3
  let triangles = 0;
  let drawCalls = 0;
  for (const node of report.nodes) {
    if (isHidden(node)) continue;
    triangles += node.triangles;
    drawCalls += node.drawCalls;
  }
  const ceiling = Math.min(manifest.budget.triangles, HERO_TRIANGLE_CEILING);
  if (triangles > ceiling) errors.push(`B3: ${triangles} triangles over the ceiling ${ceiling}`);
  if (drawCalls > manifest.budget.drawCalls) errors.push(`B3: ${drawCalls} draw calls over the ceiling ${manifest.budget.drawCalls}`);
  const pointLights = report.lights.filter((light) => light.type === "point");
  const spotLights = report.lights.filter((light) => light.type === "spot");
  if (pointLights.length > 0) errors.push(`B3: ${pointLights.length} PointLight(s) in the model (none allowed)`);
  if (spotLights.length > 1) errors.push(`B3: ${spotLights.length} SpotLights in the model (at most one)`);
  return { puzzleId: manifest.puzzleId, file, triangles, drawCalls, errors };
}

async function main(): Promise<void> {
  const root = process.cwd();
  const results: ModelCheck[] = [];

  const fixturePath = join(root, FIXTURE_MODEL_FILE);
  if (process.argv.includes("--write-fixture")) {
    writeFileSync(fixturePath, buildFixtureModel());
    console.log(`wrote ${FIXTURE_MODEL_FILE}`);
  }
  results.push(checkWorldModel({ ...FIXTURE_MANIFEST, puzzleId: FIXTURE_MANIFEST.puzzleId }, readFileSync(fixturePath), FIXTURE_MODEL_FILE));

  for (const [puzzleId, entry] of Object.entries(staticWorldViews())) {
    if (!entry) continue;
    const relative = join("public", entry.manifest.modelUrl.replace(/^\//, ""));
    const file = join(root, relative);
    if (!existsSync(file)) {
      results.push({ puzzleId, file: relative, triangles: 0, drawCalls: 0, errors: [`model missing: ${relative}`] });
      continue;
    }
    results.push(checkWorldModel(entry.manifest, await unpackGlb(readFileSync(file)), relative));
  }

  let failed = 0;
  for (const result of results) {
    const label = result.file === FIXTURE_MODEL_FILE ? "fixture" : result.puzzleId;
    if (result.errors.length === 0) {
      console.log(`ok   ${label}: ${result.triangles} triangles, ${result.drawCalls} draw calls (${result.file})`);
    } else {
      failed += 1;
      console.log(`FAIL ${label} (${result.file})`);
      for (const error of result.errors) console.log(`     ${error}`);
    }
  }
  if (failed > 0) process.exit(1);
}

if (process.argv[1]?.endsWith("verify-puzzle-models.ts")) await main();
