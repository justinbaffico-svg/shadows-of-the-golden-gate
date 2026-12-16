import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../kit/machine.js";
import {
  BRUSH_NEUTRAL,
  TARGET_VOLTS,
  TRIM_RANGE,
  bandVolts,
  dynamoBalancerLogic,
  inBand,
  isArmed,
  sparkLevel,
  spikeActive,
  suggestedControls,
  voltsOf,
  type DynamoAction,
  type DynamoState,
} from "./logic.js";

const { create, reduce } = dynamoBalancerLogic;
const solution = dynamoBalancerLogic.solution!;

function run(state: DynamoState, actions: readonly DynamoAction[]): DynamoState {
  return actions.reduce(reduce, state);
}

function ticks(totalMs: number, stepMs = 50): DynamoAction[] {
  return Array.from({ length: Math.round(totalMs / stepMs) }, () => ({ type: "tick", dtMs: stepMs }) as const);
}

describe("Puzzle 04 — 1907 Edison bipolar dynamo balancer", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode}: both needles inside the band at 115 V, then the switch holds`, () => {
      const script = solution(mode);
      const armed = run(create(mode), script.slice(0, -1));
      expect(armed.status).toBe("open");
      expect(isArmed(armed)).toBe(true);
      for (const dynamo of ["a", "b"] as const) {
        expect(Math.abs(voltsOf(armed, dynamo) - TARGET_VOLTS)).toBeLessThanOrEqual(bandVolts(mode));
        expect(sparkLevel(armed, dynamo)).toBe(0);
      }
      const end = replay(dynamoBalancerLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.fx.some((fx) => fx.cue === "sfx_knife_switch_clunk")).toBe(true);
    });
  }

  it("gives Master a narrower band than Amateur", () => {
    expect(bandVolts("master")).toBeLessThan(bandVolts("amateur"));
  });

  it("starts unbalanced: Dynamo B is dead until its carbon brushes are seated", () => {
    const start = create("amateur");
    expect(voltsOf(start, "b")).toBe(0);
    expect(isArmed(start)).toBe(false);
    expect(suggestedControls(start)).toEqual(["seat"]);
    const seated = reduce(start, { type: "seat_brushes" });
    expect(voltsOf(seated, "b")).toBeGreaterThan(40);
    expect(reduce(seated, { type: "seat_brushes" })).toBe(seated);
  });

  it("kicks the breaker back out when thrown out of band: a retry, never a failure", () => {
    const start = create("master");
    const kicked = reduce(start, { type: "throw" });
    expect(kicked.status).toBe("open");
    expect(kicked.kicks).toBe(1);
    expect(kicked.kickMs).toBeGreaterThan(0);
    expect(kicked.fx[0]?.say).toMatch(/kicks straight back out/);
    // The recoil decays and the puzzle is still winnable afterwards.
    const recovered = run(kicked, [...ticks(1000), ...solution!("master")]);
    expect(recovered.status).toBe("solved");
  });

  it("costs volts and sparks when the brushes sit off the neutral point", () => {
    const base = run(create("amateur"), solution("amateur").slice(0, -1));
    const before = voltsOf(base, "a");
    const off = run(base, [
      { type: "trim", dynamo: "a", part: "brush", direction: 1 },
      { type: "trim", dynamo: "a", part: "brush", direction: 1 },
    ]);
    expect(off.trims.a.brush).toBe(BRUSH_NEUTRAL.a + 2);
    expect(sparkLevel(off, "a")).toBe(2);
    expect(voltsOf(off, "a")).toBeCloseTo(before - 6, 5);
    expect(off.fx.some((fx) => fx.cue === "sfx_electric_arc_buzz")).toBe(true);
  });

  it("raises volts with governor speed and with field strength", () => {
    const seated = reduce(create("amateur"), { type: "seat_brushes" });
    const faster = reduce(seated, { type: "trim", dynamo: "b", part: "governor", direction: 1 });
    const stronger = reduce(seated, { type: "trim", dynamo: "b", part: "field", direction: 1 });
    expect(voltsOf(faster, "b")).toBeGreaterThan(voltsOf(seated, "b"));
    expect(voltsOf(stronger, "b")).toBeGreaterThan(voltsOf(seated, "b"));
  });

  it("stops every trim at its mechanical limit (same object back)", () => {
    let state = create("amateur");
    for (let i = 0; i < 60; i += 1) state = reduce(state, { type: "trim", dynamo: "a", part: "field", direction: 1 });
    expect(state.trims.a.field).toBe(TRIM_RANGE.field.max);
    expect(reduce(state, { type: "trim", dynamo: "a", part: "field", direction: 1 })).toBe(state);
  });

  it("keeps silent ticks silent and never spikes on Amateur", () => {
    let state = create("amateur");
    for (const action of ticks(40_000, 100)) {
      state = reduce(state, action);
      expect(spikeActive(state)).toBe(false);
      expect(state.fx).toEqual([]);
    }
    expect(state.elapsedMs).toBe(40_000);
  });

  it("announces Master storm load spikes, sags both machines, and lets them be trimmed out", () => {
    const balanced = run(create("master"), solution("master").slice(0, -1));
    const captions: string[] = [];
    let state = balanced;
    let duringSpike: DynamoState | undefined;
    for (const action of ticks(16_000)) {
      state = reduce(state, action);
      for (const fx of state.fx) if (fx.say) captions.push(fx.say);
      if (spikeActive(state) && !duringSpike) duringSpike = state;
    }
    expect(captions.some((line) => /arcade lamps upstairs flare/.test(line))).toBe(true);
    expect(captions.some((line) => /surge passes/.test(line))).toBe(true);
    expect(duringSpike).toBeDefined();
    const spiking = duringSpike as DynamoState;
    expect(isArmed(spiking)).toBe(false);
    expect(sparkLevel(spiking, "a")).toBe(1);

    // Simultaneous brush + rheostat trim rides the surge out: brushes follow the shifted
    // neutral point, then each rheostat walks up a stud or two until the needle is back in band.
    let trimmed = run(spiking, [
      { type: "trim", dynamo: "a", part: "brush", direction: 1 },
      { type: "trim", dynamo: "b", part: "brush", direction: 1 },
    ]);
    expect(sparkLevel(trimmed, "a")).toBe(0);
    expect(sparkLevel(trimmed, "b")).toBe(0);
    for (const dynamo of ["a", "b"] as const) {
      let studs = 0;
      while (!inBand(trimmed, dynamo) && studs < 4) {
        trimmed = reduce(trimmed, { type: "trim", dynamo, part: "field", direction: 1 });
        studs += 1;
      }
      expect(studs).toBeGreaterThan(0);
      expect(inBand(trimmed, dynamo)).toBe(true);
    }
    expect(spikeActive(trimmed)).toBe(true);
    expect(reduce(trimmed, { type: "throw" }).status).toBe("solved");
  });

  it("is deterministic and ignores every action once solved", () => {
    expect(replay(dynamoBalancerLogic, "master")).toEqual(replay(dynamoBalancerLogic, "master"));
    const end = replay(dynamoBalancerLogic, "amateur");
    expect(reduce(end, { type: "tick", dtMs: 16 })).toBe(end);
    expect(reduce(end, { type: "trim", dynamo: "a", part: "field", direction: -1 })).toBe(end);
  });
});
