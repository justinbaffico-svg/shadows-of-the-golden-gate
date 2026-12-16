import type { PuzzleId } from "../../contracts/puzzles.js";
import type { DeviceRect } from "./inspection-meta.js";

/**
 * Tier A presentation phases (docs/12 section 2.4) as a pure reducer. The engine runtime feeds
 * it one observation per displayed frame; nothing here touches the camera, the DOM or a clock.
 *
 *   idle -> pushing -> settling -> open -> closing -> returning -> idle
 *
 * Guarantees (checked by machine.test.ts):
 *  - `pushing` never lasts longer than PUSH_LIMIT_MS: the push-in is presentation, never a gate.
 *  - A forced reset reaches `idle` from every phase in one step.
 *  - The scene render is held only in `settling` and `open`, and `open` without an active
 *    puzzle lasts at most SOLVED_HOLD_MS (the solved result on screen before the panel leaves).
 */

export type PresentationPhase = "idle" | "pushing" | "settling" | "open" | "closing" | "returning";

/** The contract: a puzzle opens within 1.5 s of `activePuzzle` being set. */
export const PUSH_LIMIT_MS = 1500;
/** Timeout used by the reducer: one 60 Hz frame (and a little) under the contract. */
export const PUSH_TIMEOUT_MS = PUSH_LIMIT_MS - 20;
export const SETTLE_MS = 320;
export const BLUR_IN_MS = 240;
export const CLOSE_MS = 180;
export const SOLVED_HOLD_MS = 600;
/** Reduce motion: the camera cuts and the view cross-fades for this long instead of gliding. */
export const REDUCED_FADE_MS = 150;
/** Safety net: `returning` hands back to the player even if the rig never reports home. */
export const RETURN_TIMEOUT_MS = 3000;

export interface PresentationState {
  readonly phase: PresentationPhase;
  readonly puzzleId: PuzzleId | null;
  readonly sessionId: number | null;
  /** Clock time the current phase was entered. */
  readonly enteredAtMs: number;
  /** Projected device face, set on the first `settling` frame (null: scale in from screen centre). */
  readonly deviceRect: DeviceRect | null;
  /** `open` only: the puzzle was solved and its result is being held on screen since this time. */
  readonly solvedAtMs: number | null;
}

export interface PresentationInput {
  readonly nowMs: number;
  /** The store's `activePuzzle`, or null. */
  readonly active: { readonly puzzleId: PuzzleId; readonly sessionId: number } | null;
  /** `pushing`: the rig is parked on the close-up, or no push-in will happen. */
  readonly cameraArrived: boolean;
  /** `returning`: the rig has handed the camera back (Classic, Free Roam, or another close-up). */
  readonly cameraHome: boolean;
  /** Session the puzzle panel reported as solved (it is cleared from the store at once). */
  readonly solvedSessionId: number | null;
  /** Zone change, save restore, cinematic start, Second Chance, leaving play: go idle now. */
  readonly forceIdle: boolean;
}

export const PRESENTATION_IDLE: PresentationState = Object.freeze({
  phase: "idle",
  puzzleId: null,
  sessionId: null,
  enteredAtMs: 0,
  deviceRect: null,
  solvedAtMs: null,
});

/** Phases in which the 3D scene is not re-rendered (held, blurred still behind the panel). */
export function isHeldPhase(phase: PresentationPhase): boolean {
  return phase === "settling" || phase === "open";
}

/** Phases in which the canvas blur is on (it ramps off as `closing` starts). */
export function isBlurPhase(phase: PresentationPhase): boolean {
  return phase === "settling" || phase === "open";
}

/** Phases in which the puzzle panel is mounted. */
export function isPanelPhase(phase: PresentationPhase): boolean {
  return phase === "settling" || phase === "open" || phase === "closing";
}

/** Phases in which the inspection rig must stay on the close-up. */
export function holdsCloseUp(phase: PresentationPhase): boolean {
  return phase === "pushing" || phase === "settling" || phase === "open" || phase === "closing";
}

function enter(state: PresentationState, phase: PresentationPhase, nowMs: number): PresentationState {
  return { ...state, phase, enteredAtMs: nowMs, solvedAtMs: phase === "open" ? state.solvedAtMs : null };
}

/** Pure transition for one frame. Returns the same object when nothing changes. */
export function stepPresentation(state: PresentationState, input: PresentationInput): PresentationState {
  const { nowMs, active } = input;
  if (input.forceIdle) return state.phase === "idle" ? state : PRESENTATION_IDLE;
  const elapsed = nowMs - state.enteredAtMs;
  const sameSession = active !== null && active.sessionId === state.sessionId;

  switch (state.phase) {
    case "idle": {
      if (!active) return state;
      const pushing: PresentationState = {
        phase: "pushing",
        puzzleId: active.puzzleId,
        sessionId: active.sessionId,
        enteredAtMs: nowMs,
        deviceRect: null,
        solvedAtMs: null,
      };
      return input.cameraArrived ? enter(pushing, "settling", nowMs) : pushing;
    }
    case "pushing":
      // Cancelled during the push-in: the glide reverses (the panel never mounted).
      if (!sameSession) return enter(state, "returning", nowMs);
      if (input.cameraArrived || elapsed >= PUSH_TIMEOUT_MS) return enter(state, "settling", nowMs);
      return state;
    case "settling":
      if (!sameSession) return closeOrHold(state, input);
      if (elapsed >= SETTLE_MS) return enter(state, "open", nowMs);
      return state;
    case "open":
      if (state.solvedAtMs !== null) {
        return nowMs - state.solvedAtMs >= SOLVED_HOLD_MS ? enter(state, "closing", nowMs) : state;
      }
      if (!sameSession) return closeOrHold(state, input);
      return state;
    case "closing":
      return elapsed >= CLOSE_MS ? enter(state, "returning", nowMs) : state;
    case "returning":
      if (input.cameraHome || elapsed >= RETURN_TIMEOUT_MS) return PRESENTATION_IDLE;
      return state;
    default:
      return state;
  }
}

/** The active puzzle went away while the panel was up: hold a solved result, otherwise close. */
function closeOrHold(state: PresentationState, input: PresentationInput): PresentationState {
  if (input.solvedSessionId !== null && input.solvedSessionId === state.sessionId) {
    return { ...state, phase: "open", enteredAtMs: input.nowMs, solvedAtMs: input.nowMs };
  }
  return enter(state, "closing", input.nowMs);
}

export function withDeviceRect(state: PresentationState, deviceRect: DeviceRect | null): PresentationState {
  return state.deviceRect === deviceRect ? state : { ...state, deviceRect };
}
