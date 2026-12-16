import { lazy, type LazyExoticComponent } from "react";
import { PUZZLE_IDS, type PuzzleId } from "../contracts/puzzles.js";
import type { PuzzleComponent } from "./types.js";
import { CAT_A_ELECTRICAL_LOADERS } from "./catA_electrical/index.js";
import { historyPuzzleLoaders } from "./catB_history/index.js";
import { CAT_C_CITY1_LOADERS } from "./catC_city1/index.js";
import { TECH_PUZZLE_LOADERS } from "./catC_tech2/index.js";

/**
 * Registry of the 24 diegetic mini-games.
 *
 * All four slices register at module initialization; each mechanism and its assets
 * load only when the sleuth opens it. Type checking requires every canonical ID.
 * Each module default-exports a component implementing `PuzzleComponentProps`.
 */
export type PuzzleLoader = () => Promise<{ default: PuzzleComponent }>;

export const PUZZLE_LOADERS = Object.freeze({
  ...CAT_A_ELECTRICAL_LOADERS,
  ...historyPuzzleLoaders,
  ...CAT_C_CITY1_LOADERS,
  ...TECH_PUZZLE_LOADERS,
} satisfies Record<PuzzleId, PuzzleLoader>);

const registry = new Map<PuzzleId, LazyExoticComponent<PuzzleComponent>>();

export function registerPuzzle(puzzleId: PuzzleId, loader: PuzzleLoader): void {
  registry.set(puzzleId, lazy(loader));
}

/** Registers an already-loaded component (tests, or puzzles small enough to bundle eagerly). */
export function registerPuzzleComponent(puzzleId: PuzzleId, component: PuzzleComponent): void {
  registry.set(
    puzzleId,
    lazy(() => Promise.resolve({ default: component })),
  );
}

export function unregisterPuzzle(puzzleId: PuzzleId): void {
  registry.delete(puzzleId);
}

export function getPuzzleComponent(
  puzzleId: PuzzleId,
): LazyExoticComponent<PuzzleComponent> | undefined {
  return registry.get(puzzleId);
}

export function isPuzzleRegistered(puzzleId: PuzzleId): boolean {
  return registry.has(puzzleId);
}

/** Puzzles still waiting on their Step 3B implementation. */
export function unregisteredPuzzleIds(): readonly PuzzleId[] {
  return PUZZLE_IDS.filter((puzzleId) => !registry.has(puzzleId));
}

for (const puzzleId of PUZZLE_IDS) registerPuzzle(puzzleId, PUZZLE_LOADERS[puzzleId]);
