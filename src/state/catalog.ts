import type { PhoneFriendContactId } from "../contracts/characters.js";
import type { DialogueTree } from "../contracts/dialogue.js";
import type { ItemId } from "../contracts/items.js";
import type { PuzzleId } from "../contracts/puzzles.js";
import {
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  IN_WORLD_DOCUMENTS,
  SECOND_CHANCE_FAIL_TREES,
  SECOND_CHANCE_PUZZLE_GAG_MAP,
  getPhoneTreesByContact,
  type InWorldDocument,
  type InspectionBark,
} from "../data/scripts/index.js";
import { conditionMet, currentAct, type ProgressState } from "./progression.js";

/** Read-only lookups over the Stage 1 script corpus. Nothing here invents or edits lore. */

const TREES_BY_ID: ReadonlyMap<string, DialogueTree> = new Map(
  ALL_DIALOGUE_TREES.map((tree) => [tree.treeId, tree]),
);
const BARKS_BY_ID: ReadonlyMap<string, InspectionBark> = new Map(
  ALL_INSPECTION_BARKS.map((bark) => [bark.barkId, bark]),
);
const DOCUMENTS_BY_ID: ReadonlyMap<string, InWorldDocument> = new Map(
  IN_WORLD_DOCUMENTS.map((doc) => [doc.docId, doc]),
);

export function getDialogueTree(treeId: string): DialogueTree | undefined {
  return TREES_BY_ID.get(treeId);
}

export function getInspectionBark(barkId: string): InspectionBark | undefined {
  return BARKS_BY_ID.get(barkId);
}

export function getDocument(docId: string): InWorldDocument | undefined {
  return DOCUMENTS_BY_ID.get(docId);
}

/** Lore documents the player may read now: condition met and its era already visited. */
export function availableDocuments(progress: ProgressState): readonly InWorldDocument[] {
  return IN_WORLD_DOCUMENTS.filter((doc) => isDocumentUnlocked(progress, doc));
}

export function isDocumentUnlocked(progress: ProgressState, doc: InWorldDocument): boolean {
  if (progress.readDocumentIds.includes(doc.docId)) return true;
  if (!conditionMet(progress, doc.condition)) return false;
  // A document surfaces once the sleuth holds something tied to it: an associated item, or
  // one of the clues it explains. Documents with neither are found in their zone.
  const viaItem = (doc.associatedItemIds ?? []).some((id) => progress.acquiredItemIds.includes(id));
  const viaClue = (doc.unlocksClueIds ?? []).some((id) => progress.clues.includes(id));
  const untethered = !doc.associatedItemIds?.length && !doc.unlocksClueIds?.length;
  return viaItem || viaClue || (untethered && progress.zoneId === doc.zoneId);
}

export function documentsForItem(itemId: ItemId): readonly InWorldDocument[] {
  return IN_WORLD_DOCUMENTS.filter((doc) => doc.associatedItemIds?.includes(itemId));
}

/**
 * The call a contact takes right now: their latest tree written for an act the case has
 * reached. Every contact has an Act I–II tree, so this only returns `undefined` before a
 * contact's first scripted act.
 */
export function selectPhoneTree(
  progress: ProgressState,
  contactId: PhoneFriendContactId,
): DialogueTree | undefined {
  const act = currentAct(progress);
  const candidates = getPhoneTreesByContact(contactId).filter((tree) => tree.act <= act);
  return candidates.reduce<DialogueTree | undefined>(
    (best, tree) => (!best || tree.act >= best.act ? tree : best),
    undefined,
  );
}

/** The scripted "caught / zapped / swamped" gag for a hazard, if one was written for it. */
export function secondChanceGagTree(puzzleId: PuzzleId | undefined): DialogueTree | undefined {
  return puzzleId ? SECOND_CHANCE_PUZZLE_GAG_MAP[puzzleId] : undefined;
}

export function isSecondChanceTree(treeId: string): boolean {
  return SECOND_CHANCE_FAIL_TREES.some((tree) => tree.treeId === treeId);
}
