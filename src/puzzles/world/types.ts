import type { ComponentType } from "react";
import type { SoundCueId } from "../../contracts/audio.js";
import type { PuzzleId, SleuthMode } from "../../contracts/puzzles.js";
import type { PuzzleComponentProps } from "../types.js";

/**
 * Tier B contract (docs/12 section 3.1): a puzzle's second view, a 3D mechanism mounted in the
 * main scene at its device, driven by the puzzle's existing rules. Read `README.md` in this
 * folder first. Nothing here changes a `logic.ts` or `model.ts`.
 *
 * A tier B puzzle supplies two things:
 *
 *  1. A `WorldViewManifest` (pure data, no React, no three.js): the model file, its budget, the
 *     controls in focus order and how each one is dragged. The host, the strip, the input layer
 *     and `scripts/verify-puzzle-models.ts` all read it.
 *  2. A `WorldPuzzleView` component, rendered inside the R3F canvas. It owns the puzzle state
 *     exactly as the DOM view does (the kit's `usePuzzleMachine(logic, props)` for a
 *     `PuzzleLogic` puzzle, `useModelMachine(props, ...)` from `./hooks` for a `model.ts`
 *     puzzle), poses the model's `PART_` nodes from that state, and turns `WorldInput`s into
 *     the puzzle's own actions or model calls.
 */

export type Vec3 = readonly [number, number, number];
/** Quaternion as [x, y, z, w]. */
export type Quat = readonly [number, number, number, number];

// ---------------------------------------------------------------------------------------
// Manifest (pure data)
// ---------------------------------------------------------------------------------------

/**
 * How a control reacts to a pointer or touch drag. Keyboard and DualSense never drag: they
 * send `step` and `activate` directly.
 *
 *  - `press`:  no drag. Tap, click, Cross or Enter sends `activate`.
 *  - `rotary`: drag around the control's on-screen centre; one `step` per `detentDegrees`
 *              (clockwise as the player sees it is `+1`). The wheel steps it too.
 *  - `linear`: drag along `axis` in CSS pixels; one `step` per `detentPx` (screen down or
 *              right is `+1`). The wheel steps it too.
 *
 * A drag shorter than the tap slop (8 CSS px) on any kind is an `activate` instead.
 */
export type WorldControlDrag =
  | { readonly kind: "press" }
  | { readonly kind: "rotary"; readonly detentDegrees: number }
  | { readonly kind: "linear"; readonly axis: "x" | "y"; readonly detentPx: number };

export interface WorldControlSpec {
  /**
   * Control id. The model must contain `PART_<id>` (the moving node, pivot at its origin) and
   * `HIT_<id>` (an invisible box mesh the pointer ray is tested against). Lower snake case.
   */
  readonly id: string;
  /** Spoken and shown name in the strip's control list. `{{...}}` tokens allowed. */
  readonly label: string;
  readonly drag: WorldControlDrag;
  /** Sub-frame (camera pose) in which this control meets the 44 px touch rule. Omit for the main frame. */
  readonly subFrame?: string;
}

/**
 * A closer camera pose for controls too small at the main framing on a 390 x 844 screen
 * (check B4). Positions are in mount space (metres; +Z out of the device face toward the
 * player, +Y up). The strip shows Prev and Next view buttons when a manifest has sub-frames.
 */
export interface WorldSubFrame {
  readonly id: string;
  readonly label: string;
  readonly eye: Vec3;
  readonly target: Vec3;
}

export interface WorldViewManifest {
  readonly puzzleId: PuzzleId;
  /**
   * URL the model is fetched from when the puzzle opens, normally
   * `/assets/puzzles/<puzzleId>.glb` (file in `public/assets/puzzles/`).
   * glTF axes: the device face points +Z (Blender -Y, the Front view), +Y up, origin at the
   * centre of the back plate.
   */
  readonly modelUrl: string;
  /** Ceilings from docs/12 section 3.3 for the hero model (visible meshes; `HIT_` excluded). */
  readonly budget: { readonly triangles: number; readonly drawCalls: number };
  /** Every interactive control, in focus order (D-pad, arrows and Tab walk this list). */
  readonly controls: readonly WorldControlSpec[];
  /**
   * `PART_` nodes that move but are not controls (gauge needles, the instanced fuse, pins).
   * Check B2 accepts a `PART_` node only if it is a control or listed here.
   */
  readonly displayParts?: readonly string[];
  readonly subFrames?: readonly WorldSubFrame[];
  /**
   * Metres, in mount space, from the mount point to the model origin. The host hides any scene
   * object named `PZLSTAND_<puzzleId>` (the level's low-detail stand-in) while the model is
   * mounted, so set this to seat the back plate against the wall the stand-in stood on. The
   * camera frames the model's visible bounds wherever it sits. Default [0, 0, 0].
   */
  readonly mountOffset?: Vec3;
}

// ---------------------------------------------------------------------------------------
// Runtime
// ---------------------------------------------------------------------------------------

/** Where the device's back plate is in the main scene (level space = scene world space). */
export interface PuzzleMount {
  readonly position: Vec3;
  /** Rotates model +Z (face) onto the direction out of the device toward the player. */
  readonly quaternion: Quat;
  /** `marker`: a level `PZL_` empty (later). `anchor`: tier A anchor with a face normal. `camera`: no normal, faced to the camera. */
  readonly source: "marker" | "anchor" | "camera";
  readonly hotspotId?: string;
}

export type WorldInputSource = "pointer" | "touch" | "keyboard" | "gamepad" | "wheel";

/**
 * Everything the player can do to a control, already normalised across mouse, touch,
 * keyboard and DualSense. A view maps these to its puzzle's own actions; it never reads raw
 * DOM or gamepad events.
 *
 *  - `activate`: click, tap, Cross, Enter or Space on a control. `at` is where the `HIT_` box
 *    was hit, in the box's local space normalised to -1..1 on x and y (+y up), so a view can
 *    tell the upper half of a blade from the lower. Absent for keyboard and gamepad.
 *  - `step`: one detent. From a drag (per `WorldControlDrag`), the wheel, L1 / R1, or `[` / `]`.
 */
export type WorldInput =
  | {
      readonly kind: "activate";
      readonly controlId: string;
      readonly source: WorldInputSource;
      readonly at?: { readonly u: number; readonly v: number };
    }
  | {
      readonly kind: "step";
      readonly controlId: string;
      readonly delta: -1 | 1;
      readonly source: WorldInputSource;
    };

export interface WorldPuzzleViewProps extends PuzzleComponentProps {
  readonly manifest: WorldViewManifest;
  readonly mount: PuzzleMount;
  /**
   * True only in the presentation `open` phase with the puzzle still active. The host already
   * drops input outside it; use this for idle animation and to avoid feedback while closing.
   */
  readonly interactive: boolean;
}

/** Default export of `src/puzzles/<category>/<puzzle>/world/index.tsx`. Renders three.js objects, never DOM. */
export type WorldPuzzleView = ComponentType<WorldPuzzleViewProps>;

/** One registry row (`src/puzzles/world/registry.ts`). */
export interface WorldViewEntry {
  readonly reference?: {
    readonly label: string;
    readonly Content: ComponentType<{ mode: SleuthMode }>;
  };
  readonly manifest: WorldViewManifest;
  readonly load: () => Promise<{ readonly default: WorldPuzzleView }>;
}

/** The loaded model as the host hands it to a view (`useWorldModel()`). */
export interface WorldModelNodes<TObject = unknown, TMesh = unknown> {
  /** The model root, already placed at the mount. */
  readonly root: TObject;
  /** `PART_<id>` nodes by `<id>`. Their rest transforms are kept by the host (`restPose`). */
  readonly parts: ReadonlyMap<string, TObject>;
  /** `HIT_<id>` meshes by `<id>`, hidden. */
  readonly hits: ReadonlyMap<string, TMesh>;
}

/**
 * A pose for one part relative to its rest transform: added translation in the part's parent
 * space (metres), then an added rotation about the part's own local axes (radians, XYZ order),
 * and an optional uniform scale. Parts in `./parts` return these from logic state.
 */
export interface PartPose {
  readonly offset?: Vec3;
  readonly rotation?: Vec3;
  readonly scale?: number;
  readonly visible?: boolean;
}

/** Per-detent feedback a view sends through `useWorldFeedback(props)`. */
export interface WorldFeedbackCue {
  readonly cue?: SoundCueId;
  /** Omit for the puzzle's own `hapticFeedbackPattern`; `null` for no rumble. */
  readonly rumble?: Parameters<PuzzleComponentProps["rumble"]>[0] | null;
}

/** Strip-facing state a view publishes with `useWorldStatus(...)`. */
export interface WorldStatus {
  /** One short line per control for screen readers and the strip list, by control id. */
  readonly controls: Readonly<Record<string, string>>;
  /** The puzzle's caption line (the kit machine's `caption.text`, or a model's `message`). */
  readonly caption?: string;
  /** True once the puzzle is solved: the host hides the focus ring. */
  readonly solved?: boolean;
}

/** Player setting `puzzleView`: "auto" | "world" | "panel". */
export type { PuzzleViewSetting } from "../../state/settings.js";
/** What one puzzle session actually shows. */
export type PuzzleViewMode = "world" | "panel";
