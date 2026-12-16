import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import {
  PRESENTATION_IDLE,
  isBlurPhase,
  isHeldPhase,
  type PresentationState,
} from "./machine.js";

/**
 * Publishes the tier A presentation phase (docs/12 section 2.4). `EngineRuntime` writes it once
 * per frame through `publish`; `PuzzleHost` and `GameViewport` read it.
 *
 * `driven` is true only while the 3D viewport's render loop is mounted and stepping the machine.
 * Without it (no WebGL, the title screen, unit tests) `PuzzleHost` shows the panel the moment
 * `activePuzzle` is set, exactly as before tier A.
 */
export interface PresentationStoreState extends PresentationState {
  readonly driven: boolean;
  /** The scene render is held (no draw calls) behind the panel. */
  readonly held: boolean;
  /** The canvas blur is on. */
  readonly blurred: boolean;
  /** Graphics tier the blur strength follows. */
  readonly tier: GraphicsTierId;
  /** Reduce motion: cuts and fades instead of glides and scales. */
  readonly reduceMotion: boolean;
  /** Last puzzle session the panel reported solved (consumed by the runtime's next step). */
  readonly solvedSessionId: number | null;
}

const INITIAL: PresentationStoreState = {
  ...PRESENTATION_IDLE,
  driven: false,
  held: false,
  blurred: false,
  tier: "laptop",
  reduceMotion: false,
  solvedSessionId: null,
};

export const presentationStore = createStore<PresentationStoreState>(() => INITIAL);

/** Runtime side: publish the machine state for this frame (no-op when unchanged). */
export function publishPresentation(
  machine: PresentationState,
  extra: { readonly tier: GraphicsTierId; readonly reduceMotion: boolean },
): void {
  const current = presentationStore.getState();
  const held = isHeldPhase(machine.phase);
  const blurred = isBlurPhase(machine.phase);
  if (
    current.phase === machine.phase &&
    current.puzzleId === machine.puzzleId &&
    current.sessionId === machine.sessionId &&
    current.enteredAtMs === machine.enteredAtMs &&
    current.deviceRect === machine.deviceRect &&
    current.solvedAtMs === machine.solvedAtMs &&
    current.tier === extra.tier &&
    current.reduceMotion === extra.reduceMotion
  ) {
    return;
  }
  presentationStore.setState({
    ...machine,
    held,
    blurred,
    tier: extra.tier,
    reduceMotion: extra.reduceMotion,
  });
}

/** Viewport side: the render loop that steps the machine is (un)mounted. */
export function setPresentationDriven(driven: boolean): void {
  if (presentationStore.getState().driven === driven) return;
  presentationStore.setState(driven ? { driven } : { ...PRESENTATION_IDLE, driven, held: false, blurred: false });
}

/** Panel side: the puzzle reported solved, so its result is held on screen before closing. */
export function markPresentationSolved(sessionId: number): void {
  presentationStore.setState({ solvedSessionId: sessionId });
}

export function usePresentation<T>(selector: (state: PresentationStoreState) => T): T {
  return useStore(presentationStore, selector);
}
