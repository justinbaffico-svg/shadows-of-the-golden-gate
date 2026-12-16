/**
 * Bundle diet: every zone is hosted by a continuous level, so the app's module graph must not
 * reach the legacy procedural rooms (`*.legacy.tsx`, `src/scenes/legacy.ts`) or the Phase 2
 * fixture, statically or through a dynamic import.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { ZONE_IDS } from "../src/contracts/zones.js";
import { ADOPTED_LEVELS, ZONE_PARTS, ZONE_SCENES, adoptedLevelForZone } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { DEV_ONLY_PUBLIC_FILES } from "../vite.config.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEV_ENTRY = "src/levels/dev/LevelDevApp.tsx";

function resolveImport(from: string, specifier: string): string | undefined {
  if (!specifier.startsWith(".")) return undefined;
  const base = resolve(dirname(from), specifier);
  const stem = base.replace(/\.js$/, "");
  return [`${stem}.ts`, `${stem}.tsx`, base, `${base}/index.ts`].find((path) => /\.(tsx?|json)$/.test(path) && existsSync(path));
}

/** Every source file reachable from the production entry (the dev-only level entry is compiled out). */
function productionGraph(): Set<string> {
  const seen = new Set<string>();
  const queue = [resolve(ROOT, "src/main.tsx")];
  while (queue.length > 0) {
    const file = queue.pop()!;
    const name = relative(ROOT, file);
    if (seen.has(name) || name === DEV_ENTRY) continue;
    seen.add(name);
    if (!/\.tsx?$/.test(file)) continue;
    for (const { fileName } of ts.preProcessFile(readFileSync(file, "utf8"), true, true).importedFiles) {
      const next = resolveImport(file, fileName);
      if (next) queue.push(next);
    }
  }
  return seen;
}

describe("legacy rooms stay out of the app", () => {
  const graph = productionGraph();

  it("walks the real app graph", () => {
    expect(graph).toContain("src/scenes/index.ts");
    expect(graph).toContain("src/levels/LevelGeometry.tsx");
    expect(graph).toContain("src/scenes/loc1_victorian/zone_1a_parlor.tsx");
  });

  it("reaches no legacy room and no fixture", () => {
    const leaked = [...graph].filter((file) => /\.legacy\.tsx$|^src\/scenes\/legacy\.ts$|level_0_fixture|^src\/levels\/fixture\.ts$/.test(file));
    expect(leaked).toEqual([]);
  });

  it("hosts every canonical zone in a level, so no zone needs its legacy room", () => {
    for (const zoneId of ZONE_IDS) {
      const level = adoptedLevelForZone(zoneId);
      expect(level, zoneId).toBeDefined();
      expect(ZONE_SCENES[zoneId]?.Scene, zoneId).toBe(ADOPTED_LEVELS[level!.levelId]!.modules[zoneId]!.Scene);
    }
  });

  it("keeps rooms off the zone parts and on the legacy registry", () => {
    for (const zoneId of ZONE_IDS) {
      expect(ZONE_PARTS[zoneId], zoneId).not.toHaveProperty("Scene");
      expect(typeof LEGACY_ZONE_SCENES[zoneId]?.Scene, zoneId).toBe("function");
    }
    const rooms = readdirSync(resolve(ROOT, "src/scenes"), { recursive: true }).filter((file) => String(file).endsWith(".legacy.tsx"));
    expect(rooms).toHaveLength(ZONE_IDS.length);
  });

  it("drops the test fixture glb from the build but keeps it for tests and the dev server", () => {
    expect(DEV_ONLY_PUBLIC_FILES).toContain("assets/levels/level_0_fixture.glb");
    for (const file of DEV_ONLY_PUBLIC_FILES) expect(existsSync(resolve(ROOT, "public", file)), file).toBe(true);
  });
});
