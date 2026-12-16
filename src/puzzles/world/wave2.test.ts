import { describe, expect, it } from "vitest";
import type { MachineState, PuzzleLogic } from "../catA_electrical/kit/machine.js";
import type { WorldInput, WorldViewManifest } from "./types.js";
import { manifest as sheave } from "../catA_electrical/puzzle_02_substation_sheave_tensioner/world/manifest.js";
import { substationLogic, relayBoardOrder } from "../catA_electrical/puzzle_02_substation_sheave_tensioner/logic.js";
import { toAction as sheaveAction } from "../catA_electrical/puzzle_02_substation_sheave_tensioner/world/index.js";
import { manifest as dynamo } from "../catA_electrical/puzzle_04_1907_edison_dynamo_balancer/world/manifest.js";
import { dynamoBalancerLogic } from "../catA_electrical/puzzle_04_1907_edison_dynamo_balancer/logic.js";
import { toAction as dynamoAction } from "../catA_electrical/puzzle_04_1907_edison_dynamo_balancer/world/index.js";
import { manifest as powerhouse } from "../catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/world/manifest.js";
import { powerhouseLogic } from "../catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/logic.js";
import { toAction as powerhouseAction } from "../catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/world/index.js";
import { manifest as sluice } from "../catC_city1/puzzle_17_sutro_tide_sluice_wheel/world/manifest.js";
import { sutroSluiceLogic } from "../catC_city1/puzzle_17_sutro_tide_sluice_wheel/logic.js";
import { toAction as sluiceAction } from "../catC_city1/puzzle_17_sutro_tide_sluice_wheel/world/index.js";

function checkReplay<S extends MachineState, A extends { type: string }>(
  manifest: WorldViewManifest,
  logic: PuzzleLogic<S, A>,
  map: (s: S, input: WorldInput) => A | undefined,
) {
  for (const mode of ["amateur", "master"] as const)
    it(manifest.puzzleId + " in " + mode, () => {
      let state = logic.create(mode);
      const inputs = manifest.controls.flatMap(({ id, drag }): WorldInput[] => [
        { kind: "activate", source: "gamepad", controlId: id },
        ...(drag.kind === "press"
          ? []
          : ([-1, 1] as const).map((delta) => ({ kind: "step", source: "gamepad", controlId: id, delta }) as const)),
      ]);
      for (const action of logic.solution!(mode)) {
        if (action.type === "tick") {
          state = logic.reduce(state, action);
          continue;
        }
        const input = inputs.find((input) => JSON.stringify(map(state, input)) === JSON.stringify(action));
        expect(input, JSON.stringify(action)).toBeDefined();
        state = logic.reduce(state, map(state, input!)!);
      }
      expect(state.status).toBe("solved");
    });
}

describe("Industrial devices expose the reducer's complete winning sequence", () => {
  checkReplay(sheave, substationLogic, sheaveAction);
  checkReplay(dynamo, dynamoBalancerLogic, dynamoAction);
  checkReplay(powerhouse, powerhouseLogic, powerhouseAction);
  checkReplay(sluice, sutroSluiceLogic, sluiceAction);
});

it.each(["amateur", "master"] as const)("retains the live-bus hazard on %s", (mode) => {
  const state = substationLogic.create(mode);
  const main = relayBoardOrder(mode).indexOf("main") + 1;
  const action = sheaveAction(state, { kind: "activate", source: "touch", controlId: "relay_" + main })!;
  expect(substationLogic.reduce(state, action).status).toBe("failed");
});

it("an explicit turn on the bare surge spindle does not fit the wheel", () => {
  const state = sutroSluiceLogic.create("master");
  const action = sluiceAction(state, { kind: "step", source: "gamepad", controlId: "g4", delta: 1 })!;
  expect(sutroSluiceLogic.reduce(state, action).wheelFitted).toBe(false);
});
