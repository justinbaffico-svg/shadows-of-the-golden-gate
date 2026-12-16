import { createStore } from "zustand/vanilla";
import { useStoreSelector } from "../../state/use-store.js";
import type { PuzzleId } from "../../contracts/puzzles.js";
import type { PuzzleComponentProps } from "../types.js";
import type { ModelBounds } from "./framing.js";
import type { PuzzleMount, WorldInput } from "./types.js";

/**
 * The bridge between the DOM strip (`PuzzleHost`, outside the canvas) and the 3D stage
 * (`WorldPuzzleStage`, inside the R3F canvas). React context does not cross that boundary
 * reliably, so both sides talk through this small vanilla store, like `presentationStore`.
 *
 *   PuzzleHost  -> `session`          (props for the view, and whether input is live)
 *   stage       -> `shown`, `status`, `mount`, `bounds`, `activeControlId` (pointer)
 *   view        -> `controls`, `caption`, `solved`, `handler`   (through the hooks in `hooks.tsx`)
 *   strip       -> `focusedControlId`, `subFrameIndex`, `stripPx`, `navigating`, and inputs
 *                  through `sendWorldInput`
 */

export interface WorldSession {
  readonly puzzleId: PuzzleId;
  readonly sessionId: number;
  readonly props: PuzzleComponentProps;
  /** Presentation `open` with the puzzle still active. */
  readonly interactive: boolean;
}

export type WorldStageStatus = "idle" | "loading" | "ready" | "failed";

export interface WorldStageState {
  /** Published by `PuzzleHost` while a session is shown in world mode (null otherwise). */
  readonly session: WorldSession | null;
  /** The session the stage is rendering (kept through closing and returning). */
  readonly shown: { readonly puzzleId: PuzzleId; readonly sessionId: number } | null;
  readonly status: WorldStageStatus;
  /** A session whose model or mount failed: the host shows the DOM panel for it instead. */
  readonly failedSessionId: number | null;
  readonly mount: PuzzleMount | null;
  /** Visible model bounds in model space, once the model is loaded (the camera frames these). */
  readonly bounds: ModelBounds | null;
  /** Height in CSS px the strip covers at the bottom of the viewport (0 until measured). */
  readonly stripPx: number;
  /** Per-control state text published by the view (strip list and screen readers). */
  readonly controls: Readonly<Record<string, string>>;
  readonly caption: string;
  /** The view says the puzzle is solved (the focus ring hides, input is moot). */
  readonly solved: boolean;
  readonly focusedControlId: string | null;
  /** -1 is the main framing; otherwise an index into `manifest.subFrames`. */
  readonly subFrameIndex: number;
  /** The control last pressed on the device with the mouse or a finger (the collapsed strip shows it). */
  readonly activeControlId: string | null;
  /** The player is walking the control list with keys or a controller (full strip, focus ring). */
  readonly navigating: boolean;
  /** The view's input handler (one at a time). */
  readonly handler: ((input: WorldInput) => void) | null;
}

export const WORLD_STAGE_INITIAL: WorldStageState = Object.freeze({
  session: null,
  shown: null,
  status: "idle",
  failedSessionId: null,
  mount: null,
  bounds: null,
  stripPx: 0,
  controls: Object.freeze({}),
  caption: "",
  solved: false,
  focusedControlId: null,
  subFrameIndex: -1,
  activeControlId: null,
  navigating: false,
  handler: null,
});

export const worldStageStore = createStore<WorldStageState>(() => WORLD_STAGE_INITIAL);

export function useWorldStage<T>(selector: (state: WorldStageState) => T): T {
  return useStoreSelector(worldStageStore, selector);
}

/** The stage is drawing a mechanism in the scene (loading or ready): no hold, no CSS blur. */
export function worldStageLive(state: WorldStageState = worldStageStore.getState()): boolean {
  return state.shown !== null && (state.status === "loading" || state.status === "ready");
}

/** Strip and stage: deliver one input to the view, only while the session is interactive. */
export function sendWorldInput(input: WorldInput): boolean {
  const { session, handler, status } = worldStageStore.getState();
  if (!session?.interactive || !handler || status !== "ready") return false;
  handler(input);
  return true;
}

/** Back to idle (stage unmount, zone change). Keeps nothing from the last session. */
export function resetWorldStage(): void {
  const { session, failedSessionId, stripPx } = worldStageStore.getState();
  worldStageStore.setState({ ...WORLD_STAGE_INITIAL, session, failedSessionId, stripPx });
}
