import { useCallback, useEffect, useRef, useState } from "react";
import type { SoundCueId } from "../../../contracts/audio.js";
import type { PuzzleId, SleuthMode, TriInputSpec } from "../../../contracts/puzzles.js";
import type { PuzzleComponentProps } from "../../types.js";

/**
 * Tactile Kit — the pure state-machine contract shared by the Category A (electrical) and
 * Category C slice 1 (city) mini-games.
 *
 * Every puzzle is split in two:
 *   `logic.ts`  — a pure, deterministic `PuzzleLogic` (no DOM, no clock, no randomness that is
 *                 not derived from its own state). Real-time puzzles take time as an explicit
 *                 `tick` action, so the solvability tests can replay a winning script headless.
 *   `index.tsx` — the diegetic view. It renders the state and dispatches actions; it never
 *                 decides whether the mechanism is solved.
 *
 * Side effects (foley, DualSense rumble, the on-board caption that doubles as the visual aid for
 * every audio cue) are *described* by the reducer as `Fx` and performed here, exactly once per
 * transition.
 */

export type HapticPattern = TriInputSpec["hapticFeedbackPattern"];
export type PuzzleStatus = "open" | "solved" | "failed";

export interface Fx {
  readonly cue?: SoundCueId;
  /** `"default"` plays the puzzle's own `TriInputSpec.hapticFeedbackPattern`. */
  readonly rumble?: HapticPattern | "default";
  /** Caption for the brass telegraph strip. May carry `{{character.tokens}}`. */
  readonly say?: string;
}

export const NO_FX: readonly Fx[] = Object.freeze([]);

export interface MachineState {
  readonly mode: SleuthMode;
  readonly status: PuzzleStatus;
  /** Effects of the transition that produced this state. `NO_FX` when it was silent. */
  readonly fx: readonly Fx[];
}

export interface PuzzleLogic<S extends MachineState, A> {
  readonly puzzleId: PuzzleId;
  /** The starting mechanism for a difficulty. Must be deterministic. */
  create(mode: SleuthMode): S;
  /**
   * Pure transition. Returns the *same object* for a no-op, and ignores every action once
   * `status` has left `"open"`.
   */
  reduce(state: S, action: A): S;
  /** Available in the dev harness and Node QA only. Vite eliminates the move sequence in release builds. */
  solution?(mode: SleuthMode): readonly A[];
}

/** A logic module with its state and action types erased, for registries and generic tests. */
export type AnyPuzzleLogic = PuzzleLogic<MachineState, unknown>;

/** Replays a script through a logic module. Pure; used by tests and the dev lab's auto-solve. */
export function replay<S extends MachineState, A>(
  logic: PuzzleLogic<S, A>,
  mode: SleuthMode,
  actions: readonly A[] | undefined = logic.solution?.(mode),
): S {
  if (!actions) throw new Error("Replay requires explicit moves outside the development harness.");
  let state = logic.create(mode);
  for (const action of actions) state = logic.reduce(state, action);
  return state;
}

export interface MachineOptions {
  /** How long the win flourish plays before the host is told (ms). */
  readonly solvedDelayMs?: number;
  /** First line on the telegraph strip. May carry tokens. */
  readonly intro?: string;
}

export interface Caption {
  readonly text: string;
  /** Bumps on every new caption so the strip can re-run its entrance animation. */
  readonly seq: number;
}

export interface Machine<S, A> {
  readonly state: S;
  readonly dispatch: (action: A) => void;
  /** Always the latest state, for animation-frame loops that must not close over stale state. */
  readonly stateRef: { readonly current: S };
  readonly caption: Caption;
  /** Push a view-only caption (e.g. "nothing is in your hand") without touching the logic. */
  readonly say: (text: string) => void;
}

/**
 * Runs a `PuzzleLogic` inside a `<PuzzleHost>` close-up: performs `Fx`, rebuilds the mechanism on
 * Reset (□ / R) or a live Amateur ↔ Master switch, and reports `onSolved` / `onFailed` once.
 */
export function usePuzzleMachine<S extends MachineState, A>(
  logic: PuzzleLogic<S, A>,
  props: PuzzleComponentProps,
  options: MachineOptions = {},
): Machine<S, A> {
  const { sleuthMode, resetSignal } = props;
  const [state, setState] = useState<S>(() => logic.create(sleuthMode));
  const stateRef = useRef(state);
  const [caption, setCaption] = useState<Caption>(() => ({
    text: options.intro ? props.resolveText(options.intro) : "",
    seq: 0,
  }));

  const live = useRef(props);
  live.current = props;
  const delays = useRef(options);
  delays.current = options;
  const reported = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const say = useCallback((text: string) => {
    setCaption((previous) => ({ text: live.current.resolveText(text), seq: previous.seq + 1 }));
  }, []);

  const apply = useCallback(
    (next: S) => {
      stateRef.current = next;
      setState(next);
      for (const fx of next.fx) {
        if (fx.cue) live.current.playCue(fx.cue);
        if (fx.rumble) live.current.rumble(fx.rumble === "default" ? undefined : fx.rumble);
        if (fx.say) say(fx.say);
      }
      if (next.status === "open" || reported.current) return;
      reported.current = true;
      if (next.status === "failed") {
        // The host owns the Second Chance sequence as soon as the mechanism trips.
        live.current.onFailed();
      } else {
        timer.current = setTimeout(() => live.current.onSolved(), delays.current.solvedDelayMs ?? 1600);
      }
    },
    [say],
  );

  const dispatch = useCallback(
    (action: A) => {
      const previous = stateRef.current;
      const next = logic.reduce(previous, action);
      if (next !== previous) apply(next);
    },
    [logic, apply],
  );

  // Rebuild on Reset (□ / R) or a live Amateur ↔ Master switch. Compared against the last values
  // seen rather than a "mounted" flag, so React StrictMode's double effect pass is a no-op.
  const seen = useRef({ resetSignal, sleuthMode });
  useEffect(() => {
    if (seen.current.resetSignal === resetSignal && seen.current.sleuthMode === sleuthMode) return;
    seen.current = { resetSignal, sleuthMode };
    if (reported.current) return; // Already solved or failed: the host owns what happens next.
    apply(logic.create(sleuthMode));
    say("Mechanism reset.");
  }, [resetSignal, sleuthMode, logic, apply, say]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { state, dispatch, stateRef, caption, say };
}

/**
 * Calls `onTick(dtMs)` once per animation frame while `active`. `dtMs` is clamped so a
 * backgrounded tab never delivers one giant step to a real-time mechanism.
 */
export function useTicker(active: boolean, onTick: (dtMs: number) => void): void {
  const callback = useRef(onTick);
  callback.current = onTick;
  useEffect(() => {
    if (!active || typeof requestAnimationFrame !== "function") return;
    let frame = 0;
    let last: number | undefined;
    const loop = (now: number) => {
      const dt = last === undefined ? 16 : Math.min(50, Math.max(0, now - last));
      last = now;
      if (dt > 0) callback.current(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}

/** True for `ms` after `signal` changes (the host's Hint △ / H press). Drives a diegetic nudge. */
export function useSignalPulse(signal: number, ms = 5000): boolean {
  const [on, setOn] = useState(false);
  const first = useRef(signal);
  useEffect(() => {
    if (signal === first.current) return;
    setOn(true);
    const id = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(id);
  }, [signal, ms]);
  return on;
}

/** Small deterministic PRNG (mulberry32) for logic modules that need repeatable variety. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}
