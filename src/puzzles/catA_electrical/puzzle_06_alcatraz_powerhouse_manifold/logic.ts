import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../kit/machine.js";

/**
 * Puzzle 06 — Alcatraz Three-Phase Powerhouse & Steam Manifold (pure logic).
 *
 * Four things must be true before the synchroscope breaker will hold:
 *
 *   1. The heavy 400A cartridge fuse is seated in its clips (no fuse, no exciter current).
 *   2. The steam manifold is equalised: lines A and B within 4 psi of each other and both inside
 *      the 100–120 psi working band. Unequal lines make the incoming machine hunt, so the
 *      synchroscope needle races instead of sweeping steadily.
 *   3. Auxiliary diesel current is routed through the corroded knife switches: DIESEL AUX,
 *      EXCITER and the 1859 CITADEL FEEDER closed; the grounded LAUNDRY and DOCK TOWER feeders
 *      open. Two blades are seized with salt and need a second pull.
 *   4. The push-button is pressed while the rotating phase needle is passing 12 o'clock.
 *
 * A press at the wrong moment, or with something still wrong, trips the breaker straight back
 * out: a retry, never a failure.
 *
 *   Amateur — the three manifold valves act independently; slow sweep; wide, lit sync window.
 *   Master  — valves are coupled (opening one line bleeds its neighbour); brisk sweep; narrow,
 *             unlit window.
 */

export const PRESSURE_MAX = 160;
export const WORKING_MIN = 100;
export const WORKING_MAX = 120;
export const BALANCE_TOLERANCE = 4;

export const LINE_IDS = ["a", "b"] as const;
export type LineId = (typeof LINE_IDS)[number];

export const VALVE_IDS = ["a", "x", "b"] as const;
export type ValveId = (typeof VALVE_IDS)[number];

export const VALVE_NAME: Readonly<Record<ValveId, string>> = {
  a: "Line A valve",
  x: "Crossover valve",
  b: "Line B valve",
};

export const SWITCH_IDS = ["diesel", "exciter", "citadel", "laundry", "dock"] as const;
export type SwitchId = (typeof SWITCH_IDS)[number];

export const SWITCH_NAME: Readonly<Record<SwitchId, string>> = {
  diesel: "Diesel Aux",
  exciter: "Exciter",
  citadel: "Citadel 1859",
  laundry: "Laundry",
  dock: "Dock Tower",
};

/** Whether each blade must end up closed for the Citadel route. */
export const ROUTE_WANTS_CLOSED: Readonly<Record<SwitchId, boolean>> = {
  diesel: true,
  exciter: true,
  citadel: true,
  laundry: false,
  dock: false,
};

const TRIP_MS = 900;

export interface PowerhouseState extends MachineState {
  readonly elapsedMs: number;
  readonly fuseSeated: boolean;
  readonly pressure: Readonly<Record<LineId, number>>;
  /** Detents each wheel has been turned, for the handwheel art only. */
  readonly valveTurns: Readonly<Record<ValveId, number>>;
  readonly closed: Readonly<Record<SwitchId, boolean>>;
  /** Pulls a seized blade still shrugs off before it moves. */
  readonly seized: Readonly<Record<SwitchId, number>>;
  /** Synchroscope needle, degrees clockwise from 12 o'clock, in [0, 360). */
  readonly phaseDeg: number;
  /** Times the needle has passed 12 o'clock while live (drives the visual pulse). */
  readonly zeroCount: number;
  /** Milliseconds left of the "breaker tripped" recoil. */
  readonly tripMs: number;
  readonly trips: number;
}

export type PowerhouseAction =
  | { readonly type: "seat_fuse" }
  | { readonly type: "turn_valve"; readonly valve: ValveId; readonly direction: -1 | 1 }
  | { readonly type: "pull_switch"; readonly id: SwitchId }
  | { readonly type: "press_sync" }
  | { readonly type: "tick"; readonly dtMs: number };

/** Pressure change (psi on A, psi on B) for one detent of a valve, opening direction. */
export function valveEffect(mode: SleuthMode, valve: ValveId): readonly [number, number] {
  if (valve === "x") return [-6, 6];
  const bleed = mode === "master" ? -4 : 0;
  return valve === "a" ? [12, bleed] : [bleed, 12];
}

export function inWorkingBand(psi: number): boolean {
  return psi >= WORKING_MIN && psi <= WORKING_MAX;
}

export function isSteamBalanced(state: PowerhouseState): boolean {
  const { a, b } = state.pressure;
  return inWorkingBand(a) && inWorkingBand(b) && Math.abs(a - b) <= BALANCE_TOLERANCE;
}

/** The synchroscope has both sources: fuse in, diesel and exciter blades closed. */
export function isScopeLive(state: PowerhouseState): boolean {
  return state.fuseSeated && state.closed.diesel && state.closed.exciter;
}

export function isRouteClear(state: PowerhouseState): boolean {
  return SWITCH_IDS.every((id) => state.closed[id] === ROUTE_WANTS_CLOSED[id]);
}

/** Half-width of the acceptance window around 12 o'clock, in degrees. */
export function syncWindowDeg(mode: SleuthMode): number {
  return mode === "amateur" ? 22 : 11;
}

/** Needle speed in degrees per second: slow and steady when equalised, racing when not. */
export function needleSpeed(state: PowerhouseState): number {
  if (!isScopeLive(state)) return 0;
  const base = state.mode === "amateur" ? 80 : 170;
  const { a, b } = state.pressure;
  const outOfBand = inWorkingBand(a) && inWorkingBand(b) ? 0 : 40;
  return base + 2.5 * Math.abs(a - b) + outOfBand;
}

/** Degrees between the needle and 12 o'clock (0–180). */
export function phaseError(state: PowerhouseState): number {
  return Math.min(state.phaseDeg, 360 - state.phaseDeg);
}

export function inSyncWindow(state: PowerhouseState): boolean {
  return isScopeLive(state) && phaseError(state) <= syncWindowDeg(state.mode);
}

function tripped(state: PowerhouseState, say: string): PowerhouseState {
  return {
    ...state,
    tripMs: TRIP_MS,
    trips: state.trips + 1,
    fx: [{ cue: "sfx_knife_switch_clunk", rumble: "electric_arc_buzz", say }],
  };
}

function reduce(state: PowerhouseState, action: PowerhouseAction): PowerhouseState {
  if (state.status !== "open") return state;

  switch (action.type) {
    case "tick": {
      if (!(action.dtMs > 0)) return state;
      const speed = needleSpeed(state);
      const raw = state.phaseDeg + (speed * action.dtMs) / 1000;
      const crossed = raw >= 360;
      return {
        ...state,
        elapsedMs: state.elapsedMs + action.dtMs,
        tripMs: Math.max(0, state.tripMs - action.dtMs),
        phaseDeg: raw % 360,
        zeroCount: crossed ? state.zeroCount + 1 : state.zeroCount,
        // A tick in the hand as the needle passes twelve; the dial flashes for the same beat.
        fx: crossed ? [{ rumble: "brass_tumbler_click" }] : NO_FX,
      };
    }

    case "seat_fuse": {
      if (state.fuseSeated) return state;
      return {
        ...state,
        fuseSeated: true,
        fx: [
          {
            cue: "sfx_knife_switch_clunk",
            rumble: "heavy_knife_switch_clunk",
            say: "The 400-amp cartridge fuse snaps into its clips. The exciter bus has a path again.",
          },
        ],
      };
    }

    case "turn_valve": {
      const [da, db] = valveEffect(state.mode, action.valve);
      const a = state.pressure.a + da * action.direction;
      const b = state.pressure.b + db * action.direction;
      if (a < 0 || b < 0 || a > PRESSURE_MAX || b > PRESSURE_MAX) {
        return {
          ...state,
          fx: [{ rumble: "cannon_gear_grind", say: `The ${VALVE_NAME[action.valve].toLowerCase()} is hard against its stop.` }],
        };
      }
      const next: PowerhouseState = {
        ...state,
        pressure: { a, b },
        valveTurns: { ...state.valveTurns, [action.valve]: state.valveTurns[action.valve] + action.direction },
        fx: NO_FX,
      };
      const was = isSteamBalanced(state);
      const now = isSteamBalanced(next);
      const say =
        !was && now
          ? "Steam equalised on both lines. The synchroscope needle steadies to a slow clockwise sweep."
          : was && !now
            ? "The lines fall out of balance and the needle starts to race."
            : `${VALVE_NAME[action.valve]} ${action.direction === 1 ? "opened" : "closed"} a turn. Steam hisses through the manifold.`;
      return { ...next, fx: [{ cue: "sfx_sluice_wheel_groan", rumble: "water_sluice_rumble", say }] };
    }

    case "pull_switch": {
      const name = SWITCH_NAME[action.id];
      if (state.seized[action.id] > 0) {
        return {
          ...state,
          seized: { ...state.seized, [action.id]: state.seized[action.id] - 1 },
          fx: [
            {
              cue: "sfx_locked_latch_rattle",
              rumble: "cannon_gear_grind",
              say: `The ${name} blade is frozen with salt corrosion. It gives a little: pull again.`,
            },
          ],
        };
      }
      const closing = !state.closed[action.id];
      const next: PowerhouseState = { ...state, closed: { ...state.closed, [action.id]: closing }, fx: NO_FX };
      const fx: Fx[] = [
        {
          cue: "sfx_knife_switch_clunk",
          rumble: "heavy_knife_switch_clunk",
          say: `CLUNK. ${name} knife switch ${closing ? "closed" : "opened"}.`,
        },
      ];
      if (!isScopeLive(state) && isScopeLive(next)) {
        fx.push({ say: "Exciter current flows. The synchroscope needle lifts off its stop and begins to turn." });
      } else if (isScopeLive(state) && !isScopeLive(next)) {
        fx.push({ say: "The synchroscope needle drops dead." });
      }
      return { ...next, fx };
    }

    case "press_sync": {
      if (!isScopeLive(state)) {
        return {
          ...state,
          fx: [
            {
              rumble: "brass_tumbler_click",
              say: state.fuseSeated
                ? "Nothing. The synchroscope is dead: the diesel and exciter blades are not both closed."
                : "Nothing. With no cartridge fuse in the clips there is no exciter current.",
            },
          ],
        };
      }
      if (!isSteamBalanced(state)) {
        return tripped(state, "The breaker slams back out. The steam lines are unequal and the machine is hunting.");
      }
      if (!isRouteClear(state)) {
        const grounded = (["laundry", "dock"] as const).find((id) => state.closed[id]);
        return tripped(
          state,
          grounded
            ? `The breaker slams back out. The grounded ${SWITCH_NAME[grounded]} feeder is still on the bus.`
            : "The breaker closes on nothing and trips. The Citadel feeder blade is still open.",
        );
      }
      if (!inSyncWindow(state)) {
        return tripped(state, "Out of phase! The breaker trips. Wait for the needle to cross twelve o'clock.");
      }
      return {
        ...state,
        status: "solved",
        tripMs: 0,
        fx: [
          {
            cue: "sfx_synchroscope_breaker_lock",
            rumble: "default",
            say: "Phase lock at twelve o'clock. The breaker holds and the buried 1859 Citadel circuit hums awake.",
          },
        ],
      };
    }
  }
}

function create(mode: SleuthMode): PowerhouseState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    elapsedMs: 0,
    fuseSeated: false,
    pressure: { a: 132, b: 60 },
    valveTurns: { a: 0, x: 0, b: 0 },
    // The laundry feeder was left closed in 1963 and has rusted shut.
    closed: { diesel: false, exciter: false, citadel: false, laundry: true, dock: false },
    seized: { diesel: 1, exciter: 0, citadel: 0, laundry: 1, dock: 0 },
    phaseDeg: 200,
    zeroCount: 0,
    tripMs: 0,
    trips: 0,
  };
}

function repeat(count: number, action: PowerhouseAction): PowerhouseAction[] {
  return Array.from({ length: count }, () => action);
}

/**
 * Fuse in, equalise the manifold at 108 / 108 psi (Amateur) or 104 / 104 psi (Master, through
 * the crossover), route the diesel current, then wait for the needle to come round to twelve.
 */
function solution(mode: SleuthMode): readonly PowerhouseAction[] {
  const valves: PowerhouseAction[] =
    mode === "amateur"
      ? [
          ...repeat(2, { type: "turn_valve", valve: "a", direction: -1 }),
          ...repeat(4, { type: "turn_valve", valve: "b", direction: 1 }),
        ]
      : [
          ...repeat(6, { type: "turn_valve", valve: "x", direction: 1 }),
          { type: "turn_valve", valve: "a", direction: 1 },
          { type: "turn_valve", valve: "b", direction: 1 },
        ];
  // The needle starts at 200° and must travel 160° at the equalised sweep speed.
  const sweep: PowerhouseAction[] =
    mode === "amateur" ? repeat(40, { type: "tick", dtMs: 50 }) : repeat(47, { type: "tick", dtMs: 20 });
  return [
    { type: "seat_fuse" },
    ...valves,
    ...repeat(2, { type: "pull_switch", id: "laundry" }),
    ...repeat(2, { type: "pull_switch", id: "diesel" }),
    { type: "pull_switch", id: "exciter" },
    { type: "pull_switch", id: "citadel" },
    ...sweep,
    { type: "press_sync" },
  ];
}

/**
 * Controls worth a look for the Amateur hint shimmer, in the order the job is done: the fuse,
 * then the manifold valve that closes the gap, then any blade in the wrong position, then the
 * push-button.
 */
export function suggestedControls(state: PowerhouseState): readonly string[] {
  if (state.status !== "open") return [];
  if (!state.fuseSeated) return ["fuse"];
  if (!isSteamBalanced(state)) return ["valve:a", "valve:x", "valve:b"];
  const wrong = SWITCH_IDS.filter((id) => state.closed[id] !== ROUTE_WANTS_CLOSED[id]);
  if (wrong.length > 0) return wrong.map((id) => `switch:${id}`);
  return ["sync"];
}

export const powerhouseLogic: PuzzleLogic<PowerhouseState, PowerhouseAction> = {
  puzzleId: "puzzle_06_alcatraz_powerhouse_manifold",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
