import type { PuzzleId } from "../../../contracts/puzzles.js";
import { registerWorldView } from "../registry.js";
import { fixtureManifest } from "./fixture-manifest.js";
import fixtureModelUrl from "./fixture_mechanism.glb?url";

/**
 * Dev only (`?worldFixture=<puzzleId>`): mount the B0 fixture mechanism in place of that
 * puzzle's panel, to try the host in the real game before any real world view exists.
 * Imported dynamically from `registry.ts` behind `import.meta.env.DEV`, so it never ships.
 */
export function registerFixture(puzzleId: PuzzleId): void {
  registerWorldView(puzzleId, {
    manifest: fixtureManifest(puzzleId, fixtureModelUrl),
    load: () => import("./fixture-view.js"),
  });
}
