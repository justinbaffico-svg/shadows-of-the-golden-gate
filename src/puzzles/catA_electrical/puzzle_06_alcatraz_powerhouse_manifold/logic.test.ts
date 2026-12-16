import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../kit/machine.js";
import {
  PRESSURE_MAX,
  SWITCH_IDS,
  VALVE_IDS,
  inSyncWindow,
  isRouteClear,
  isScopeLive,
  isSteamBalanced,
  needleSpeed,
  phaseError,
  powerhouseLogic,
  suggestedControls,
  syncWindowDeg,
  valveEffect,
  type PowerhouseAction,
  type PowerhouseState,
} from "./logic.js";

const { create, reduce } = powerhouseLogic;
const solution = powerhouseLogic.solution!;

function run(state: PowerhouseState, actions: readonly PowerhouseAction[]): PowerhouseState {
  return actions.reduce(reduce, state);
}

/** Everything in the winning script except the final sweep and button press. */
function prepared(mode: "amateur" | "master"): PowerhouseState {
  const script = solution(mode).filter((action) => action.type !== "tick" && action.type !== "press_sync");
  return run(create(mode), script);
}

describe("Puzzle 06 — Alcatraz powerhouse manifold & synchroscope", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode}: fuse, equalised steam, clear route, press at twelve`, () => {
      const script = solution(mode);
      const ready = run(create(mode), script.slice(0, -1));
      expect(ready.status).toBe("open");
      expect(ready.fuseSeated).toBe(true);
      expect(isSteamBalanced(ready)).toBe(true);
      expect(isRouteClear(ready)).toBe(true);
      expect(inSyncWindow(ready)).toBe(true);
      expect(phaseError(ready)).toBeLessThanOrEqual(syncWindowDeg(mode));
      const end = replay(powerhouseLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.fx[0]?.cue).toBe("sfx_synchroscope_breaker_lock");
    });
  }

  it("makes Master brisker and narrower than Amateur", () => {
    expect(syncWindowDeg("master")).toBeLessThan(syncWindowDeg("amateur"));
    expect(needleSpeed(prepared("master"))).toBeGreaterThan(needleSpeed(prepared("amateur")));
  });

  it("keeps Amateur valves independent and couples them on Master", () => {
    expect(valveEffect("amateur", "a")).toEqual([12, 0]);
    expect(valveEffect("amateur", "b")).toEqual([0, 12]);
    expect(valveEffect("master", "a")).toEqual([12, -4]);
    expect(valveEffect("master", "b")).toEqual([-4, 12]);
    const start = create("master");
    const turned = reduce(start, { type: "turn_valve", valve: "a", direction: -1 });
    expect(turned.pressure).toEqual({ a: 120, b: 64 });
  });

  it("can always undo a valve turn, and jams at the stops instead of clamping (no dead ends)", () => {
    for (const mode of SLEUTH_MODES) {
      for (const valve of VALVE_IDS) {
        const start = create(mode);
        const there = reduce(start, { type: "turn_valve", valve, direction: 1 });
        const back = reduce(there, { type: "turn_valve", valve, direction: -1 });
        expect(back.pressure).toEqual(start.pressure);
      }
    }
    let state = create("amateur");
    for (let i = 0; i < 20; i += 1) state = reduce(state, { type: "turn_valve", valve: "a", direction: 1 });
    expect(state.pressure.a).toBeLessThanOrEqual(PRESSURE_MAX);
    expect(state.pressure.b).toBe(60);
    expect(state.fx[0]?.say).toMatch(/hard against its stop/);
  });

  it("needs two pulls on the salt-seized blades", () => {
    const start = create("amateur");
    const first = reduce(start, { type: "pull_switch", id: "diesel" });
    expect(first.closed.diesel).toBe(false);
    expect(first.fx[0]?.cue).toBe("sfx_locked_latch_rattle");
    const second = reduce(first, { type: "pull_switch", id: "diesel" });
    expect(second.closed.diesel).toBe(true);
    // An unseized blade moves on the first pull.
    expect(reduce(start, { type: "pull_switch", id: "exciter" }).closed.exciter).toBe(true);
  });

  it("keeps the synchroscope dead until fuse, diesel and exciter are all in", () => {
    const noFuse = run(create("amateur"), [
      { type: "pull_switch", id: "diesel" },
      { type: "pull_switch", id: "diesel" },
      { type: "pull_switch", id: "exciter" },
    ]);
    expect(isScopeLive(noFuse)).toBe(false);
    const parked = run(noFuse, [{ type: "tick", dtMs: 500 }]);
    expect(parked.phaseDeg).toBe(noFuse.phaseDeg);
    const dead = reduce(parked, { type: "press_sync" });
    expect(dead.status).toBe("open");
    expect(dead.trips).toBe(0);
    const live = reduce(parked, { type: "seat_fuse" });
    expect(isScopeLive(live)).toBe(true);
    expect(run(live, [{ type: "tick", dtMs: 500 }]).phaseDeg).not.toBe(live.phaseDeg);
  });

  it("makes the needle race while the steam lines are unequal", () => {
    const balanced = prepared("amateur");
    const unequal = reduce(balanced, { type: "turn_valve", valve: "a", direction: 1 });
    expect(isSteamBalanced(unequal)).toBe(false);
    expect(needleSpeed(unequal)).toBeGreaterThan(needleSpeed(balanced));
  });

  it("trips out (retry, never a failure) for bad phase, unequal steam, or a grounded feeder", () => {
    const ready = prepared("master");
    expect(inSyncWindow(ready)).toBe(false); // Needle parked at 200 degrees.
    const badPhase = reduce(ready, { type: "press_sync" });
    expect(badPhase.status).toBe("open");
    expect(badPhase.trips).toBe(1);
    expect(badPhase.fx[0]?.say).toMatch(/Out of phase/);

    const unequal = reduce(reduce(ready, { type: "turn_valve", valve: "x", direction: 1 }), { type: "press_sync" });
    expect(unequal.fx[0]?.say).toMatch(/steam lines are unequal/);

    const grounded = reduce(reduce(ready, { type: "pull_switch", id: "dock" }), { type: "press_sync" });
    expect(grounded.fx[0]?.say).toMatch(/Dock Tower feeder/);
    expect(grounded.status).toBe("open");

    // After any number of trips the canonical finish still works.
    const sweep = solution("master").filter((action) => action.type === "tick");
    expect(run(badPhase, [...sweep, { type: "press_sync" }]).status).toBe("solved");
  });

  it("pulses once each time the live needle passes twelve o'clock", () => {
    let state = prepared("amateur");
    let pulses = 0;
    for (let i = 0; i < 200; i += 1) {
      state = reduce(state, { type: "tick", dtMs: 50 });
      if (state.fx.some((fx) => fx.rumble === "brass_tumbler_click")) pulses += 1;
    }
    // 10 s at 80 deg/s from 200 degrees: crossings at 2.0 s and 6.5 s.
    expect(pulses).toBe(2);
    expect(state.zeroCount).toBe(2);
  });

  it("walks the Amateur hint through fuse, valves, blades and button", () => {
    const start = create("amateur");
    expect(suggestedControls(start)).toEqual(["fuse"]);
    const fused = reduce(start, { type: "seat_fuse" });
    expect(suggestedControls(fused)).toContain("valve:a");
    const ready = prepared("amateur");
    expect(suggestedControls(ready)).toEqual(["sync"]);
    const wrong = reduce(ready, { type: "pull_switch", id: "citadel" });
    expect(suggestedControls(wrong)).toEqual(["switch:citadel"]);
    expect(SWITCH_IDS).toHaveLength(5);
  });

  it("is deterministic and ignores every action once solved", () => {
    expect(replay(powerhouseLogic, "master")).toEqual(replay(powerhouseLogic, "master"));
    const end = replay(powerhouseLogic, "amateur");
    expect(reduce(end, { type: "tick", dtMs: 16 })).toBe(end);
    expect(reduce(end, { type: "press_sync" })).toBe(end);
  });
});
