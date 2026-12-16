import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../kit/machine.js";
import {
  FUSE_RATING,
  LOAD_IDS,
  fuseBoxLogic,
  isBlown,
  isEnergised,
  isMotorBraked,
  loadAmps,
  riserDemandAmps,
  riserFuse,
  suggestedControls,
  type FuseBoxAction,
} from "./logic.js";

describe("Puzzle 01 — Victorian fuse & knife-switch box", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode} with the canonical 20A / 30A arrangement`, () => {
      const end = replay(fuseBoxLogic, mode);
      expect(end.status).toBe("solved");
      expect(FUSE_RATING[riserFuse(end, "a")]).toBe(20);
      expect(FUSE_RATING[riserFuse(end, "b")]).toBe(30);
      expect(riserDemandAmps(end, "a")).toBeCloseTo(18);
      expect(riserDemandAmps(end, "b")).toBeCloseTo(25);
      expect(end.blown).toEqual([]);
    });
  }

  it("matches the clue: the 1,650W dumbwaiter motor draws 15A at 110V", () => {
    expect(loadAmps("motor")).toBeCloseTo(15);
  });

  it("starts with every circuit open and nothing blown", () => {
    const start = fuseBoxLogic.create("master");
    expect(start.status).toBe("open");
    expect(LOAD_IDS.every((load) => !isEnergised(start, load))).toBe(true);
  });

  it("blows an overloaded riser fuse, darkens the riser, and lets it be re-threaded", () => {
    const script: FuseBoxAction[] = [
      { type: "throw", load: "sconces", to: "a" }, // 10A on the 10A fuse: holds
      { type: "throw", load: "chandelier", to: "a" }, // 18A: pop
    ];
    const popped = replay(fuseBoxLogic, "amateur", script);
    expect(isBlown(popped, "f10a")).toBe(true);
    expect(isEnergised(popped, "sconces")).toBe(false);
    expect(popped.fx.some((fx) => fx.cue === "sfx_glass_fuse_blow")).toBe(true);
    expect(suggestedControls(popped)).toEqual(["socket:riser_a"]);

    // Re-threading it while the riser is still overloaded just blows it again: never a dead end.
    const again = fuseBoxLogic.reduce(popped, { type: "tap_socket", socket: "riser_a" });
    expect(isBlown(again, "f10a")).toBe(true);
    const opened = fuseBoxLogic.reduce(again, { type: "throw", load: "chandelier", to: "off" });
    const mended = fuseBoxLogic.reduce(opened, { type: "tap_socket", socket: "riser_a" });
    expect(mended.blown).toEqual([]);
    expect(isEnergised(mended, "sconces")).toBe(true);
  });

  it("keeps the motor braked until its brake coil shares the riser", () => {
    const state = replay(fuseBoxLogic, "master", [
      { type: "cycle_fuse", socket: "riser_b", direction: 1 },
      { type: "throw", load: "motor", to: "b" },
      { type: "throw", load: "brake", to: "a" },
    ]);
    expect(FUSE_RATING[riserFuse(state, "b")]).toBe(30);
    expect(isMotorBraked(state)).toBe(true);
    expect(isMotorBraked(fuseBoxLogic.reduce(state, { type: "throw", load: "brake", to: "b" }))).toBe(false);
  });

  it("accepts the alternative balance (chandelier on the motor riser at exactly 30A)", () => {
    const end = replay(fuseBoxLogic, "master", [
      { type: "tap_socket", socket: "rack_1" },
      { type: "tap_socket", socket: "riser_b" },
      { type: "throw", load: "motor", to: "b" },
      { type: "throw", load: "brake", to: "b" },
      { type: "throw", load: "chandelier", to: "b" },
      { type: "throw", load: "sconces", to: "a" },
      { type: "throw", load: "hall", to: "a" },
    ]);
    // Riser A still carries the 10A fuse: 13A blows it, so this is not solved yet.
    expect(end.status).toBe("open");
    const fixed = replay(fuseBoxLogic, "master", [
      { type: "tap_socket", socket: "rack_1" },
      { type: "tap_socket", socket: "riser_b" },
      { type: "tap_socket", socket: "rack_4" },
      { type: "tap_socket", socket: "riser_a" },
      { type: "throw", load: "motor", to: "b" },
      { type: "throw", load: "brake", to: "b" },
      { type: "throw", load: "chandelier", to: "b" },
      { type: "throw", load: "sconces", to: "a" },
      { type: "throw", load: "hall", to: "a" },
    ]);
    expect(fixed.status).toBe("solved");
  });

  it("ignores every action once solved", () => {
    const end = replay(fuseBoxLogic, "amateur");
    expect(fuseBoxLogic.reduce(end, { type: "throw", load: "hall", to: "off" })).toBe(end);
  });
});
