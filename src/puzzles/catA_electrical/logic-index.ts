import type { AnyPuzzleLogic } from "./kit/machine.js";
import type { CatAElectricalPuzzleId } from "./index.js";
import { fuseBoxLogic } from "./puzzle_01_victorian_fuse_box/logic.js";
import { substationLogic } from "./puzzle_02_substation_sheave_tensioner/logic.js";
import { bellRhythmLogic } from "./puzzle_03_cable_car_bell_rhythm/logic.js";
import { dynamoBalancerLogic } from "./puzzle_04_1907_edison_dynamo_balancer/logic.js";
import { searchlightLogic } from "./puzzle_05_keynote_rgb_searchlight/logic.js";
import { powerhouseLogic } from "./puzzle_06_alcatraz_powerhouse_manifold/logic.js";

/**
 * The pure logic modules of slice 1, keyed by puzzle id. DOM-free: safe to import from Node
 * tests (`replay(logic, mode)` proves Amateur / Master solvability) and from tooling.
 */
export const CAT_A_ELECTRICAL_LOGIC: Readonly<Record<CatAElectricalPuzzleId, AnyPuzzleLogic>> = {
  puzzle_01_victorian_fuse_box: fuseBoxLogic,
  puzzle_02_substation_sheave_tensioner: substationLogic,
  puzzle_03_cable_car_bell_rhythm: bellRhythmLogic,
  puzzle_04_1907_edison_dynamo_balancer: dynamoBalancerLogic,
  puzzle_05_keynote_rgb_searchlight: searchlightLogic,
  puzzle_06_alcatraz_powerhouse_manifold: powerhouseLogic,
};
