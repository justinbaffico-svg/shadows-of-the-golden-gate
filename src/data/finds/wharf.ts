import type { StoryGate } from "../../scenes/types.js";

/**
 * Fisherman's Wharf story timing for the glb's story-state nodes (owner rule, 2026-11-28: no clue
 * or object is visible or clickable before the story reveals it).
 *
 * `tools/blender/levels/level_3_wharf.py` exports each of these as its own node (the gates come
 * from `~/personal/nancy-drew-lanes-logs/stills/wharf-geometry/HANDOFF.md`). `LevelGeometry` hides
 * a node while its gate is closed. The painted cards (`WharfFindCards.tsx`) and the hotspots on
 * these objects (the zone files) use the same gates; `tests/find-standard-wharf.test.ts` checks
 * that the three agree. The audit behind every gate is in `docs/specs/wharf-finds-manifest.md`.
 *
 * Several pickups are handed over in the same step that solves their puzzle (the wrench and the
 * bell charm by Puzzle 03, the LoRa radio and the mallet by Puzzle 02, the hex key by the Oracle
 * conversation). An object gated on that solve and on `untilAcquired` would never be seen, so
 * these objects are staged from the beat that introduces them and leave the world when taken.
 */

/** Puzzle 14 is finished: Otis's hex key waits on the stool for the Oracle encounter. */
export const CHOWDER_RUSH_NODE = "act2_puzzle_14_chowder_matcha_rush";
/** The suspect has been confronted on Pier 43 (the quarter roll is the rush's prize). */
export const DANTE_CONFRONTED_NODE = "act2_wharf_confront_dante";
/** The fog bell has drawn the suspect onto the pier: his office is open for the night search. */
export const FOG_BELL_SNOOP_NODE = "act4_snoop_trigger_dante_fog_bell";

export type WharfFindZone = "3a" | "3b" | "3c" | "3d" | "3e";

export interface WharfStoryNodeSpec extends StoryGate {
  readonly zone: WharfFindZone;
  /** What the object is, and the line that names it. */
  readonly description: string;
  /** Hotspots that sit on this object: none may be live while the object is hidden. */
  readonly hotspotIds: readonly string[];
}

export const WHARF_STORY_NODES = {
  // ---------------------------------------------------------------- 3a cable car turnaround
  WharfSubstationWrench: {
    hotspotIds: ["hotspot_3a_item_substation_wrench"],
    zone: "3a",
    description: "Otis's insulated fiberglass-handle substation T-wrench on the tool bench (Puzzle 03 reward).",
    // On the bench from the bell-rhythm visit; Puzzle 03 hands it over.
    condition: { requiredFlags: ["met_otis_kowalski"] },
    untilAcquired: "item_otis_substation_wrench",
  },
  WharfBellCharm: {
    hotspotIds: ["hotspot_3a_item_brass_bell_charm"],
    zone: "3a",
    description: "Miniature brass cable-car bell charm in the prize case under the contest plaque (bark_act2_turnaround_004).",
    untilAcquired: "item_brass_bell_charm",
  },
  WharfOtisJournal: {
    hotspotIds: ["hotspot_3a_otis_substation_journal"],
    zone: "3a",
    description: "Otis's oil-stained mechanic's journal open at the feeder switching schedule (doc_2026_otis_journal_001).",
    condition: { requiredFlags: ["met_otis_kowalski"] },
  },
  // ---------------------------------------------------------------- 3b Pier 43 boardwalk
  WharfCocoFogBar: {
    hotspotIds: ["hotspot_3b_item_coco_fog_crisp_bar"],
    zone: "3b",
    description: "A foil-wrapped Coco-Fog Crisp bar on the chowder counter tray (bark_act2_wharf_004).",
    untilAcquired: "item_coco_fog_crisp_bar",
  },
  WharfQuarterRoll: {
    hotspotIds: ["hotspot_3b_item_silver_wharf_quarters"],
    zone: "3b",
    description: "The crimped kraft roll of silver Wharf quarters by the tip cup, the lunch-rush prize (bark_act2_wharf_005).",
    requiredNodeIds: [DANTE_CONFRONTED_NODE],
    untilAcquired: "item_silver_wharf_quarters",
  },
  WharfChandleryDeadbolt: {
    hotspotIds: ["hotspot_3b_chandlery_brass_deadbolt"],
    zone: "3b",
    description: "Heavy brass ship's deadbolt on the chandlery's exterior door (bark_act2_wharf_009).",
    retireWhen: [{ requiredFlags: ["snoop_dante_fog_bell_active"] }, { requiredFlags: ["snooped_dante_chandlery_office"] }],
  },
  // ---------------------------------------------------------------- 3c penny arcade
  WharfOtisHexKey: {
    hotspotIds: ["hotspot_3c_item_otis_cabinet_hex_key"],
    zone: "3c",
    description: "Otis's L-shaped brass cabinet hex key on the stool beside the Oracle (act2_oracle_016).",
    requiredNodeIds: [CHOWDER_RUSH_NODE],
    untilAcquired: "item_otis_cabinet_hex_key",
  },
  // ---------------------------------------------------------------- 3d chandlery office
  WharfHarborBinder: {
    hotspotIds: ["hotspot_3d_clue_ais_marina_sdr_spoofer_log"],
    zone: "3d",
    description: "The open Harbor Anomaly Binder and Coast Guard wake log on the chart table (doc_2026_dante_ais_001).",
    requiredNodeIds: [FOG_BELL_SNOOP_NODE],
  },
  WharfWatchBellFrame: {
    hotspotIds: ["hotspot_3d_clue_ship_watch_bells_cipher"],
    zone: "3d",
    description: "The framed 1851 Flying Cloud watch-bell log beside the hinged clipper painting (act4_wharf_snoop_006).",
    requiredNodeIds: [FOG_BELL_SNOOP_NODE],
  },
  // ---------------------------------------------------------------- 3e cable sheave vault
  WharfLoRaTransceiver: {
    hotspotIds: ["hotspot_3e_item_rogue_lora_transceiver"],
    zone: "3e",
    description: "The matte-black 915 MHz LoRa radio clipped onto feeder #402-DC (Puzzle 02 removes it).",
    condition: { requiredFlags: ["passage_3e_wharf_sheave_vault_open"] },
    untilAcquired: "item_rogue_lora_transceiver",
  },
  WharfFogBellMallet: {
    hotspotIds: ["hotspot_3e_item_pier43_fog_bell_mallet"],
    zone: "3e",
    description: "The leather-wrapped bronze fog-bell striker on the mooring crate by the tidal slip (Puzzle 02 reward).",
    condition: { requiredFlags: ["passage_3e_wharf_sheave_vault_open"] },
    untilAcquired: "item_pier43_fog_bell_mallet",
  },
} as const satisfies Readonly<Record<string, WharfStoryNodeSpec>>;

export type WharfStoryNodeName = keyof typeof WHARF_STORY_NODES;
