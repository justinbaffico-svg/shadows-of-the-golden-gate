import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../../catA_electrical/kit/machine.js";
import {
  CAM_TRAIN,
  CONTRADICTION,
  GEAR_IDS,
  GEAR_TEETH,
  PRISM_STEP_DEG,
  PRISM_TARGET_DEG,
  TOKENS,
  TOKEN_IDS,
  glintStrength,
  isContradiction,
  isPrismAligned,
  isTrainCorrect,
  oracleLogic,
  prismErrorDeg,
  prismToleranceDeg,
  suggestedControls,
  trayGears,
  type GearId,
  type OracleAction,
  type OracleState,
} from "./logic.js";

const run = (state: OracleState, actions: readonly OracleAction[]) =>
  actions.reduce((current, action) => oracleLogic.reduce(current, action), state);

/** The canonical script up to (not including) the first action of the given type. */
function scriptUntil(mode: "amateur" | "master", type: OracleAction["type"]): readonly OracleAction[] {
  const script = oracleLogic.solution!(mode);
  return script.slice(0, script.findIndex((action) => action.type === type));
}

const seatAll = (order: readonly GearId[]): OracleAction[] =>
  order.map((gear, spindle) => ({ type: "seat_gear", gear, spindle }));

describe("Puzzle 18 — the hacked Golden Gate Oracle", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode} through all three locks`, () => {
      const end = replay(oracleLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.phase).toBe("clockwork");
      expect(end.spindles.map((gear) => (gear ? GEAR_TEETH[gear] : 0))).toEqual([17, 11, 23, 13, 19]);
      expect(end.fx.map((fx) => fx.cue)).toEqual(["sfx_oracle_servo_whir", "sfx_coin_slot_clink"]);
      expect(end.fx.every((fx) => Boolean(fx.say))).toBe(true);
    });
  }

  it("uses the 1907 combination from the story hint, with two decoy cams", () => {
    expect(CAM_TRAIN.map((gear) => GEAR_TEETH[gear])).toEqual([17, 11, 23, 13, 19]);
    expect(GEAR_IDS).toHaveLength(7);
    expect(GEAR_IDS.filter((gear) => !CAM_TRAIN.includes(gear)).map((gear) => GEAR_TEETH[gear]).sort()).toEqual([15, 21]);
    expect(new Set(Object.values(GEAR_TEETH)).size).toBe(7);
  });

  describe("lock I — the pinhole camera", () => {
    it("starts misaligned on both modes and reaches the target in whole detents", () => {
      for (const mode of SLEUTH_MODES) {
        const start = oracleLogic.create(mode);
        expect(start.phase).toBe("camera");
        expect(isPrismAligned(start)).toBe(false);
        expect(Math.abs(prismErrorDeg(start.prismAngle)) % PRISM_STEP_DEG).toBe(0);
      }
      expect(PRISM_TARGET_DEG % PRISM_STEP_DEG).toBe(0);
    });

    it("refuses to clamp a misaligned prism without penalty, as often as the sleuth likes", () => {
      const start = oracleLogic.create("master");
      const once = oracleLogic.reduce(start, { type: "clamp_prism" });
      expect(once.phase).toBe("camera");
      expect(once.status).toBe("open");
      expect(once.fx[0]?.cue).toBe("sfx_locked_latch_rattle");
      const twice = oracleLogic.reduce(once, { type: "clamp_prism" });
      expect(twice.fx).not.toBe(once.fx); // The caption replays.
    });

    it("forgives a few degrees on Amateur but wants the exact detent on Master", () => {
      expect(prismToleranceDeg("amateur")).toBeGreaterThan(prismToleranceDeg("master"));
      for (const mode of SLEUTH_MODES) {
        const nearly = run(oracleLogic.create(mode), scriptUntil(mode, "clamp_prism").slice(0, -1));
        expect(Math.abs(prismErrorDeg(nearly.prismAngle))).toBe(PRISM_STEP_DEG);
        const clamped = oracleLogic.reduce(nearly, { type: "clamp_prism" });
        expect(clamped.phase).toBe(mode === "amateur" ? "riddle" : "camera");
      }
    });

    it("wraps the mirror every half turn and brightens the glint toward alignment", () => {
      expect(prismErrorDeg(PRISM_TARGET_DEG)).toBe(0);
      expect(prismErrorDeg(PRISM_TARGET_DEG + 180)).toBe(0);
      expect(prismErrorDeg(PRISM_TARGET_DEG + 87)).toBe(87);
      expect(prismErrorDeg(PRISM_TARGET_DEG + 93)).toBe(-87);
      expect(glintStrength(PRISM_TARGET_DEG)).toBe(1);
      expect(glintStrength(PRISM_TARGET_DEG + 6)).toBeGreaterThan(glintStrength(PRISM_TARGET_DEG + 12));
      expect(glintStrength(PRISM_TARGET_DEG + 60)).toBe(0);
      const start = oracleLogic.create("amateur");
      const back = run(start, Array.from({ length: 5 }, (): OracleAction => ({ type: "turn_prism", direction: -1 })));
      expect(back.prismAngle).toBe(177);
    });

    it("ignores the later locks' controls", () => {
      const start = oracleLogic.create("amateur");
      expect(oracleLogic.reduce(start, { type: "pick_token", token: "quake_1906" })).toBe(start);
      expect(oracleLogic.reduce(start, { type: "crank" })).toBe(start);
    });
  });

  describe("lock II — the voice gatekeeper", () => {
    const atRiddle = (mode: "amateur" | "master") => run(oracleLogic.create(mode), scriptUntil(mode, "pick_token"));

    it("opens only on the contradictory Cliff House dates, in either order", () => {
      expect(TOKENS[CONTRADICTION[0]].year).toBe(1906);
      expect(TOKENS[CONTRADICTION[1]].year).toBe(1907);
      let winners = 0;
      for (const first of TOKEN_IDS) {
        for (const second of TOKEN_IDS) {
          if (first === second) continue;
          const end = run(atRiddle("master"), [
            { type: "pick_token", token: first },
            { type: "pick_token", token: second },
          ]);
          expect(end.phase === "clockwork").toBe(isContradiction(first, second));
          if (end.phase === "clockwork") winners += 1;
          else {
            expect(end.picked).toBeNull();
            expect(end.refusals).toBe(1);
            expect(end.status).toBe("open");
          }
        }
      }
      expect(winners).toBe(2);
    });

    it("lets a queued record be withdrawn and never runs out of refusals", () => {
      const start = atRiddle("amateur");
      expect(start.phase).toBe("riddle");
      const queued = oracleLogic.reduce(start, { type: "pick_token", token: "fort_1861" });
      expect(queued.picked).toBe("fort_1861");
      expect(oracleLogic.reduce(queued, { type: "pick_token", token: "fort_1861" }).picked).toBeNull();
      let state = start;
      for (let attempt = 0; attempt < 7; attempt += 1) {
        state = run(state, [
          { type: "pick_token", token: "baths_1896" },
          { type: "pick_token", token: "cable_1873" },
        ]);
        expect(state.fx[0]?.say).toBeTruthy();
      }
      expect(state.refusals).toBe(7);
      expect(state.status).toBe("open");
      expect(suggestedControls(state)).toEqual(["token:quake_1906", "token:fire_1907"]);
    });
  });

  describe("lock III — the 1907 cam train", () => {
    const atWorks = (mode: "amateur" | "master") => run(oracleLogic.create(mode), scriptUntil(mode, "seat_gear"));

    it("moves a cam between spindles and returns a displaced cam to the tray", () => {
      const start = atWorks("master");
      expect(trayGears(start)).toHaveLength(7);
      const seated = run(start, [
        { type: "seat_gear", gear: "g17", spindle: 0 },
        { type: "seat_gear", gear: "g21", spindle: 0 },
        { type: "seat_gear", gear: "g21", spindle: 3 },
      ]);
      expect(seated.spindles).toEqual([null, null, null, "g21", null]);
      expect(trayGears(seated)).toContain("g17");
      expect(oracleLogic.reduce(seated, { type: "seat_gear", gear: "g21", spindle: 3 })).toBe(seated);
      expect(oracleLogic.reduce(seated, { type: "seat_gear", gear: "g11", spindle: 5 })).toBe(seated);
      expect(oracleLogic.reduce(seated, { type: "unseat_gear", spindle: 0 })).toBe(seated);
      expect(oracleLogic.reduce(seated, { type: "unseat_gear", spindle: 3 }).spindles[3]).toBeNull();
    });

    it("lets the crank spin free on an incomplete train", () => {
      const partial = run(atWorks("amateur"), [{ type: "seat_gear", gear: "g17", spindle: 0 }, { type: "crank" }]);
      expect(partial.status).toBe("open");
      expect(partial.spindles[0]).toBe("g17");
      expect(partial.cranks).toBe(1);
    });

    it("jams a wrong train: Master loses every cam, Amateur keeps the right ones", () => {
      const wrong: readonly GearId[] = ["g17", "g11", "g21", "g13", "g15"];
      const master = run(atWorks("master"), [...seatAll(wrong), { type: "crank" }]);
      expect(master.status).toBe("open");
      expect(master.spindles).toEqual([null, null, null, null, null]);
      expect(master.fx[0]).toMatchObject({ cue: "sfx_locked_latch_rattle", rumble: "cannon_gear_grind" });

      const amateur = run(atWorks("amateur"), [...seatAll(wrong), { type: "crank" }]);
      expect(amateur.spindles).toEqual(["g17", "g11", null, "g13", null]);
      expect(suggestedControls(amateur)).toEqual(["gear:g23", "spindle:2"]);
      // Still winnable after any number of jams.
      const fixed = run(amateur, [
        { type: "seat_gear", gear: "g23", spindle: 2 },
        { type: "seat_gear", gear: "g19", spindle: 4 },
      ]);
      expect(isTrainCorrect(fixed)).toBe(true);
      expect(suggestedControls(fixed)).toEqual(["crank"]);
      expect(oracleLogic.reduce(fixed, { type: "crank" }).status).toBe("solved");
    });

    it("rejects the right cams in the wrong order", () => {
      const reversed = [...CAM_TRAIN].reverse();
      expect(run(atWorks("master"), [...seatAll(reversed), { type: "crank" }]).status).toBe("open");
    });
  });

  it("ignores every action once solved", () => {
    const end = replay(oracleLogic, "master");
    expect(oracleLogic.reduce(end, { type: "crank" })).toBe(end);
    expect(oracleLogic.reduce(end, { type: "unseat_gear", spindle: 0 })).toBe(end);
  });
});
