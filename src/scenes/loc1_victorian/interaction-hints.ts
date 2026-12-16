import { canAttemptPuzzle, canGrantItemFromWorld, canUnlockClueFromWorld, type ProgressState } from "../../state/index.js";
import type { HotspotAnchor3D } from "../types.js";

/**
 * Hawthorne House hotspots whose focus prompt or refusal should say WHY, instead of a bare
 * "Locked" (spec: never leave the player guessing what a locked thing needs). Text is player
 * facing: `{{...}}` tokens only, short, in the sleuth's voice. Not spoken, so no voice metadata.
 */

export interface InteractionHint {
  /** Replaces the focus / reticle prompt label. */
  readonly prompt?: string;
  /** The interaction is refused with this "Not yet" toast (and the latch rattle) instead. */
  readonly refusal?: string;
}

export type InteractionHintResolver = (progress: ProgressState, hotspot: HotspotAnchor3D) => InteractionHint | undefined;

const PASSAGE = "puzzle_16_gas_sconce_dumbwaiter_passage" as const;

interface Need {
  readonly short: string;
  readonly line: string;
}

/** What puzzle 16 still lacks, from the story DAG's own blockers (no new rules). */
export function passageNeeds(progress: ProgressState): readonly Need[] {
  const check = canAttemptPuzzle(progress, PASSAGE);
  if (check.allowed || !check.blockers) return [];
  const { items, clues, flags, nodeIds } = check.blockers;
  const needs: Need[] = [];
  if (items.includes("item_iron_sash_weights")) {
    needs.push({
      short: "the iron sash weights",
      line: "The car's shelf is empty: I need the iron sash weights from the cellar to balance it.",
    });
  }
  if (clues.includes("clue_hawthorne_family_portraits") || nodeIds.includes("act1_inspect_turret_portraits")) {
    needs.push({
      short: "the portrait angles",
      line: "The latch pins answer to the parlor gas keys, and I don't know their angles yet. The turret portraits might.",
    });
  }
  if (flags.includes("solved_puzzle_01_fuse_box") || nodeIds.includes("act1_puzzle_01_victorian_fuse_box")) {
    needs.push({ short: "power", line: "Nothing in this house moves until the cellar fuse box is fixed." });
  }
  return needs;
}

function passageHint(label: string): InteractionHintResolver {
  return (progress) => {
    const needs = passageNeeds(progress);
    if (needs.length === 0) return undefined;
    return {
      prompt: `${label}: needs ${needs.map((need) => need.short).join(" and ")}`,
      refusal: needs.map((need) => need.line).join(" "),
    };
  };
}

export const LOC1_INTERACTION_HINTS: Readonly<Record<string, InteractionHintResolver>> = {
  // The smashed display case in the parlor carries a few points of interest within arm's reach of each
  // other; each one names what it is, so they never read as the same thing twice.
  hotspot_1b_heritage_bookshelves: () => ({ prompt: "Inspect the bookmarked spine" }),
  hotspot_1b_unlock_rolltop: () => ({ prompt: "Turn the study key" }),
  hotspot_1e_dumbwaiter_call_bell: () => ({ prompt: "Pull the servant bell" }),
  hotspot_1a_clue_smashed_case_plaque: (progress, hotspot) =>
    hotspot.target.kind === "clue" && canUnlockClueFromWorld(progress, hotspot.target.clueId).allowed
      ? { prompt: "Read the brass museum plaque" }
      : undefined,
  hotspot_1a_smashed_civil_war_case_cleared: () => ({ prompt: "Recall the empty velvet mount" }),
  hotspot_1a_wayfarer_curb: (progress) =>
    progress.inventory.includes("item_sf_clipper_transit_pass")
      ? { prompt: "Board the {{seriesEasterEggs.autonomousTaxiBrand}} (Transit Map)" }
      : { prompt: "Inspect the parked {{seriesEasterEggs.autonomousTaxiBrand}}" },
  hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage: passageHint("Gas keys"),
  hotspot_1d_puzzle_16_dumbwaiter_car: passageHint("Dumbwaiter"),
  hotspot_1d_item_iron_sash_weights: (progress) => {
    if (progress.acquiredItemIds.includes("item_iron_sash_weights")) return undefined;
    if (canGrantItemFromWorld(progress, "item_iron_sash_weights").allowed) return undefined;
    if (progress.flags.includes("solved_puzzle_15_stained_glass")) return undefined;
    return {
      prompt: "Padlocked: spare-parts locker",
      refusal:
        "{{protagonist.catchphrases.locked}} {{suspects.suspect_victorian.firstName}} keeps his spare hardware padlocked. Maybe once his transom glass is sorted.",
    };
  },
};

/**
 * Why a staged character cannot be spoken to yet, keyed by their (still gated) talk hotspot.
 * Shown when the player aims at the figure, and as the "Not yet" toast on a click.
 */
export const LOC1_TALK_GATE_HINTS: Readonly<Record<string, (progress: ProgressState) => InteractionHint | undefined>> = {
  // The contractor kneels with his spirit level until the sleuth has found the cufflink.
  hotspot_1a_dialogue_julian_interrogation: (progress) =>
    progress.flags.includes("found_trident_cufflink")
      ? undefined
      : {
          prompt: "{{suspects.suspect_victorian.firstName}} is busy: examine the display case first",
          refusal:
            "{{suspects.suspect_victorian.firstName}} waves me off without looking up from his spirit level. I'd better examine that smashed display case first.",
        },
};
