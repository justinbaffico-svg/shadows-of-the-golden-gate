import type { InputModality, TriInputSpec } from "../../contracts/puzzles.js";

export type { InputModality };

/**
 * Which interaction surface currently owns input. Only the active context
 * consumes an action (spec §5 "Common input units").
 */
export type InputContext = "free" | "classic" | "closeup" | "menu";

export const GAME_ACTIONS = [
  "interact",
  "cancel",
  "notebook",
  "phone",
  "inventory",
  "map",
  "menu",
  "toggle_nav",
  "step_forward",
  "step_back",
  "step_left",
  "step_right",
  "turn_left",
  "turn_right",
  "dpad_up",
  "dpad_down",
  "dpad_left",
  "dpad_right",
  "cycle_item_prev",
  "cycle_item_next",
  "hint",
  "reset",
  "toggle_cursor_snap",
  "shimmer",
  "toggle_hud",
] as const;

export type GameAction = (typeof GAME_ACTIONS)[number];

export interface InputFrame {
  readonly modality: InputModality;
  /** Radially normalised walk intent. Non-zero only in the `free` context. */
  readonly walk: { readonly forward: number; readonly strafe: number };
  readonly brisk: boolean;
  /**
   * Look change in radians for THIS frame. Pointer displacement is consumed
   * exactly once and never scaled by dt; stick input is a rate multiplied by dt.
   */
  readonly look: { readonly yaw: number; readonly pitch: number };
  /** Dead-zoned left stick for the magnetic cursor (`closeup` / `menu` contexts). */
  readonly cursorStick: { readonly x: number; readonly y: number };
  /** Rising edges observed since the previous poll. */
  readonly pressed: ReadonlySet<GameAction>;
  readonly held: ReadonlySet<GameAction>;
  /** Last primary pointer position in client CSS pixels, plus this frame's tap/click edge. */
  readonly pointer: { readonly x: number; readonly y: number; readonly tapped: boolean } | null;
  /** Floating left virtual stick for the HUD to draw (client CSS px origin, unit vector). */
  readonly touchStick: {
    readonly active: boolean;
    readonly originX: number;
    readonly originY: number;
    readonly x: number;
    readonly y: number;
  } | null;
  /**
   * The viewport holds the pointer lock (Free-Roam mouse-look): `pointer` is stale and
   * interaction aims at the viewport centre. Absent means not locked.
   */
  readonly pointerLocked?: boolean;
  /** Click-once mouse-look is on (pointer lock, or the hover-look fallback when the lock is refused). */
  readonly mouseLook?: boolean;
}

export type HapticPatternId =
  | TriInputSpec["hapticFeedbackPattern"]
  | "brass_lock_click"
  | "second_chance_thud";

export interface HapticPulse {
  readonly durationMs: number;
  /** High-frequency (right) motor magnitude in [0, 1]. */
  readonly weak: number;
  /** Low-frequency (left) motor magnitude in [0, 1]. */
  readonly strong: number;
  /** Silence after this pulse before the next one starts. */
  readonly gapMs?: number;
}

export interface Vector2Like {
  readonly x: number;
  readonly y: number;
}

export interface CanvasRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
