import { WorldWatchLog } from "../catC_tech2/puzzle_21_clipper_ship_safe/WatchLog.js";
import { manifest as device17 } from "../catC_city1/puzzle_17_sutro_tide_sluice_wheel/world/manifest.js";
import { manifest as device06 } from "../catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/world/manifest.js";
import { manifest as device04 } from "../catA_electrical/puzzle_04_1907_edison_dynamo_balancer/world/manifest.js";
import { manifest as device02 } from "../catA_electrical/puzzle_02_substation_sheave_tensioner/world/manifest.js";
import type { PuzzleId } from "../../contracts/puzzles.js";
import type { WorldViewEntry } from "./types.js";
import { fuseBoxManifest } from "../catA_electrical/puzzle_01_victorian_fuse_box/world/manifest.js";
import { manifest as clipperSafeManifest } from "../catC_tech2/puzzle_21_clipper_ship_safe/world/manifest.js";

/**
 * Tier B world views, one row per puzzle (docs/12 section 3.1). A puzzle without a row always
 * opens in the DOM panel, exactly as in tier A.
 *
 * Builders: add exactly one row for your puzzle (see README.md). The manifest is imported
 * eagerly (pure data); the view itself is lazy-loaded when the puzzle opens.
 */
const WORLD_VIEWS: Partial<Record<PuzzleId, WorldViewEntry>> = {
  puzzle_17_sutro_tide_sluice_wheel: { manifest: device17, load: () => import("../catC_city1/puzzle_17_sutro_tide_sluice_wheel/world/index.js") },
  puzzle_06_alcatraz_powerhouse_manifold: { manifest: device06, load: () => import("../catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/world/index.js") },
  puzzle_04_1907_edison_dynamo_balancer: { manifest: device04, load: () => import("../catA_electrical/puzzle_04_1907_edison_dynamo_balancer/world/index.js") },
  puzzle_02_substation_sheave_tensioner: { manifest: device02, load: () => import("../catA_electrical/puzzle_02_substation_sheave_tensioner/world/index.js") },
  puzzle_01_victorian_fuse_box: { manifest: fuseBoxManifest, load: () => import("../catA_electrical/puzzle_01_victorian_fuse_box/world/index.js") },
  puzzle_21_clipper_ship_safe: {
    manifest: clipperSafeManifest,
    reference: { label: "Watch log", Content: WorldWatchLog },
    load: () => import("../catC_tech2/puzzle_21_clipper_ship_safe/world/index.js"),
  },
};

/** Rows added at run time (tests, and the dev-only `?worldFixture=<puzzleId>` hook). */
const runtimeViews = new Map<PuzzleId, WorldViewEntry>();

export function worldViewEntry(puzzleId: PuzzleId): WorldViewEntry | undefined {
  return runtimeViews.get(puzzleId) ?? WORLD_VIEWS[puzzleId];
}

export function hasWorldView(puzzleId: PuzzleId): boolean {
  return worldViewEntry(puzzleId) !== undefined;
}

/** Every puzzle with a world view (static rows first). */
export function worldViewPuzzleIds(): readonly PuzzleId[] {
  const ids = new Set<PuzzleId>(Object.keys(WORLD_VIEWS) as PuzzleId[]);
  for (const id of runtimeViews.keys()) ids.add(id);
  return [...ids];
}

/** The static rows only (what ships). Used by `scripts/verify-puzzle-models.ts`. */
export function staticWorldViews(): Readonly<Partial<Record<PuzzleId, WorldViewEntry>>> {
  return WORLD_VIEWS;
}

/** Tests and dev only. A fixture may stand in for any puzzle id. */
export function registerWorldView(puzzleId: PuzzleId, entry: WorldViewEntry): void {
  runtimeViews.set(puzzleId, entry);
}

export function unregisterWorldView(puzzleId: PuzzleId): void {
  runtimeViews.delete(puzzleId);
}

// Dev only: `?worldFixture=<puzzleId>` mounts the B0 fixture mechanism for that puzzle.
// (`window` first: under plain Node / tsx `import.meta.env` does not exist.)
if (typeof window !== "undefined" && typeof window.location !== "undefined" && import.meta.env.DEV) {
  const fixtureFor = new URLSearchParams(window.location.search).get("worldFixture");
  if (fixtureFor) {
    void import("./__fixtures__/dev-register.js").then((module) => module.registerFixture(fixtureFor as PuzzleId));
  }
}
