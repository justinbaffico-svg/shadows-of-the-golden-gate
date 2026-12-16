import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../../catA_electrical/kit/machine.js";

/**
 * Puzzle 16 — Wainscoting Gas-Sconce & Dumbwaiter Secret Passage (pure logic).
 *
 * Two linked mechanisms guard the hidden 1886 staircase:
 *
 *   1. Three parlor gasoliers. Each brass gas-cock key turns in 15 degree detents; the latch
 *      pins behind the wainscot only drop when the keys sit at the angles painted into the three
 *      ancestor portraits — 45, 135 and 270 degrees (clue `clue_hawthorne_family_portraits`).
 *   2. The cellar dumbwaiter. Its car (36 lb) hangs against a 55 lb counterweight, so it halts
 *      midway between floors — hatch level with the secret latch — only when the shelf carries
 *      exactly the 19 lb difference. Among the five iron sash weights (2, 3, 5, 8, 12 lb) exactly
 *      one combination makes 19: 12 + 5 + 2.
 *
 * Either half may be done first. The passage opens the moment the keys are right *and* the car
 * is hanging midway. Nothing here can be broken: a wrong pull just sends the car to a stop.
 */

export const VALVE_COUNT = 3;
export const VALVE_STEP_DEG = 15;
/** Left, centre, right — straight from the portraits. 0 degrees is "key pointing up". */
export const VALVE_TARGETS: readonly number[] = [45, 135, 270];
export const VALVE_NAMES: readonly string[] = ["Left", "Centre", "Right"];
/** How the keys are found: nowhere near the portrait angles. */
const VALVE_START: readonly number[] = [315, 30, 180];

export const WEIGHT_IDS = ["w2", "w3", "w5", "w8", "w12"] as const;
export type WeightId = (typeof WEIGHT_IDS)[number];

export const WEIGHT_LB: Readonly<Record<WeightId, number>> = { w2: 2, w3: 3, w5: 5, w8: 8, w12: 12 };

export const CAR_LB = 36;
export const COUNTERWEIGHT_LB = 55;
/** Shelf load that balances the car against its counterweight. */
export const BALANCE_LB = COUNTERWEIGHT_LB - CAR_LB;

/**
 * Where the car hangs. `sill` is the cellar loading sill it is lowered to for loading; a pull
 * of the hoist rope sends it to `top` (too light), `pit` (too heavy) or `midway` (balanced).
 */
export type CarStop = "sill" | "top" | "pit" | "midway";

export interface PassageState extends MachineState {
  /** Gas-cock key angles in degrees, clockwise from "up", always a multiple of 15. */
  readonly valves: readonly number[];
  readonly shelf: readonly WeightId[];
  readonly car: CarStop;
  /** Counts rope pulls so the view can replay the travel even when the stop repeats. */
  readonly pulls: number;
}

export type PassageAction =
  | { readonly type: "turn_valve"; readonly valve: number; readonly direction: -1 | 1 }
  | { readonly type: "load"; readonly weight: WeightId }
  | { readonly type: "unload"; readonly weight: WeightId }
  | { readonly type: "pull_rope" };

export function valvesAligned(state: PassageState): boolean {
  return VALVE_TARGETS.every((target, index) => state.valves[index] === target);
}

export function shelfLoadLb(state: PassageState): number {
  return state.shelf.reduce((sum, weight) => sum + WEIGHT_LB[weight], 0);
}

/**
 * How far a gas cock is open, 0..1: shut with the key up, wide open with it down. Drives the
 * flame height and colour, and deliberately says nothing about the target angle.
 */
export function valveOpening(angle: number): number {
  return (1 - Math.cos((angle * Math.PI) / 180)) / 2;
}

function carStopFor(loadLb: number): CarStop {
  if (loadLb < BALANCE_LB) return "top";
  if (loadLb > BALANCE_LB) return "pit";
  return "midway";
}

const OPEN_FX: Fx = {
  cue: "sfx_pocket_door_rumble",
  rumble: "default",
  say: "The hatch meets the hidden latch. A wainscot panel rumbles aside on a staircase nobody has climbed in a century.",
};

function reduce(state: PassageState, action: PassageAction): PassageState {
  if (state.status !== "open") return state;
  const amateur = state.mode === "amateur";

  switch (action.type) {
    case "turn_valve": {
      const current = state.valves[action.valve];
      if (current === undefined) return state;
      const angle = (current + action.direction * VALVE_STEP_DEG + 360) % 360;
      const valves = state.valves.map((value, index) => (index === action.valve ? angle : value));
      const name = VALVE_NAMES[action.valve] ?? "";
      const fx: Fx[] = [
        {
          cue: "sfx_safe_tumbler_click",
          rumble: "brass_tumbler_click",
          say: amateur
            ? `Click. ${name} gas key at ${angle} degrees.`
            : `Click. The ${name.toLowerCase()} gas key turns one notch; its flame answers.`,
        },
      ];
      const next: PassageState = { ...state, valves, fx };
      if (!valvesAligned(next)) return next;
      if (next.car === "midway") {
        fx.push(OPEN_FX);
        return { ...next, status: "solved" };
      }
      fx.push({
        cue: "sfx_brass_key_unlock",
        rumble: "brass_tumbler_click",
        say: "Three flames steady, and three pins drop somewhere behind the wainscot. The latch is waiting for something on the other side.",
      });
      return next;
    }

    case "load": {
      if (state.shelf.includes(action.weight)) return state;
      const shelf = [...state.shelf, action.weight];
      const total = shelf.reduce((sum, weight) => sum + WEIGHT_LB[weight], 0);
      return {
        ...state,
        shelf,
        car: "sill",
        fx: [
          {
            cue: "sfx_knife_switch_clunk",
            rumble: "heavy_knife_switch_clunk",
            say: amateur
              ? `Clank. ${WEIGHT_LB[action.weight]} lb on the shelf: ${total} lb in all.`
              : `Clank. The ${WEIGHT_LB[action.weight]} lb sash weight goes on the shelf.`,
          },
        ],
      };
    }

    case "unload": {
      if (!state.shelf.includes(action.weight)) return state;
      return {
        ...state,
        shelf: state.shelf.filter((weight) => weight !== action.weight),
        car: "sill",
        fx: [
          {
            cue: "sfx_knife_switch_clunk",
            rumble: "brass_tumbler_click",
            say: `The ${WEIGHT_LB[action.weight]} lb sash weight goes back on its peg.`,
          },
        ],
      };
    }

    case "pull_rope": {
      const car = carStopFor(shelfLoadLb(state));
      const fx: Fx[] = [];
      const next: PassageState = { ...state, car, pulls: state.pulls + 1, fx };
      if (car === "top") {
        fx.push({
          cue: "sfx_dumbwaiter_pulley_glide",
          rumble: "heavy_knife_switch_clunk",
          say: "The counterweight wins: the car runs up past the parlor and knocks against the ceiling stop. Too light.",
        });
        return next;
      }
      if (car === "pit") {
        fx.push({
          cue: "sfx_dumbwaiter_pulley_glide",
          rumble: "heavy_knife_switch_clunk",
          say: "The car drags the rope through your hands and settles in the cellar pit. Too heavy.",
        });
        return next;
      }
      fx.push({
        cue: "sfx_dumbwaiter_pulley_glide",
        rumble: "heavy_knife_switch_clunk",
        say: "The car rises and hangs perfectly still between floors, its hatch level with a brass latch plate.",
      });
      if (valvesAligned(next)) {
        fx.push(OPEN_FX);
        return { ...next, status: "solved" };
      }
      fx.push({ say: "The latch does not line up yet: its pins are still held by the gas keys upstairs." });
      return next;
    }
  }
}

function create(mode: SleuthMode): PassageState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    valves: VALVE_START,
    shelf: [],
    car: "sill",
    pulls: 0,
  };
}

/** Shortest run of detents from one key angle to another. */
function valveTurns(valve: number, from: number, to: number): PassageAction[] {
  const clockwise = ((to - from + 360) % 360) / VALVE_STEP_DEG;
  const counter = 360 / VALVE_STEP_DEG - clockwise;
  const direction: -1 | 1 = clockwise <= counter ? 1 : -1;
  return Array.from(
    { length: Math.min(clockwise, counter) },
    (): PassageAction => ({ type: "turn_valve", valve, direction }),
  );
}

function solution(): readonly PassageAction[] {
  return [
    ...VALVE_TARGETS.flatMap((target, valve) => valveTurns(valve, VALVE_START[valve] ?? 0, target)),
    { type: "load", weight: "w12" },
    { type: "load", weight: "w5" },
    { type: "load", weight: "w2" },
    { type: "pull_rope" },
  ];
}

/** Controls worth a second look, for the Amateur hint shimmer. */
export function suggestedControls(state: PassageState): readonly string[] {
  if (state.status !== "open") return [];
  const keys = VALVE_TARGETS.flatMap((target, index) => (state.valves[index] === target ? [] : [`valve:${index}`]));
  if (keys.length > 0) return keys;
  if (shelfLoadLb(state) !== BALANCE_LB) {
    const wanted: readonly WeightId[] = ["w12", "w5", "w2"];
    return WEIGHT_IDS.filter((weight) => state.shelf.includes(weight) !== wanted.includes(weight)).map(
      (weight) => `weight:${weight}`,
    );
  }
  return ["rope"];
}

export const passageLogic: PuzzleLogic<PassageState, PassageAction> = {
  puzzleId: "puzzle_16_gas_sconce_dumbwaiter_passage",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
