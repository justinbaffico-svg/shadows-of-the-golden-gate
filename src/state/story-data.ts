import type { PhoneFriendContactId } from "../contracts/characters.js";
import type { ClueId } from "../contracts/clues.js";
import type { ItemId } from "../contracts/items.js";
import type { PuzzleId } from "../contracts/puzzles.js";
import {
  StoryDagSchema,
  type HintChain,
  type StoryDag,
  type StoryDagNode,
} from "../contracts/story-dag.js";
import rawStoryDag from "../data/story-dag.json";

/** The validated master story DAG (`src/data/story-dag.json`). */
export const STORY_DAG: StoryDag = StoryDagSchema.parse(rawStoryDag);

export interface StoryDagIndex {
  readonly dag: StoryDag;
  readonly nodesById: ReadonlyMap<string, StoryDagNode>;
  readonly nodesByPuzzle: ReadonlyMap<PuzzleId, readonly StoryDagNode[]>;
  readonly nodesGrantingItem: ReadonlyMap<ItemId, readonly StoryDagNode[]>;
  readonly nodesUnlockingClue: ReadonlyMap<ClueId, readonly StoryDagNode[]>;
  readonly hintChainsByNode: ReadonlyMap<string, HintChain>;
  readonly hintChainsByPuzzle: ReadonlyMap<PuzzleId, HintChain>;
}

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function indexStoryDag(dag: StoryDag): StoryDagIndex {
  const nodesById = new Map<string, StoryDagNode>();
  const nodesByPuzzle = new Map<PuzzleId, StoryDagNode[]>();
  const nodesGrantingItem = new Map<ItemId, StoryDagNode[]>();
  const nodesUnlockingClue = new Map<ClueId, StoryDagNode[]>();
  for (const node of dag.nodes) {
    nodesById.set(node.nodeId, node);
    if (node.puzzleId) pushTo(nodesByPuzzle, node.puzzleId, node);
    for (const itemId of node.grantsItems) pushTo(nodesGrantingItem, itemId, node);
    for (const clueId of node.unlocksClues) pushTo(nodesUnlockingClue, clueId, node);
  }
  const hintChainsByNode = new Map<string, HintChain>();
  const hintChainsByPuzzle = new Map<PuzzleId, HintChain>();
  for (const chain of dag.hintChains) {
    if (!hintChainsByNode.has(chain.targetNodeId)) hintChainsByNode.set(chain.targetNodeId, chain);
    if (chain.puzzleId && !hintChainsByPuzzle.has(chain.puzzleId)) {
      hintChainsByPuzzle.set(chain.puzzleId, chain);
    }
  }
  return {
    dag,
    nodesById,
    nodesByPuzzle,
    nodesGrantingItem,
    nodesUnlockingClue,
    hintChainsByNode,
    hintChainsByPuzzle,
  };
}

export const STORY_INDEX: StoryDagIndex = indexStoryDag(STORY_DAG);

/**
 * Four mandatory dialogue beats have no flag / item / clue outcome in the DAG, so nothing in
 * game state can evidence them. They complete when the player finishes a conversation with
 * the listed tree (or, for phone beats, any call to that contact) while the beat is available.
 */
export interface DialogueBeatTrigger {
  readonly treeIds: readonly string[];
  readonly phoneContactId?: PhoneFriendContactId;
}

export const DIALOGUE_BEAT_TRIGGERS: Readonly<Record<string, DialogueBeatTrigger>> = {
  act1_phone_check_on_eleanor: {
    treeIds: ["phone_client_act1_hospital_checkin"],
    phoneContactId: "client",
  },
  act1_phone_cousins_background_check: {
    treeIds: ["phone_cousins_act1_alamo_and_presidio"],
    phoneContactId: "cousins",
  },
  act3_confront_otis_family_secret: {
    treeIds: ["act3_otis_1907_diary_confrontation"],
  },
  act4_phone_brothers_syndicate_history: {
    treeIds: ["phone_brothers_act3_4_syndicate_and_snoop"],
    phoneContactId: "brothers",
  },
};

/** Bark that, once the clock is wound, offers the reversible Day/Night shift in Zone 1C. */
export const ALARM_CLOCK_READY_BARK_ID = "bark_1c_brass_alarm_clock_ready";
