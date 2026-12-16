import type { PuzzleId } from "../../contracts/puzzles.js";
import type { PuzzleLoader } from "../PuzzleRegistry.js";

/**
 * Slice 3 — Category C, city slice 1: chores, hidden passages & the hacked automaton
 * (Puzzles 14–18).
 *
 * Lazy loaders for `PuzzleRegistry`; see `../catA_electrical/index.ts` for the wiring snippet.
 * These puzzles share the Tactile Kit in `../catA_electrical/kit/`.
 */
export const CAT_C_CITY1_PUZZLE_IDS = [
  "puzzle_14_pier43_chowder_matcha_rush",
  "puzzle_15_stained_glass_transom",
  "puzzle_16_gas_sconce_dumbwaiter_passage",
  "puzzle_17_sutro_tide_sluice_wheel",
  "puzzle_18_hacked_golden_gate_oracle",
] as const satisfies readonly PuzzleId[];

export type CatCCity1PuzzleId = (typeof CAT_C_CITY1_PUZZLE_IDS)[number];

export const CAT_C_CITY1_LOADERS: Readonly<Record<CatCCity1PuzzleId, PuzzleLoader>> = {
  puzzle_14_pier43_chowder_matcha_rush: () => import("./puzzle_14_pier43_chowder_matcha_rush/index.js"),
  puzzle_15_stained_glass_transom: () => import("./puzzle_15_stained_glass_transom/index.js"),
  puzzle_16_gas_sconce_dumbwaiter_passage: () => import("./puzzle_16_gas_sconce_dumbwaiter_passage/index.js"),
  puzzle_17_sutro_tide_sluice_wheel: () => import("./puzzle_17_sutro_tide_sluice_wheel/index.js"),
  puzzle_18_hacked_golden_gate_oracle: () => import("./puzzle_18_hacked_golden_gate_oracle/index.js"),
};
