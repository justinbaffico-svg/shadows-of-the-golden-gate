import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../kit/machine.js";
import {
  COLUMN_COUNT,
  COLUMN_TARGETS,
  PIGMENTS,
  PIGMENT_IDS,
  PROJECTORS,
  PROJECTOR_IDS,
  SOLVED_WHEELS,
  WHEEL_POSITIONS,
  columnBeams,
  columnMatches,
  describeBeams,
  litColumns,
  matchedCount,
  mixRgb,
  searchlightLogic,
  suggestedControls,
  type ProjectorId,
  type SearchlightState,
} from "./logic.js";

function withWheels(wheels: Record<ProjectorId, number>): SearchlightState {
  return { ...searchlightLogic.create("master"), wheels };
}

describe("Puzzle 05 — keynote searchlight & lagoon sequencer", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode}`, () => {
      const end = replay(searchlightLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.wheels).toEqual(SOLVED_WHEELS);
      expect(matchedCount(end)).toBe(COLUMN_COUNT);
      expect(end.fx.some((fx) => fx.cue === "sfx_exposition_chime_harmonic")).toBe(true);
    });
  }

  it("follows Maybeck's formulas from the story hint chain", () => {
    expect(PIGMENTS.terra_cotta_dawn.recipe).toEqual(["red", "amber"]);
    expect(PIGMENTS.lagoon_violet.recipe).toEqual(["red", "cobalt"]);
    expect(PIGMENTS.gilded_ivory.recipe).toEqual(["amber", "emerald", "cobalt"]);
    for (const pigment of PIGMENT_IDS) {
      expect(COLUMN_TARGETS.filter((target) => target === pigment)).toHaveLength(2);
    }
  });

  it("has exactly one winning wheel setting out of 1,296, reachable from the start", () => {
    const winners: Record<ProjectorId, number>[] = [];
    const range = Array.from({ length: WHEEL_POSITIONS }, (_, index) => index);
    for (const red of range)
      for (const amber of range)
        for (const emerald of range)
          for (const cobalt of range) {
            const state = withWheels({ red, amber, emerald, cobalt });
            if (matchedCount(state) === COLUMN_COUNT) winners.push({ red, amber, emerald, cobalt });
          }
    expect(winners).toEqual([SOLVED_WHEELS]);
    // Every wheel turns freely both ways, so every setting (and so the winner) is reachable.
    expect(matchedCount(searchlightLogic.create("amateur"))).toBeLessThan(COLUMN_COUNT);
  });

  it("walks a wheel's glazed windows one column per detent and wraps both ways", () => {
    let state = searchlightLogic.create("master");
    expect(litColumns(state, "emerald")).toEqual([0, 4]);
    state = searchlightLogic.reduce(state, { type: "rotate", projector: "emerald", direction: 1 });
    expect(litColumns(state, "emerald")).toEqual([1, 5]);
    state = searchlightLogic.reduce(state, { type: "rotate", projector: "emerald", direction: 1 });
    expect(litColumns(state, "emerald")).toEqual([0, 2]);
    state = searchlightLogic.reduce(state, { type: "rotate", projector: "emerald", direction: -1 });
    state = searchlightLogic.reduce(state, { type: "rotate", projector: "emerald", direction: -1 });
    state = searchlightLogic.reduce(state, { type: "rotate", projector: "emerald", direction: -1 });
    expect(state.wheels.emerald).toBe(WHEEL_POSITIONS - 1);
    for (const projector of PROJECTOR_IDS) {
      expect(litColumns(state, projector)).toHaveLength(PROJECTORS[projector].windows.length);
    }
  });

  it("mixes light additively and rejects a frieze lit by the wrong set", () => {
    const [r, g, b] = mixRgb(["amber", "emerald", "cobalt"]);
    expect(Math.min(r, g, b)).toBeGreaterThan(235); // Gilded Ivory is near white
    expect(mixRgb([])).toEqual([0, 0, 0]);
    expect(describeBeams(["red", "cobalt"])).toBe("Red + Cobalt");

    const solved = withWheels({ ...SOLVED_WHEELS });
    expect(columnBeams(solved, 1)).toEqual(["amber", "emerald", "cobalt"]);
    const spoiled = withWheels({ ...SOLVED_WHEELS, emerald: 0 });
    expect(columnMatches(spoiled, 1)).toBe(false);
    expect(columnMatches(spoiled, 0)).toBe(false); // emerald now spills onto a Terra Cotta frieze
  });

  it("only counts matches aloud on Amateur and nudges the first wrong gobo", () => {
    const amateur = searchlightLogic.reduce(searchlightLogic.create("amateur"), {
      type: "rotate",
      projector: "red",
      direction: 1,
    });
    const master = searchlightLogic.reduce(searchlightLogic.create("master"), {
      type: "rotate",
      projector: "red",
      direction: 1,
    });
    expect(amateur.fx[0]?.say).toMatch(/of 6 friezes match/);
    expect(master.fx[0]?.say).not.toMatch(/match/);
    expect(amateur.fx[0]?.cue).toBe("sfx_wigwag_disc_click");
    expect(suggestedControls(amateur)).toEqual(["gobo:red"]);
    expect(suggestedControls(withWheels({ ...SOLVED_WHEELS, cobalt: 0 }))).toEqual(["gobo:cobalt"]);
  });

  it("ignores every action once solved", () => {
    const end = replay(searchlightLogic, "master");
    expect(searchlightLogic.reduce(end, { type: "rotate", projector: "red", direction: 1 })).toBe(end);
  });
});
