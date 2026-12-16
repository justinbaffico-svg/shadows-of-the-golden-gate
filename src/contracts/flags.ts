import { z } from "zod";

/**
 * Canonical Game State Flag Contracts (`src/contracts/flags.ts`).
 *
 * Exports both `StateFlagId` and the `FlagId` alias referenced in `AGENTS.md`.
 */

export const FLAG_CATEGORIES = [
  "act_milestone",
  "time_and_era",
  "suspect_interaction",
  "snoop_window",
  "hidden_passageway",
  "puzzle_completion",
  "story_event",
  "hint_state",
] as const;

export type FlagCategory = (typeof FLAG_CATEGORIES)[number];
export const FlagCategorySchema = z.enum(FLAG_CATEGORIES);

export const STATE_FLAG_IDS = [
  // Act Milestones
  "act1_started",
  "act1_completed",
  "act2_started",
  "act2_completed",
  "act3_started",
  "act3_1907_started",
  "act3_1907_completed",
  "act3_completed",
  "act4_started",
  "act4_completed",
  "act5_started",
  "act5_epilogue_reached",

  // Time of Day & Era State
  "time_is_day",
  "time_is_night",
  "era_is_1907",
  "unlocked_alarm_clock_day_night",
  "finished_1907_throwback",

  // Suspect Meetings & Confrontations
  "met_julian_croft",
  "studied_portrait_first",
  "studied_portrait_center",
  "studied_portrait_third",
  "unlocked_turret_rolltop",
  "found_trident_cufflink",
  "confronted_julian_cufflink",
  "cellar_access_granted_by_julian",
  "confronted_julian_salvage_debt",
  "met_tessa_sterling",
  "met_dante_castellano",
  "confronted_dante_cufflink",
  "cleared_dante_via_lidar",
  "dante_allied_for_alcatraz",
  "met_otis_kowalski",
  "shared_crisp_bar_with_otis",
  "witnessed_oracle_cloned_voice",
  "saw_wiretap",
  "met_mira_bellamy",

  // Snooping Windows (4 Suspect Snoop Sequences)
  "snoop_julian_cellar_active",
  "snooped_julian_blueprint_closet",
  "snoop_tessa_crissy_field_active",
  "snooped_tessa_desk_and_bunker",
  "snoop_dante_fog_bell_active",
  "snooped_dante_chandlery_office",
  "snoop_mira_stage_rehearsal_active",
  "snooped_mira_compute_terminal",

  // 7 Hidden Passageway Unlocks
  "passage_1e_victorian_staircase_open",
  "passage_2c_presidio_bunker_open",
  "passage_3e_wharf_sheave_vault_open",
  "passage_4d_fort_counterscarp_open",
  "passage_5a3_point_lobos_cave_open",
  "passage_6c_palace_sub_plinth_open",
  "passage_7b_alcatraz_citadel_hatch_open",

  // 24 Puzzle Completion Flags
  "solved_puzzle_01_fuse_box",
  "solved_puzzle_02_substation_sheave",
  "solved_puzzle_03_cable_bell_rhythm",
  "solved_puzzle_04_1907_edison_dynamo",
  "solved_puzzle_05_keynote_searchlight",
  "solved_puzzle_06_alcatraz_powerhouse",
  "solved_puzzle_07_wigwag_cipher",
  "solved_puzzle_08_foghorn_rangefinder",
  "solved_puzzle_09_columbiad_sight",
  "solved_puzzle_10_magazine_escape",
  "solved_puzzle_11_1907_camera_obscura",
  "solved_puzzle_12_rotunda_resonance",
  "solved_puzzle_13_assay_triad_vault",
  "solved_puzzle_14_chowder_rush",
  "solved_puzzle_15_stained_glass",
  "solved_puzzle_16_wainscot_passage",
  "solved_puzzle_17_sutro_sluice",
  "solved_puzzle_18_hacked_oracle",
  "solved_puzzle_19_ais_spoof_trace",
  "solved_puzzle_20_wayfarer_lidar",
  "solved_puzzle_21_clipper_safe",
  "solved_puzzle_22_deepfake_spectrogram",
  "solved_puzzle_23_pythia_firewall",
  "solved_puzzle_24_midnight_radar",

  // Key Plot & Climax Events
  "trapped_in_fort_point_magazine",
  "escaped_fort_point_magazine",
  "used_lands_end_coin_binoculars",
  "opened_sea_cave_copper_chest",
  "hid_1907_ring_in_oracle",
  "subpoena_wayfarer_requested",
  "subpoena_wayfarer_received",
  "culprit_snatched_sentinel_ring_at_palace",
  "arrived_alcatraz_midnight",
  "confronted_tessa_at_citadel",
  "rescued_mira_from_casemate",
  "recovered_snatched_sentinel_ring",
  "case_closed_golden_gate",

  // Amateur Sleuth Phone Hint Context Flags (`docs/04` sample compatibility)
  "stuck_on_victorian_fuse_box",
] as const;

export type StateFlagId = (typeof STATE_FLAG_IDS)[number];
export type FlagId = StateFlagId;

export const StateFlagIdSchema = z.enum(STATE_FLAG_IDS);
export const FlagIdSchema = StateFlagIdSchema;

export const FlagDefinitionSchema = z.object({
  flagId: StateFlagIdSchema,
  category: FlagCategorySchema,
  isReversible: z.boolean(),
  description: z.string().min(1),
});

export type FlagDefinition = z.infer<typeof FlagDefinitionSchema>;

const REVERSIBLE_FLAGS: ReadonlySet<StateFlagId> = new Set([
  "time_is_day",
  "time_is_night",
  "era_is_1907",
  "snoop_julian_cellar_active",
  "snoop_tessa_crissy_field_active",
  "snoop_dante_fog_bell_active",
  "snoop_mira_stage_rehearsal_active",
  "trapped_in_fort_point_magazine",
  "culprit_snatched_sentinel_ring_at_palace",
  "stuck_on_victorian_fuse_box",
]);

function inferFlagCategory(id: StateFlagId): FlagCategory {
  if (id.startsWith("act")) return "act_milestone";
  if (
    id.startsWith("time_") ||
    id.startsWith("era_") ||
    id === "unlocked_alarm_clock_day_night" ||
    id === "finished_1907_throwback"
  ) {
    return "time_and_era";
  }
  if (id.startsWith("snoop_") || id.startsWith("snooped_")) return "snoop_window";
  if (id.startsWith("passage_")) return "hidden_passageway";
  if (id.startsWith("solved_puzzle_")) return "puzzle_completion";
  if (id.startsWith("stuck_on_")) return "hint_state";
  if (
    id.startsWith("met_") ||
    id.startsWith("confronted_") ||
    id.startsWith("cleared_") ||
    id.startsWith("shared_") ||
    id === "cellar_access_granted_by_julian" ||
    id === "dante_allied_for_alcatraz"
  ) {
    return "suspect_interaction";
  }
  return "story_event";
}

export const CANONICAL_STATE_FLAGS: Readonly<Record<StateFlagId, FlagDefinition>> =
  Object.fromEntries(
    STATE_FLAG_IDS.map((flagId) => [
      flagId,
      {
        flagId,
        category: inferFlagCategory(flagId),
        isReversible: REVERSIBLE_FLAGS.has(flagId),
        description: `Canonical game progression flag "${flagId}".`,
      },
    ]),
  ) as Record<StateFlagId, FlagDefinition>;
