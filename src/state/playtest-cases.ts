import type { SleuthMode } from "../contracts/puzzles.js";
import type { StoryDagNode } from "../contracts/story-dag.js";
import { CANONICAL_ZONES, type ZoneId } from "../contracts/zones.js";
import {
  applyEffect, canEnterZone, completeDialogueTree, createInitialProgress, deriveObjectives,
  enterZone, enterZoneAcrossEra, grantItem, isCaseClosed, setDayNight, solvePuzzle,
  unlockClue, type ProgressState,
} from "./progression.js";
import { DIALOGUE_BEAT_TRIGGERS, STORY_INDEX } from "./story-data.js";

export interface PlaytestCase {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly stopBefore: string;
  readonly zoneId: ZoneId;
  readonly cameraNode: string;
  readonly seenCinematics: readonly string[];
}

const THROUGH_WHARF = ["C1", "A2"];
const THROUGH_FORT = [...THROUGH_WHARF, "C2", "B2", "A3"];
const THROUGH_1907_ENTRY = [...THROUGH_FORT, "C3", "C4"];
const THROUGH_PALACE_ARRIVAL = [...THROUGH_1907_ENTRY, "C5", "C6", "A4", "B4", "C7"];

/** Fresh, reproducible starting points. These never occupy the player's regular save slots. */
export const PLAYTEST_CASES: readonly PlaytestCase[] = [
  {
    id: "parlor", title: "Act I · Parlor investigation",
    description: "The opening is over. Inspect the broken display case and explore the house.",
    stopBefore: "act1_read_case_plaque", zoneId: "zone_1a_parlor",
    cameraNode: "parlor_center_rug", seenCinematics: ["C1"],
  },
  {
    id: "presidio", title: "Act I · The Presidio",
    description: "Arrive at the military archive. Explore the post, the woodland trail and the battery overlook.",
    stopBefore: "act1_presidio_meet_tessa", zoneId: "zone_2a_military_archive",
    cameraNode: "node_2a_entry_vestibule", seenCinematics: ["C1"],
  },
  {
    id: "wharf", title: "Act II · Fisherman’s Wharf",
    description: "Start on Pier 43. Explore the boardwalk, cable car turnaround and Penny Arcade.",
    stopBefore: "act2_wharf_confront_dante", zoneId: "zone_3b_pier43_boardwalk",
    cameraNode: "node_3b_boardwalk_south_entry", seenCinematics: THROUGH_WHARF,
  },
  {
    id: "fort-point", title: "Act II · Fort Point",
    description: "Enter through the sally port. Explore the courtyard, casemates, stair towers and gun deck.",
    stopBefore: "act2_fort_point_enter_and_search_casemate", zoneId: "zone_4a_fort_courtyard",
    cameraNode: "node_4a_sally_port_entry", seenCinematics: [...THROUGH_WHARF, "C2"],
  },
  {
    id: "cliff-house", title: "Act III · Cliff House & Sutro Baths",
    description: "Arrive at Lands End. Explore the coastal terrace and descend to the Sutro ruins.",
    stopBefore: "act3_lands_end_terrace_survey", zoneId: "zone_5a1_lands_end_terrace",
    cameraNode: "node_5a1_arrival_curb", seenCinematics: THROUGH_FORT,
  },
  {
    id: "cliff-house-1907", title: "1907 · The Cliff House",
    description: "Begin the throwback in the ocean parlor, before the dynamo and camera obscura puzzles.",
    stopBefore: "act3_1907_puzzle_04_edison_dynamo", zoneId: "zone_5b1_1907_ocean_parlor",
    cameraNode: "node_5b1_parlor_entry", seenCinematics: THROUGH_1907_ENTRY,
  },
  {
    id: "palace", title: "Act IV · Palace of Fine Arts",
    description: "The night keynote is open. Explore the lagoon pavilion and follow the current lead.",
    stopBefore: "act4_palace_meet_mira_and_get_gobos", zoneId: "zone_6a_lagoon_pavilion",
    cameraNode: "node_6a_marina_curb_entry", seenCinematics: THROUGH_PALACE_ARRIVAL,
  },
  {
    id: "alcatraz", title: "Act V · Alcatraz landing",
    description: "The bay crossing is complete. Begin at the dock before restoring powerhouse power.",
    stopBefore: "act5_puzzle_06_alcatraz_powerhouse", zoneId: "zone_7a_alcatraz_powerhouse",
    cameraNode: "node_7a_dock_landing",
    seenCinematics: [...THROUGH_PALACE_ARRIVAL, "C8", "C9", "B3"],
  },
];

/** Simulate one available authored objective through the same pure reducers as gameplay. */
export function advancePlaytestObjective(progress: ProgressState, node: StoryDagNode): ProgressState {
  let next = progress;
  if (node.kind === "era_transition" && CANONICAL_ZONES[node.zoneId].era !== next.era) {
    const crossed = enterZoneAcrossEra(next, node.zoneId);
    if (!crossed) throw new Error(`Cannot enter checkpoint era at ${node.nodeId}`);
    return crossed.progress;
  }
  if (!canEnterZone(next, node.zoneId).ok) throw new Error(`Cannot reach checkpoint objective ${node.nodeId}`);
  next = enterZone(next, node.zoneId).progress;
  if (node.puzzleId) return solvePuzzle(next, node.puzzleId).progress;
  const trigger = DIALOGUE_BEAT_TRIGGERS[node.nodeId];
  if (trigger) return completeDialogueTree(next, { treeId: trigger.treeIds[0]! }).progress;
  if (node.kind === "day_night_shift" && node.setsTimeOfDay === "night") return setDayNight(next, "night").progress;
  if (node.kind === "dialogue") return applyEffect(next, { setFlags: node.setsFlags }).progress;
  if (node.grantsItems[0]) return grantItem(next, node.grantsItems[0]).progress;
  if (node.unlocksClues[0]) return unlockClue(next, node.unlocksClues[0]).progress;
  return applyEffect(next, { setFlags: node.setsFlags.slice(0, 1) }).progress;
}

export function buildPlaytestProgress(checkpoint: PlaytestCase, mode: SleuthMode): ProgressState {
  let progress = createInitialProgress(mode);
  // A bounded walk fails loudly if the story changes, instead of creating a broken save.
  for (let step = 0; step <= STORY_INDEX.dag.nodes.length; step++) {
    const objective = deriveObjectives(progress)[0];
    if (!objective || isCaseClosed(progress)) break;
    if (objective.nodeId === checkpoint.stopBefore) {
      if (!canEnterZone(progress, checkpoint.zoneId).ok) throw new Error(`Checkpoint zone is locked: ${checkpoint.id}`);
      return enterZone(progress, checkpoint.zoneId).progress;
    }
    const next = advancePlaytestObjective(progress, STORY_INDEX.nodesById.get(objective.nodeId)!);
    if (next.completedNodeIds.length <= progress.completedNodeIds.length) {
      throw new Error(`Checkpoint progression stalled at ${objective.nodeId}`);
    }
    progress = next;
  }
  throw new Error(`Checkpoint objective was not reached: ${checkpoint.stopBefore}`);
}
