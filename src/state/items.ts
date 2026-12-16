import type { ItemId } from "../contracts/items.js";
import type { StoryDagNode } from "../contracts/story-dag.js";
import type { InWorldDocument } from "../data/scripts/index.js";
import { IN_WORLD_DOCUMENTS } from "../data/scripts/index.js";
import { isNodeAvailable, type ProgressState } from "./progression.js";
import { STORY_INDEX, type StoryDagIndex } from "./story-data.js";

/**
 * Inventory "combine" logic.
 *
 * The item contract defines no crafted items, so combining never mints a new `ItemId` and
 * never invents lore. A pairing is meaningful only when existing data already ties the two
 * items together: a lore document that lists both, or a story beat that needs both.
 */
/**
 * Items the culprit has snatched back are still held for the story (the DAG and its saves count
 * them in `inventory` and `acquiredItemIds`), but the satchel does not show them until they are
 * recovered. The Sentinel Ring is grabbed at the Palace (`culprit_snatched_sentinel_ring_at_palace`)
 * and only comes back on Broadway (`recovered_snatched_sentinel_ring`, `act5_broadway_011`).
 */
const SNATCHED_ITEMS: readonly { readonly itemId: ItemId; readonly snatchedFlag: string; readonly recoveredFlag: string }[] = [
  { itemId: "item_artifact_sentinel_ring", snatchedFlag: "culprit_snatched_sentinel_ring_at_palace", recoveredFlag: "recovered_snatched_sentinel_ring" },
];

/** True while `itemId` is held for the story but out of the player's hands (snatched, not yet recovered). */
export function isItemSnatched(progress: Pick<ProgressState, "flags">, itemId: ItemId): boolean {
  return SNATCHED_ITEMS.some((entry) => entry.itemId === itemId
    && progress.flags.includes(entry.snatchedFlag as never) && !progress.flags.includes(entry.recoveredFlag as never));
}

/** The satchel as the player sees it: `inventory` without anything the culprit has snatched back. */
export function visibleInventory(progress: Pick<ProgressState, "flags" | "inventory">): readonly ItemId[] {
  return progress.inventory.some((itemId) => isItemSnatched(progress, itemId))
    ? progress.inventory.filter((itemId) => !isItemSnatched(progress, itemId))
    : progress.inventory;
}

export type CombineResult =
  /** Both items belong to one lore document: open it. */
  | { readonly kind: "document"; readonly document: InWorldDocument }
  /** Both items are needed by the same unfinished story beat. */
  | { readonly kind: "story_pair"; readonly node: StoryDagNode; readonly availableNow: boolean }
  | { readonly kind: "no_match" };

export function combineItems(
  progress: ProgressState,
  first: ItemId,
  second: ItemId,
  index: StoryDagIndex = STORY_INDEX,
): CombineResult {
  if (first === second) return { kind: "no_match" };
  if (!progress.inventory.includes(first) || !progress.inventory.includes(second)) {
    return { kind: "no_match" };
  }

  const document = IN_WORLD_DOCUMENTS.find(
    (doc) => doc.associatedItemIds?.includes(first) && doc.associatedItemIds.includes(second),
  );
  if (document) return { kind: "document", document };

  const pending = index.dag.nodes.filter(
    (node) =>
      !progress.completedNodeIds.includes(node.nodeId) &&
      node.requiresItems.includes(first) &&
      node.requiresItems.includes(second),
  );
  const ready = pending.find((node) => isNodeAvailable(progress, node));
  const node = ready ?? pending[0];
  if (node) return { kind: "story_pair", node, availableNow: ready !== undefined };

  return { kind: "no_match" };
}
