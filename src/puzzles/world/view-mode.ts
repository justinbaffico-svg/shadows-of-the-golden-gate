import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { PuzzleViewMode, PuzzleViewSetting } from "./types.js";

/**
 * Which view a puzzle session shows (owner decision D4: the DOM panel stays as the fallback and
 * is the default on Mobile). Decided once when the session opens, so a governor tier change
 * mid-puzzle never swaps the mechanism (and its state) under the player.
 *
 * `available` is false when the puzzle has no world view registered, or the 3D viewport is not
 * driving the presentation (tests, no WebGL, the title screen).
 */
export function resolvePuzzleView(
  setting: PuzzleViewSetting,
  tier: GraphicsTierId,
  available: boolean,
): PuzzleViewMode {
  if (!available || setting === "panel") return "panel";
  if (setting === "world") return "world";
  return tier === "mobile" ? "panel" : "world";
}
