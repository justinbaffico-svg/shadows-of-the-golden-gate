import type { PuzzleLoader } from "../PuzzleRegistry.js";
import type { PuzzleId } from "../../contracts/puzzles.js";
export const historyPuzzleLoaders = {
  puzzle_07_presidio_wigwag_cipher: () =>
    import("./puzzle_07_presidio_wigwag_cipher/index.js"),
  puzzle_08_foghorn_acoustic_rangefinder: () =>
    import("./puzzle_08_foghorn_acoustic_rangefinder/index.js"),
  puzzle_09_columbiad_cannon_sight: () =>
    import("./puzzle_09_columbiad_cannon_sight/index.js"),
  puzzle_10_powder_magazine_escape: () =>
    import("./puzzle_10_powder_magazine_escape/index.js"),
  puzzle_11_1907_camera_obscura_alignment: () =>
    import("./puzzle_11_1907_camera_obscura_alignment/index.js"),
  puzzle_12_whispering_rotunda_resonance: () =>
    import("./puzzle_12_whispering_rotunda_resonance/index.js"),
  puzzle_13_assay_balance_triad_vault: () =>
    import("./puzzle_13_assay_balance_triad_vault/index.js"),
} satisfies Partial<Record<PuzzleId, PuzzleLoader>>;
export * from "./model.js";
