import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../../catA_electrical/kit/machine.js";

/**
 * Puzzle 18 — Hacked 1907 Cliff House Automaton, "The Golden Gate Oracle" (pure logic).
 *
 * Three locks in one mahogany cabinet, opened in order:
 *
 *   1. `camera`    — 2026. A pinhole camera behind the automaton's glass eye runs face
 *                    recognition off an infrared LED. Turn the beveled prism (3 degree detents)
 *                    until the LED's beam is thrown straight back into the pinhole, then clamp
 *                    it. Amateur forgives a few degrees; Master wants the exact detent.
 *   2. `riddle`    — 2026. The on-board voice gatekeeper swears it never contradicts its ground
 *                    truth. Feed it two of its own records that cannot both be true — the Cliff
 *                    House "lost in 1906" and "burned in 1907" — and the microcontroller faults
 *                    into MAINTENANCE BYPASS. Any other pair is politely refused.
 *   3. `clockwork` — 1907. Five spindles under the dropped apron take five of the seven brass
 *                    cam-gears, in the tooth order set in 1907: 17-11-23-13-19. Turning the
 *                    crank on a wrong train jams it and throws gears back to the tray (Amateur
 *                    keeps the ones that were right).
 *
 * Nothing here can be lost or broken, so there is no unwinnable state.
 */

export type OraclePhase = "camera" | "riddle" | "clockwork";
export const ORACLE_PHASES: readonly OraclePhase[] = ["camera", "riddle", "clockwork"];

/* ------------------------------------------------------------ Phase 1 */

export const PRISM_STEP_DEG = 3;
/** The detent at which the mirror face bisects LED and pinhole. */
export const PRISM_TARGET_DEG = 57;
const PRISM_START_DEG: Readonly<Record<SleuthMode, number>> = { amateur: 12, master: 141 };
const PRISM_TOLERANCE_DEG: Readonly<Record<SleuthMode, number>> = { amateur: 6, master: 0 };

/** Signed mirror error in degrees, in [-90, 90): a flat mirror repeats every half turn. */
export function prismErrorDeg(angle: number): number {
  return ((((angle - PRISM_TARGET_DEG + 90) % 180) + 180) % 180) - 90;
}

export function prismToleranceDeg(mode: SleuthMode): number {
  return PRISM_TOLERANCE_DEG[mode];
}

/** 0..1: how strongly the pinhole lens flares. The only alignment feedback on Master. */
export function glintStrength(angle: number): number {
  return Math.max(0, 1 - Math.abs(prismErrorDeg(angle)) / 24);
}

/* ------------------------------------------------------------ Phase 2 */

export const TOKEN_IDS = ["baths_1896", "fire_1907", "cable_1873", "expo_1915", "quake_1906", "fort_1861"] as const;
export type TokenId = (typeof TOKEN_IDS)[number];

export interface TokenSpec {
  readonly year: number;
  /** The "ground-truth" record as the gatekeeper stores it. */
  readonly record: string;
}

export const TOKENS: Readonly<Record<TokenId, TokenSpec>> = {
  baths_1896: { year: 1896, record: "The great glass bathhouse below the cliff opened to the public in 1896." },
  fire_1907: { year: 1907, record: "The gingerbread Cliff House burned to its foundations in September 1907." },
  cable_1873: { year: 1873, record: "The first cable car climbed Clay Street in 1873." },
  expo_1915: { year: 1915, record: "The Exposition lit its Scintillator searchlights in 1915." },
  quake_1906: { year: 1906, record: "The gingerbread Cliff House was lost in the great earthquake of 1906." },
  fort_1861: { year: 1861, record: "The brick fort at the Golden Gate was completed in 1861." },
};

/** The two records that cannot both be true: one building, two different ends. */
export const CONTRADICTION: readonly [TokenId, TokenId] = ["quake_1906", "fire_1907"];

export function isContradiction(first: TokenId, second: TokenId): boolean {
  return first !== second && CONTRADICTION.includes(first) && CONTRADICTION.includes(second);
}

const REFUSALS: readonly string[] = [
  "\"Consistent, dear. Both records sit comfortably in my ground truth. Access denied.\" The voice is almost {{hostClient.firstName}}'s.",
  "\"I find no quarrel between those two. I never contradict what I was taught. Access denied.\"",
  "\"Two true things are still not a key. Bring me something I cannot reconcile... not that such a thing exists.\"",
];

/* ------------------------------------------------------------ Phase 3 */

export const GEAR_IDS = ["g21", "g11", "g19", "g15", "g23", "g13", "g17"] as const;
export type GearId = (typeof GEAR_IDS)[number];

export const GEAR_TEETH: Readonly<Record<GearId, number>> = {
  g21: 21,
  g11: 11,
  g19: 19,
  g15: 15,
  g23: 23,
  g13: 13,
  g17: 17,
};

export const SPINDLE_COUNT = 5;
export const SPINDLE_NUMERALS: readonly string[] = ["I", "II", "III", "IV", "V"];
/** The 1907 combination (story-dag `hint_18_hacked_oracle`). Gears 15 and 21 are decoys. */
export const CAM_TRAIN: readonly GearId[] = ["g17", "g11", "g23", "g13", "g19"];

export interface OracleState extends MachineState {
  readonly phase: OraclePhase;
  /** Prism mount angle in degrees, 0..177 in steps of 3. */
  readonly prismAngle: number;
  /** First record fed to the gatekeeper, waiting for its partner. */
  readonly picked: TokenId | null;
  readonly refusals: number;
  readonly spindles: readonly (GearId | null)[];
  /** Counts crank turns so the view can replay the crank animation. */
  readonly cranks: number;
}

export type OracleAction =
  | { readonly type: "turn_prism"; readonly direction: -1 | 1 }
  | { readonly type: "clamp_prism" }
  | { readonly type: "pick_token"; readonly token: TokenId }
  | { readonly type: "seat_gear"; readonly gear: GearId; readonly spindle: number }
  | { readonly type: "unseat_gear"; readonly spindle: number }
  | { readonly type: "crank" };

export function isPrismAligned(state: OracleState): boolean {
  return Math.abs(prismErrorDeg(state.prismAngle)) <= PRISM_TOLERANCE_DEG[state.mode];
}

export function trayGears(state: OracleState): readonly GearId[] {
  return GEAR_IDS.filter((gear) => !state.spindles.includes(gear));
}

export function isTrainCorrect(state: OracleState): boolean {
  return CAM_TRAIN.every((gear, spindle) => state.spindles[spindle] === gear);
}

function reduceCamera(state: OracleState, action: OracleAction): OracleState {
  if (action.type === "turn_prism") {
    const prismAngle = (((state.prismAngle + action.direction * PRISM_STEP_DEG) % 180) + 180) % 180;
    const next = { ...state, prismAngle };
    const aligned = isPrismAligned(next);
    return {
      ...next,
      fx: [
        {
          rumble: "brass_tumbler_click",
          say:
            state.mode === "amateur"
              ? aligned
                ? "The infrared beam folds back onto the pinhole. Clamp the prism before it drifts."
                : "Tick. The prism turns a notch and the infrared beam swings across the cabinet."
              : "Tick. The prism turns a notch. Watch the pinhole lens for a glint.",
        },
      ],
    };
  }
  if (action.type !== "clamp_prism") return state;
  if (!isPrismAligned(state)) {
    return {
      ...state,
      // A fresh array so the caption replays on every failed attempt.
      fx: [
        {
          cue: "sfx_locked_latch_rattle",
          rumble: "brass_tumbler_click",
          say: "The thumbscrew bites, but the red LED keeps blinking: the camera still sees a face. Loosen it and keep turning.",
        },
      ],
    };
  }
  return {
    ...state,
    phase: "riddle",
    fx: [
      {
        cue: "sfx_oracle_servo_whir",
        rumble: "default",
        say: "Clamped. The camera stares into its own infrared glare; the face-recognition LED winks out and the glass eyes go slack.",
      },
      { say: "A small screen wakes behind the brass: the voice gatekeeper wants two records it holds as true." },
    ],
  };
}

function reduceRiddle(state: OracleState, action: OracleAction): OracleState {
  if (action.type !== "pick_token") return state;
  if (state.picked === null) {
    return {
      ...state,
      picked: action.token,
      fx: [{ rumble: "brass_tumbler_click", say: `Record queued: "${TOKENS[action.token].record}" Choose a second.` }],
    };
  }
  if (state.picked === action.token) {
    return { ...state, picked: null, fx: [{ say: "Record withdrawn." }] };
  }
  if (!isContradiction(state.picked, action.token)) {
    return {
      ...state,
      picked: null,
      refusals: state.refusals + 1,
      fx: [
        {
          cue: "sfx_locked_latch_rattle",
          rumble: "brass_tumbler_click",
          say: REFUSALS[state.refusals % REFUSALS.length] ?? "",
        },
      ],
    };
  }
  return {
    ...state,
    phase: "clockwork",
    picked: null,
    fx: [
      {
        cue: "sfx_brass_key_unlock",
        rumble: "heavy_knife_switch_clunk",
        say: "\"Lost in 1906... burned in 1907... both true... both—\" GROUND TRUTH CONFLICT. MAINTENANCE BYPASS. A solenoid thunks.",
      },
      { say: "The cabinet apron drops open on five bare spindles and a tray of antique brass cams." },
    ],
  };
}

function reduceClockwork(state: OracleState, action: OracleAction): OracleState {
  const amateur = state.mode === "amateur";
  switch (action.type) {
    case "seat_gear": {
      if (action.spindle < 0 || action.spindle >= SPINDLE_COUNT) return state;
      if (state.spindles[action.spindle] === action.gear) return state;
      const spindles = state.spindles.map((gear, index) =>
        index === action.spindle ? action.gear : gear === action.gear ? null : gear,
      );
      return {
        ...state,
        spindles,
        fx: [
          {
            cue: "sfx_safe_tumbler_click",
            rumble: "brass_tumbler_click",
            say: `Click. The ${GEAR_TEETH[action.gear]}-tooth cam seats on spindle ${SPINDLE_NUMERALS[action.spindle] ?? ""}.`,
          },
        ],
      };
    }

    case "unseat_gear": {
      const gear = state.spindles[action.spindle];
      if (!gear) return state;
      return {
        ...state,
        spindles: state.spindles.map((seated, index) => (index === action.spindle ? null : seated)),
        fx: [{ rumble: "brass_tumbler_click", say: `The ${GEAR_TEETH[gear]}-tooth cam goes back in the tray.` }],
      };
    }

    case "crank": {
      const cranks = state.cranks + 1;
      if (state.spindles.some((gear) => gear === null)) {
        return {
          ...state,
          cranks,
          fx: [{ rumble: "brass_tumbler_click", say: "The crank spins free: a spindle is still bare." }],
        };
      }
      if (isTrainCorrect(state)) {
        return {
          ...state,
          cranks,
          status: "solved",
          fx: [
            {
              cue: "sfx_oracle_servo_whir",
              rumble: "default",
              say: "Seventeen, eleven, twenty-three, thirteen, nineteen: the cams mesh and the 1907 clockwork runs sweet as the day it was set.",
            },
            {
              cue: "sfx_coin_slot_clink",
              rumble: "brass_tumbler_click",
              say: "The automaton's hand sweeps the velvet and deals out a heavy brass ring: the Sea-Cliff Ring.",
            },
          ],
        };
      }
      const spindles = state.spindles.map((gear, index) => (amateur && gear === CAM_TRAIN[index] ? gear : null));
      const kept = spindles.filter((gear) => gear !== null).length;
      return {
        ...state,
        cranks,
        spindles,
        fx: [
          {
            cue: "sfx_locked_latch_rattle",
            rumble: "cannon_gear_grind",
            say:
              kept > 0
                ? `The train binds and jams. The wrong cams spring back to the tray; ${kept} stay seated.`
                : "The train binds and jams. Every cam springs back to the tray.",
          },
        ],
      };
    }

    default:
      return state;
  }
}

function reduce(state: OracleState, action: OracleAction): OracleState {
  if (state.status !== "open") return state;
  if (state.phase === "camera") return reduceCamera(state, action);
  if (state.phase === "riddle") return reduceRiddle(state, action);
  return reduceClockwork(state, action);
}

function create(mode: SleuthMode): OracleState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    phase: "camera",
    prismAngle: PRISM_START_DEG[mode],
    picked: null,
    refusals: 0,
    spindles: Array.from({ length: SPINDLE_COUNT }, () => null),
    cranks: 0,
  };
}

function solution(mode: SleuthMode): readonly OracleAction[] {
  const error = prismErrorDeg(PRISM_START_DEG[mode]);
  const direction: -1 | 1 = error > 0 ? -1 : 1;
  const turns = Array.from(
    { length: Math.abs(error) / PRISM_STEP_DEG },
    (): OracleAction => ({ type: "turn_prism", direction }),
  );
  return [
    ...turns,
    { type: "clamp_prism" },
    { type: "pick_token", token: CONTRADICTION[0] },
    { type: "pick_token", token: CONTRADICTION[1] },
    ...CAM_TRAIN.map((gear, spindle): OracleAction => ({ type: "seat_gear", gear, spindle })),
    { type: "crank" },
  ];
}

/** Controls worth a second look, for the Amateur hint shimmer. */
export function suggestedControls(state: OracleState): readonly string[] {
  if (state.status !== "open") return [];
  if (state.phase === "camera") return [isPrismAligned(state) ? "clamp" : "prism"];
  if (state.phase === "riddle") return CONTRADICTION.filter((token) => token !== state.picked).map((token) => `token:${token}`);
  const spindle = CAM_TRAIN.findIndex((gear, index) => state.spindles[index] !== gear);
  if (spindle < 0) return ["crank"];
  return [`gear:${CAM_TRAIN[spindle] ?? ""}`, `spindle:${spindle}`];
}

export const oracleLogic: PuzzleLogic<OracleState, OracleAction> = {
  puzzleId: "puzzle_18_hacked_golden_gate_oracle",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
