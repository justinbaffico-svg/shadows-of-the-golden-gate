import { canGrantItemFromWorld, type ProgressState } from "../../state/index.js";
import type { InteractionHint, InteractionHintResolver } from "../loc1_victorian/interaction-hints.js";

/**
 * Presidio Military Archive desk hotspots: distinct, unmistakable focus prompts for each prop on
 * the curator's counter so the drawer, telephone, pass rack, scans folder, and cipher box never
 * read ambiguously next to the curator, plus an in-world night-hours hint for her talk anchors.
 * Player-facing text uses `{{...}}` tokens only (no hardcoded character names).
 */
export const LOC2_INTERACTION_HINTS: Readonly<Record<string, InteractionHintResolver>> = {
  hotspot_2a_tessa_locked_desk_drawer: () => ({
    prompt: "Examine the locked pedestal drawer",
  }),
  hotspot_2a_item_crissy_field_ordnance_ledger_key: (progress) =>
    canGrantItemFromWorld(progress, "item_crissy_field_ordnance_ledger_key").allowed
      ? { prompt: "Take the bunker key from the desk drawer" }
      : undefined,
  hotspot_2a_dialogue_phone_cousins_act4: () => ({
    prompt: "Call {{phoneFriends.bestFriends.duoLabel}} on the desk phone",
  }),
  hotspot_2a_item_wigwag_cipher_disc: (progress) =>
    canGrantItemFromWorld(progress, "item_wigwag_cipher_disc").allowed
      ? { prompt: "Take the brass Wig-Wag cipher disc" }
      : undefined,
  hotspot_2a_item_fort_point_ordnance_pass: (progress) =>
    canGrantItemFromWorld(progress, "item_fort_point_ordnance_pass").allowed
      ? { prompt: "Take the Fort Point ordnance pass" }
      : undefined,
  hotspot_2a_clue_scorched_1907_archive_scans: () => ({ prompt: "Examine the scorched 1907 archive scans" }),
  hotspot_2a_clue_wigwag_codeword_bastion: () => ({ prompt: "Read the dispatch transcription" }),
  hotspot_2b_clue_battery_azimuth_plaque: () => ({ prompt: "Read the brass azimuth table" }),
  hotspot_2c_clue_presidio_bunker_embezzlement_audit: () => ({ prompt: "Read the federal audit notice" }),
  hotspot_2a_gold_rush_ledger_case: () => ({ prompt: "Read the 1854 manifest on the ledger tray" }),
  hotspot_2c_escrow_letter: () => ({ prompt: "Read the escrow letter in the chime crate" }),
  hotspot_2c_gate_override_log: () => ({ prompt: "Read the Fort Point gate log" }),
};

function curatorAfterHoursHint(progress: ProgressState): InteractionHint | undefined {
  if (progress.timeOfDay === "day" && !progress.flags.includes("time_is_night")) return undefined;
  return {
    prompt: "{{suspects.suspect_presidio.fullName}} is off duty after dark — return by day",
    refusal:
      "The reference desk is closed for the evening. I'll need to talk to {{suspects.suspect_presidio.fullName}} during daytime hours.",
  };
}

export const LOC2_TALK_GATE_HINTS: Readonly<Record<string, (progress: ProgressState) => InteractionHint | undefined>> = {
  hotspot_2a_dialogue_act1_curator_interrogation: curatorAfterHoursHint,
  hotspot_2a_dialogue_act2_curator_followup: curatorAfterHoursHint,
  hotspot_2a_dialogue_act4_bunker_snoop: curatorAfterHoursHint,
};
