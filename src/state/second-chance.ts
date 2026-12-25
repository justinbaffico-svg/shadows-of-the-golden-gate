import { CANONICAL_STATE_FLAGS, type StateFlagId } from "../contracts/flags.js";
import { CANONICAL_PUZZLES, type PuzzleId } from "../contracts/puzzles.js";
import { SECOND_CHANCE_PUZZLE_GAG_MAP } from "../data/scripts/index.js";
import type { ProgressEvent, ProgressState } from "./progression.js";

/**
 * Classic "Second Chance": the game quietly snapshots itself the instant the sleuth walks into
 * anything that can end badly, so a fatal mistake rewinds to just before it instead of to an
 * old manual save.
 */

export type HazardSource =
  | { readonly kind: "puzzle"; readonly puzzleId: PuzzleId }
  | { readonly kind: "snoop"; readonly flagId: StateFlagId }
  | { readonly kind: "trap"; readonly flagId: StateFlagId };

export interface SecondChanceSnapshot {
  readonly snapshotId: number;
  readonly hazard: HazardSource;
  /** Token-bearing reason shown on the rewind screen (from the puzzle contract when present). */
  readonly reason: string;
  readonly progress: ProgressState;
  /** Opaque camera-rig snapshot (`DualNavController.snapshot()`), restored on rewind. */
  readonly nav: unknown;
}

/**
 * A puzzle can end badly if the puzzle contract says so, or if the script corpus wrote a
 * Second Chance gag for it (three gags exist for puzzles the contract does not flag).
 */
export function isHazardousPuzzle(puzzleId: PuzzleId): boolean {
  return (
    CANONICAL_PUZZLES[puzzleId].hasSecondChanceHazard ||
    SECOND_CHANCE_PUZZLE_GAG_MAP[puzzleId] !== undefined
  );
}

function hazardReason(hazard: HazardSource): string {
  if (hazard.kind === "puzzle") {
    const puzzle = CANONICAL_PUZZLES[hazard.puzzleId];
    return puzzle.secondChanceReason ?? puzzle.displayTitle;
  }
  return hazard.kind === "snoop"
    ? "Caught snooping where the sleuth was not supposed to be."
    : "The trap closed before the sleuth found the way out.";
}

export function createSecondChanceSnapshot(
  snapshotId: number,
  hazard: HazardSource,
  progress: ProgressState,
  nav: unknown,
): SecondChanceSnapshot {
  return { snapshotId, hazard, reason: hazardReason(hazard), progress, nav };
}

/**
 * Hazards that begin as a side effect of story progress rather than by opening a puzzle: a
 * suspect snoop window opening, or the Fort Point magazine door slamming shut. The snapshot
 * must hold the state from BEFORE these events, so callers pass the pre-update progress.
 */
export function hazardFromEvents(events: readonly ProgressEvent[]): HazardSource | null {
  for (const event of events) {
    if (event.kind !== "flag_set") continue;
    const flag = CANONICAL_STATE_FLAGS[event.flagId];
    if (flag.category === "snoop_window" && flag.isReversible) {
      return { kind: "snoop", flagId: event.flagId };
    }
    if (event.flagId === "trapped_in_fort_point_magazine") {
      return { kind: "trap", flagId: event.flagId };
    }
  }
  return null;
}

/**
 * Rewinding restores story state exactly as it was before the hazard. Wall-clock play time is
 * not rewound, so a save's "time played" never runs backwards; nor is the player's own theory.
 */
export function rewindToSnapshot(
  snapshot: SecondChanceSnapshot,
  current: ProgressState,
): ProgressState {
  return {
    ...snapshot.progress,
    ...(current.theory ? { theory: current.theory } : {}),
    playSeconds: Math.max(snapshot.progress.playSeconds, current.playSeconds),
  };
}
