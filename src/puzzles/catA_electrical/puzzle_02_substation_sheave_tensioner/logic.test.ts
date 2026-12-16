import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../kit/machine.js";
import {
  COUNTERWEIGHT_MAX_LBS,
  COUNTERWEIGHT_MIN_LBS,
  COUNTERWEIGHT_STEP_LBS,
  PULLEY_IDS,
  PULLEY_RATIO,
  RELAY_IDS,
  TARGET_TENSION_LBS,
  busLoadAmps,
  engagedPulleys,
  feederInterlock,
  relayBoardOrder,
  slipReason,
  substationLogic,
  suggestedControls,
  tensionLbs,
  type SubstationAction,
  type SubstationState,
} from "./logic.js";

const ISOLATE: SubstationAction[] = [
  { type: "relay", relay: "feeder_1" },
  { type: "relay", relay: "feeder_2" },
  { type: "relay", relay: "feeder_3" },
  { type: "relay", relay: "main" },
];

describe("Puzzle 02 — 600V substation & sheave tensioner", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode}: feeders 1-3, main, rope over A-C-E at 14,500 lbs`, () => {
      const end = replay(substationLogic, mode);
      expect(end.status).toBe("solved");
      expect(engagedPulleys(end)).toEqual(["A", "C", "E"]);
      expect(tensionLbs(end)).toBe(TARGET_TENSION_LBS);
      expect(end.fx.some((fx) => fx.cue !== undefined && fx.say !== undefined)).toBe(true);
    });

    it(`mounts all four relays on the ${mode} board`, () => {
      expect([...relayBoardOrder(mode)].sort()).toEqual([...RELAY_IDS].sort());
    });
  }

  it("hides the service order on Master (relays remounted out of sequence)", () => {
    expect(relayBoardOrder("master")).not.toEqual(relayBoardOrder("amateur"));
  });

  it("triggers the 600V arc hazard when MAIN is pulled under load", () => {
    for (const prefix of [[], ISOLATE.slice(0, 1), ISOLATE.slice(0, 2)]) {
      const end = replay(substationLogic, "amateur", [...prefix, { type: "relay", relay: "main" }]);
      expect(end.status).toBe("failed");
      expect(end.fx[0]?.cue).toBe("sfx_electric_arc_buzz");
      expect(end.fx[0]?.rumble).toBe("electric_arc_buzz");
      // Frozen: nothing moves after the arc.
      expect(substationLogic.reduce(end, { type: "relay", relay: "feeder_1" })).toBe(end);
    }
  });

  it("opens MAIN safely only on a dead bus, then unlocks the sheave pit", () => {
    const start = substationLogic.create("master");
    expect(busLoadAmps(start)).toBe(540);
    const isolated = replay(substationLogic, "master", ISOLATE);
    expect(isolated.status).toBe("open");
    expect(isolated.stage).toBe("tension");
    expect(busLoadAmps(isolated)).toBe(0);
    // Relays are locked out once isolated.
    expect(substationLogic.reduce(isolated, { type: "relay", relay: "feeder_1" })).toBe(isolated);
  });

  it("enforces the interlock bar: feeders trip I → II → III and re-close in reverse, never failing", () => {
    const start = substationLogic.create("amateur");
    expect(feederInterlock(start, "feeder_1")).toBeNull();
    expect(feederInterlock(start, "feeder_2")).toBe("feeder_1");
    const refused = substationLogic.reduce(start, { type: "relay", relay: "feeder_3" });
    expect(refused.status).toBe("open");
    expect(refused.relays).toEqual(start.relays);
    expect(refused.refusals).toBe(1);
    expect(refused.lastRefused).toBe("relay:feeder_3");

    const two = replay(substationLogic, "amateur", ISOLATE.slice(0, 2));
    // Feeder I cannot re-close while feeder II is open; feeder II can.
    expect(substationLogic.reduce(two, { type: "relay", relay: "feeder_1" }).relays.feeder_1).toBe(false);
    expect(substationLogic.reduce(two, { type: "relay", relay: "feeder_2" }).relays.feeder_2).toBe(true);
  });

  it("ignores sheave-pit controls until the bus is isolated", () => {
    const start = substationLogic.create("amateur");
    expect(substationLogic.reduce(start, { type: "pulley", pulley: "A" })).toBe(start);
    expect(substationLogic.reduce(start, { type: "trim", direction: 1 })).toBe(start);
    expect(substationLogic.reduce(start, { type: "clutch" })).toBe(start);
  });

  it("has exactly one rig that holds: A-C-E at a 5,000 lb counterweight", () => {
    const base = replay(substationLogic, "master", ISOLATE);
    const winners: string[] = [];
    for (let mask = 0; mask < 1 << PULLEY_IDS.length; mask += 1) {
      for (let lbs = COUNTERWEIGHT_MIN_LBS; lbs <= COUNTERWEIGHT_MAX_LBS; lbs += COUNTERWEIGHT_STEP_LBS) {
        const pulleys = Object.fromEntries(
          PULLEY_IDS.map((pulley, index) => [pulley, (mask & (1 << index)) !== 0]),
        ) as SubstationState["pulleys"];
        const rig: SubstationState = { ...base, pulleys, counterweightLbs: lbs };
        if (substationLogic.reduce(rig, { type: "clutch" }).status === "solved") {
          winners.push(`${engagedPulleys(rig).join("")}@${lbs}`);
        }
      }
    }
    expect(winners).toEqual(["ACE@5000"]);
    expect(5000 * (1 + PULLEY_RATIO.A + PULLEY_RATIO.C + PULLEY_RATIO.E)).toBeCloseTo(TARGET_TENSION_LBS);
  });

  it("slips (without failing) on too few wraps, neighbouring idlers or the wrong tension", () => {
    const pit = replay(substationLogic, "amateur", ISOLATE);
    expect(slipReason(pit)).toBe("too_few_wraps");
    const slipped = substationLogic.reduce(pit, { type: "clutch" });
    expect(slipped.status).toBe("open");
    expect(slipped.lastRefused).toBe("clutch");

    const crowded = substationLogic.reduce(pit, { type: "pulley", pulley: "C" });
    expect(slipReason(crowded)).toBe("neighbouring_idlers");

    const routed = replay(substationLogic, "amateur", [
      ...ISOLATE,
      { type: "pulley", pulley: "B" },
      { type: "pulley", pulley: "D" },
      { type: "pulley", pulley: "A" },
      { type: "pulley", pulley: "C" },
      { type: "pulley", pulley: "E" },
    ]);
    expect(slipReason(routed)).toBeNull();
    const slack = substationLogic.reduce(routed, { type: "clutch" });
    expect(slack.status).toBe("open");
    expect(slack.fx[0]?.say).toContain("10,150");
    expect(suggestedControls(routed)).toEqual(["trim"]);
  });

  it("clamps the counterweight trim and treats the limits as no-ops", () => {
    let state = replay(substationLogic, "master", ISOLATE);
    for (let i = 0; i < 40; i += 1) state = substationLogic.reduce(state, { type: "trim", direction: 1 });
    expect(state.counterweightLbs).toBe(COUNTERWEIGHT_MAX_LBS);
    expect(substationLogic.reduce(state, { type: "trim", direction: 1 })).toBe(state);
  });

  it("walks the Amateur hint shimmer through the safe order", () => {
    const start = substationLogic.create("amateur");
    expect(suggestedControls(start)).toEqual(["relay:feeder_1"]);
    expect(suggestedControls(replay(substationLogic, "amateur", ISOLATE.slice(0, 3)))).toEqual(["relay:main"]);
    expect(suggestedControls(replay(substationLogic, "amateur", ISOLATE))).toEqual([
      "pulley:A",
      "pulley:B",
      "pulley:C",
      "pulley:D",
      "pulley:E",
    ]);
  });
});
