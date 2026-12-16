import type { HitBox } from "../../../world/projection.js";
import type { WorldViewManifest } from "../../../world/types.js";

/**
 * Tier B manifest for puzzle 21, the clipper ship's strongbox (docs/12 section 3.3). Pure data:
 * the host, the strip, the input layer and `scripts/verify-puzzle-models.ts` read it.
 *
 * The model is built by `tools/blender/puzzles/puzzle_21.py`.
 */

/** Dial positions per turn (model.ts `rotateSafe` wraps at 24): one detent every 15 degrees. */
export const DIAL_DETENTS = 24;
export const DETENT_DEGREES = 360 / DIAL_DETENTS;

export const PUZZLE21_MODEL_FILE = "public/assets/puzzles/puzzle_21.glb";

/**
 * Pick boxes in model space (metres; origin at the back plate, +Z out of the door, +Y up), as
 * the Blender script writes them (`HITS` there times its `SCALE` of 0.8; the test compares the
 * two).
 */
export const PUZZLE21_HITS: readonly HitBox[] = [
  { id: "dial", min: [-0.164, -0.068, 0.264], max: [0.036, 0.132, 0.332] },
  { id: "lever", min: [0.052, -0.108, 0.264], max: [0.244, 0.084, 0.324] },
];

export const manifest: WorldViewManifest = {
  puzzleId: "puzzle_21_clipper_ship_safe",
  modelUrl: "/assets/puzzles/puzzle_21.glb",
  // docs/12 3.3 says 6 draws, but its own part list (door, dial, lever, three pins) plus the
  // static body is seven meshes: one draw each, with per-corner colour instead of extra materials.
  budget: { triangles: 6000, drawCalls: 7 },
  controls: [
    { id: "dial", label: "Combination dial", drag: { kind: "rotary", detentDegrees: DETENT_DEGREES } },
    { id: "lever", label: "Seating lever", drag: { kind: "linear", axis: "y", detentPx: 36 } },
  ],
  displayParts: ["pin_1", "pin_2", "pin_3", "door"],
  // Not bound to a control (both meet 44 px at the whole-device framing, check B4): the strip's
  // "Closer view" button. Aimed at the middle of the dial and lever; the host centres the target
  // in the space above the strip.
  subFrames: [{ id: "dial_and_lever", label: "Dial and lever", eye: [0.24, 0.01, 1.06], target: [0.24, 0.01, 0.11] }],
  // The level's stand-in (`PZLSTAND_puzzle_21_clipper_ship_safe`) is hidden while the safe is
  // mounted, so the safe takes its place: centred where the stand-in was (0.2 m to the right of
  // the anchor focus, clear of the swung painting) with the back plate 1 cm off the chandlery
  // wall, 0.23 m behind the focus.
  mountOffset: [0.2, 0, -0.22],
};
