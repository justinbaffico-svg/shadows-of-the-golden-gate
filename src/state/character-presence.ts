import type { ZoneId } from "../contracts/zones.js";
import type { ProgressState } from "./progression.js";

/**
 * Who is physically where. This table is the one source for both the standee on stage
 * (`stageCharacters`) and whether a face-to-face talk hotspot is live (`isHotspotEligible`), so
 * the player can never talk to someone who is not there. A talk hotspot keeps its own authored
 * story gate on top: a figure may be on stage before it will talk.
 */
export interface CharacterPost {
  readonly zoneId: ZoneId;
  readonly characterId: string;
  readonly pose: string;
  /** Staging anchor, used when the character has no talk anchor in this zone. */
  readonly at: string;
  /**
   * Zone-local feet position for the figure. It overrides the `at` / talk-anchor point for staging
   * only (the figure still carries its talk hotspot), so someone can stand where the player cannot
   * walk: behind locked cell bars, for example.
   */
  readonly stand?: readonly [number, number, number];
  readonly presentWhen: (progress: ProgressState, has: (flagId: string) => boolean) => boolean;
  /** Hotspots that are a face-to-face conversation with this figure. */
  readonly talkHotspotIds: readonly string[];
  /** A hotspot that is something else at first and a talk with this figure once `afterFlag` is set. */
  readonly joins?: { readonly hotspotId: string; readonly afterFlag: string };
}

type Has = (flagId: string) => boolean;

/** The last case is solved: the cast leaves its posts and gathers in the parlor. */
const epilogue = (has: Has) => has("solved_puzzle_13_assay_triad_vault") || has("act5_epilogue_reached");

const julianInParlor = (_: ProgressState, has: Has) => !epilogue(has) && !has("snoop_julian_cellar_active");
const epilogueCast = (characterId: string, pose: string, at: string): CharacterPost => ({
  zoneId: "zone_1a_parlor", characterId, pose, at,
  presentWhen: (_, has) => epilogue(has),
  talkHotspotIds: ["hotspot_1a_dialogue_act5_sunny_alamo_epilogue"],
});

/**
 * Zone-local 7b feet spot inside Cell 14-D (bars plane x 3.15-3.185, side walls z -1.675 / -3.205,
 * bunk z -3.205 to -2.485 from 0.55 m in). The 0.72 m body spans z -1.71 to -2.43: clear of both.
 */
export const CELL_14D_STAND = [3.70, 0, -2.07] as const;

/** Order matters: it is the priority under the per-tier standee cap. First match per character wins. */
export const CHARACTER_POSTS: readonly CharacterPost[] = [
  epilogueCast("client", "eleanor_epilogue_sling", "parlor_bay_window"),
  epilogueCast("suspect_victorian", "julian_epilogue_mahogany_case", "parlor_smashed_case"),
  epilogueCast("suspect_wharf", "dante_epilogue_sourdough", "parlor_center_rug"),
  epilogueCast("suspect_cable", "otis_epilogue_cheerful", "parlor_entry_foyer"),
  // The live-in contractor is home day and night; only the call-bell lure takes him downstairs.
  {
    zoneId: "zone_1a_parlor", characterId: "suspect_victorian", pose: "julian_workbench_standing", at: "hotspot_1a_wainscot_pocket_door",
    presentWhen: (progress, has) => julianInParlor(progress, has) && has("met_julian_croft"),
    talkHotspotIds: ["hotspot_1a_dialogue_julian_interrogation"],
  },
  {
    zoneId: "zone_1a_parlor", characterId: "suspect_victorian", pose: "julian_kneel_spirit_level", at: "hotspot_1a_wainscot_pocket_door",
    presentWhen: julianInParlor,
    talkHotspotIds: ["hotspot_1a_dialogue_julian_interrogation"],
  },
  {
    zoneId: "zone_1d_cellar_workshop", characterId: "suspect_victorian", pose: "julian_cellar_dumbwaiter", at: "cellar_dumbwaiter_hoist",
    presentWhen: (_, has) => has("snoop_julian_cellar_active"),
    talkHotspotIds: [],
  },
  {
    zoneId: "zone_2a_military_archive", characterId: "suspect_presidio", pose: "tessa_desk_reading", at: "node_2a_curator_desk_view",
    presentWhen: (progress, has) => has("act1_started") && progress.timeOfDay === "day" && !has("time_is_night") && !has("snoop_tessa_crissy_field_active") && !has("act4_completed"),
    talkHotspotIds: [
      "hotspot_2a_dialogue_act1_curator_interrogation",
      "hotspot_2a_dialogue_act2_curator_followup",
      "hotspot_2a_dialogue_act4_bunker_snoop",
    ],
  },
  {
    zoneId: "zone_3a_cable_turnaround", characterId: "suspect_cable", pose: "otis_kiosk_gripman", at: "node_3a_gripman_kiosk",
    presentWhen: (_, has) => !epilogue(has),
    talkHotspotIds: ["hotspot_3a_dialogue_otis_turnaround"],
  },
  {
    zoneId: "zone_3b_pier43_boardwalk", characterId: "suspect_wharf", pose: "dante_launch_ready", at: "node_3b_fog_bell_slip",
    presentWhen: (_, has) => has("act5_started") && !has("arrived_alcatraz_midnight") && !epilogue(has),
    talkHotspotIds: ["hotspot_3b_dialogue_dante_act5_alliance"],
  },
  {
    zoneId: "zone_3b_pier43_boardwalk", characterId: "suspect_wharf", pose: "dante_coiling_rope", at: "node_3b_charter_boat_booth",
    presentWhen: (_, has) => has("time_is_day") && !has("act5_started") && !epilogue(has),
    talkHotspotIds: ["hotspot_3b_dialogue_dante_act2"],
  },
  {
    zoneId: "zone_3c_penny_arcade", characterId: "suspect_cable", pose: "otis_grease_rag_agitated", at: "node_3c_central_promenade",
    presentWhen: (_, has) => has("witnessed_oracle_cloned_voice") && !epilogue(has),
    talkHotspotIds: ["hotspot_3c_dialogue_otis_1907_diary_act3"],
    joins: { hotspotId: "hotspot_3c_dialogue_oracle_and_otis_act2", afterFlag: "witnessed_oracle_cloned_voice" },
  },
  // The Palace founder: rehearsing at the podium mic while the searchlights run (she cannot be
  // questioned there; the sleuth slips backstage instead), otherwise on the stage wing keeping her
  // VIP rack in sight during the night keynote. Staging: CharacterStandees (`PALACE_PODIUM_MARK`).
  {
    zoneId: "zone_6a_lagoon_pavilion", characterId: "suspect_palace", pose: "mira_podium_spotlit", at: "node_6a_keynote_podium_bridge",
    presentWhen: (_, has) => has("snoop_mira_stage_rehearsal_active"),
    talkHotspotIds: [],
  },
  {
    zoneId: "zone_6a_lagoon_pavilion", characterId: "suspect_palace", pose: "mira_keynote_blazer", at: "hotspot_6a_dialogue_keynote_founder",
    presentWhen: (progress, has) => has("act4_started") && !has("act4_completed") && has("time_is_night")
      && !has("snoop_mira_stage_rehearsal_active") && progress.completedNodeIds.includes("act4_puzzle_22_deepfake_spectrogram"),
    talkHotspotIds: ["hotspot_6a_dialogue_keynote_founder"],
  },
  {
    zoneId: "zone_7a_alcatraz_powerhouse", characterId: "suspect_wharf", pose: "dante_launch_ready", at: "node_7a_dock_landing",
    presentWhen: (_, has) => has("arrived_alcatraz_midnight") && !has("case_closed_golden_gate") && !epilogue(has),
    talkHotspotIds: ["hotspot_7a_dialogue_radar_and_powerhouse"],
  },
  // The founder calls from Cell 14-D on Broadway (act5_broadway_001): 0.55 m behind its bars, in the
  // middle of the free floor between the bunk and the side wall (level (-35.70, 9.0, -63.93)). Her
  // figure carries the double-cross talk, so she is the first to speak.
  {
    zoneId: "zone_7b_cellhouse_broadway", characterId: "suspect_palace", pose: "mira_locked_casemate",
    at: "hotspot_7b_dialogue_broadway_double_cross", stand: CELL_14D_STAND,
    presentWhen: (_, has) => has("arrived_alcatraz_midnight") && !has("rescued_mira_from_casemate"),
    talkHotspotIds: ["hotspot_7b_dialogue_broadway_double_cross"],
  },
  // "Hold tight on the upper tier" (act5_broadway_013) and "already upstairs" (act5_citadel_012):
  // after the hatch opens she waits in the same cell, above the citadel.
  {
    zoneId: "zone_7b_cellhouse_broadway", characterId: "suspect_palace", pose: "mira_locked_casemate",
    at: "hotspot_7b_cell_14d_bars", stand: CELL_14D_STAND,
    presentWhen: (_, has) => has("rescued_mira_from_casemate") && !epilogue(has),
    talkHotspotIds: [],
  },
  {
    zoneId: "zone_7b_cellhouse_broadway", characterId: "suspect_presidio", pose: "tessa_broadway_confront", at: "node_7b_citadel_floor_grate",
    presentWhen: (progress, has) => has("solved_puzzle_06_alcatraz_powerhouse") && has("culprit_snatched_sentinel_ring_at_palace") && progress.completedNodeIds.includes("act5_puzzle_06_alcatraz_powerhouse") && !has("confronted_tessa_at_citadel"),
    talkHotspotIds: ["hotspot_7b_dialogue_broadway_double_cross"],
  },
  {
    zoneId: "zone_7c_brick_citadel_vault", characterId: "suspect_presidio", pose: "tessa_citadel_soaked", at: "node_7c_assay_balance_table",
    presentWhen: (_, has) => has("confronted_tessa_at_citadel") && !has("case_closed_golden_gate"),
    talkHotspotIds: ["hotspot_7c_dialogue_citadel_vault_showdown"],
  },
];

function flagReader(progress: ProgressState): Has {
  const flags = new Set<string>(progress.flags);
  return (flagId) => flags.has(flagId);
}

/** The posts occupied in `zoneId` right now, one per character, in cap priority order. */
export function charactersPresent(zoneId: ZoneId, progress: ProgressState): readonly CharacterPost[] {
  const has = flagReader(progress);
  const byCharacter = new Map<string, CharacterPost>();
  for (const post of CHARACTER_POSTS) {
    if (post.zoneId === zoneId && !byCharacter.has(post.characterId) && post.presentWhen(progress, has)) {
      byCharacter.set(post.characterId, post);
    }
  }
  return [...byCharacter.values()];
}

/**
 * False when `hotspotId` is a face-to-face talk and nobody it talks to is there. Hotspots that
 * are not in the table (phones, the sleuth's own observations, machines, traps) are unaffected.
 */
export function isTalkPartnerPresent(progress: ProgressState, hotspotId: string): boolean {
  const has = flagReader(progress);
  const posts = CHARACTER_POSTS.filter((post) =>
    post.talkHotspotIds.includes(hotspotId) || (post.joins?.hotspotId === hotspotId && has(post.joins.afterFlag)));
  return posts.length === 0 || posts.some((post) => post.presentWhen(progress, has));
}
