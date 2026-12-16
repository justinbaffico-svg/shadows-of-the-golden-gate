import type { HotspotAnchor3D, StoryGate } from "../scenes/types.js";
import type { ClueId } from "../contracts/clues.js";
import { evidenceFor } from "../data/examine/evidence.js";
import { getInspectionBark } from "./catalog.js";
import { isTalkPartnerPresent } from "./character-presence.js";
import {
  canAttemptPuzzle,
  canEnterZone,
  canGrantItemFromWorld,
  canUnlockClueFromWorld,
  conditionMet,
  deriveObjectives,
  streetExitLock,
  type ProgressState,
} from "./progression.js";
import { STORY_INDEX, type StoryDagIndex } from "./story-data.js";

/** Story-state rules for the shared hotspots that both navigation modes interact with. */

/** Parked Steiner Street Wayfarer: opens Transit Map once the Clipper pass is held. */
export const WAYFARER_CURB_HOTSPOT_ID = "hotspot_1a_wayfarer_curb";

/** Does the story allow this thing in the world now (condition holds, not retired, beats done)? */
export function storyGateOpen(progress: ProgressState, gate: StoryGate | undefined): boolean {
  if (!gate) return true;
  if (!conditionMet(progress, gate.condition)) return false;
  if (gate.retireWhen?.some((retired) => conditionMet(progress, retired))) return false;
  if (gate.untilAcquired && progress.acquiredItemIds.includes(gate.untilAcquired)) return false;
  return !gate.requiredNodeIds?.some((nodeId) => !progress.completedNodeIds.includes(nodeId));
}

/** Is this hotspot part of the world right now (its authored condition holds)? */
export function isHotspotEligible(progress: ProgressState, hotspot: HotspotAnchor3D): boolean {
  if (!storyGateOpen(progress, hotspot)) return false;
  if (!isTalkPartnerPresent(progress, hotspot.hotspotId)) return false;
  if (hotspot.hotspotId === WAYFARER_CURB_HOTSPOT_ID) {
    return getInspectionBark("bark_1a_front_stoop_no_transit_pass") !== undefined;
  }
  const { target } = hotspot;
  if (target.kind === "bark") {
    const bark = getInspectionBark(target.barkId);
    return bark !== undefined && conditionMet(progress, bark.condition);
  }
  // A picked-up item is gone. A found clue stays where it was when it has a painted close-up, so
  // the player can come back and reread it; other found clues leave the world.
  if (target.kind === "clue") {
    if (!progress.clues.includes(target.clueId) || evidenceFor(target.clueId)) return true;
    return !!progress.documentClueIds?.includes(target.clueId)
      && !!STORY_INDEX.nodesUnlockingClue.get(target.clueId)?.some(node => node.kind === "physical_inspection");
  }
  if (target.kind === "item") return !progress.acquiredItemIds.includes(target.itemId);
  return true;
}

/**
 * A clue already in the notebook whose spot reopens its painted close-up. A clue first learned from a
 * document still has its own physical find to make, so that spot keeps unlocking until it is made.
 */
export function isRereadableClue(progress: ProgressState, clueId: ClueId, index: StoryDagIndex = STORY_INDEX): boolean {
  if (!progress.clues.includes(clueId) || evidenceFor(clueId) === undefined) return false;
  const physicalFindPending = !!progress.documentClueIds?.includes(clueId)
    && !!index.nodesUnlockingClue.get(clueId)?.some(node =>
      node.kind === "physical_inspection" && !progress.completedNodeIds.includes(node.nodeId));
  return !physicalFindPending;
}

export type HotspotVerb = "examine" | "take" | "talk" | "operate" | "go" | "locked";

/** The verb the HUD prompt and Classic cursor should advertise for a hotspot. */
export function hotspotVerb(
  progress: ProgressState,
  hotspot: HotspotAnchor3D,
  index: StoryDagIndex = STORY_INDEX,
): HotspotVerb {
  if (hotspot.hotspotId === WAYFARER_CURB_HOTSPOT_ID && progress.inventory.includes("item_sf_clipper_transit_pass")) {
    return "go";
  }
  const { target } = hotspot;
  switch (target.kind) {
    case "clue":
      if (isRereadableClue(progress, target.clueId, index)) return "examine";
      return canUnlockClueFromWorld(progress, target.clueId, index).allowed ? "examine" : "locked";
    case "item":
      return canGrantItemFromWorld(progress, target.itemId, index).allowed ? "take" : "locked";
    case "puzzle":
      return canAttemptPuzzle(progress, target.puzzleId, index).allowed ? "operate" : "locked";
    case "dialogue":
      return "talk";
    case "exhibit":
    case "bark":
      return "examine";
    case "transition":
      return canEnterZone(progress, target.targetZoneId, index).ok &&
        !streetExitLock(progress, target.targetZoneId, index)
        ? "go"
        : "locked";
  }
}

/**
 * Hotspots the "Shimmer Clues" assist should pulse. Every eligible hotspot shimmers; the ones
 * that advance an active objective are flagged so Amateur Sleuth can tint them brighter.
 * Master Sleuth never gets the objective tint.
 */
export function shimmerHotspots(
  progress: ProgressState,
  hotspots: readonly HotspotAnchor3D[],
  index: StoryDagIndex = STORY_INDEX,
): readonly { readonly hotspotId: string; readonly advancesObjective: boolean }[] {
  const objectives = progress.sleuthMode === "amateur" ? deriveObjectives(progress, index) : [];
  const wantedPuzzles = new Set<string>();
  const wantedItems = new Set<string>();
  const wantedClues = new Set<string>();
  for (const objective of objectives) {
    const node = index.nodesById.get(objective.nodeId);
    if (!node) continue;
    if (node.puzzleId) wantedPuzzles.add(node.puzzleId);
    for (const itemId of node.grantsItems) wantedItems.add(itemId);
    for (const clueId of node.unlocksClues) wantedClues.add(clueId);
  }
  return hotspots
    .filter((hotspot) => isHotspotEligible(progress, hotspot))
    .map((hotspot) => {
      const { target } = hotspot;
      const advancesObjective =
        (target.kind === "puzzle" && wantedPuzzles.has(target.puzzleId)) ||
        (target.kind === "item" && wantedItems.has(target.itemId)) ||
        (target.kind === "clue" && wantedClues.has(target.clueId));
      return { hotspotId: hotspot.hotspotId, advancesObjective };
    });
}
