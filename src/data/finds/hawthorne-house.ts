import type { StoryGate } from "../../scenes/types.js";

/**
 * Hawthorne House story timing for the glb's story-state nodes (owner rule, 2026-11-28: no clue
 * or object is visible or clickable before the story reveals it).
 *
 * The level script (`tools/blender/levels/level_1_hawthorne_house.py`) exports each of these as
 * its own node; `LevelGeometry` hides a node while its gate is closed. The painted cards and the
 * hotspots that sit on these objects use the same gates (`FindCards.tsx`, the zone files), and
 * `tests/find-standard.test.ts` checks that the three agree. The audit behind every gate is in
 * `docs/specs/hawthorne-finds-manifest.md`.
 */

/** The bell is rung: Julian goes down to the cellar and the snoop starts. */
export const SNOOP_BELL_NODE = "act1_snoop_trigger_julian_dumbwaiter_bell";
/** Puzzle 15 is finished: Julian lets Nancy into the spare parts (fuses, tags, sash weights). */
export const STAINED_GLASS_NODE = "act1_puzzle_15_stained_glass_chore";

export interface StoryNodeSpec extends StoryGate {
  /** Also hidden while this puzzle's live model is mounted in its place. */
  readonly hiddenWhileMounted?: string;
  readonly zone: "1a" | "1b" | "1c" | "1d" | "1e";
  /** What the object is, and the line that names it. */
  readonly description: string;
  /** Hotspots that sit on this object: none may be live while the object is hidden. */
  readonly hotspotIds: readonly string[];
}

export const HAWTHORNE_STORY_NODES = {
  // Turret library rolltop: closed tambour until the study key turns, then the open gallery.
  RolltopShutter: {
    hotspotIds: ["hotspot_1b_eleanor_rolltop_desk", "hotspot_1b_unlock_rolltop"],
    zone: "1b",
    description: "Closed tambour of the rolltop desk (bark_1b_rolltop_desk_locked).",
    retireWhen: [{ requiredFlags: ["unlocked_turret_rolltop"] }],
  },
  RolltopPigeonholes: {
    hotspotIds: ["hotspot_1b_clue_wayfarer_steiner_sighting"],
    zone: "1b",
    description: "Open pigeonhole gallery (act1_turret_008: \"The tambour slats roll right up!\").",
    condition: { requiredFlags: ["unlocked_turret_rolltop"] },
  },
  OpticalPrism: {
    hotspotIds: ["hotspot_1b_item_infrared_prism_mirror"],
    zone: "1b",
    description: "90-degree silvered crown-glass prism in the pigeonholes (act1_turret_008).",
    condition: { requiredFlags: ["unlocked_turret_rolltop"] },
    untilAcquired: "item_infrared_prism_mirror",
  },
  // Parlor: Julian's contractor padlock comes off when he grants cellar access.
  CellarDoorPadlock: {
    hotspotIds: ["hotspot_1a_cellar_stair_door"],
    zone: "1a",
    description: "Contractor padlock on the basement door (bark_1a_cellar_door_before_permission).",
    retireWhen: [{ requiredFlags: ["cellar_access_granted_by_julian"] }],
  },
  // Cellar: the spare parts come into the story after the fanlight chore (act1_cellar_003).
  SpareGlassFuses: {
    hotspotIds: ["hotspot_1d_item_glass_fuses_set"],
    zone: "1d",
    description: "Two brass-threaded glass fuses left in the porcelain tray (act1_cellar_006).",
    requiredNodeIds: [STAINED_GLASS_NODE],
    untilAcquired: "item_glass_fuses_set",
  },
  CellarWattageTags: {
    hotspotIds: ["hotspot_1d_clue_knob_and_tube_wattage_tags"],
    zone: "1d",
    description: "Faded cloth wiring tags beneath the panel (act1_cellar_003, act1_cellar_007).",
    requiredNodeIds: [STAINED_GLASS_NODE],
    // They hang from the board, which the live puzzle 01 box replaces while it is mounted.
    hiddenWhileMounted: "puzzle_01_victorian_fuse_box",
  },
  cellar_reed_sensor: {
    hotspotIds: ["hotspot_1d_tradesman_door_sensor"],
    zone: "1d",
    description: "Magnetic alarm contact above the tradesman door, bracket unclipped (bark_1d_tampered_reed_sensor).",
    // Already tampered when Nancy arrives; seen the first time she is let into the cellar.
    condition: { requiredFlags: ["cellar_access_granted_by_julian"] },
  },
  // Hidden staircase: the brick cavity behind the parlor chimney (bark_1e_eleanor_secret_niche).
  ChamberCavityContents: {
    hotspotIds: ["hotspot_1e_eleanor_study_niche"],
    zone: "1e",
    description: "Cedar tinware and a tied bundle of papers in the brick wall cavity (bark_1e_eleanor_secret_niche).",
    condition: { requiredFlags: ["passage_1e_victorian_staircase_open"] },
  },
} as const satisfies Readonly<Record<string, StoryNodeSpec>>;

export type HawthorneStoryNodeName = keyof typeof HAWTHORNE_STORY_NODES;
