import type { AnyPuzzleLogic } from "../catA_electrical/kit/machine.js";
import type { CatCCity1PuzzleId } from "./index.js";
import { chowderRushLogic } from "./puzzle_14_pier43_chowder_matcha_rush/logic.js";
import { transomLogic } from "./puzzle_15_stained_glass_transom/logic.js";
import { passageLogic } from "./puzzle_16_gas_sconce_dumbwaiter_passage/logic.js";
import { sutroSluiceLogic } from "./puzzle_17_sutro_tide_sluice_wheel/logic.js";
import { oracleLogic } from "./puzzle_18_hacked_golden_gate_oracle/logic.js";

/**
 * The pure logic modules of slice 3, keyed by puzzle id. DOM-free: safe to import from Node
 * tests (`replay(logic, mode)` proves Amateur / Master solvability) and from tooling.
 */
export const CAT_C_CITY1_LOGIC: Readonly<Record<CatCCity1PuzzleId, AnyPuzzleLogic>> = {
  puzzle_14_pier43_chowder_matcha_rush: chowderRushLogic,
  puzzle_15_stained_glass_transom: transomLogic,
  puzzle_16_gas_sconce_dumbwaiter_passage: passageLogic,
  puzzle_17_sutro_tide_sluice_wheel: sutroSluiceLogic,
  puzzle_18_hacked_golden_gate_oracle: oracleLogic,
};
