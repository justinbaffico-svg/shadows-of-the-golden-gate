import { describe, expect, it } from "vitest";
import { buildCheckpoints } from "../scripts/build-checkpoints.js";
import { CORD_WHEEL_INTERVAL_MS } from "../src/puzzles/catB_history/HistoryPuzzle.js";
import {
  initialHistory, opticalError, opticalFocus, reduceHistory, type HistoryState,
} from "../src/puzzles/catB_history/model.js";
import { IDLE_WHEEL, trackWheel } from "../src/puzzles/wheel.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore } from "../src/state/game-store.js";
import { leadDestination } from "../src/state/progression.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";

/** Playtest of 2026-12-24: playing with a trackpad, mouse and keyboard on a computer. */

const px = (deltaY: number) => ({ deltaY, deltaMode: 0 });

function scroll(deltas: readonly number[], everyMs: number, minIntervalMs = 0): number[] {
  let track = IDLE_WHEEL;
  const steps: number[] = [];
  deltas.forEach((deltaY, i) => {
    const result = trackWheel(track, px(deltaY), i * everyMs, minIntervalMs);
    track = result.track;
    if (result.step) steps.push(result.step);
  });
  return steps;
}

describe("scroll wheel and trackpad on puzzle dials", () => {
  it("adds up small trackpad deltas instead of stepping once per event", () => {
    expect(scroll(Array(8).fill(6), 12)).toEqual([1]);
    expect(scroll(Array(5).fill(6), 12)).toEqual([]);
  });

  it("moves a mouse one detent per notch, both ways, in pixel and line units", () => {
    expect(scroll([120], 0)).toEqual([1]);
    expect(scroll([-100, -100], 80)).toEqual([-1, -1]);
    expect(trackWheel(IDLE_WHEEL, { deltaY: 3, deltaMode: 1 }, 0).step).toBe(1);
    expect(scroll([39, -40], 12)).toEqual([-1]);
  });

  it.each(["amateur", "master"] as const)("cannot snap the magazine cord by scrolling (%s)", (mode) => {
    let s: HistoryState = reduceHistory(initialHistory(10, mode), { type: "press", index: 5 });
    for (const index of [0, 1, 2, 3]) s = reduceHistory(s, { type: "press", index });
    let track = IDLE_WHEEL;
    // A hard, continuous swipe with 40 ms puzzle ticks: far faster than any gentle pull.
    for (let now = 0; now < 6000 && s.status === "playing"; now += 10) {
      if (now % 40 === 0) s = reduceHistory(s, { type: "tick", ms: 40 });
      const result = trackWheel(track, px(-60), now, CORD_WHEEL_INTERVAL_MS);
      track = result.track;
      if (result.step) s = reduceHistory(s, { type: "turn", index: 4, delta: -result.step });
    }
    expect(s.status).toBe("solved");
    expect(s.values[6]).toBe(0);
  });
});

describe("camera obscura is focused by eye", () => {
  const at = (mirror: number, upper: number, lower: number): HistoryState => ({
    ...initialHistory(11, "master"), values: [mirror, upper, lower],
  });

  it("looks sharp and centred only at the real solution", () => {
    expect(opticalError(at(258, 380, -190))).toEqual({ panDegrees: 0, softness: 0 });
    for (const s of [at(257, 380, -190), at(258, 370, -190), at(258, 380, -180), initialHistory(11, "amateur")]) {
      const { panDegrees, softness } = opticalError(s);
      expect(opticalFocus(s)).toBe(false);
      expect(panDegrees !== 0 || softness > 0.8).toBe(true);
    }
  });

  it("answers every notch of either lens, whatever the other one is doing", () => {
    for (const lower of [-500, -190, 0, 500]) {
      for (let upper = -500; upper < 380; upper += 10) {
        expect(opticalError(at(258, upper + 10, lower)).softness).toBeLessThan(opticalError(at(258, upper, lower)).softness);
      }
    }
  });

  it("says which way to turn when the shutter is opened too early", () => {
    const early = reduceHistory(initialHistory(11, "amateur"), { type: "press", index: 3 });
    expect(early.message).toMatch(/right of the crosshair.*up the scale/);
    expect(reduceHistory(at(258, 350, -190), { type: "press", index: 3 }).message).toMatch(/still soft/);
  });
});

describe("the game says why something will not work yet", () => {
  const built = buildCheckpoints();
  function refusal(fileNumber: number, hotspotId: string, sleuthMode: "amateur" | "master" = "amateur") {
    const record = built.find((c) => c.number === fileNumber)!.record;
    const [zoneId, scene] = Object.entries(ZONE_SCENES).find(([, z]) => z!.hotspots.some((h) => h.hotspotId === hotspotId))!;
    const storage = createMemorySaveStorage();
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    const progress = { ...record.progress, zoneId, sleuthMode } as typeof record.progress;
    writeSave(storage, "slot_1", { ...record, progress, dialogue: null, secondChance: null }, new Date());
    store.getState().loadSlot("slot_1");
    store.getState().interactHotspot(scene!.hotspots.find((h) => h.hotspotId === hotspotId)!);
    return store.getState().toasts.at(-1)!;
  }

  it("names the step that opens a puzzle, not a key that does not exist", () => {
    const toast = refusal(9, "hotspot_1d_puzzle_15_stained_glass_transom");
    expect(toast.tone).toBe("locked");
    expect(toast.text).toMatch(/First: .*Interrogate/);
  });

  it("names a missing part, and points a prize at the game that wins it", () => {
    expect(refusal(49, "hotspot_5b3_edison_dynamo_puzzle").text).toContain("Commutator Brushes");
    expect(refusal(31, "hotspot_3b_item_silver_wharf_quarters").text).toMatch(/First: Cover a shift/);
  });

  it("gives Master no spoilers", () => {
    expect(refusal(49, "hotspot_5b3_edison_dynamo_puzzle", "master").text).toBe("I'm missing a part for this.");
    expect(refusal(9, "hotspot_1d_puzzle_15_stained_glass_transom", "master").text).not.toMatch(/First:/);
  });

  it("says a finished puzzle is solved instead of only printing its name", () => {
    expect(refusal(17, "hotspot_1d_puzzle_16_dumbwaiter_car")).toMatchObject({
      tone: "info", text: expect.stringMatching(/^Already solved: /),
    });
  });
});

it("sends the player to where the ride starts, never to a place the map cannot reach", () => {
  const from = (zoneId: Parameters<typeof leadDestination>[1]) => ({ zoneId });
  expect(leadDestination(from("zone_1a_parlor"), "zone_1d_cellar_workshop")).toBeNull();
  expect(leadDestination(from("zone_1a_parlor"), "zone_4a_fort_courtyard")).toBe("loc_4_fort_point");
  expect(leadDestination(from("zone_1a_parlor"), "zone_7a_alcatraz_powerhouse")).toBe("loc_3_wharf");
  expect(leadDestination(from("zone_3b_pier43_boardwalk"), "zone_7a_alcatraz_powerhouse")).toBeNull();
  expect(leadDestination(from("zone_1a_parlor"), "zone_5b1_1907_ocean_parlor")).toBe("loc_5a_cliff_ruins");
  expect(leadDestination(from("zone_7a_alcatraz_powerhouse"), "zone_3b_pier43_boardwalk")).toBe("loc_3_wharf");
});

it("calls the first instruction a new lead, not a resolved one", () => {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  store.getState().newCase("amateur", "free");
  const state = () => store.getState();
  state().skipDialogue();
  expect(state().dialogue?.phase).toBe("choices");
  state().chooseDialogue("focus_contractor_and_layout");
  for (let i = 0; i < 10 && state().dialogue; i++) state().skipDialogue();
  expect(state().dialogue).toBeNull();
  expect(state().toasts.find((toast) => toast.text === "Inspect the smashed display case.")?.tone).toBe("lead");
});
