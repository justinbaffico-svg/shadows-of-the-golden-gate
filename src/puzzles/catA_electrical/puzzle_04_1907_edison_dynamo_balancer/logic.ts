import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../kit/machine.js";

/**
 * Puzzle 04 — 1907 Cliff House Edison Bipolar Dynamo Balancer (pure logic).
 *
 * Two belt-driven Edison bipolar dynamos feed a marble switchboard. Each machine has three trims:
 *
 *   governor  — steam governor valve: armature speed.
 *   field     — field rheostat: how hard the magnets are excited.
 *   brush     — carbon-brush rocker angle: off the neutral point it costs volts and sparks.
 *
 * E.M.F. is proportional to speed × field, less a loss for every notch the brushes sit off
 * neutral, plus a slow storm drift that is a closed-form function of elapsed time. Dynamo B makes
 * nothing until its carbon brush set is seated.
 *
 * When both Weston voltmeters sit inside the band around 115 V the paralleling knife switch may
 * be thrown; out of band the breaker kicks straight back out (a retry, never a failure).
 *
 *   Amateur — ±6 V band, gentle drift.
 *   Master  — ±3 V band, stronger drift, and a storm load spike every 16 s (the arcade lamps
 *             upstairs) that sags both machines and shifts their neutral point by a notch.
 */

export const TARGET_VOLTS = 115;
export const VOLT_SCALE_MAX = 150;

export const DYNAMO_IDS = ["a", "b"] as const;
export type DynamoId = (typeof DYNAMO_IDS)[number];

export const TRIM_PARTS = ["governor", "field", "brush"] as const;
export type TrimPart = (typeof TRIM_PARTS)[number];

export const DYNAMO_NAME: Readonly<Record<DynamoId, string>> = { a: "Dynamo A", b: "Dynamo B" };

export const TRIM_RANGE: Readonly<Record<TrimPart, { readonly min: number; readonly max: number }>> = {
  governor: { min: 0, max: 12 },
  field: { min: 0, max: 40 },
  brush: { min: -5, max: 5 },
};

/** Brush rocker notch at which each commutator runs dark (no load). */
export const BRUSH_NEUTRAL: Readonly<Record<DynamoId, number>> = { a: 1, b: -2 };
const BRUSH_LOSS_VOLTS = 3;

const SPIKE_PERIOD_MS = 16_000;
const SPIKE_START_MS = 10_000;
const SPIKE_LENGTH_MS = 4_000;
const SPIKE_SAG_VOLTS = 6;
const SPIKE_NEUTRAL_SHIFT = 1;

const KICK_MS = 650;
const READY_CAPTION_GAP_MS = 4_000;

const DRIFT: Readonly<Record<DynamoId, { readonly periodMs: number; readonly phase: number }>> = {
  a: { periodMs: 23_000, phase: 0.6 },
  b: { periodMs: 31_000, phase: 2.1 },
};

export interface DynamoTrim {
  readonly governor: number;
  readonly field: number;
  readonly brush: number;
}

export interface DynamoState extends MachineState {
  readonly elapsedMs: number;
  readonly brushesSeated: boolean;
  readonly trims: Readonly<Record<DynamoId, DynamoTrim>>;
  /** Milliseconds left of the "breaker kicked back out" recoil. */
  readonly kickMs: number;
  /** How many times the paralleling switch has kicked out (re-triggers the recoil animation). */
  readonly kicks: number;
  /** `elapsedMs` when "both needles steady" was last captioned, to stop it chattering. */
  readonly readySaidAtMs: number;
}

export type DynamoAction =
  | { readonly type: "seat_brushes" }
  | { readonly type: "trim"; readonly dynamo: DynamoId; readonly part: TrimPart; readonly direction: -1 | 1 }
  | { readonly type: "throw" }
  | { readonly type: "tick"; readonly dtMs: number };

export function bandVolts(mode: SleuthMode): number {
  return mode === "amateur" ? 6 : 3;
}

function driftAmplitude(mode: SleuthMode): number {
  return mode === "amateur" ? 1.5 : 2.5;
}

/** Master only: the arcade lamps upstairs are dragging on the bus right now. */
export function spikeActive(state: DynamoState): boolean {
  if (state.mode !== "master") return false;
  const t = state.elapsedMs % SPIKE_PERIOD_MS;
  return t >= SPIKE_START_MS && t < SPIKE_START_MS + SPIKE_LENGTH_MS;
}

/** Armature speed as a fraction of full speed (also drives the spin animation). */
export function speedFraction(state: DynamoState, dynamo: DynamoId): number {
  return 0.4 + 0.05 * state.trims[dynamo].governor;
}

function fieldFraction(state: DynamoState, dynamo: DynamoId): number {
  return 0.3 + 0.0175 * state.trims[dynamo].field;
}

/** Notches between the brush rocker and the (possibly load-shifted) neutral point. */
export function brushError(state: DynamoState, dynamo: DynamoId): number {
  const neutral = BRUSH_NEUTRAL[dynamo] + (spikeActive(state) ? SPIKE_NEUTRAL_SHIFT : 0);
  return Math.abs(state.trims[dynamo].brush - neutral);
}

export function hasBrushes(state: DynamoState, dynamo: DynamoId): boolean {
  return dynamo === "a" || state.brushesSeated;
}

/** 0 = running dark, 1 = light sparking, 2+ = a ring of fire. Zero without brushes. */
export function sparkLevel(state: DynamoState, dynamo: DynamoId): number {
  return hasBrushes(state, dynamo) ? brushError(state, dynamo) : 0;
}

function stormDrift(state: DynamoState, dynamo: DynamoId): number {
  const { periodMs, phase } = DRIFT[dynamo];
  return driftAmplitude(state.mode) * Math.sin((2 * Math.PI * state.elapsedMs) / periodMs + phase);
}

/** Terminal volts shown on the dynamo's Weston voltmeter. */
export function voltsOf(state: DynamoState, dynamo: DynamoId): number {
  if (!hasBrushes(state, dynamo)) return 0;
  const emf = VOLT_SCALE_MAX * speedFraction(state, dynamo) * fieldFraction(state, dynamo);
  const volts =
    emf -
    BRUSH_LOSS_VOLTS * brushError(state, dynamo) +
    stormDrift(state, dynamo) -
    (spikeActive(state) ? SPIKE_SAG_VOLTS : 0);
  return Math.min(VOLT_SCALE_MAX, Math.max(0, volts));
}

export function inBand(state: DynamoState, dynamo: DynamoId): boolean {
  return hasBrushes(state, dynamo) && Math.abs(voltsOf(state, dynamo) - TARGET_VOLTS) <= bandVolts(state.mode);
}

/** Both needles in band: the paralleling switch will hold. */
export function isArmed(state: DynamoState): boolean {
  return inBand(state, "a") && inBand(state, "b");
}

function withReadyCaption(before: DynamoState, after: DynamoState, fx: Fx[]): DynamoState {
  if (isArmed(before) || !isArmed(after)) return after;
  if (after.readySaidAtMs >= 0 && after.elapsedMs - after.readySaidAtMs < READY_CAPTION_GAP_MS) return after;
  fx.push({
    rumble: "brass_tumbler_click",
    say: "Both needles steady on 115 volts. The paralleling switch is ready to throw.",
  });
  return { ...after, readySaidAtMs: after.elapsedMs, fx };
}

function reduce(state: DynamoState, action: DynamoAction): DynamoState {
  if (state.status !== "open") return state;

  switch (action.type) {
    case "tick": {
      if (!(action.dtMs > 0)) return state;
      const fx: Fx[] = [];
      const next: DynamoState = {
        ...state,
        elapsedMs: state.elapsedMs + action.dtMs,
        kickMs: Math.max(0, state.kickMs - action.dtMs),
        fx: NO_FX,
      };
      const was = spikeActive(state);
      const now = spikeActive(next);
      if (!was && now) {
        fx.push({
          cue: "sfx_stereoscope_thunder_transition",
          rumble: "electric_arc_buzz",
          say: "Thunder! The arcade lamps upstairs flare and drag both machines down. Trim brushes and rheostats together.",
        });
      } else if (was && !now) {
        fx.push({ say: "The surge passes and the arcade lamps settle." });
      }
      const settled = withReadyCaption(state, next, fx);
      return fx.length > 0 ? { ...settled, fx } : settled;
    }

    case "seat_brushes": {
      if (state.brushesSeated) return state;
      const fx: Fx[] = [
        {
          cue: "sfx_safe_tumbler_click",
          rumble: "brass_tumbler_click",
          say: "Carbon brushes seated in Dynamo B's rocker. Its commutator begins to bite.",
        },
      ];
      return withReadyCaption(state, { ...state, brushesSeated: true, fx }, fx);
    }

    case "trim": {
      const range = TRIM_RANGE[action.part];
      const current = state.trims[action.dynamo][action.part];
      const value = current + action.direction;
      if (value < range.min || value > range.max) return state;
      const fx: Fx[] = [];
      const next: DynamoState = {
        ...state,
        trims: { ...state.trims, [action.dynamo]: { ...state.trims[action.dynamo], [action.part]: value } },
        fx: NO_FX,
      };
      if (action.part !== "field") fx.push({ rumble: "brass_tumbler_click" });
      const before = sparkLevel(state, action.dynamo);
      const after = sparkLevel(next, action.dynamo);
      if (before > 0 && after === 0) {
        fx.push({ say: `The sparking at ${DYNAMO_NAME[action.dynamo]}'s commutator dies away: brushes on the neutral point.` });
      } else if (before < 2 && after >= 2) {
        fx.push({
          cue: "sfx_electric_arc_buzz",
          rumble: "electric_arc_buzz",
          say: `${DYNAMO_NAME[action.dynamo]}'s commutator throws a ring of blue sparks. The brushes are well off neutral.`,
        });
      }
      const settled = withReadyCaption(state, next, fx);
      return fx.length > 0 ? { ...settled, fx } : settled;
    }

    case "throw": {
      if (isArmed(state)) {
        return {
          ...state,
          status: "solved",
          kickMs: 0,
          fx: [
            {
              cue: "sfx_knife_switch_clunk",
              rumble: "heavy_knife_switch_clunk",
              say: "The paralleling switch seats. Both dynamos share the load at 115 volts and the turret hoist has power.",
            },
          ],
        };
      }
      const why = !state.brushesSeated
        ? "Dynamo B has no brushes and makes no volts."
        : state.mode === "amateur"
          ? `Dynamo A reads ${Math.round(voltsOf(state, "a"))} V and Dynamo B ${Math.round(voltsOf(state, "b"))} V.`
          : "The needles are not matched on 115.";
      return {
        ...state,
        kickMs: KICK_MS,
        kicks: state.kicks + 1,
        fx: [
          {
            cue: "sfx_knife_switch_clunk",
            rumble: "electric_arc_buzz",
            say: `The breaker kicks straight back out. ${why}`,
          },
        ],
      };
    }
  }
}

function create(mode: SleuthMode): DynamoState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    elapsedMs: 0,
    brushesSeated: false,
    trims: {
      a: { governor: 8, field: 14, brush: 3 },
      b: { governor: 5, field: 22, brush: 0 },
    },
    kickMs: 0,
    kicks: 0,
    readySaidAtMs: -1,
  };
}

function trimTo(dynamo: DynamoId, part: TrimPart, from: number, to: number): DynamoAction[] {
  const direction = to > from ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) }, () => ({ type: "trim", dynamo, part, direction }) as const);
}

/**
 * Seat the brushes, bring both machines to governor notch 11 / field stud 29 with the brushes on
 * neutral (115.07 V before drift), and throw the switch well before the first Master surge.
 */
function solution(mode: SleuthMode): readonly DynamoAction[] {
  const start = create(mode).trims;
  return [
    { type: "seat_brushes" },
    ...trimTo("a", "brush", start.a.brush, BRUSH_NEUTRAL.a),
    ...trimTo("a", "governor", start.a.governor, 11),
    ...trimTo("a", "field", start.a.field, 29),
    ...trimTo("b", "brush", start.b.brush, BRUSH_NEUTRAL.b),
    ...trimTo("b", "governor", start.b.governor, 11),
    ...trimTo("b", "field", start.b.field, 29),
    { type: "tick", dtMs: 50 },
    { type: "tick", dtMs: 50 },
    { type: "throw" },
  ];
}

/**
 * Controls worth a look for the Amateur hint shimmer: the empty brush holder, then a sparking
 * rocker, then the rheostat of whichever machine is furthest from 115 V, then the switch.
 */
export function suggestedControls(state: DynamoState): readonly string[] {
  if (state.status !== "open") return [];
  if (!state.brushesSeated) return ["seat"];
  const sparking = DYNAMO_IDS.filter((dynamo) => sparkLevel(state, dynamo) > 0);
  if (sparking.length > 0) return sparking.map((dynamo) => `${dynamo}:brush`);
  const off = DYNAMO_IDS.filter((dynamo) => !inBand(state, dynamo));
  if (off.length > 0) {
    return off.map((dynamo) => {
      const error = Math.abs(voltsOf(state, dynamo) - TARGET_VOLTS);
      return error > 12 && state.trims[dynamo].governor < 11 ? `${dynamo}:governor` : `${dynamo}:field`;
    });
  }
  return ["parallel"];
}

export const dynamoBalancerLogic: PuzzleLogic<DynamoState, DynamoAction> = {
  puzzleId: "puzzle_04_1907_edison_dynamo_balancer",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
