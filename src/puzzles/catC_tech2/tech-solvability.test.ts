import { describe, it, expect } from "vitest";
import {
  initialAis,
  aisSolved,
  knots,
  AIS_SEGMENTS,
} from "./puzzle_19_ais_transponder_spoof_trace/model.js";
import {
  initialLidar,
  tagLidar,
  visibleScanPoints,
  scanPoints,
} from "./puzzle_20_wayfarer_lidar_forensics/model.js";
import {
  initialSafe,
  rotateSafe,
  seatSafe,
  watchHour,
  WATCH_ENTRIES,
} from "./puzzle_21_clipper_ship_safe/model.js";
import {
  initialSpectral,
  tagSeam,
  matchProfile,
  SEAMS,
  frequencyY,
  yFrequency,
} from "./puzzle_22_deepfake_foghorn_spectrogram/model.js";
import {
  initialFirewall,
  turnGate,
  firewallBudget,
  GATES,
  truthWord,
} from "./puzzle_23_pythia_tensor_firewall/model.js";
import {
  initialRadar,
  stepRadar,
  tidalDrift,
} from "./puzzle_24_midnight_bay_radar_navigation/model.js";
import { TECH_PUZZLE_LOADERS } from "./index.js";
for (const mode of ["amateur", "master"] as const)
  describe(`Tech slice ${mode}`, () => {
    it("19 derives the impossible speed and a common RSSI intersection", () => {
      const s = {
        ...initialAis(),
        tagged: 1,
        speed: Math.round(knots(AIS_SEGMENTS[1])),
        radii: [30, 40, 30],
        x: 50,
        y: 65,
      };
      expect(s.speed).toBe(42);
      expect(aisSolved(s, mode)).toBe(true);
      for (let i = 0; i < 3; i++) {
        const bad = {
          ...s,
          radii: s.radii.map((r, j) => (i === j ? r + 10 : r)),
        };
        expect(aisSolved(bad, mode)).toBe(false);
      }
      expect(aisSolved({ ...s, x: 45 }, mode)).toBe(false);
      if (mode === "master")
        expect(aisSolved({ ...s, speed: 18 }, mode)).toBe(false);
    });
    it("20 requires three separate acquired observations through filtered depth data", () => {
      let s = initialLidar();
      for (const [i, frame] of [10, 30, 50].entries()) {
        s = tagLidar({ ...s, frame, threshold: 50, lidar: true }, i);
      }
      expect(s.tagged).toEqual([0, 1, 2]);
      expect(
        tagLidar({ ...initialLidar(), frame: 10, threshold: 50 }, 0).tagged,
      ).toEqual([]);
      expect(
        tagLidar({ ...initialLidar(), frame: 10, lidar: true }, 0).tagged,
      ).toEqual([]);
      expect(visibleScanPoints(30, 50).some((p) => p.kind === "fog")).toBe(
        false,
      );
      expect(scanPoints(10).some((p) => p.kind === "case")).toBe(true);
      expect(scanPoints(30).some((p) => p.kind === "case")).toBe(false);
      const early = scanPoints(26).find((p) => p.kind === "cufflink")!,
        late = scanPoints(35).find((p) => p.kind === "cufflink")!;
      expect(early.y).toBeGreaterThan(late.y);
    });
    it("21 solves using watch arithmetic and actual L-R-L turns", () => {
      let s = initialSafe();
      for (const e of WATCH_ENTRIES) {
        while (s.dial !== watchHour(e)) s = rotateSafe(s, e.direction);
        s = seatSafe(s);
      }
      expect(s.stage).toBe(3);
      let bad = initialSafe();
      for (let i = 0; i < 3; i++) bad = rotateSafe(bad, 1);
      expect(seatSafe(bad).stage).toBe(0);
    });
    it("22 isolates three distinct seams then recovers only the correctly filtered profile", () => {
      let s = initialSpectral();
      for (const a of SEAMS) s = tagSeam({ ...s, time: a.time, hz: a.hz });
      expect(s.seams).toHaveLength(3);
      const recovered = { ...s, gain: 24, notch: 200, profile: 1 };
      expect(matchProfile(recovered).solved).toBe(true);
      for (const bad of [
        { gain: 18 },
        { notch: 300 },
        { profile: 2 },
        { seams: [0, 1] },
      ])
        expect(matchProfile({ ...recovered, ...bad }).solved).toBe(false);
      expect(
        tagSeam({ ...initialSpectral(), time: 1.2, hz: 7000 }).seams,
      ).toEqual([]);
    });
    it("23 has a nine-operation optimal solution within exact difficulty budgets", () => {
      let s = initialFirewall();
      const directions = [1, 1, 1, 1, 1];
      for (let i = 0; i < 5; i++) {
        const count = i === 4 ? 1 : 2;
        for (let n = 0; n < count; n++)
          s = turnGate(s, i, directions[i]!, mode);
      }
      expect(s.solved).toBe(true);
      expect(s.moves).toBe(9);
      expect(firewallBudget(mode)).toBe(mode === "amateur" ? 14 : 9);
      const minimum = initialFirewall().gates.reduce((sum, g, i) => {
        const target = [2, 3, 2, 3, 1][i]!;
        const distance = Math.abs(target - g);
        return sum + Math.min(distance, 5 - distance);
      }, 0);
      expect(minimum).toBe(9);
      let exhausted = initialFirewall();
      for (let i = 0; i < firewallBudget(mode); i++)
        exhausted = turnGate(exhausted, 0, 1, mode);
      expect(exhausted.locked).toBe(true);
      expect(turnGate(exhausted, 1, 1, mode)).toEqual(exhausted);
    });
    it("24 reaches dock with measured tidal compensation; hazards stop integration", () => {
      let s = { ...initialRadar(), started: true, throttle: 4 };
      for (let i = 0; i < 1200 && !s.solved && !s.failed; i++) {
        s = {
          ...s,
          heading: (-Math.asin(tidalDrift(s.time) / 8) * 180) / Math.PI,
        };
        s = stepRadar(s, 0.02);
      }
      expect(s.solved).toBe(true);
      expect(s.buoys).toBe(3);
      expect(Math.abs(s.x - 50)).toBeLessThan(1);
      const failed = stepRadar(
        { ...initialRadar(), started: true, throttle: 4, x: 29, y: 60 },
        0.1,
      );
      expect(failed.failed).toBe(true);
      expect(stepRadar(failed, 0.1)).toEqual(failed);
      expect(stepRadar(initialRadar(), 1)).toEqual(initialRadar());
    });
  });
it("loads exactly six default puzzle components without registration side effects", async () => {
  expect(Object.keys(TECH_PUZZLE_LOADERS)).toHaveLength(6);
  for (const loader of Object.values(TECH_PUZZLE_LOADERS)) {
    const module = await loader();
    expect(typeof module.default).toBe("function");
  }
});
it("Mel coordinate conversion round-trips physical frequencies", () => {
  for (const hz of [0, 200, 8000, 9000, 12000])
    expect(yFrequency(frequencyY(hz))).toBeCloseTo(hz, 6);
});
it("logic operators have distinct exhaustive truth words", () => {
  expect(new Set(GATES.map(truthWord)).size).toBe(5);
});

it("radar tide and patrol keep moving after the launch is put in idle", () => {
  const idle = { ...initialRadar(), started: true, throttle: 0 };
  const next = stepRadar(idle, 0.1);
  expect(next.time).toBeGreaterThan(idle.time);
  expect(next.x).toBeGreaterThan(idle.x);
  expect(next.y).toBe(idle.y);
});
it("radar searchlight and patrol collide inside the navigable channel", () => {
  for (const pose of [
    { x: 35, y: 48 },
    { x: 69, y: 43 },
  ]) {
    const s = stepRadar(
      { ...initialRadar(), ...pose, started: true, throttle: 0 },
      0.01,
    );
    expect(s.failed).toBe(true);
  }
});
