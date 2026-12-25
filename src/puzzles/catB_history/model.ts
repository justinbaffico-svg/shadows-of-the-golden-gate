import type { SleuthMode } from "../../contracts/puzzles.js";
export type HistoryNumber = 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type HistoryAction =
  | { type: "turn"; index: number; delta: number }
  | { type: "press"; index: number }
  | { type: "tick"; ms: number }
  | { type: "swap"; from: number; to: number }
  | { type: "pull"; strength: number; ms: number };
export interface HistoryState {
  puzzle: HistoryNumber;
  mode: SleuthMode;
  values: number[];
  selected: number;
  stage: number;
  marked: number[];
  placed: number[];
  elapsed: number;
  running: boolean;
  status: "playing" | "solved" | "failed";
  message: string;
}
export const TELEGRAPH = [
  "-... .- ... - .. --- -.",
  "... --- ..- - ....",
  "- .. . .-.",
];
export const COASTAL_GRID = ["A-11", "B-13", "C-17", "D-19", "E-23"];
export const FLASH_ORDER = [2, 0, 4, 1, 3];
// The projection goes dark between submissions while the cutter resets its shutter.
export const SHUTTER_REARM_MS = 300;
export function cutterFlashVisible(s: HistoryState): boolean {
  return s.running && s.elapsed >= 0 && (s.mode === "amateur" || s.elapsed % 4000 < 2500);
}
export const SLUG_MASS = 83.5;
export const SLUG_VOLUMES = [4.8, 4.8, 4.8, 4.8, 4.8, 7.5, 4.8, 4.8];
export const HORN_SAMPLES = [
  {
    station: "South Tower",
    hz: 58.27,
    cadence: "2 s blast / 18 s cycle",
    delay: 1380,
    cue: "foghorn_gg_south_tower",
  },
  {
    station: "Mid-Span",
    hz: 77.78,
    cadence: "1 s / silence / 1 s; 20 s cycle",
    delay: 2982.062655656371,
    cue: "foghorn_gg_mid_span",
  },
  {
    station: "Lime Point",
    hz: 98,
    cadence: "1.5 s blast / 15 s cycle",
    delay: 1355.6219641361893,
    cue: "foghorn_lime_point",
  },
] as const;
export const mod = (n: number, max: number) => ((n % max) + max) % max;
export const hazardLimit = (s: HistoryState) =>
  s.puzzle === 10
    ? s.mode === "amateur"
      ? 180000
      : 90000
    : s.mode === "amateur"
      ? 480000
      : 300000;
const OBSCURA_TARGET = { mirror: 258, upper: 380, lower: -190 } as const;
export const opticalFocus = (s: HistoryState) =>
  s.values[0] === OBSCURA_TARGET.mirror &&
  s.values[1] === OBSCURA_TARGET.upper &&
  s.values[2] === OBSCURA_TARGET.lower;
/** SVG units the coast slides per degree of mirror; about 17 degrees puts the cutter out of view. */
export const OBSCURA_PX_PER_DEGREE = 14;
/**
 * How far off the projection looks. The mirror only pans and each lens notch only softens or
 * sharpens, so every control can be set by eye. Zero on both exactly when `opticalFocus` is true.
 */
export function opticalError(s: HistoryState): { panDegrees: number; softness: number } {
  const turn = mod(s.values[0]! - OBSCURA_TARGET.mirror + 180, 360) - 180;
  const notches =
    Math.abs(s.values[1]! - OBSCURA_TARGET.upper) / 10 +
    Math.abs(s.values[2]! - OBSCURA_TARGET.lower) / 10;
  return {
    panDegrees: Math.max(-45, Math.min(45, turn)),
    softness: notches === 0 ? 0 : 0.8 + 11 * (1 - Math.exp(-notches / 14)),
  };
}
export function initialHistory(
  puzzle: HistoryNumber,
  mode: SleuthMode,
): HistoryState {
  const values: Record<HistoryNumber, number[]> = {
    7: [2, 0, 1, 0, 0],
    8: [0, 0, 300, -1, -1, -1],
    9: [300, 0, 0],
    10: [0, 0, 0, 0, 0, -1000, 0],
    11: [250, 350, -160],
    12: [-1, -1, -1, -1, -1, -1, -1, -1],
    13: [0, 0, 0, 0, 60, 60, 45],
  };
  return {
    puzzle,
    mode,
    values: values[puzzle],
    selected: -1,
    stage: 0,
    marked: [],
    placed: [],
    elapsed: 0,
    running: false,
    status: "playing",
    message: "Inspect the apparatus and its engraved instructions.",
  };
}
/** Local survey baseline coordinates are engraved on the instrument, in feet.
 * Three echo circles intersect at the pointer target; atan2(x,y) is true bearing. */
export function rangePosition(
  s: HistoryState,
): { x: number; y: number; bearing: number } | null {
  const [south, mid, lime] = s.values.slice(3, 6);
  if (
    s.puzzle !== 8 ||
    south === undefined ||
    mid === undefined ||
    lime === undefined ||
    south < 0 ||
    mid < 0 ||
    lime < 0
  )
    return null;
  const x = (south * south - mid * mid + 1000000) / 2000;
  const y = (south * south - lime * lime + 1000000) / 2000;
  return { x, y, bearing: mod((Math.atan2(x, y) * 180) / Math.PI, 360) };
}
export function reduceHistory(
  old: HistoryState,
  action: HistoryAction,
): HistoryState {
  if (old.status !== "playing") return old;
  const s = {
    ...old,
    values: [...old.values],
    marked: [...old.marked],
    placed: [...old.placed],
  };
  const v = s.values;
  const solve = () => {
    s.status = "solved";
    s.running = false;
    s.message = "The mechanism releases.";
  };
  const fail = (message: string) => {
    s.status = "failed";
    s.running = false;
    s.message = message;
  };
  if (action.type === "tick") {
    if (!s.running || !Number.isFinite(action.ms) || action.ms <= 0) return old;
    s.elapsed += action.ms;
    if ((s.puzzle === 10 || s.puzzle === 13) && s.elapsed >= hazardLimit(s))
      fail(
        s.puzzle === 10
          ? "Footsteps stop at the magazine. The escape window has closed."
          : "The tide reaches the final brick. The flood-trap engages.",
      );
    if (s.puzzle === 8 && s.elapsed > 6000) {
      s.running = false;
      s.message = "Echo missed. Replay the beacon and try again.";
    }
    return s;
  }
  if (action.type === "pull") {
    if (
      s.puzzle !== 10 ||
      !s.running ||
      s.stage !== 4 ||
      !Number.isFinite(action.strength) ||
      !Number.isFinite(action.ms) ||
      action.ms <= 0
    )
      return old;
    const strength = Math.max(0, Math.min(1, action.strength));
    const seconds = Math.min(action.ms, 100) / 1000;
    if (strength > 0.8) {
      v[6] = v[6]! + seconds * (s.mode === "master" ? 4 : 2.5);
      s.message = "The cord strains! Ease R2 below the red band.";
      if (v[6]! >= 3)
        fail(
          "The violent pull breaks the lash; the shot canister crashes into the drop-bar.",
        );
    } else if (strength >= 0.15) {
      v[4] = Math.min(6, v[4]! + strength * seconds * 2);
      v[6] = Math.max(0, v[6]! - seconds);
      if (v[4]! >= 6) solve();
    }
    return s;
  }
  if (
    action.type === "turn" &&
    (!Number.isFinite(action.delta) || action.delta === 0)
  )
    return old;
  const i = action.type === "swap" ? action.from : action.index;
  if (!Number.isInteger(i) || i < 0) return old;
  const delta = action.type === "turn" ? Math.sign(action.delta) : 1;
  if (s.puzzle === 7) {
    if (
      action.type === "swap" &&
      i < 3 &&
      Number.isInteger(action.to) &&
      action.to >= 0 &&
      action.to < 3
    )
      [v[i], v[action.to]] = [v[action.to]!, v[i]!];
    else if (i < 3 && action.type === "press") {
      if (s.selected < 0) s.selected = i;
      else {
        [v[i], v[s.selected]] = [v[s.selected]!, v[i]!];
        s.selected = -1;
      }
    } else if (i === 3 || i === 4) v[i] = mod(v[i]! + delta, 26);
    else if (i === 5 && action.type === "press") {
      if (
        v.slice(0, 3).every((n, j) => n === j) &&
        mod(v[4]! - v[3]!, 26) === 6
      ) {
        solve();
        s.message = "BASTION—SOUTH—TIER";
      } else
        s.message =
          s.mode === "amateur"
            ? "Match the paper grain, then align outer A to inner G."
            : "The tape and ring offsets disagree. Recheck the plaque rubbing and Signal Corps protocol.";
    }
  } else if (s.puzzle === 8) {
    if (i === 0) {
      v[0] = mod(v[0]! + delta, 3);
      s.running = false;
      s.elapsed = 0;
    }
    if (i === 1) v[1] = mod(v[1]! + delta, 3);
    if (i === 2) v[2] = mod(v[2]! + delta, 360);
    if (i === 3 && action.type === "press") {
      if (!s.running) {
        s.running = true;
        s.elapsed = 0;
        s.message = "Beacon flash! Stop the chronograph at the masonry echo.";
      } else {
        s.running = false;
        const sample = HORN_SAMPLES[v[0]!]!;
        const error = Math.abs(s.elapsed - sample.delay);
        if (error <= (s.mode === "amateur" ? 260 : 140) && v[1] === v[0]) {
          if (!s.marked.includes(v[0]!)) s.marked.push(v[0]!);
          v[3 + v[0]!] = (1105 * sample.delay) / 2000;
          s.message = `Echo peak captured at ${(sample.delay / 1000).toFixed(4)} s.${s.mode === "amateur" ? ` Reflection range: ${((1105 * sample.delay) / 2000).toFixed(1)} ft.` : " Transfer the chronograph delay to the range equation."}`;
        } else
          s.message =
            "The timing or resonator station does not match. Replay this bearing.";
      }
    }
    if (i === 4 && action.type === "press") {
      const position = rangePosition(s);
      if (
        s.marked.length === 3 &&
        position &&
        Math.abs(v[2]! - position.bearing) < 0.51
      )
        solve();
      else
        s.message =
          "The three reflection circles and compass sightline must agree. Check the survey baseline and ranges.";
    }
  } else if (s.puzzle === 9) {
    if (i === 0) v[0] = mod(v[0]! + delta, 360);
    if (i === 1 || i === 2) v[i] = 1 - v[i]!;
    if (i === 3 && action.type === "press") {
      if (v[0] === 312 && v[1] === 1 && v[2] === 1) solve();
      else
        s.message =
          "The bore-sight crosses an unmarked ashlar. Recheck the traverse and both oak quoins.";
    }
  } else if (s.puzzle === 10) {
    if (i === 5 && !s.running) {
      s.running = true;
      s.message =
        s.mode === "amateur"
          ? "The grate slams. Route wire → ramrod → pulley hook → canister, then lift gently."
          : "The grate slams. Inspect the vent and rig the exterior bar silently.";
      return s;
    }
    if (!s.running) return old;
    if (i < 4 && action.type === "press") {
      if (i === s.stage) {
        v[i] = 1;
        s.stage += 1;
        s.message = [
          "Wire tied to ramrod.",
          "Ramrod seated through embrasure.",
          "Hook captures the exterior ringbolt.",
          "Counterweight suspended. Raise slowly, one detent at a time.",
        ][i]!;
      } else if (i === 3)
        fail("The unsecured counterweight falls and jams the outer bar.");
      else
        s.message =
          "That part cannot carry a load yet. Follow the leverage path.";
    }
    if (i === 4) {
      if (s.stage < 4) {
        s.message = "The lift must be fully rigged before taking tension.";
        return s;
      }
      if (delta > 0) {
        const rapid = s.elapsed - v[5]! < (s.mode === "amateur" ? 250 : 400);
        v[6] = rapid ? v[6]! + 1 : Math.max(0, v[6]! - 1);
        v[5] = s.elapsed;
        if (v[6]! >= 3) {
          fail(
            "Rapid jerks break the lash. The canister crashes and jams the outer bar.",
          );
          return s;
        }
        s.message = rapid
          ? "The cord strains. Slow down; pause between detents."
          : "The bar rises silently. Keep a steady, gentle pace.";
      }
      v[4] = Math.max(0, Math.min(6, v[4]! + delta));
      if (v[4]! >= 6) solve();
    }
    if (i === 6 && s.stage >= 4)
      fail("The shot canister falls. Its crash alerts the pursuer.");
  } else if (s.puzzle === 11) {
    if (i < 3) {
      v[i] =
        i === 0
          ? mod(v[i]! + delta, 360)
          : Math.max(-500, Math.min(500, v[i]! + delta * 10));
      s.running = false;
    }
    if (i === 3 && action.type === "press") {
      if (s.running && s.elapsed < 0) return old;
      if (opticalFocus(s)) {
        s.running = true;
        s.elapsed = 0;
        s.message =
          "The cutter shutters flash. Plot the current signal on the coastal grid.";
      } else {
        const { panDegrees, softness } = opticalError(s);
        s.message =
          panDegrees !== 0
            ? `The cutter sits ${panDegrees < 0 ? "right" : "left"} of the crosshair. Turn the roof mirror ${panDegrees < 0 ? "up" : "down"} the scale.`
            : softness > 0
              ? "The cutter is centred but still soft. Balance the two lenses against each other."
              : "The image remains diffuse.";
      }
    }
    if (i >= 4 && i <= 8 && action.type === "press") {
      const current = FLASH_ORDER[s.stage];
      if (!opticalFocus(s) || !s.running) {
        s.message = "First resolve the lantern and open the shutter.";
      } else if (cutterFlashVisible(s)) {
        s.elapsed = -SHUTTER_REARM_MS;
        if (i - 4 === current) {
          s.marked.push(current);
          s.stage += 1;
          s.message = "Point plotted. Watch for the next flash.";
          if (s.stage === FLASH_ORDER.length) solve();
        } else {
          s.stage = 0;
          s.marked = [];
          s.message = "Point missed. The cutter is replaying the signal from the beginning.";
        }
      } else if (s.elapsed >= 0) {
        s.message = "Shutter closed. Wait for the next flash.";
      }
    }
  } else if (s.puzzle === 12) {
    if (i < 8) {
      if (action.type === "turn") {
        const next = mod(v[i]! + 1 + delta, 5) - 1;
        if (next >= 0) {
          const previous = v.indexOf(next);
          if (previous >= 0) v[previous] = -1;
        }
        v[i] = next;
      } else if (s.selected >= 8 && s.selected < 12) {
        const tone = s.selected - 8;
        const previous = v.indexOf(tone);
        if (previous >= 0) v[previous] = -1;
        v[i] = tone;
        s.selected = -1;
      } else {
        v[i] = -1;
      }
    } else if (i < 12) s.selected = i;
    else if (i === 12) {
      s.stage += 1;
      if ([0, 2, 4, 6].every((slot, tone) => v[slot] === tone)) solve();
      else
        s.message =
          s.mode === "amateur"
            ? "The chord scatters. Follow the inward faces clockwise from the north dedication stone."
            : "The chord scatters before reaching the latch. Study the sculpted faces and harmonic sequence.";
    }
  } else if (s.puzzle === 13) {
    if (i === 15 && !s.running) {
      s.running = true;
      s.message =
        "The tide-cistern opens. Assay all eight slugs before seating the genuine seven.";
      return s;
    }
    if (!s.running) return old;
    if (i < 8 && action.type === "press") {
      s.selected = i;
      v[0] = 0;
      v[1] = 0;
    }
    if (i === 8 && s.selected >= 0) {
      v[0] = 1;
      s.message =
        "Balance beam: 83.5 g. The counterfeit can match the dry weight.";
    }
    if (i === 9 && s.selected >= 0) {
      v[1] = 1;
      if (!s.marked.includes(s.selected)) s.marked.push(s.selected);
    }
    if (i === 10 && s.selected >= 0) {
      if (!v[0] || !v[1])
        s.message = "Weigh and immerse this slug before loading the cradle.";
      else if (s.selected === 5)
        fail(
          "The lead-core slug trips the counterfeit latch. Tidewater surges into the vault.",
        );
      else if (!s.placed.includes(s.selected)) s.placed.push(s.selected);
    }
    if (i === 11 && s.selected >= 0) {
      s.message = "Slug returned to the assay tray.";
      s.selected = -1;
    }
    if (i >= 12 && i <= 14) {
      const ring = i - 8;
      if (i === 14 && (v[4] !== 0 || v[5] !== 0))
        s.message =
          "Sentinel remains coupled until the outer harbor horizon is continuous.";
      else {
        v[ring] = mod(v[ring]! + delta * (i === 12 ? 30 : 15), 360);
        if (i === 12) v[5] = mod(v[5]! + delta * 15, 360);
      }
    }
    if (
      s.placed.length === 7 &&
      s.marked.length === 8 &&
      v.slice(4, 7).every((n) => n === 0)
    )
      solve();
  }
  return s;
}
