import { CANONICAL_ITEMS, type ItemId } from "../contracts/items.js";
import { CANONICAL_PUZZLES, type PuzzleId } from "../contracts/puzzles.js";
import type { StoryDagNode } from "../contracts/story-dag.js";
import {
  canAttemptPuzzle,
  describeNodeBlockers,
  deriveObjectives,
  type ProgressState,
} from "./progression.js";
import { STORY_INDEX, type StoryDagIndex } from "./story-data.js";

/**
 * "Not yet" text for a world interaction the story refuses, read from the DAG's own blockers so it
 * can never disagree with the rule that refused it. Amateur names the missing part or the step to
 * do first; Master only learns which kind of thing is missing. Not spoken, so no voice metadata.
 * Hotspots with their own authored refusal (`ui/interaction-hints.ts`) never get here.
 */

/** An open lead that has to be finished before `target` can be, or undefined when none is open. */
export function leadToward(
  progress: ProgressState,
  target: StoryDagNode,
  index: StoryDagIndex = STORY_INDEX,
): string | undefined {
  const open = new Map(deriveObjectives(progress, index).map((lead) => [lead.nodeId, lead.checklistLabel ?? lead.title]));
  const seen = new Set<string>();
  // A reward's own beat may be the open lead (win the puzzle, then take the prize).
  const queue = [target.nodeId];
  for (let nodeId = queue.shift(); nodeId !== undefined; nodeId = queue.shift()) {
    if (seen.has(nodeId) || progress.completedNodeIds.includes(nodeId)) continue;
    seen.add(nodeId);
    const label = open.get(nodeId);
    if (label) return label;
    queue.push(...(index.nodesById.get(nodeId)?.requiresNodeIds ?? []));
  }
  return undefined;
}

function itemNames(itemIds: readonly ItemId[]): string {
  return itemIds.map((itemId) => CANONICAL_ITEMS[itemId].displayName).join(", ");
}

/** Why `node` cannot be played yet. */
export function nodeRefusal(
  progress: ProgressState,
  node: StoryDagNode,
  index: StoryDagIndex = STORY_INDEX,
): string {
  const amateur = progress.sleuthMode === "amateur";
  const { items, timeOfDay } = describeNodeBlockers(progress, node);
  if (items.length > 0) {
    return amateur ? `I'm missing something for this: ${itemNames(items)}.` : "I'm missing a part for this.";
  }
  const lead = amateur ? leadToward(progress, node, index) : undefined;
  if (lead) return `I'm not ready for this yet. First: ${lead}`;
  if (timeOfDay === "night") return "This will have to wait until after dark.";
  if (timeOfDay === "day") return "This will have to wait for daylight.";
  return "I'm not ready for this yet. I should follow my other leads first.";
}

/** Why a puzzle will not open. Only meaningful when `canAttemptPuzzle` refuses it. */
export function puzzleRefusal(
  progress: ProgressState,
  puzzleId: PuzzleId,
  index: StoryDagIndex = STORY_INDEX,
): { readonly solved: boolean; readonly text: string } {
  const check = canAttemptPuzzle(progress, puzzleId, index);
  if (!check.allowed && check.node && check.blockers) {
    return { solved: false, text: nodeRefusal(progress, check.node, index) };
  }
  return { solved: true, text: `Already solved: ${CANONICAL_PUZZLES[puzzleId].displayTitle}` };
}
