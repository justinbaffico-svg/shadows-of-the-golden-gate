import { describe, expect, it } from "vitest";
import { CANONICAL_CLUES } from "../../../contracts/clues.js";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../../catA_electrical/kit/machine.js";
import {
  BALANCE_LB,
  CAR_LB,
  COUNTERWEIGHT_LB,
  VALVE_STEP_DEG,
  VALVE_TARGETS,
  WEIGHT_IDS,
  WEIGHT_LB,
  passageLogic,
  shelfLoadLb,
  suggestedControls,
  valveOpening,
  valvesAligned,
  type PassageAction,
  type PassageState,
  type WeightId,
} from "./logic.js";

const run = (state: PassageState, actions: readonly PassageAction[]) =>
  actions.reduce((current, action) => passageLogic.reduce(current, action), state);

const LOAD_19: readonly PassageAction[] = [
  { type: "load", weight: "w12" },
  { type: "load", weight: "w5" },
  { type: "load", weight: "w2" },
];

describe("Puzzle 16 — gas-sconce & dumbwaiter passage", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode}`, () => {
      const end = replay(passageLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.valves).toEqual([45, 135, 270]);
      expect(end.car).toBe("midway");
      expect(shelfLoadLb(end)).toBe(BALANCE_LB);
      expect(end.fx.some((fx) => fx.cue === "sfx_pocket_door_rumble")).toBe(true);
    });
  }

  it("uses the portrait angles recorded in the clue and the story hint", () => {
    expect(VALVE_TARGETS).toEqual([45, 135, 270]);
    const summary = CANONICAL_CLUES.clue_hawthorne_family_portraits.notebookSummary;
    for (const target of VALVE_TARGETS) expect(summary).toContain(`${target} deg`);
    expect(VALVE_TARGETS.every((target) => target % VALVE_STEP_DEG === 0)).toBe(true);
  });

  it("starts with no key on its portrait angle and the car at the loading sill", () => {
    const start = passageLogic.create("master");
    expect(start.status).toBe("open");
    expect(start.car).toBe("sill");
    expect(start.valves.some((angle, index) => angle === VALVE_TARGETS[index])).toBe(false);
  });

  it("balances the car with exactly one combination of sash weights", () => {
    expect(BALANCE_LB).toBe(COUNTERWEIGHT_LB - CAR_LB);
    const winners: WeightId[][] = [];
    for (let mask = 0; mask < 1 << WEIGHT_IDS.length; mask += 1) {
      const subset = WEIGHT_IDS.filter((_, bit) => (mask >> bit) & 1);
      if (subset.reduce((sum, weight) => sum + WEIGHT_LB[weight], 0) === BALANCE_LB) winners.push(subset);
    }
    expect(winners).toEqual([["w2", "w5", "w12"]]);
  });

  it("sends a light car to the ceiling and a heavy car to the pit, and lets the sleuth try again", () => {
    const start = passageLogic.create("amateur");
    const light = run(start, [{ type: "load", weight: "w8" }, { type: "pull_rope" }]);
    expect(light.car).toBe("top");
    expect(light.status).toBe("open");
    const heavy = run(light, [{ type: "load", weight: "w12" }, { type: "pull_rope" }]);
    expect(heavy.car).toBe("pit");
    // Changing the load lowers the car back to the sill; nothing is ever stuck.
    const lowered = passageLogic.reduce(heavy, { type: "unload", weight: "w8" });
    expect(lowered.car).toBe("sill");
    expect(lowered.shelf).toEqual(["w12"]);
    expect(run(lowered, [{ type: "load", weight: "w5" }, { type: "load", weight: "w2" }, { type: "pull_rope" }]).car).toBe(
      "midway",
    );
  });

  it("opens with the dumbwaiter first and the keys last", () => {
    const hanging = run(passageLogic.create("master"), [...LOAD_19, { type: "pull_rope" }]);
    expect(hanging.car).toBe("midway");
    expect(hanging.status).toBe("open");
    expect(hanging.fx.some((fx) => fx.say?.includes("does not line up"))).toBe(true);
    const turns = passageLogic.solution!("master").filter((action) => action.type === "turn_valve");
    const end = run(hanging, turns);
    expect(end.status).toBe("solved");
  });

  it("drops the latch pins (with a cue) when the three keys line up before the car is hung", () => {
    const turns = passageLogic.solution!("amateur").filter((action) => action.type === "turn_valve");
    const keyed = run(passageLogic.create("amateur"), turns);
    expect(valvesAligned(keyed)).toBe(true);
    expect(keyed.status).toBe("open");
    expect(keyed.fx.some((fx) => fx.cue === "sfx_brass_key_unlock")).toBe(true);
    expect(suggestedControls(keyed)).toEqual(["weight:w2", "weight:w5", "weight:w12"]);
    expect(suggestedControls(run(keyed, LOAD_19))).toEqual(["rope"]);
  });

  it("turns keys in wrapping 15 degree detents with a click, a rumble and a caption", () => {
    const start = passageLogic.create("master");
    const back = passageLogic.reduce(start, { type: "turn_valve", valve: 1, direction: -1 });
    expect(back.valves[1]).toBe(15);
    const wrapped = run(back, [
      { type: "turn_valve", valve: 1, direction: -1 },
      { type: "turn_valve", valve: 1, direction: -1 },
    ]);
    expect(wrapped.valves[1]).toBe(345);
    expect(wrapped.fx[0]).toMatchObject({ cue: "sfx_safe_tumbler_click", rumble: "brass_tumbler_click" });
    expect(wrapped.fx[0]?.say).toBeTruthy();
    // Master captions never read the angle back.
    expect(wrapped.fx[0]?.say).not.toMatch(/\d/);
    expect(passageLogic.reduce(start, { type: "turn_valve", valve: 9, direction: 1 })).toBe(start);
  });

  it("maps key angle to gas flow without marking the target", () => {
    expect(valveOpening(0)).toBeCloseTo(0);
    expect(valveOpening(180)).toBeCloseTo(1);
    expect(valveOpening(270)).toBeCloseTo(0.5);
  });

  it("treats repeats as no-ops and ignores every action once solved", () => {
    const start = passageLogic.create("amateur");
    expect(passageLogic.reduce(start, { type: "unload", weight: "w3" })).toBe(start);
    const loaded = passageLogic.reduce(start, { type: "load", weight: "w3" });
    expect(passageLogic.reduce(loaded, { type: "load", weight: "w3" })).toBe(loaded);
    const end = replay(passageLogic, "amateur");
    expect(passageLogic.reduce(end, { type: "pull_rope" })).toBe(end);
    expect(passageLogic.reduce(end, { type: "turn_valve", valve: 0, direction: 1 })).toBe(end);
  });
});
