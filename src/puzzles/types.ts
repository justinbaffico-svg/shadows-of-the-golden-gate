import type { ComponentType } from "react";
import type { SoundCueId } from "../contracts/audio.js";
import type { ClueId } from "../contracts/clues.js";
import type { GraphicsTierId } from "../contracts/graphics.js";
import type { ItemId } from "../contracts/items.js";
import type {
  InputModality,
  PuzzleDefinition,
  PuzzleId,
  SleuthMode,
  TriInputSpec,
} from "../contracts/puzzles.js";
import type { EraId } from "../contracts/zones.js";

/**
 * The contract every Step 3B mini-game component implements.
 *
 * A puzzle is a self-contained close-up. It owns its own mechanism state and reports exactly
 * three outcomes to `<PuzzleHost>`; it never reads or writes the game store, inventory, flags
 * or the story DAG itself. The host turns `onSolved` into story progress and `onFailed` into
 * the Second Chance rewind.
 */
export interface PuzzleComponentProps {
  readonly puzzleId: PuzzleId;
  /** Canonical definition: title, hook, Amateur/Master rules and the tri-input spec. */
  readonly definition: PuzzleDefinition;
  readonly sleuthMode: SleuthMode;
  /** Live input modality; swap prompts and affordances when it changes mid-puzzle. */
  readonly inputModality: InputModality;
  readonly era: EraId;
  readonly graphicsTier: GraphicsTierId;
  /** Read-only view of what the sleuth carries and knows, for item- / clue-aware mechanisms. */
  readonly inventory: readonly ItemId[];
  readonly clues: readonly ClueId[];
  /** True when re-playing an already solved repeatable chore (no story effects on solve). */
  readonly isReplay: boolean;
  /** Increments each time the player presses Reset (□ / R); restore the starting mechanism. */
  readonly resetSignal: number;
  /** Increments each time the player presses Hint (△ / H); puzzles may add their own nudge. */
  readonly hintSignal: number;
  /** Resolves `{{...}}` character tokens against the live `config/characters.json`. */
  readonly resolveText: (text: string) => string;
  /** The mechanism is solved. Call once. */
  readonly onSolved: () => void;
  /** Hazard puzzles only: the fatal mistake happened. Triggers Second Chance. */
  readonly onFailed: () => void;
  /** The player stepped back without solving (○ / Esc). */
  readonly onExit: () => void;
  readonly playCue: (cueId: SoundCueId) => void;
  /** DualSense haptics; defaults to the puzzle's own `TriInputSpec.hapticFeedbackPattern`. */
  readonly rumble: (pattern?: TriInputSpec["hapticFeedbackPattern"]) => void;
}

export type PuzzleComponent = ComponentType<PuzzleComponentProps>;
