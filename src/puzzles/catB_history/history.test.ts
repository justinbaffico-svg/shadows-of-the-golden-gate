import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { CANONICAL_PUZZLES, type SleuthMode } from "../../contracts/puzzles.js";
import {
  FLASH_ORDER,
  SHUTTER_REARM_MS,
  cutterFlashVisible,
  HORN_SAMPLES,
  SLUG_MASS,
  SLUG_VOLUMES,
  hazardLimit,
  initialHistory,
  opticalFocus,
  rangePosition,
  reduceHistory,
  type HistoryAction,
  type HistoryNumber,
  type HistoryState,
} from "./model.js";
import { historyPuzzleLoaders } from "./index.js";

function rig(number: HistoryNumber, mode: SleuthMode) {
  let state = initialHistory(number, mode);
  return {
    get state() {
      return state;
    },
    act(action: HistoryAction) {
      state = reduceHistory(state, action);
    },
    press(index: number) {
      state = reduceHistory(state, { type: "press", index });
    },
    turn(index: number, amount: number) {
      for (let n = 0; n < Math.abs(amount); n += 1) {
        state = reduceHistory(state, {
          type: "turn",
          index,
          delta: Math.sign(amount),
        });
      }
    },
    tick(ms: number) {
      state = reduceHistory(state, { type: "tick", ms });
    },
  };
}

for (const mode of ["amateur", "master"] as const) {
  describe(`${mode} history mechanisms`, () => {
    it("requires ordered tape and correct relative cipher rings", () => {
      const r = rig(7, mode);
      r.turn(4, 6);
      r.press(5);
      expect(r.state.status).toBe("playing");
      r.act({ type: "swap", from: 0, to: 1 });
      r.press(1);
      r.press(2);
      r.press(5);
      expect(r.state.status).toBe("solved");
      expect(r.state.message).toBe("BASTION—SOUTH—TIER");
    });

    it("measures and identifies three independent echoes before triangulating", () => {
      const r = rig(8, mode);
      r.turn(2, 12);
      r.press(4);
      expect(r.state.status).toBe("playing");
      for (let sample = 0; sample < 3; sample += 1) {
        if (sample) {
          r.turn(0, 1);
          r.turn(1, 1);
        }
        r.press(3);
        r.tick(200);
        r.press(3);
        expect(r.state.marked).not.toContain(sample);
        r.press(3);
        r.tick(HORN_SAMPLES[sample]!.delay);
        r.press(3);
        expect(r.state.marked).toContain(sample);
      }
      const position = rangePosition(r.state)!;
      expect(position.x).toBeCloseTo(-566.61077, 3);
      expect(position.y).toBeCloseTo(510.17863, 3);
      expect(position.bearing).toBeCloseTo(312, 5);
      r.press(4);
      expect(r.state.status).toBe("solved");
    });

    it("requires both cannon quoins and the calibrated traverse", () => {
      const r = rig(9, mode);
      r.turn(0, 12);
      r.press(1);
      r.press(3);
      expect(r.state.status).toBe("playing");
      r.press(2);
      r.press(3);
      expect(r.state.status).toBe("solved");
    });

    it("rigs magazine leverage in order and lifts gently before deadline", () => {
      const r = rig(10, mode);
      r.press(4);
      expect(r.state.values[4]).toBe(0);
      r.press(5);
      r.press(2);
      expect(r.state.stage).toBe(0);
      for (let part = 0; part < 4; part += 1) r.press(part);
      for (let detent = 0; detent < 6; detent += 1) {
        r.tick(550);
        r.press(4);
      }
      expect(r.state.status).toBe("solved");
      expect(r.state.elapsed).toBeLessThan(hazardLimit(r.state));
    });

    it("resolves both lenses and plots all five coastal signals in order", () => {
      const r = rig(11, mode);
      r.press(3);
      r.press(6);
      expect(r.state.stage).toBe(0);
      r.turn(0, 8);
      r.turn(1, 3);
      r.turn(2, -3);
      expect(opticalFocus(r.state)).toBe(true);
      r.press(3);
      r.press(4); // Wrong first coordinate A-11.
      expect(r.state.marked).toHaveLength(0);
      for (const point of FLASH_ORDER) {
        r.tick(SHUTTER_REARM_MS);
        r.press(4 + point);
      }
      expect(r.state.marked).toEqual(FLASH_ORDER);
      expect(r.state.status).toBe("solved");
    });

    it("takes one coordinate per flash and clears the chart to replay a missed signal", () => {
      const r = rig(11, mode);
      r.turn(0, 8);
      r.turn(1, 3);
      r.turn(2, -3);
      r.press(3);
      r.press(6);
      r.press(3); // Replay cannot reopen a spent flash.
      r.press(4);
      expect(r.state.marked).toEqual([2]);
      expect(cutterFlashVisible(r.state)).toBe(false);
      r.tick(SHUTTER_REARM_MS);
      r.press(8); // The second signal is A-11.
      expect(r.state.marked).toEqual([]);
      expect(r.state.stage).toBe(0);
      expect(cutterFlashVisible(r.state)).toBe(false);
      for (let press = 0; press < 25; press++) {
        r.tick(SHUTTER_REARM_MS);
        r.press(4 + press % 5);
        expect(r.state.status).toBe("playing");
      }
    });

    it("requires distinct ascending chimes on inward focal plinths", () => {
      const r = rig(12, mode);
      r.press(8);
      r.press(1);
      r.press(12);
      expect(r.state.status).toBe("playing");
      for (let tone = 0; tone < 4; tone += 1) {
        r.press(8 + tone);
        r.press(tone * 2);
      }
      expect(r.state.values[1]).toBe(-1); // Chime moved, never duplicated.
      r.press(12);
      expect(r.state.status).toBe("solved");
    });

    it("assays all eight indistinguishable slugs and opens the coupled rings", () => {
      const r = rig(13, mode);
      r.press(15);
      const genuine = SLUG_VOLUMES.map((volume, slug) => ({
        slug,
        density: SLUG_MASS / volume,
      }))
        .filter(({ density }) => Math.abs(density - 17.4) < 0.1)
        .map(({ slug }) => slug);
      expect(genuine).toHaveLength(7);
      for (let slug = 0; slug < 8; slug += 1) {
        r.press(slug);
        r.press(8);
        r.press(9);
        if (genuine.includes(slug)) r.press(10);
        else r.press(11);
      }
      expect(r.state.placed).toHaveLength(7);
      expect(r.state.status).toBe("playing");
      r.turn(14, -1); // Sentinel cannot turn while the horizon is broken.
      expect(r.state.values[6]).toBe(45);
      r.turn(12, -2);
      expect(r.state.values.slice(4, 6)).toEqual([0, 30]);
      r.turn(13, -2);
      r.turn(14, -3);
      expect(r.state.status).toBe("solved");
    });

    it("fails safely on unsecured canister, rushed pulls, counterfeit and tide", () => {
      const loose = rig(10, mode);
      loose.press(5);
      loose.press(3);
      expect(loose.state.status).toBe("failed");
      const rushed = rig(10, mode);
      rushed.press(5);
      for (let i = 0; i < 4; i += 1) rushed.press(i);
      for (let i = 0; i < 4; i += 1) rushed.press(4);
      expect(rushed.state.status).toBe("failed");
      const counterfeit = rig(13, mode);
      counterfeit.press(15);
      counterfeit.press(5);
      counterfeit.press(8);
      counterfeit.press(9);
      counterfeit.press(10);
      expect(counterfeit.state.status).toBe("failed");
      for (const number of [10, 13] as const) {
        const timed = rig(number, mode);
        timed.press(number === 10 ? 5 : 15);
        timed.tick(hazardLimit(timed.state));
        expect(timed.state.status).toBe("failed");
        const terminal = timed.state;
        timed.press(0);
        timed.tick(1000);
        expect(timed.state).toBe(terminal);
      }
    });

    it("supports gentle analog R2 tension while a hard squeeze snaps the lash", () => {
      const safe = rig(10, mode);
      safe.press(5);
      const hard = rig(10, mode);
      hard.press(5);
      for (let part = 0; part < 4; part += 1) {
        safe.press(part);
        hard.press(part);
      }
      for (let i = 0; i < 150; i += 1) {
        safe.act({ type: "pull", strength: 0.5, ms: 100 });
        hard.act({ type: "pull", strength: 1, ms: 100 });
      }
      expect(safe.state.status).toBe("solved");
      expect(hard.state.status).toBe("failed");
    });
  });
}

describe("history integration and difficulty invariants", () => {
  it("master has a narrower echo window and tighter magazine timer", () => {
    const amateur = rig(8, "amateur");
    const master = rig(8, "master");
    for (const r of [amateur, master]) {
      r.press(3);
      r.tick(HORN_SAMPLES[0].delay + 200);
      r.press(3);
    }
    expect(amateur.state.marked).toEqual([0]);
    expect(master.state.marked).toEqual([]);
    expect(hazardLimit(initialHistory(10, "master"))).toBeLessThan(
      hazardLimit(initialHistory(10, "amateur")),
    );
  });
  it("master must plot during a live flash; amateur has continuous automatic replay", () => {
    const amateur = rig(11, "amateur");
    const master = rig(11, "master");
    for (const r of [amateur, master]) {
      r.turn(0, 8);
      r.turn(1, 3);
      r.turn(2, -3);
      r.press(3);
      r.tick(3000);
      r.press(6);
    }
    expect(amateur.state.stage).toBe(1);
    expect(master.state.stage).toBe(0);
    master.tick(1100);
    master.press(6);
    expect(master.state.stage).toBe(1);
  });
  it("accepts the same cipher offset anywhere around the concentric rings", () => {
    const r = rig(7, "master");
    r.act({ type: "swap", from: 0, to: 1 });
    r.act({ type: "swap", from: 1, to: 2 });
    r.turn(3, 4);
    r.turn(4, 10);
    r.press(5);
    expect(r.state.status).toBe("solved");
  });
  it("rejects nonfinite turns and keeps mechanism state immutable", () => {
    const state = initialHistory(9, "master");
    expect(reduceHistory(state, { type: "turn", index: 0, delta: NaN })).toBe(
      state,
    );
    const result = reduceHistory(state, { type: "turn", index: 0, delta: 1 });
    expect(result.values[0]).toBe(301);
    expect(state.values[0]).toBe(300);
  });
  it("all seven loaders return default components and render touch/focus hooks", async () => {
    for (const [id, loader] of Object.entries(historyPuzzleLoaders)) {
      const loaded = await loader!();
      expect(typeof loaded.default).toBe("function");
      const definition =
        CANONICAL_PUZZLES[id as keyof typeof CANONICAL_PUZZLES];
      const html = renderToStaticMarkup(
        createElement(loaded.default, {
          puzzleId: definition.puzzleId,
          definition,
          sleuthMode: "amateur",
          inputModality: "mobile_touch",
          era: definition.era,
          graphicsTier: "mobile",
          inventory: [],
          clues: [],
          isReplay: false,
          resetSignal: 0,
          hintSignal: 0,
          resolveText: (text: string) => text,
          onSolved() {},
          onFailed() {},
          onExit() {},
          playCue() {},
          rumble() {},
        }),
      );
      expect(html).toContain("nd-hud-interactive");
      expect(html).toContain("data-history-index");
      expect(html).not.toContain("<input");
      expect(html).not.toContain("<select");
    }
  });
});
