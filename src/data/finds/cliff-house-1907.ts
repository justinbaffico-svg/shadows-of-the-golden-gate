import type { StoryGate } from "../../scenes/types.js";

/**
 * Cliff House 1907 story timing for the glb's story-state nodes (owner rule, 2026-11-28: no clue
 * or object is visible or clickable before the story reveals it).
 *
 * `tools/blender/levels/cliff_house_1907_clues.py` exports each of these as its own one-material
 * highlight node (bounds and seats in `~/personal/nancy-drew-lanes-logs/stills/cliff-house-1907-geometry/HANDOFF.md`).
 * `LevelGeometry` hides a node while its gate is closed. The painted cards and finds
 * (`Cliff1907Finds.tsx`), the Oracle booth (`kit_1907_gingerbread.tsx`) and the hotspots on these
 * objects (the zone files) use the same gates; `tests/find-standard-cliff-house-1907.test.ts`
 * checks that they agree. The audit behind every gate is in `docs/specs/cliff-house-1907-finds-manifest.md`.
 *
 * The three things Ada carries out of 1907 are real pickups (owner decision A, Round 5): the
 * commutator brushes on the parlor trestle, the meniscus lens in the arrived hoist carrier and the
 * Sea-Cliff Ring in the unlatched azimuth niche. Each has its own `item_pickup` beat, so each object
 * is in the room in the step before it is taken and leaves the world once it is.
 */

/** The stereoscope has carried the sleuth into the storm night of September 6, 1907. */
export const ENTER_1907_NODE = "act3_enter_1907_throwback";
/** The spare commutator brushes and the brass switchgear key are off the trestle. */
export const COLLECT_BRUSHES_NODE = "act3_1907_collect_brushes";
/** Both dynamos hold 115 V in parallel: the hoist blower runs and the lens carrier comes down. */
export const PUZZLE_04_NODE = "act3_1907_puzzle_04_edison_dynamo";
export const PUZZLE_04_FLAG = "solved_puzzle_04_1907_edison_dynamo";
/** The meniscus lens is out of the carrier. */
export const TAKE_LENS_NODE = "act3_1907_take_lens";
/** The camera obscura is locked on the cutter: the picture sharpens, the niche doors swing open. */
export const PUZZLE_11_NODE = "act3_1907_puzzle_11_camera_obscura";
export const PUZZLE_11_FLAG = "solved_puzzle_11_1907_camera_obscura";
/** The Sea-Cliff Ring is out of the niche: the Oracle hand-off can be played. */
export const TAKE_RING_NODE = "act3_1907_take_ring";
/** The ring is hidden in the Oracle and the sleuth is back in 2026. */
export const EXIT_1907_NODE = "act3_exit_1907_to_present";

export type Cliff1907FindZone = "5b1" | "5b2" | "5b3";

export interface Cliff1907StoryNodeSpec extends StoryGate {
  readonly zone: Cliff1907FindZone;
  /** What the object is, and the line that names it. */
  readonly description: string;
  /** Hotspots that sit on this object: none may be live while the object is hidden. */
  readonly hotspotIds: readonly string[];
}

const BEFORE_P04: StoryGate = { retireWhen: [{ requiredFlags: [PUZZLE_04_FLAG] }] };
const BEFORE_P11: StoryGate = { retireWhen: [{ requiredFlags: [PUZZLE_11_FLAG] }] };

export const CLIFF_1907_STORY_NODES = {
  // ---------------------------------------------------------------- 5b1 ocean parlor
  Cliff1907BrushBox: {
    hotspotIds: ["hotspot_5b1_commutator_brush_set_item"],
    zone: "5b1",
    description: "Walnut box on the drafting trestle: four copper-capped carbon brushes in green velvet and the brass T-key (act3_1907_parlor_004, act3_1907_parlor_008).",
    untilAcquired: "item_1907_commutator_brush_set",
  },
  Cliff1907OracleAlcoveTag: {
    hotspotIds: [],
    zone: "5b1",
    description: "Cord and card backing for the Oracle's drayage tag on the alcove post (act3_1907_parlor_005: tagged for the first dray wagon).",
    // There from the first moment of the flashback (the level is only ever seen in 1907).
    requiredNodeIds: [ENTER_1907_NODE],
  },
  // ---------------------------------------------------------------- 5b2 turret camera obscura
  Cliff1907ObscuraBlurred: {
    hotspotIds: ["hotspot_1907_concave_projection_table"],
    zone: "5b2",
    description: "The dim, blurred picture on the plaster table before the lens is focused (bark_act3_1907_cliff_013: blurred ribbons of silver).",
    ...BEFORE_P11,
  },
  Cliff1907ObscuraSharp: {
    hotspotIds: ["hotspot_5b2_cutter_semaphore_clue", "hotspot_1907_projected_cutter_horizon"],
    zone: "5b2",
    description: "The focused Seal Rocks picture with the cutter and its bow lantern, a hole for the flash spot (bark_act3_1907_cliff_015).",
    requiredNodeIds: [PUZZLE_11_NODE],
  },
  Cliff1907NicheDoorClosed: {
    hotspotIds: ["hotspot_1907_periscope_ring_niche"],
    zone: "5b2",
    description: "The two brass leaves of the azimuth niche, latched (bark_act3_1907_cliff_016: unlatches when the mirror locks).",
    ...BEFORE_P11,
  },
  Cliff1907NicheDoorOpen: {
    hotspotIds: ["hotspot_5b2_sea_cliff_ring_item"],
    zone: "5b2",
    description: "The niche leaves swung open on the Sea-Cliff Ring's seat (act3_1907_obscura_006: the concealed azimuth collar).",
    requiredNodeIds: [PUZZLE_11_NODE],
  },
  // ---------------------------------------------------------------- 5b3 dynamo cellar
  Cliff1907LensCarrierStalled: {
    hotspotIds: ["hotspot_1907_pneumatic_lens_hoist"],
    zone: "5b3",
    description: "The lens carrier stalled halfway up the hoist tube, seen through the sight slot (bark_act3_1907_cliff_009).",
    ...BEFORE_P04,
  },
  Cliff1907LensCarrierArrived: {
    hotspotIds: ["hotspot_5b3_meniscus_lens_item"],
    zone: "5b3",
    description: "The carrier drawn down to the cradle, opened on the brass-rimmed meniscus lens (act3_1907_dynamo_003).",
    requiredNodeIds: [PUZZLE_04_NODE],
    untilAcquired: "item_1907_meniscus_lens",
  },
  Cliff1907LensCarrierEmpty: {
    hotspotIds: [],
    zone: "5b3",
    description: "The open carrier left empty on the cradle once the lens is taken.",
    requiredNodeIds: [TAKE_LENS_NODE],
  },
  Cliff1907SwitchOpen: {
    hotspotIds: [],
    zone: "5b3",
    description: "The central paralleling knife switch, blades open (act3_1907_dynamo_005: throw the central knife switch clean).",
    ...BEFORE_P04,
  },
  Cliff1907SwitchClosed: {
    hotspotIds: [],
    zone: "5b3",
    description: "The paralleling knife switch thrown home: both dynamos on the 115 V bus.",
    requiredNodeIds: [PUZZLE_04_NODE],
  },
} as const satisfies Readonly<Record<string, Cliff1907StoryNodeSpec>>;

export type Cliff1907StoryNodeName = keyof typeof CLIFF_1907_STORY_NODES;
