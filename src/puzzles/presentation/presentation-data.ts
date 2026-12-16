import type { PuzzleId } from "../../contracts/puzzles.js";

/**
 * Tier A puzzle presentation data (docs/12 section 2.3): where each puzzle's in-world device is,
 * which frame skin its panel wears, and the panel size preset.
 *
 * Slice A1 shipped defaults (one bare anchor per hotspot); slice A2 tuned every anchor against
 * the compiled collision world and the captured stills (docs/qa/phase5-tier-a/NOTES.md).
 * Slice A3 styles the frames.
 */

export type DeviceFrameId =
  | "brass_panel" // fuse box, sheave tensioner, bell, sconces, safe, cam gears
  | "marble_switchboard" // dynamo balancer, powerhouse manifold
  | "iron_plate" // cannon, powder magazine, sluice wheel
  | "paper_table" // wig-wag cipher, camera obscura, assay balance, bay chart
  | "crt_glass" // radar, spectrogram, LiDAR, tensor firewall
  | "plain"; // chores with no single device (chowder rush, stained glass)

export type PanelPreset = "wide" | "square" | "tall";

export interface PuzzleDeviceAnchor {
  /** Hotspot that owns this device. Must exist in ZONE_SCENES with target puzzle === this id. */
  readonly hotspotId: string;
  /** Metres added to the hotspot's markerPosition ?? position to reach the centre of the device face. Default [0,0,0]. */
  readonly focusOffset?: readonly [number, number, number];
  /** Unit vector pointing out of the device face toward where the player stands. Omit to use the player's current sight line. */
  readonly faceNormal?: readonly [number, number, number];
  /** Visible size of the device face in metres. Default [0.7, 0.7]. */
  readonly faceSize?: readonly [width: number, height: number];
  /** Collision solids that are the device itself (allowed to terminate the sight line). Default []. */
  readonly targetColliderIds?: readonly string[];
}

export interface PuzzlePresentationSpec {
  /** One anchor per hotspot that can open the puzzle. The first is also used when a dialogue opens it in that zone. */
  readonly anchors: readonly PuzzleDeviceAnchor[];
  readonly frame: DeviceFrameId;
  /** Panel size preset. "wide" is today's 72rem x 48rem and is the default for all 24. */
  readonly panel: PanelPreset;
  /** Words engraved on the frame's maker plate; `{{...}}` tokens allowed, never a hardcoded name. */
  readonly plateText?: string;
}

export const DEFAULT_FACE_SIZE: readonly [number, number] = [0.7, 0.7];

export const PUZZLE_PRESENTATION = {
  puzzle_01_victorian_fuse_box: {
    anchors: [
      { hotspotId: "hotspot_1d_puzzle_01_victorian_fuse_box", focusOffset: [-0.06, 0, 0], faceNormal: [-1, 0, 0], faceSize: [0.8, 1] },
    ],
    frame: "brass_panel",
    panel: "wide",
    plateText: "{{hostClient.lastName}} House Electric, Main Fuses",
  },
  puzzle_02_substation_sheave_tensioner: {
    anchors: [
      // Tensioner control station (handwheel and tension gauge) in front of the relay cage (focus just outside its collider).
      { hotspotId: "hotspot_3e_puzzle_substation_sheave_tensioner", focusOffset: [1, -0.25, -0.95], faceNormal: [0, 0, -1], faceSize: [0.55, 0.9] },
    ],
    frame: "brass_panel",
    panel: "wide",
  },
  puzzle_03_cable_car_bell_rhythm: {
    anchors: [
      { hotspotId: "hotspot_3a_puzzle_cable_bell_rhythm", focusOffset: [0, 0.08, 0], faceNormal: [0, 0, 1], faceSize: [0.7, 0.8], targetColliderIds: ["obstacle:52"] },
    ],
    frame: "brass_panel",
    panel: "wide",
  },
  puzzle_04_1907_edison_dynamo_balancer: {
    anchors: [
      // The central paralleling switch on the marble board (the device is in the cellar only; the turret
      // hoist receiver no longer opens it). Same focus as before Round 5, from the switch's new anchor.
      { hotspotId: "hotspot_5b3_edison_dynamo_puzzle", focusOffset: [-0.135, 0.02, -0.35], faceNormal: [-1, 0, 0], faceSize: [1.2, 1] },
    ],
    frame: "marble_switchboard",
    panel: "wide",
    plateText: "Dynamo Balancing Switchboard, 1907",
  },
  puzzle_05_keynote_rgb_searchlight: {
    anchors: [
      // The Scintillator control panel on the searchlight cabinet front (glb PZLSTAND_puzzle_05_*).
      { hotspotId: "hotspot_6a_puzzle_05_rgb_searchlight", focusOffset: [0, 0.15, 0.02], faceNormal: [0, 0, 1], faceSize: [1.4, 1.2] },
    ],
    frame: "brass_panel",
    panel: "wide",
  },
  puzzle_06_alcatraz_powerhouse_manifold: {
    anchors: [
      // The centre panel's face: the marker already stands 5 cm proud of the switchboard (level z -5.10).
      { hotspotId: "hotspot_7a_puzzle_06_powerhouse_manifold", faceNormal: [0, 0, 1], faceSize: [1.2, 1] },
    ],
    frame: "marble_switchboard",
    panel: "wide",
    plateText: "Powerhouse Manifold Board",
  },
  puzzle_07_presidio_wigwag_cipher: {
    anchors: [
      { hotspotId: "hotspot_2a_puzzle_07_presidio_wigwag_cipher", focusOffset: [0.1, -0.01, 0], faceNormal: [-0.571, 0.821, 0], faceSize: [1, 1] },
    ],
    frame: "paper_table",
    panel: "wide",
  },
  puzzle_08_foghorn_acoustic_rangefinder: {
    anchors: [
      { hotspotId: "hotspot_4c_puzzle_foghorn_rangefinder", focusOffset: [0, 0.75, -0.2], faceNormal: [0, 0, 1], faceSize: [0.9, 0.9] },
    ],
    frame: "brass_panel",
    panel: "wide",
  },
  puzzle_09_columbiad_cannon_sight: {
    anchors: [
      // The hotspot sits on the untrained gun's breech; the frame stays on the gun as a whole.
      { hotspotId: "hotspot_4c_puzzle_columbiad_cannon_sight", focusOffset: [-1.04, 0.35, -0.03], faceNormal: [0, 0, 1], faceSize: [1.4, 1.1] },
      // Retired hotspot kept for the generated marker; never offered.
      { hotspotId: "hotspot_4d_puzzle_counterscarp_trunnion_latch", focusOffset: [0.45, -0.05, 0.28], faceNormal: [0, 0, -1], faceSize: [1, 1.2] },
    ],
    frame: "iron_plate",
    panel: "wide",
    plateText: "Columbiad Pattern, Fort Point",
  },
  puzzle_10_powder_magazine_escape: {
    anchors: [
      // The chamber face of the cross wall: the barred arch and the vent embrasure above it.
      { hotspotId: "hotspot_4b_puzzle_magazine_escape", focusOffset: [0, -0.6, 0.04], faceNormal: [0, 0, -1], faceSize: [1.6, 1.6] },
    ],
    frame: "iron_plate",
    panel: "wide",
  },
  puzzle_11_1907_camera_obscura_alignment: {
    anchors: [
      // From the brass vernier post on the rim to the table centre (the anchor moved onto the post's face).
      { hotspotId: "hotspot_5b2_camera_obscura_puzzle", focusOffset: [-1.35, -0.16, 0.24], faceNormal: [0.478, 0.796, 0.372], faceSize: [1.3, 1.3] },
    ],
    frame: "paper_table",
    panel: "wide",
  },
  puzzle_12_whispering_rotunda_resonance: {
    anchors: [
      // The master chime socket on the inward face of the true-north plinth (glb PZLSTAND_puzzle_12_*);
      // level-space normal (the rotunda's local -x).
      { hotspotId: "hotspot_6b_puzzle_12_rotunda_resonance", focusOffset: [0, 0.1, 0.02], faceNormal: [0, 0, 1], faceSize: [0.8, 0.6] },
    ],
    frame: "marble_switchboard",
    panel: "wide",
  },
  puzzle_13_assay_balance_triad_vault: {
    anchors: [
      { hotspotId: "hotspot_7c_puzzle_13_assay_triad_vault", focusOffset: [0, 0.2, 0], faceNormal: [0, 0, 1], faceSize: [1, 0.9] },
    ],
    frame: "paper_table",
    panel: "wide",
  },
  puzzle_14_pier43_chowder_matcha_rush: {
    anchors: [
      { hotspotId: "hotspot_3b_puzzle_chowder_matcha_rush", focusOffset: [0, 0.2, 0.82], faceNormal: [0, 0, 1], faceSize: [0.9, 1] },
    ],
    frame: "plain",
    panel: "wide",
  },
  puzzle_15_stained_glass_transom: {
    anchors: [
      { hotspotId: "hotspot_1d_puzzle_15_stained_glass_transom", focusOffset: [0, 0.07, 0], faceNormal: [0.966, 0.259, 0], faceSize: [0.9, 0.7] },
    ],
    frame: "plain",
    panel: "wide",
  },
  puzzle_16_gas_sconce_dumbwaiter_passage: {
    anchors: [
      // The opened chimney breast: mantel and the passage opening above it (ParlorStoryProps).
      { hotspotId: "hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage", focusOffset: [-0.58, 0.65, -1.15], faceNormal: [1, 0, 0], faceSize: [1.6, 1.9] },
      { hotspotId: "hotspot_1d_puzzle_16_dumbwaiter_car", focusOffset: [0.35, 0.05, 0.6], faceNormal: [0, 0, 1], faceSize: [1.1, 1.2] },
    ],
    frame: "brass_panel",
    panel: "wide",
  },
  puzzle_17_sutro_tide_sluice_wheel: {
    anchors: [
      { hotspotId: "hotspot_5a2_sutro_sluice_puzzle", focusOffset: [0, 0.35, 0], faceNormal: [1, 0, 0], faceSize: [1, 1] },
    ],
    frame: "iron_plate",
    panel: "wide",
    plateText: "Sutro Baths Sluice Gear",
  },
  puzzle_18_hacked_golden_gate_oracle: {
    anchors: [
      { hotspotId: "hotspot_3c_puzzle_hacked_golden_gate_oracle", focusOffset: [0.162, 0, 0], faceNormal: [1, 0, 0], faceSize: [0.9, 1] },
    ],
    frame: "brass_panel",
    panel: "wide",
  },
  puzzle_19_ais_transponder_spoof_trace: {
    anchors: [
      { hotspotId: "hotspot_3d_puzzle_ais_spoof_trace", focusOffset: [0.1, 0, 0.35], faceNormal: [-0.529, 0.849, 0], faceSize: [1.2, 1.4] },
    ],
    frame: "paper_table",
    panel: "wide",
  },
  puzzle_20_wayfarer_lidar_forensics: {
    anchors: [
      { hotspotId: "hotspot_1c_puzzle_20_wayfarer_lidar_forensics", focusOffset: [-0.11, -0.04, -0.1], faceNormal: [-1, 0, 0], faceSize: [0.35, 0.3] },
    ],
    frame: "crt_glass",
    panel: "wide",
    plateText: "{{seriesEasterEggs.autonomousTaxiBrand}} Forensic Dock",
  },
  puzzle_21_clipper_ship_safe: {
    anchors: [
      { hotspotId: "hotspot_3d_puzzle_clipper_ship_safe", focusOffset: [0, 0, -0.2], faceNormal: [-1, 0, 0], faceSize: [0.9, 0.9] },
    ],
    frame: "brass_panel",
    panel: "wide",
    plateText: "{{seriesEasterEggs.shippingCompany}} Strongbox",
  },
  puzzle_22_deepfake_foghorn_spectrogram: {
    anchors: [
      { hotspotId: "hotspot_1c_puzzle_22_deepfake_foghorn_spectrogram", focusOffset: [-0.11, -0.04, -0.9], faceNormal: [-1, 0, 0], faceSize: [0.35, 0.3] },
      { hotspotId: "hotspot_2b_puzzle_22_foghorn_reference_post", focusOffset: [0, 0.21, 0], faceNormal: [0, 0, 1], faceSize: [0.6, 0.7] },
    ],
    frame: "crt_glass",
    panel: "wide",
    plateText: "{{seriesEasterEggs.autonomousTaxiBrand}} Forensic Dock",
  },
  puzzle_23_pythia_tensor_firewall: {
    anchors: [
      // The VIP rack screen recess (glb PZLSTAND_puzzle_23_* keypad and rails).
      { hotspotId: "hotspot_6a_puzzle_23_tensor_firewall", focusOffset: [0, 0, 0.02], faceNormal: [0, 0, 1], faceSize: [1.6, 1.3] },
    ],
    frame: "crt_glass",
    panel: "wide",
    plateText: "{{suspects.suspect_palace.companyName}} Tensor Firewall",
  },
  puzzle_24_midnight_bay_radar_navigation: {
    anchors: [
      // The charter launch's radar set on its wheelhouse roof, screen tilted 55 degrees up toward the
      // apron rail east of the gangway gap (docs/qa/phase5-devices/NOTES.md). The face is the whole
      // console, so the frame distance keeps the eye on the apron side of the rail.
      { hotspotId: "hotspot_3b_puzzle_midnight_radar_launch", focusOffset: [2.06, -0.81, -1.05], faceNormal: [0, 0.819, 0.574], faceSize: [1, 1.15] },
      // The slip launch's radar pedestal: hood and green screen facing the bow (+x).
    ],
    frame: "crt_glass",
    panel: "wide",
  },
} as const satisfies Record<PuzzleId, PuzzlePresentationSpec>;

export function presentationSpec(puzzleId: PuzzleId): PuzzlePresentationSpec {
  return PUZZLE_PRESENTATION[puzzleId];
}
