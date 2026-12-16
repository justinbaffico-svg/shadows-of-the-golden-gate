import type { PuzzlePresentationCueId, SoundCueId } from "../../contracts/audio.js";
import { presentationStore, type PresentationStoreState } from "./store.js";

/**
 * Sound cues for the tier A puzzle push-in (docs/12 sections 2.4 and 7). One subscriber to the
 * presentation store; the phase machine itself stays silent and pure.
 *
 *   idle -> pushing                  push-in whoosh       (skipped under reduce motion: the camera cuts)
 *   idle|pushing -> settling         panel settle
 *   open -> closing                  panel release        (skipped when the puzzle was solved)
 *   closing|pushing -> returning     camera-return whoosh (skipped under reduce motion, or when solved)
 *
 * Solved puzzles: the puzzle component plays its own success sound the moment it is solved, and
 * the panel then holds that result for 600 ms before closing. Closing and returning stay silent
 * for that session so nothing lands on top of it. A forced reset to idle (zone change, Second
 * Chance, cinematic) plays nothing. Each phase entry fires at most one cue.
 */
export type PlayPresentationCue = (cueId: SoundCueId) => void;

interface Observed {
  readonly phase: PresentationStoreState["phase"];
  readonly sessionId: number | null;
}

export function startPresentationSounds(
  play: PlayPresentationCue,
  store: Pick<typeof presentationStore, "getState" | "subscribe"> = presentationStore,
): () => void {
  let last: Observed = { phase: store.getState().phase, sessionId: store.getState().sessionId };
  let silentClose = false;
  const fire = (cue: PuzzlePresentationCueId) => {
    try {
      play(cue);
    } catch {
      // Sound is never worth interrupting play for.
    }
  };

  return store.subscribe((state, previous) => {
    // Only a phase or session change is a transition; other store writes (tier, blur) are not.
    if (state.phase === last.phase && state.sessionId === last.sessionId) return;
    const from = last.phase;
    last = { phase: state.phase, sessionId: state.sessionId };
    const cameraMoves = !state.reduceMotion;
    switch (state.phase) {
      case "pushing":
        silentClose = false;
        if (cameraMoves) fire("sfx_puzzle_push_in_whoosh");
        break;
      case "settling":
        silentClose = false;
        fire("sfx_puzzle_panel_settle");
        break;
      case "closing":
        silentClose = from === "open" && previous.solvedAtMs !== null;
        if (!silentClose) fire("sfx_puzzle_panel_release");
        break;
      case "returning":
        // A push-in cancelled before the panel mounted has no closing step and is never solved.
        if (from === "pushing") silentClose = false;
        if (cameraMoves && !silentClose) fire("sfx_puzzle_camera_return_whoosh");
        break;
      default:
        silentClose = false;
        break;
    }
  });
}
