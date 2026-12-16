import { describe, expect, it } from "vitest";
import { SLEUTH_MODES, type SleuthMode } from "../../../contracts/puzzles.js";
import { replay } from "../../catA_electrical/kit/machine.js";
import {
  CAPACITY_FT,
  GATE_IDS,
  GOAL_FT,
  POOL_IDS,
  SURGE_EVERY,
  cranksUntilSurge,
  suggestedGate,
  sutroSluiceLogic,
  tideMarkReading,
  toRoman,
  type SluiceAction,
  type SluiceState,
} from "./logic.js";

const MOVES: readonly SluiceAction[] = [
  { type: "fit_wheel" },
  { type: "release_latch" },
  ...GATE_IDS.map((gate): SluiceAction => ({ type: "turn", gate })),
];

function keyOf(state: SluiceState): string {
  return [
    state.status,
    state.wheelFitted ? "w" : "-",
    POOL_IDS.map((pool) => state.levels[pool]).join("/"),
    GATE_IDS.map((gate) => (state.open[gate] ? "1" : "0")).join(""),
    state.mode === "master" ? state.moves % SURGE_EVERY : 0,
  ].join("|");
}

/** Every state reachable by any sequence of gate moves, with its successors. */
function explore(mode: SleuthMode): Map<string, { state: SluiceState; next: string[] }> {
  const seen = new Map<string, { state: SluiceState; next: string[] }>();
  const start = sutroSluiceLogic.create(mode);
  const queue: SluiceState[] = [start];
  seen.set(keyOf(start), { state: start, next: [] });
  while (queue.length > 0) {
    const state = queue.shift() as SluiceState;
    const node = seen.get(keyOf(state));
    if (!node || state.status !== "open") continue;
    for (const move of MOVES) {
      const after = sutroSluiceLogic.reduce(state, move);
      const key = keyOf(after);
      if (key === keyOf(state)) continue;
      node.next.push(key);
      if (!seen.has(key)) {
        seen.set(key, { state: after, next: [] });
        queue.push(after);
      }
    }
  }
  return seen;
}

describe("Puzzle 17 — Sutro Baths tide-table & sluice wheels", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solved on ${mode} by the story hint's order`, () => {
      const end = replay(sutroSluiceLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.levels.cave).toBeLessThan(GOAL_FT);
      expect(end.open.g4).toBe(false);
      expect(end.overtoppedFt).toBe(0);
    });

    it(`requires a separate latch check after the blind four-wheel sweep on ${mode}`, () => {
      let state = sutroSluiceLogic.create(mode);
      expect(sutroSluiceLogic.reduce(state, { type: "release_latch" }).status).toBe("open");
      for (let pair = 0; pair < 12; pair++) {
        for (const gate of [GATE_IDS[pair % 4]!, "g3"] as const) {
          state = sutroSluiceLogic.reduce(state, gate === "g4" && !state.wheelFitted
            ? { type: "fit_wheel" } : { type: "turn", gate });
          expect(state.status).toBe("open");
        }
      }
      const draining = replay(sutroSluiceLogic, mode, sutroSluiceLogic.solution!(mode).slice(0, 4));
      expect(sutroSluiceLogic.reduce(draining, { type: "release_latch" }).status).toBe("open");
    });

    it(`has no dead ends on ${mode}: the goal is reachable from every reachable state`, () => {
      const graph = explore(mode);
      const winning = new Set<string>();
      for (const [key, node] of graph) if (node.state.status === "solved") winning.add(key);
      expect(winning.size).toBeGreaterThan(0);
      // Backward closure: keep absorbing states that have a successor already known to win.
      let grew = true;
      while (grew) {
        grew = false;
        for (const [key, node] of graph) {
          if (winning.has(key)) continue;
          if (node.next.some((next) => winning.has(next))) {
            winning.add(key);
            grew = true;
          }
        }
      }
      const stuck = [...graph.keys()].filter((key) => !winning.has(key));
      expect(stuck).toEqual([]);
      expect(graph.size).toBeGreaterThan(20);
    });

    it(`never lets a basin exceed its brim or go negative on ${mode}`, () => {
      for (const { state } of explore(mode).values()) {
        for (const pool of POOL_IDS) {
          expect(state.levels[pool]).toBeGreaterThanOrEqual(0);
          expect(state.levels[pool]).toBeLessThanOrEqual(CAPACITY_FT[pool]);
        }
      }
    });
  }

  it("will not turn Gate IV until its valve wheel is fitted", () => {
    const start = sutroSluiceLogic.create("amateur");
    const tried = sutroSluiceLogic.reduce(start, { type: "turn", gate: "g4", open: true });
    expect(tried.open.g4).toBe(false);
    expect(tried.moves).toBe(0);
    expect(suggestedGate(start)).toBe("g4");
  });

  it("overtops the seawall and refloods the cave if the Upper basin is dumped first", () => {
    const dumped = replay(sutroSluiceLogic, "amateur", [{ type: "turn", gate: "g1", open: true }]);
    expect(dumped.overtoppedFt).toBe(7);
    expect(dumped.levels.west).toBe(CAPACITY_FT.west);
    expect(dumped.levels.cave).toBe(CAPACITY_FT.cave);
    expect(dumped.status).toBe("open");
  });

  it("overtops if the Middle pool is run into a West pool that was not emptied", () => {
    const state = replay(sutroSluiceLogic, "amateur", [{ type: "turn", gate: "g2", open: true }]);
    expect(state.overtoppedFt).toBe(3);
    expect(state.levels.cave).toBe(7.5);
  });

  it("backs the cave culvert up at the Middle pool's brim", () => {
    const state = replay(sutroSluiceLogic, "amateur", [{ type: "turn", gate: "g3", open: true }]);
    expect(state.levels.middle).toBe(CAPACITY_FT.middle);
    expect(state.levels.cave).toBe(3.5);
  });

  it("drops the other chain-drive gates when one of Gates I–III opens, but not Gate IV", () => {
    const state = replay(sutroSluiceLogic, "amateur", [
      { type: "fit_wheel" },
      { type: "turn", gate: "g4", open: true },
      { type: "turn", gate: "g2", open: true },
      { type: "turn", gate: "g3", open: true },
    ]);
    expect(state.open).toEqual({ g1: false, g2: false, g3: true, g4: true });
  });

  it("needs the surge gate shut: a drained cave with Gate IV open is not solved", () => {
    const state = replay(sutroSluiceLogic, "amateur", sutroSluiceLogic.solution!("amateur").slice(0, 4));
    expect(state.levels.cave).toBe(0);
    expect(state.status).toBe("open");
    expect(suggestedGate(state)).toBe("g4");
  });

  it("sends a Master swell through an open surge gate on every third crank", () => {
    const script: SluiceAction[] = [
      { type: "fit_wheel" },
      { type: "turn", gate: "g4", open: true }, // crank 1
      { type: "turn", gate: "g3", open: true }, // crank 2: cave 4.5 → 3.5, Middle brim-full
      { type: "turn", gate: "g2", open: true }, // crank 3: swell (3 ft) + Middle (6 ft) = 9 ft
    ];
    const before = replay(sutroSluiceLogic, "master", script.slice(0, 3));
    expect(cranksUntilSurge(before)).toBe(1);
    const master = replay(sutroSluiceLogic, "master", script);
    expect(master.surge).toBe("entered");
    expect(master.overtoppedFt).toBe(3);
    expect(master.levels.cave).toBe(6.5);

    const amateur = replay(sutroSluiceLogic, "amateur", script);
    expect(amateur.surge).toBe("none");
    expect(amateur.overtoppedFt).toBe(0);
    expect(cranksUntilSurge(amateur)).toBe(0);
  });

  it("breaks a Master swell harmlessly on a shut surge gate", () => {
    const state = replay(sutroSluiceLogic, "master", [
      { type: "turn", gate: "g3", open: true },
      { type: "turn", gate: "g3", open: false },
      { type: "turn", gate: "g3", open: true },
    ]);
    expect(state.surge).toBe("blocked");
    expect(state.levels.west).toBe(4);
  });

  it("reads depths off the Roman tide marks", () => {
    expect(toRoman(9)).toBe("IX");
    expect(tideMarkReading(0)).toBe("dry");
    expect(tideMarkReading(4)).toBe("at mark IV");
    expect(tideMarkReading(4.5)).toBe("between marks IV and V");
    expect(tideMarkReading(0.5)).toBe("below mark I");
  });

  it("ignores every action once solved and returns the same object for a no-op", () => {
    const end = replay(sutroSluiceLogic, "master");
    expect(sutroSluiceLogic.reduce(end, { type: "turn", gate: "g1" })).toBe(end);
    const start = sutroSluiceLogic.create("amateur");
    expect(sutroSluiceLogic.reduce(start, { type: "turn", gate: "g2", open: false })).toBe(start);
  });
});
