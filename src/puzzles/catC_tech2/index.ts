import type { PuzzleId } from "../../contracts/puzzles.js";
import type { PuzzleLoader } from "../PuzzleRegistry.js";
/** No side-effect registration: the integration owner installs these six loaders. */
export const TECH_PUZZLE_LOADERS = {
  puzzle_19_ais_transponder_spoof_trace: () =>
    import("./puzzle_19_ais_transponder_spoof_trace/index.js"),
  puzzle_20_wayfarer_lidar_forensics: () =>
    import("./puzzle_20_wayfarer_lidar_forensics/index.js"),
  puzzle_21_clipper_ship_safe: () =>
    import("./puzzle_21_clipper_ship_safe/index.js"),
  puzzle_22_deepfake_foghorn_spectrogram: () =>
    import("./puzzle_22_deepfake_foghorn_spectrogram/index.js"),
  puzzle_23_pythia_tensor_firewall: () =>
    import("./puzzle_23_pythia_tensor_firewall/index.js"),
  puzzle_24_midnight_bay_radar_navigation: () =>
    import("./puzzle_24_midnight_bay_radar_navigation/index.js"),
} satisfies Partial<Record<PuzzleId, PuzzleLoader>>;
