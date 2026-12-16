import type { PuzzleId } from "../../contracts/puzzles.js";
import type { PuzzleLoader } from "../PuzzleRegistry.js";

/**
 * Slice 1 — Category A: Electrical, Cable Car & Fog Engineering (Puzzles 01–06).
 *
 * Lazy loaders for `PuzzleRegistry`. The registry owner (the Step 3B verifier) wires them with:
 *
 *   for (const [puzzleId, loader] of Object.entries(CAT_A_ELECTRICAL_LOADERS)) {
 *     registerPuzzle(puzzleId as PuzzleId, loader);
 *   }
 *
 * Each puzzle folder holds a pure `logic.ts` (`PuzzleLogic`: `create`, `reduce`, `solution`) next
 * to its diegetic `index.tsx`; `CAT_A_ELECTRICAL_LOGIC` in `./logic-index.ts` exposes the logic
 * modules for headless Amateur / Master solvability tests.
 */
export const CAT_A_ELECTRICAL_PUZZLE_IDS = [
  "puzzle_01_victorian_fuse_box",
  "puzzle_02_substation_sheave_tensioner",
  "puzzle_03_cable_car_bell_rhythm",
  "puzzle_04_1907_edison_dynamo_balancer",
  "puzzle_05_keynote_rgb_searchlight",
  "puzzle_06_alcatraz_powerhouse_manifold",
] as const satisfies readonly PuzzleId[];

export type CatAElectricalPuzzleId = (typeof CAT_A_ELECTRICAL_PUZZLE_IDS)[number];

export const CAT_A_ELECTRICAL_LOADERS: Readonly<Record<CatAElectricalPuzzleId, PuzzleLoader>> = {
  puzzle_01_victorian_fuse_box: () => import("./puzzle_01_victorian_fuse_box/index.js"),
  puzzle_02_substation_sheave_tensioner: () => import("./puzzle_02_substation_sheave_tensioner/index.js"),
  puzzle_03_cable_car_bell_rhythm: () => import("./puzzle_03_cable_car_bell_rhythm/index.js"),
  puzzle_04_1907_edison_dynamo_balancer: () => import("./puzzle_04_1907_edison_dynamo_balancer/index.js"),
  puzzle_05_keynote_rgb_searchlight: () => import("./puzzle_05_keynote_rgb_searchlight/index.js"),
  puzzle_06_alcatraz_powerhouse_manifold: () => import("./puzzle_06_alcatraz_powerhouse_manifold/index.js"),
};
