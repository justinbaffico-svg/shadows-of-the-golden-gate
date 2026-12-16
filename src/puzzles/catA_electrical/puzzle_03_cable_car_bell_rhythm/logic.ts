import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../kit/machine.js";

/**
 * Puzzle 03 — Authentic San Francisco Cable Car Bell Rhythm Challenge (pure logic).
 *
 * Call and response over four historic gripman passing signals. For each signal the mechanic
 * rings it (`demo`), then the sleuth rings it back on the overhead cotton cord (`echo`):
 *
 *   quick tap            → one crisp ding
 *   hold, then release   → a double clang-clang
 *
 * A stroke lands when the cord is *released*. The sleuth's first stroke sets the downbeat; every
 * later stroke is judged against the signal's cadence from that downbeat: within ±180 ms on
 * Amateur, ±95 ms on Master (where the harbor signal is also syncopated). A missed signal is
 * simply rung again by the mechanic: there is no hazard and no way to get stuck.
 *
 * Time never comes from a clock in here: every action carries its own timestamp `t` (ms), so a
 * perfect performance can be replayed headless.
 *
 * Canonical fourth signal (story-dag `hint_03_cable_bell_rhythm`): tap, hold-release, tap, tap.
 */

export type BeatKind = "ding" | "clang";

export interface Beat {
  /** Milliseconds after the signal's first beat. */
  readonly at: number;
  readonly kind: BeatKind;
}

export interface SignalSpec {
  readonly name: string;
  readonly meaning: string;
  readonly beats: readonly Beat[];
}

/** Holding the cord at least this long before letting go rings the double clang. */
export const HOLD_MS = 220;
/** Pause before the mechanic's first beat. */
export const LEAD_IN_MS = 800;
/** Pause after the mechanic's last beat before the sleuth's turn. */
export const DEMO_TAIL_MS = 850;
/** How long a clean signal is celebrated before the next one. */
export const PASS_MS = 1300;

export const TIMING_WINDOW_MS: Readonly<Record<SleuthMode, number>> = {
  amateur: 180,
  master: 95,
};

const TWO_BELLS: SignalSpec = {
  name: "Two Bells",
  meaning: "Clear to roll",
  beats: [
    { at: 0, kind: "ding" },
    { at: 600, kind: "ding" },
  ],
};

const CAR_PASSING: SignalSpec = {
  name: "Car Passing",
  meaning: "Hold your grip",
  beats: [
    { at: 0, kind: "clang" },
    { at: 700, kind: "ding" },
    { at: 1100, kind: "ding" },
  ],
};

const CROSSING_AHEAD: SignalSpec = {
  name: "Crossing Ahead",
  meaning: "Let go the rope",
  beats: [
    { at: 0, kind: "ding" },
    { at: 450, kind: "ding" },
    { at: 1150, kind: "clang" },
    { at: 1750, kind: "ding" },
  ],
};

/** "Shave and a Haircut": tap, hold-release, tap, tap. Straight on Amateur… */
const HARBOR_STRAIGHT: SignalSpec = {
  name: "Harbor Signal",
  meaning: "Shave and a Haircut",
  beats: [
    { at: 0, kind: "ding" },
    { at: 600, kind: "clang" },
    { at: 1500, kind: "ding" },
    { at: 2000, kind: "ding" },
  ],
};

/** …and with the contest's syncopated "two bits" on Master. */
const HARBOR_SYNCOPATED: SignalSpec = {
  name: "Harbor Signal",
  meaning: "Shave and a Haircut, syncopated",
  beats: [
    { at: 0, kind: "ding" },
    { at: 500, kind: "clang" },
    { at: 1250, kind: "ding" },
    { at: 1500, kind: "ding" },
  ],
};

export function signalsFor(mode: SleuthMode): readonly SignalSpec[] {
  return [TWO_BELLS, CAR_PASSING, CROSSING_AHEAD, mode === "master" ? HARBOR_SYNCOPATED : HARBOR_STRAIGHT];
}

export type Phase = "demo" | "echo" | "pass";
export type Verdict = "early" | "late" | "wrong_stroke" | "too_slow";

export interface Strike {
  /** Milliseconds after the sleuth's own first stroke. */
  readonly at: number;
  readonly kind: BeatKind;
  /** Signed timing error against the cadence (negative = early). */
  readonly errorMs: number;
}

export interface BellState extends MachineState {
  readonly signalIndex: number;
  readonly phase: Phase;
  /** Timestamp the current phase began; null until the first `tick` starts the clock. */
  readonly phaseStart: number | null;
  /** How many beats of the demonstration have rung. */
  readonly demoSounded: number;
  /** Timestamp the cord was pulled, while it is held. */
  readonly pressAt: number | null;
  readonly firstStrikeAt: number | null;
  /** Strokes of the current attempt that landed on the cadence. */
  readonly strikes: readonly Strike[];
  /** Misses on the current signal. */
  readonly attempts: number;
  readonly lastVerdict: Verdict | null;
  /** Every stroke of the bell so far (demo or sleuth): the view keys the swing on it. */
  readonly strikeCount: number;
  readonly lastStrikeKind: BeatKind | null;
}

export type BellAction =
  | { readonly type: "tick"; readonly t: number }
  | { readonly type: "press"; readonly t: number }
  | { readonly type: "release"; readonly t: number }
  /** Ask the mechanic to ring the current signal again (before the first stroke; no penalty). */
  | { readonly type: "replay"; readonly t: number };

const MECHANIC = "{{suspects.suspect_cable.firstName}}";
const ORDINAL = ["first", "second", "third", "fourth"] as const;

export function currentSignal(state: BellState): SignalSpec {
  return signalsFor(state.mode)[state.signalIndex] as SignalSpec;
}

/** Length of a signal from first beat to last. */
export function signalSpanMs(signal: SignalSpec): number {
  return signal.beats[signal.beats.length - 1]?.at ?? 0;
}

function strokeWord(kind: BeatKind): string {
  return kind === "ding" ? "DING" : "CLANG-CLANG";
}

function strokeFx(kind: BeatKind, say: string): Fx {
  return {
    cue: kind === "ding" ? "sfx_cable_car_bell_single" : "sfx_cable_car_bell_double",
    rumble: "cable_bell_resonance",
    say,
  };
}

function announce(state: BellState): string {
  const signal = currentSignal(state);
  return `${MECHANIC} rings the ${ORDINAL[state.signalIndex]} signal, "${signal.name}". Watch the pendulum ring.`;
}

function startDemo(state: BellState, t: number, fx: Fx[], missed: Verdict | null): BellState {
  return {
    ...state,
    phase: "demo",
    phaseStart: t,
    demoSounded: 0,
    pressAt: null,
    firstStrikeAt: null,
    strikes: [],
    attempts: missed ? state.attempts + 1 : state.attempts,
    lastVerdict: missed,
    fx,
  };
}

const MISS_TEXT: Readonly<Record<Verdict, string>> = {
  early: "Rushed it: that stroke came early.",
  late: "Dragged it: that stroke came late.",
  wrong_stroke: "Wrong stroke: tap for a ding, hold and release for the clang-clang.",
  too_slow: "The cadence got away from you.",
};

function miss(state: BellState, t: number, verdict: Verdict, lead: Fx[]): BellState {
  return startDemo(
    state,
    t,
    [...lead, { say: `${MISS_TEXT[verdict]} ${MECHANIC} rings "${currentSignal(state).name}" again.` }],
    verdict,
  );
}

function reduceTick(state: BellState, t: number): BellState {
  if (state.phaseStart === null) {
    return { ...state, phaseStart: t, fx: [{ say: announce(state) }] };
  }
  const signal = currentSignal(state);

  if (state.phase === "demo") {
    const origin = state.phaseStart + LEAD_IN_MS;
    let sounded = state.demoSounded;
    const fx: Fx[] = [];
    while (sounded < signal.beats.length && t >= origin + (signal.beats[sounded] as Beat).at) {
      const kind = (signal.beats[sounded] as Beat).kind;
      fx.push(strokeFx(kind, `${MECHANIC}: ${strokeWord(kind)}`));
      sounded += 1;
    }
    if (sounded !== state.demoSounded) {
      return {
        ...state,
        demoSounded: sounded,
        strikeCount: state.strikeCount + (sounded - state.demoSounded),
        lastStrikeKind: (signal.beats[sounded - 1] as Beat).kind,
        fx,
      };
    }
    if (sounded === signal.beats.length && t >= origin + signalSpanMs(signal) + DEMO_TAIL_MS) {
      return {
        ...state,
        phase: "echo",
        phaseStart: t,
        fx: [{ say: "Your turn. Ring it back on the cord: your first stroke sets the downbeat." }],
      };
    }
    return state;
  }

  if (state.phase === "echo") {
    if (state.firstStrikeAt === null) return state;
    const next = signal.beats[state.strikes.length];
    if (!next) return state;
    const due = state.firstStrikeAt + next.at - (signal.beats[0] as Beat).at;
    if (t > due + TIMING_WINDOW_MS[state.mode]) return miss(state, t, "too_slow", []);
    return state;
  }

  // "pass": hold the applause, then the next signal.
  if (t < state.phaseStart + PASS_MS) return state;
  const advanced: BellState = { ...state, signalIndex: state.signalIndex + 1, attempts: 0 };
  return startDemo(advanced, t, [{ say: announce(advanced) }], null);
}

function reduceRelease(state: BellState, t: number): BellState {
  if (state.phase !== "echo" || state.pressAt === null) return state;
  const signal = currentSignal(state);
  const kind: BeatKind = t - state.pressAt >= HOLD_MS ? "clang" : "ding";
  const index = state.strikes.length;
  const beat = signal.beats[index] as Beat;
  const first = state.firstStrikeAt ?? t;
  const at = t - first;
  const errorMs = Math.round(at - (beat.at - (signal.beats[0] as Beat).at));
  const rung: BellState = {
    ...state,
    pressAt: null,
    firstStrikeAt: first,
    strikeCount: state.strikeCount + 1,
    lastStrikeKind: kind,
  };
  const word = strokeWord(kind);

  if (kind !== beat.kind) return miss(rung, t, "wrong_stroke", [strokeFx(kind, word)]);
  if (Math.abs(errorMs) > TIMING_WINDOW_MS[state.mode]) {
    return miss(rung, t, errorMs < 0 ? "early" : "late", [strokeFx(kind, word)]);
  }

  const strikes = [...state.strikes, { at, kind, errorMs }];
  const feel = index === 0 ? "downbeat" : errorMs === 0 ? "dead on" : `${errorMs > 0 ? "+" : "−"}${Math.abs(errorMs)} ms`;
  const fx: Fx[] = [strokeFx(kind, `${word} (${feel})`)];
  if (strikes.length < signal.beats.length) return { ...rung, strikes, lastVerdict: null, fx };

  if (state.signalIndex === signalsFor(state.mode).length - 1) {
    fx.push({
      rumble: "default",
      say: `Four for four. ${MECHANIC} tips his cap: "That is real gripman rhythm." The substation wrench is yours.`,
    });
    return { ...rung, strikes, lastVerdict: null, status: "solved", fx };
  }
  fx.push({ say: `Clean! "${signal.name}" rung true.` });
  return { ...rung, strikes, lastVerdict: null, phase: "pass", phaseStart: t, fx };
}

function reduce(state: BellState, action: BellAction): BellState {
  if (state.status !== "open") return state;
  switch (action.type) {
    case "tick":
      return reduceTick(state, action.t);
    case "press":
      if (state.phase !== "echo" || state.pressAt !== null) return state;
      return { ...state, pressAt: action.t, fx: NO_FX };
    case "release":
      return reduceRelease(state, action.t);
    case "replay":
      if (state.phase !== "echo" || state.firstStrikeAt !== null || state.pressAt !== null) return state;
      return startDemo(state, action.t, [{ say: announce(state) }], null);
  }
}

function create(mode: SleuthMode): BellState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    signalIndex: 0,
    phase: "demo",
    phaseStart: null,
    demoSounded: 0,
    pressAt: null,
    firstStrikeAt: null,
    strikes: [],
    attempts: 0,
    lastVerdict: null,
    strikeCount: 0,
    lastStrikeKind: null,
  };
}

const SOLUTION_FRAME_MS = 50;

/**
 * A metronome-perfect performance, generated by running the mechanism: tick through each
 * demonstration, then pull and release the cord so every stroke lands exactly on the cadence.
 */
function solution(mode: SleuthMode): readonly BellAction[] {
  const script: BellAction[] = [];
  let state = create(mode);
  let t = 0;
  const run = (action: BellAction) => {
    script.push(action);
    state = reduce(state, action);
  };
  for (let guard = 0; guard < 20_000 && state.status === "open"; guard += 1) {
    if (state.phase !== "echo") {
      run({ type: "tick", t });
      t += SOLUTION_FRAME_MS;
      continue;
    }
    const signal = currentSignal(state);
    const downbeat = t + 400;
    for (const beat of signal.beats) {
      const land = downbeat + beat.at;
      run({ type: "press", t: land - (beat.kind === "clang" ? HOLD_MS + 40 : 60) });
      run({ type: "release", t: land });
    }
    t = downbeat + signalSpanMs(signal) + SOLUTION_FRAME_MS;
  }
  return script;
}

export const bellRhythmLogic: PuzzleLogic<BellState, BellAction> = {
  puzzleId: "puzzle_03_cable_car_bell_rhythm",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
