import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ZoneGraphicsBudgetManifestSchema } from "../src/contracts/graphics.js";
import rawBudgets from "../src/data/zone-graphics-budgets.json";
import { ZONE_IDS, type ZoneId } from "../src/contracts/zones.js";
import { adoptLevel } from "../src/levels/adopt.js";
import rawFixture from "../src/levels/data/level_0_fixture.markers.json";
import { createFixtureLegacyModules, fixtureDefinition, type FixtureZoneId } from "../src/levels/fixture.js";
import { LEVELS } from "../src/levels/registry.js";
import type { LevelZoneParts } from "../src/levels/types.js";
import { strictestBudget, verifyLevel, type GlbSummary, type VerifyReport } from "../src/levels/verify.js";
import { ADOPTED_LEVELS, ZONE_PARTS } from "../src/scenes/index.js";
import { unpackGlb } from "./pack-glb.js";

/**
 * `npm run verify:levels` (docs/specs/phase2-level-pipeline.md §7). Checks every canonical
 * level in `LEVELS` against its legacy zone modules, plus the Phase 2 fixture against its two
 * synthetic modules (synthetic zones are budgeted against the strictest canonical budget).
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

async function readGlb(relative: string): Promise<GlbSummary | undefined> {
  const path = resolve(ROOT, "public", relative);
  if (!existsSync(path)) return undefined;
  const bytes = await unpackGlb(readFileSync(path));
  if (bytes.readUInt32LE(0) !== 0x46546c67) throw new Error(`${relative}: not a binary glTF.`);
  const length = bytes.readUInt32LE(12);
  if (bytes.readUInt32LE(16) !== 0x4e4f534a) throw new Error(`${relative}: first chunk is not JSON.`);
  const json = JSON.parse(bytes.subarray(20, 20 + length).toString("utf8")) as {
    nodes?: { name?: string; mesh?: number }[];
    scenes?: { nodes?: number[] }[];
    scene?: number;
    materials?: { name?: string }[];
  };
  const nodes = json.nodes ?? [];
  const scene = json.scenes?.[json.scene ?? 0];
  return {
    nodeNames: nodes.map((node) => node.name ?? "").filter(Boolean),
    rootMeshNodes: (scene?.nodes ?? []).map((index) => nodes[index]).filter((node) => node?.mesh !== undefined && node.name).map((node) => node!.name!),
    materialNames: (json.materials ?? []).map((material) => material.name ?? "").filter(Boolean),
  };
}

function print(levelId: string, report: VerifyReport): boolean {
  for (const note of report.notes) console.log(`  ${note}`);
  for (const warning of report.warnings) console.warn(`  warning: ${warning}`);
  for (const error of report.errors) console.error(`  ERROR: ${error}`);
  console.log(`${report.errors.length === 0 ? "ok" : "FAILED"}  ${levelId}`);
  return report.errors.length === 0;
}

async function main(): Promise<void> {
  const budgets = ZoneGraphicsBudgetManifestSchema.parse(rawBudgets).zones;
  const byZone = new Map(budgets.map((budget) => [budget.zoneId, budget]));
  let ok = true;

  for (const level of LEVELS) {
    const adopted = ADOPTED_LEVELS[level.levelId]!;
    const legacy = {} as Record<ZoneId, LevelZoneParts<ZoneId>>;
    for (const zone of level.markers.zones) {
      if (!ZONE_IDS.includes(zone.zoneId)) {
        console.error(`  ERROR: ${level.levelId} hosts non-canonical zone "${zone.zoneId}".`);
        ok = false;
        continue;
      }
      legacy[zone.zoneId] = ZONE_PARTS[zone.zoneId] as LevelZoneParts<ZoneId>;
    }
    const rawPath = resolve(ROOT, "src/levels/data", `${level.levelId}.markers.json`);
    ok = print(level.levelId, verifyLevel({
      raw: JSON.parse(readFileSync(rawPath, "utf8")),
      markers: level.markers,
      legacy,
      adopted,
      budgetFor: (zoneId) => byZone.get(zoneId)!,
      glb: await readGlb(level.markers.glb),
    })) && ok;
  }

  // Phase 2 fixture against its synthetic legacy modules.
  const fixture = fixtureDefinition();
  const legacy = createFixtureLegacyModules(fixture.markers);
  const strictest = strictestBudget(budgets);
  ok = print(fixture.levelId, verifyLevel<FixtureZoneId>({
    raw: rawFixture,
    markers: fixture.markers,
    legacy,
    adopted: adoptLevel(fixture.markers, legacy),
    budgetFor: () => strictest,
    glb: await readGlb(fixture.markers.glb),
  })) && ok;

  // 8. The story DAG still verifies unchanged.
  const story = spawnSync(process.execPath, ["--import", "tsx", resolve(ROOT, "scripts/verify-story-graph.ts")], {
    cwd: ROOT,
    encoding: "utf8",
  });
  if (story.status !== 0) {
    console.error("  ERROR: verify:story failed:");
    console.error(story.stdout, story.stderr);
    ok = false;
  } else {
    console.log("ok  verify:story unchanged");
  }

  console.log(`Levels verified: ${LEVELS.length} canonical + 1 fixture.`);
  if (!ok) process.exitCode = 1;
}

await main();
