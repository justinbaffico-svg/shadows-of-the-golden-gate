import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  CANONICAL_PUZZLES,
  INPUT_MODALITIES,
  PUZZLE_IDS,
  SLEUTH_MODES,
  type PuzzleId,
  type SleuthMode,
} from "../src/contracts/puzzles.js";
import {
  PUZZLE_LOADERS,
  getPuzzleComponent,
  unregisteredPuzzleIds,
} from "../src/puzzles/PuzzleRegistry.js";
import { CAT_A_ELECTRICAL_LOADERS } from "../src/puzzles/catA_electrical/index.js";
import { CAT_A_ELECTRICAL_LOGIC } from "../src/puzzles/catA_electrical/logic-index.js";
import { CAT_C_CITY1_LOADERS } from "../src/puzzles/catC_city1/index.js";
import { CAT_C_CITY1_LOGIC } from "../src/puzzles/catC_city1/logic-index.js";
import { historyPuzzleLoaders } from "../src/puzzles/catB_history/index.js";
import { TECH_PUZZLE_LOADERS } from "../src/puzzles/catC_tech2/index.js";
import {
  initialHistory,
  reduceHistory,
  HORN_SAMPLES,
  rangePosition,
  SLUG_MASS,
  SLUG_VOLUMES,
  hazardLimit,
  type HistoryAction,
  type HistoryNumber,
} from "../src/puzzles/catB_history/model.js";
import {
  initialAis,
  aisSolved,
  AIS_SEGMENTS,
  knots,
  RSSI_STATIONS,
} from "../src/puzzles/catC_tech2/puzzle_19_ais_transponder_spoof_trace/model.js";
import {
  initialLidar,
  tagLidar,
  lidarFrame,
  visibleScanPoints,
} from "../src/puzzles/catC_tech2/puzzle_20_wayfarer_lidar_forensics/model.js";
import {
  initialSafe,
  rotateSafe,
  seatSafe,
  WATCH_ENTRIES,
} from "../src/puzzles/catC_tech2/puzzle_21_clipper_ship_safe/model.js";
import {
  initialSpectral,
  tagSeam,
  matchProfile,
  spectralEnergy,
} from "../src/puzzles/catC_tech2/puzzle_22_deepfake_foghorn_spectrogram/model.js";
import {
  initialFirewall,
  turnGate,
  GATES,
  truthWord,
  firewallBudget,
} from "../src/puzzles/catC_tech2/puzzle_23_pythia_tensor_firewall/model.js";
import {
  initialRadar,
  stepRadar,
} from "../src/puzzles/catC_tech2/puzzle_24_midnight_bay_radar_navigation/model.js";
import { substationLogic } from "../src/puzzles/catA_electrical/puzzle_02_substation_sheave_tensioner/logic.js";
import { mapGamepadButton } from "../src/engine/input/bindings.js";
import { HAPTIC_PATTERNS } from "../src/engine/input/haptics.js";
import { pickSpatialNeighbor } from "../src/ui/focus-nav.js";
import { resolveTokens } from "../src/state/characters.js";
import type { PuzzleComponentProps } from "../src/puzzles/types.js";

/** Cross-slice integration gate. Per-puzzle tests retain the detailed rule coverage.
 * These witnesses execute production transitions, never a dev bypass. For direct
 * instrument setters (19/20/22/24), settings are derived from the visible instrument
 * data and constrained to the same increments available through the controls. */
type Witness = (mode: SleuthMode) => void;
const witnesses: Partial<Record<PuzzleId, Witness>> = {};

for (const [id, logic] of Object.entries({
  ...CAT_A_ELECTRICAL_LOGIC,
  ...CAT_C_CITY1_LOGIC,
})) {
  witnesses[id as PuzzleId] = (mode) => {
    const start = logic.create(mode);
    expect(start.status).toBe("open");
    const snapshot = JSON.stringify(start);
    const actions = logic.solution!(mode);
    expect(actions.length).toBeGreaterThan(0);
    let state = start;
    for (const action of actions) {
      expect((action as { type?: string }).type).not.toMatch(
        /bypass|debug|auto.?solve/,
      );
      state = logic.reduce(state, action);
      expect(state.status, `${id} witness unexpectedly hit a hazard`).not.toBe(
        "failed",
      );
    }
    expect(state.status).toBe("solved");
    expect(state.mode).toBe(mode);
    expect(JSON.stringify(start)).toBe(snapshot);
    expect(logic.reduce(state, actions[0])).toBe(state);
    expect(logic.create(mode)).toEqual(start);
  };
}

function historyRig(number: HistoryNumber, mode: SleuthMode) {
  let state = initialHistory(number, mode);
  return {
    get state() {
      return state;
    },
    action(action: HistoryAction) {
      state = reduceHistory(state, action);
    },
    press(index: number) {
      this.action({ type: "press", index });
    },
    turn(index: number, detents: number) {
      for (let n = 0; n < Math.abs(detents); n++)
        this.action({ type: "turn", index, delta: Math.sign(detents) });
    },
    tick(ms: number) {
      this.action({ type: "tick", ms });
    },
  };
}

const historySolutions: Record<
  HistoryNumber,
  (r: ReturnType<typeof historyRig>) => void
> = {
  7(r) {
    r.action({ type: "swap", from: 0, to: 1 });
    r.action({ type: "swap", from: 1, to: 2 });
    r.turn(4, 6); // Plaque G aligned with the outer A index.
    r.press(5);
    expect(r.state.message).toBe("BASTION—SOUTH—TIER");
  },
  8(r) {
    for (let station = 0; station < 3; station++) {
      if (station) {
        r.turn(0, 1);
        r.turn(1, 1);
      }
      r.press(3);
      r.tick(HORN_SAMPLES[station]!.delay);
      r.press(3);
    }
    const result = rangePosition(r.state);
    expect(result).not.toBeNull();
    expect(result!.bearing).toBeCloseTo(312, 3);
    r.turn(2, Math.round(result!.bearing) - r.state.values[2]!);
    r.press(4);
  },
  9(r) {
    r.turn(0, 12);
    r.press(1);
    r.press(2);
    r.press(3);
  },
  10(r) {
    r.press(5);
    for (let part = 0; part < 4; part++) r.press(part);
    for (let detent = 0; detent < 6; detent++) {
      r.tick(550);
      r.press(4);
    }
    expect(r.state.elapsed).toBeLessThan(hazardLimit(r.state));
  },
  11(r) {
    r.turn(0, 8);
    r.turn(1, 3);
    r.turn(2, -3);
    r.press(3);
    // Projected cutter transcript C-17, A-11, E-23, B-13, D-19.
    for (const pin of [6, 4, 8, 5, 7]) {
      r.tick(300);
      r.press(pin);
    }
    expect(r.state.marked).toHaveLength(5);
  },
  12(r) {
    for (let tone = 0; tone < 4; tone++) {
      r.press(8 + tone);
      r.press(tone * 2);
    }
    r.press(12);
  },
  13(r) {
    r.press(15);
    let genuine = 0;
    for (let slug = 0; slug < 8; slug++) {
      r.press(slug);
      r.press(8);
      r.press(9);
      const density = SLUG_MASS / SLUG_VOLUMES[slug]!;
      if (Math.abs(density - 17.4) < 0.1) {
        r.press(10);
        genuine++;
      } else r.press(11);
    }
    expect(genuine).toBe(7);
    expect(r.state.status).toBe("playing"); // Assay alone never bypasses rings.
    r.turn(12, -2);
    expect(r.state.values.slice(4, 6)).toEqual([0, 30]); // 2:1 coupled rotation.
    r.turn(13, -2);
    r.turn(14, -3);
  },
};
for (const id of PUZZLE_IDS) {
  const number = CANONICAL_PUZZLES[id].puzzleNumber;
  if (number < 7 || number > 13) continue;
  witnesses[id] = (mode) => {
    const r = historyRig(number as HistoryNumber, mode);
    expect(r.state.status).toBe("playing");
    historySolutions[number as HistoryNumber](r);
    expect(r.state.status).toBe("solved");
    const terminal = r.state;
    r.press(0);
    r.tick(1_000_000);
    expect(r.state).toBe(terminal);
    expect(initialHistory(number as HistoryNumber, mode).status).toBe(
      "playing",
    );
  };
}

witnesses.puzzle_19_ais_transponder_spoof_trace = (mode) => {
  const state = initialAis();
  expect(aisSolved(state, mode)).toBe(false);
  const impossible = AIS_SEGMENTS.map(knots).findIndex((speed) => speed > 18);
  state.frame = impossible;
  state.tagged = impossible;
  state.speed = Math.round(knots(AIS_SEGMENTS[impossible]!));
  // Printed calibration: −66 → −72 dBm doubles baseline ranges 15,20,15.
  state.radii = [15, 20, 15].map((range) => range * 2);
  const intersections: [number, number][] = [];
  for (let x = 0; x <= 100; x += 5)
    for (let y = 0; y <= 100; y += 5) {
      if (
        RSSI_STATIONS.every(
          (station, i) =>
            Math.abs(
              Math.hypot(x - station.x, y - station.y) - state.radii[i]!,
            ) < 1,
        )
      )
        intersections.push([x, y]);
    }
  expect(intersections).toHaveLength(1);
  [state.x, state.y] = intersections[0]!;
  expect(state.speed).toBe(42);
  expect(aisSolved(state, mode)).toBe(true);
  expect(aisSolved({ ...state, tagged: 0 }, mode)).toBe(false);
};
witnesses.puzzle_20_wayfarer_lidar_forensics = (mode) => {
  let state = initialLidar();
  expect(state.tagged).toHaveLength(0);
  for (const [index, frame] of [10, 30, 50].entries()) {
    state = {
      ...state,
      frame: lidarFrame(frame, mode),
      threshold: 50,
      lidar: true,
    };
    expect(
      visibleScanPoints(state.frame, state.threshold).some(
        (point) => point.kind === "fog",
      ),
    ).toBe(false);
    state = tagLidar(state, index);
    expect(state.tagged).toHaveLength(index + 1);
  }
  expect(state.tagged).toEqual([0, 1, 2]);
  expect(
    tagLidar({ ...initialLidar(), frame: 10, threshold: 50 }, 0).tagged,
  ).toEqual([]);
};
witnesses.puzzle_21_clipper_ship_safe = () => {
  let state = initialSafe();
  for (const [index, entry] of WATCH_ENTRIES.entries()) {
    const targetHour = entry.start + entry.bells / 2;
    let turns = 0;
    while (state.dial !== targetHour && turns++ < 24)
      state = rotateSafe(state, entry.direction);
    expect(turns).toBeLessThanOrEqual(24);
    state = seatSafe(state);
    expect(state.stage).toBe(index + 1);
  }
  expect(state.stage).toBe(3);
  expect(rotateSafe(state, -1)).toBe(state);
};
witnesses.puzzle_22_deepfake_foghorn_spectrogram = () => {
  let state = initialSpectral();
  // Inspect the same energy field drawn by the analyzer, rather than reading its
  // hidden seam-coordinate array. All samples are reachable by 0.1s/500Hz controls.
  for (let tenth = 0; tenth <= 60; tenth++)
    for (let hz = 8500; hz <= 11500; hz += 500) {
      const time = tenth / 10;
      if (spectralEnergy(time, hz) > 0.9)
        state = tagSeam({ ...state, time, hz });
    }
  expect(state.seams).toHaveLength(3);
  state = { ...state, gain: 24, notch: 200, profile: 1 };
  expect(matchProfile(state).solved).toBe(true);
  expect(matchProfile({ ...state, profile: 0 }).solved).toBe(false);
  expect(matchProfile({ ...state, gain: 18 }).solved).toBe(false);
};
witnesses.puzzle_23_pythia_tensor_firewall = (mode) => {
  let state = initialFirewall();
  const checksums = ["0110", "1110", "0110", "1110", "0111"];
  for (let lane = 0; lane < 5; lane++) {
    const target = GATES.findIndex(
      (gate) => truthWord(gate) === checksums[lane],
    );
    expect(target).toBeGreaterThanOrEqual(0);
    const clockwise =
      (target - state.gates[lane]! + GATES.length) % GATES.length;
    const direction = clockwise <= GATES.length / 2 ? 1 : -1;
    const turns = direction === 1 ? clockwise : GATES.length - clockwise;
    for (let n = 0; n < turns; n++)
      state = turnGate(state, lane, direction, mode);
  }
  expect(state.moves).toBe(9);
  expect(state.moves).toBeLessThanOrEqual(firewallBudget(mode));
  expect(state.solved).toBe(true);
  expect(turnGate(state, 0, 1, mode)).toBe(state);
};
witnesses.puzzle_24_midnight_bay_radar_navigation = () => {
  // Two player-reachable 5° port detents, then full throttle. This deliberately
  // avoids perfect per-frame access to the hidden instantaneous tide formula.
  let state = { ...initialRadar(), heading: -10, throttle: 4, started: true };
  for (let n = 0; n < 1000 && !state.solved && !state.failed; n++)
    state = stepRadar(state, 0.02);
  expect(state.failed).toBe(false);
  expect(state.solved).toBe(true);
  expect(state.buoys).toBe(3);
  expect(stepRadar(state, 0.1)).toBe(state);
};

describe("Stage 3B — all 24 puzzles solve on both difficulties", () => {
  it("has one witness and one registered lazy loader per canonical puzzle", () => {
    expect(Object.keys(witnesses).sort()).toEqual([...PUZZLE_IDS].sort());
    expect(Object.keys(PUZZLE_LOADERS).sort()).toEqual([...PUZZLE_IDS].sort());
    const sliceIds = [
      CAT_A_ELECTRICAL_LOADERS,
      historyPuzzleLoaders,
      CAT_C_CITY1_LOADERS,
      TECH_PUZZLE_LOADERS,
    ].flatMap(Object.keys);
    expect(sliceIds).toHaveLength(24);
    expect(new Set(sliceIds).size).toBe(24);
    expect(unregisteredPuzzleIds()).toEqual([]);
    for (const id of PUZZLE_IDS) expect(getPuzzleComponent(id)).toBeDefined();
  });
  for (const mode of SLEUTH_MODES)
    for (const id of PUZZLE_IDS) {
      it(`${id} — ${mode} reachable from reset`, () => {
        const solve = witnesses[id];
        expect(solve).toBeDefined();
        solve!(mode);
      });
    }
});

describe("Stage 3B — hazard and control integration", () => {
  for (const mode of SLEUTH_MODES) {
    it(`preserves fatal outcomes until Second Chance on ${mode}`, () => {
      const arc = substationLogic.reduce(substationLogic.create(mode), {
        type: "relay",
        relay: "main",
      });
      expect(arc.status).toBe("failed");
      expect(arc.fx.some((fx) => fx.rumble === "electric_arc_buzz")).toBe(true);
      expect(
        substationLogic.reduce(arc, { type: "relay", relay: "feeder_1" }),
      ).toBe(arc);
      for (const number of [10, 13] as const) {
        const r = historyRig(number, mode);
        r.press(number === 10 ? 5 : 15);
        r.tick(hazardLimit(r.state));
        expect(r.state.status).toBe("failed");
        const failed = r.state;
        r.press(0);
        expect(r.state).toBe(failed);
      }
      const radar = stepRadar(
        { ...initialRadar(), started: true, x: 29, y: 60 },
        0.1,
      );
      expect(radar.failed).toBe(true);
      expect(stepRadar(radar, 0.1)).toBe(radar);
    });
  }
  it("routes DualSense focus/confirm/exit once through the existing closeup input context", () => {
    for (const [button, action] of [
      [0, "interact"],
      [1, "cancel"],
      [4, "turn_left"],
      [5, "turn_right"],
      [12, "dpad_up"],
      [13, "dpad_down"],
      [14, "dpad_left"],
      [15, "dpad_right"],
    ] as const) {
      expect(mapGamepadButton(button, "closeup")).toBe(action);
    }
    const origin = { left: 0, top: 0, width: 56, height: 56 };
    const neighbors = [
      { ...origin, left: 70 },
      { ...origin, top: 70 },
      { ...origin, left: 70, top: 70 },
    ];
    expect(pickSpatialNeighbor(origin, neighbors, "right")).toBe(0);
    expect(pickSpatialNeighbor(origin, neighbors, "down")).toBe(1);
  });
  it("enforces real control target floors in each shared rendering family", () => {
    const source = (path: string) =>
      readFileSync(new URL(path, import.meta.url), "utf8");
    const kitCss = source("../src/puzzles/catA_electrical/kit/kit.css");
    const historyCss = source("../src/puzzles/catB_history/history.css");
    const tech = source("../src/puzzles/catC_tech2/shared.tsx");
    expect(kitCss).toMatch(
      /\.tk-ctl\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/,
    );
    expect(historyCss).toMatch(
      /\.hist-part\s*\{[^}]*min-width:\s*56px;[^}]*min-height:\s*56px;/,
    );
    expect(tech).toMatch(/TECH_TOUCH_TARGET\s*=\s*52/);
    expect(tech).toContain("minWidth: TECH_TOUCH_TARGET");
    expect(tech).toContain("minHeight: TECH_TOUCH_TARGET");
  });
  for (const id of PUZZLE_IDS) {
    it(`${id} loads and renders accessible controls in all input modes`, async () => {
      const definition = CANONICAL_PUZZLES[id];
      const Component = (await PUZZLE_LOADERS[id]()).default;
      expect(typeof Component).toBe("function");
      expect(definition.triInputSpec.minTouchTargetPx).toBeGreaterThanOrEqual(
        44,
      );
      expect(
        HAPTIC_PATTERNS[definition.triInputSpec.hapticFeedbackPattern].length,
      ).toBeGreaterThan(0);
      const effects: string[] = [];
      for (const inputModality of INPUT_MODALITIES)
        for (const sleuthMode of SLEUTH_MODES) {
          const props: PuzzleComponentProps = {
            puzzleId: id,
            definition,
            inputModality,
            sleuthMode,
            era: definition.era,
            graphicsTier: "mobile",
            inventory: [],
            clues: [],
            isReplay: false,
            resetSignal: 0,
            hintSignal: 0,
            resolveText: resolveTokens,
            onSolved: () => effects.push("solved"),
            onFailed: () => effects.push("failed"),
            onExit: () => effects.push("exit"),
            playCue: () => effects.push("cue"),
            rumble: () => effects.push("rumble"),
          };
          const html = renderToStaticMarkup(createElement(Component, props));
          expect(html).toContain("<button");
          // <output> carries the native status role; other families declare it.
          expect(html).toMatch(/<output\b|role="status"/);
          expect(html).toMatch(/tk-ctl|nd-hud-interactive/);
          expect(html).not.toMatch(/<(input|select|textarea)\b/);
          expect(html).not.toContain("{{");
        }
      expect(effects).toEqual([]); // Mounting never solves, fails or emits sounds.
    });
  }
});
