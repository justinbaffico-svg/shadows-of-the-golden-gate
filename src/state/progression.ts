import type { TheoryEntry } from "./theory.js";
import type { PhoneFriendContactId } from "../contracts/characters.js";
import { CANONICAL_CLUES, type ClueId } from "../contracts/clues.js";
import type { DialogueCondition, DialogueEffect } from "../contracts/dialogue.js";
import { CANONICAL_STATE_FLAGS, type StateFlagId } from "../contracts/flags.js";
import type { ItemId } from "../contracts/items.js";
import { CANONICAL_PUZZLES, type PuzzleId, type SleuthMode } from "../contracts/puzzles.js";
import type { HintChain, IsolationRegion, StoryDagNode } from "../contracts/story-dag.js";
import {
  CANONICAL_ZONES,
  LANDMARK_IDS,
  type EraId,
  type LandmarkId,
  type TimeOfDay,
  type ZoneId,
} from "../contracts/zones.js";
import { IN_WORLD_DOCUMENTS } from "../data/scripts/documents/index.js";
import { DIALOGUE_BEAT_TRIGGERS, STORY_INDEX, type StoryDagIndex } from "./story-data.js";

/**
 * Pure story-progression engine.
 *
 * `ProgressState` is plain JSON (it is what saves and Second Chance snapshots store). Every
 * function here returns a new state plus the list of `ProgressEvent`s that happened, and never
 * touches React, the DOM, audio or the 3D engine.
 *
 * How gameplay maps onto `story-dag.json`:
 *  - Dialogue / bark / document / hotspot effects are applied directly to flags, inventory and
 *    clues.
 *  - After every change `reconcile` walks the DAG to a fixpoint. A node completes when its
 *    prerequisites hold AND gameplay has evidenced it (see `isNodeEvidenced`); completing a node
 *    applies ALL of its declared effects, so state can never drift below what the verified DAG
 *    promises downstream nodes. That is what keeps the runtime inside the reachability proof of
 *    `npm run verify:story-graph`.
 */

export interface DialogueHistoryEntry {
  readonly treeId: string;
  readonly nodeId: string;
  readonly lineIds: readonly string[];
  readonly choiceId?: string;
}

export interface ProgressState {
  readonly sleuthMode: SleuthMode;
  readonly era: EraId;
  readonly timeOfDay: TimeOfDay;
  readonly zoneId: ZoneId;
  readonly flags: readonly StateFlagId[];
  /** Every flag that has ever been set, including reversible ones that were later cleared. */
  readonly everSetFlags: readonly StateFlagId[];
  /** Items currently carried, in pickup order. */
  readonly inventory: readonly ItemId[];
  /** Every item ever picked up (consumed items stay here and are never granted twice). */
  readonly acquiredItemIds: readonly ItemId[];
  readonly clues: readonly ClueId[];
  readonly solvedPuzzleIds: readonly PuzzleId[];
  readonly completedNodeIds: readonly string[];
  /** Outcome-less dialogue beats explicitly triggered by a finished conversation. */
  readonly triggeredNodeIds: readonly string[];
  readonly dialogueHistory: readonly DialogueHistoryEntry[];
  readonly completedTreeIds: readonly string[];
  /** `${treeId}:${choiceId}` for every choice the player has already picked. */
  readonly seenChoiceKeys: readonly string[];
  readonly readDocumentIds: readonly string[];
  /**
   * Clues the sleuth has so far only READ about in a document (QA-03 / QA-15). They are real
   * clues (shown in the notebook, satisfy requirements), but they never count as gameplay
   * evidence for a beat that grants an item or sets a flag: reading a blueprint must not hand
   * over the ring it describes. A clue leaves this list as soon as gameplay unlocks it.
   * Absent in saves written before this field existed.
   */
  readonly documentClueIds?: readonly ClueId[];
  /** Highest progressive hint tier (1–3) revealed per hint chain. */
  readonly revealedHintTiers: Readonly<Record<string, number>>;
  readonly playSeconds: number;
  /** The player's prime suspect, act by act (`theory.ts`). Absent until one is named. */
  readonly theory?: readonly TheoryEntry[];
}

export type ProgressEvent =
  | { readonly kind: "flag_set"; readonly flagId: StateFlagId }
  | { readonly kind: "flag_cleared"; readonly flagId: StateFlagId }
  | { readonly kind: "item_granted"; readonly itemId: ItemId }
  | { readonly kind: "item_consumed"; readonly itemId: ItemId }
  | { readonly kind: "clue_unlocked"; readonly clueId: ClueId }
  | { readonly kind: "puzzle_solved"; readonly puzzleId: PuzzleId }
  | { readonly kind: "node_completed"; readonly nodeId: string }
  | { readonly kind: "time_changed"; readonly from: TimeOfDay; readonly to: TimeOfDay }
  | { readonly kind: "era_changed"; readonly from: EraId; readonly to: EraId }
  | { readonly kind: "zone_changed"; readonly from: ZoneId; readonly to: ZoneId };

export interface ProgressUpdate {
  readonly progress: ProgressState;
  readonly events: readonly ProgressEvent[];
}

const MAX_DIALOGUE_HISTORY = 400;
const TIME_FLAGS: ReadonlySet<StateFlagId> = new Set(["time_is_day", "time_is_night"]);
const CLOCK_FLAGS: ReadonlySet<StateFlagId> = new Set(["time_is_day", "time_is_night", "era_is_1907"]);

export function createInitialProgress(
  sleuthMode: SleuthMode,
  index: StoryDagIndex = STORY_INDEX,
): ProgressState {
  const init = index.dag.initialState;
  const base: ProgressState = {
    sleuthMode,
    era: init.era,
    timeOfDay: init.timeOfDay,
    zoneId: init.startZoneId,
    flags: [...init.initialFlags],
    everSetFlags: [...init.initialFlags],
    inventory: [...init.initialItems],
    acquiredItemIds: [...init.initialItems],
    clues: [...init.initialClues],
    solvedPuzzleIds: [],
    completedNodeIds: [],
    triggeredNodeIds: [],
    dialogueHistory: [],
    completedTreeIds: [],
    seenChoiceKeys: [],
    readDocumentIds: [],
    revealedHintTiers: {},
    playSeconds: 0,
  };
  return mutate(base, index, () => undefined).progress;
}

// ---------------------------------------------------------------------------
// Mutable draft used inside one update. Never escapes this module.
// ---------------------------------------------------------------------------

class Draft {
  readonly flags: Set<StateFlagId>;
  readonly everSet: Set<StateFlagId>;
  inventory: ItemId[];
  readonly acquired: Set<ItemId>;
  readonly clues: ClueId[];
  readonly clueSet: Set<ClueId>;
  readonly documentClues: Set<ClueId>;
  readonly solved: Set<PuzzleId>;
  readonly completed: string[];
  readonly completedSet: Set<string>;
  readonly triggered: Set<string>;
  era: EraId;
  timeOfDay: TimeOfDay;
  zoneId: ZoneId;
  readonly events: ProgressEvent[] = [];

  constructor(readonly base: ProgressState) {
    this.flags = new Set(base.flags);
    this.everSet = new Set(base.everSetFlags);
    this.inventory = [...base.inventory];
    this.acquired = new Set(base.acquiredItemIds);
    this.clues = [...base.clues];
    this.clueSet = new Set(base.clues);
    this.documentClues = new Set((base.documentClueIds ?? []).filter((clueId) => this.clueSet.has(clueId)));
    this.solved = new Set(base.solvedPuzzleIds);
    this.completed = [...base.completedNodeIds];
    this.completedSet = new Set(base.completedNodeIds);
    this.triggered = new Set(base.triggeredNodeIds);
    this.era = base.era;
    this.timeOfDay = base.timeOfDay;
    this.zoneId = base.zoneId;
  }

  setFlag(flagId: StateFlagId): void {
    // Day and night are one reversible switch: setting either side clears the other.
    if (flagId === "time_is_day") this.clearFlag("time_is_night");
    if (flagId === "time_is_night") this.clearFlag("time_is_day");
    this.everSet.add(flagId);
    if (this.flags.has(flagId)) return;
    this.flags.add(flagId);
    this.events.push({ kind: "flag_set", flagId });
  }

  clearFlag(flagId: StateFlagId): void {
    if (!this.flags.delete(flagId)) return;
    this.events.push({ kind: "flag_cleared", flagId });
  }

  grantItem(itemId: ItemId): void {
    // An item is granted at most once per case; a consumed item never comes back.
    if (this.acquired.has(itemId)) return;
    this.acquired.add(itemId);
    this.inventory.push(itemId);
    this.events.push({ kind: "item_granted", itemId });
  }

  consumeItem(itemId: ItemId): void {
    if (!this.inventory.includes(itemId)) return;
    this.inventory = this.inventory.filter((id) => id !== itemId);
    this.events.push({ kind: "item_consumed", itemId });
  }

  unlockClue(clueId: ClueId): void {
    // Gameplay (a hotspot, a conversation, a completed beat) confirms a clue first read about.
    this.documentClues.delete(clueId);
    if (this.clueSet.has(clueId)) return;
    this.clueSet.add(clueId);
    this.clues.push(clueId);
    this.events.push({ kind: "clue_unlocked", clueId });
  }

  /** A clue learned only by reading a document: known, but not evidence for an outcome beat. */
  learnClueFromDocument(clueId: ClueId): void {
    if (this.clueSet.has(clueId)) return;
    this.clueSet.add(clueId);
    this.documentClues.add(clueId);
    this.clues.push(clueId);
    this.events.push({ kind: "clue_unlocked", clueId });
  }

  /** Era and time of day are derived from flags so they can never disagree with them. */
  syncClock(): void {
    const era: EraId = this.flags.has("era_is_1907") ? "1907" : "2026";
    if (era === "2026" && !this.flags.has("time_is_night") && !this.flags.has("time_is_day")) {
      this.flags.add("time_is_day");
      this.everSet.add("time_is_day");
    }
    const timeOfDay: TimeOfDay =
      era === "1907" ? "storm_1907" : this.flags.has("time_is_night") ? "night" : "day";
    if (era !== this.era) {
      this.events.push({ kind: "era_changed", from: this.era, to: era });
      this.era = era;
    }
    if (timeOfDay !== this.timeOfDay) {
      this.events.push({ kind: "time_changed", from: this.timeOfDay, to: timeOfDay });
      this.timeOfDay = timeOfDay;
    }
  }

  applyEffect(effect: DialogueEffect | undefined): void {
    if (!effect) return;
    for (const flagId of effect.setFlags ?? []) this.setFlag(flagId);
    for (const flagId of effect.clearFlags ?? []) this.clearFlag(flagId);
    for (const itemId of effect.grantItems ?? []) this.grantItem(itemId);
    for (const itemId of effect.consumeItems ?? []) this.consumeItem(itemId);
    for (const clueId of effect.unlockClues ?? []) this.unlockClue(clueId);
  }

  applyNode(node: StoryDagNode): void {
    for (const flagId of node.setsFlags) this.setFlag(flagId);
    if (node.setsTimeOfDay === "night") this.setFlag("time_is_night");
    if (node.setsTimeOfDay === "day") this.setFlag("time_is_day");
    if (node.transitionsToEra === "1907") this.setFlag("era_is_1907");
    if (node.transitionsToEra === "2026") this.clearFlag("era_is_1907");
    for (const flagId of node.clearsFlags) this.clearFlag(flagId);
    for (const itemId of node.grantsItems) this.grantItem(itemId);
    for (const itemId of node.consumesItems) this.consumeItem(itemId);
    for (const clueId of node.unlocksClues) this.unlockClue(clueId);
    if (node.puzzleId && !this.solved.has(node.puzzleId)) this.solved.add(node.puzzleId);
  }

  /** A required flag is met while set; a spent snoop / trap window still counts once opened. */
  hasRequiredFlag(flagId: StateFlagId): boolean {
    if (this.flags.has(flagId)) return true;
    if (CLOCK_FLAGS.has(flagId)) return false;
    return CANONICAL_STATE_FLAGS[flagId].isReversible && this.everSet.has(flagId);
  }

  isNodeAvailable(node: StoryDagNode): boolean {
    return (
      node.requiresNodeIds.every((id) => this.completedSet.has(id)) &&
      node.requiresFlags.every((flagId) => this.hasRequiredFlag(flagId)) &&
      node.forbiddenFlags.every((flagId) => !this.flags.has(flagId)) &&
      node.requiresItems.every((itemId) => this.acquired.has(itemId)) &&
      node.requiresClues.every((clueId) => this.clueSet.has(clueId)) &&
      (node.requiredTimeOfDay === "any" || node.requiredTimeOfDay === this.timeOfDay)
    );
  }

  private flagEvidenced(node: StoryDagNode, flagId: StateFlagId): boolean {
    if (TIME_FLAGS.has(flagId)) {
      // Day/night only evidences the clock nodes themselves, and only while it is in effect.
      return node.kind === "day_night_shift" && this.flags.has(flagId);
    }
    return this.everSet.has(flagId);
  }

  /**
   * Has gameplay actually performed this beat?
   *  - puzzle: the mini-game was solved (or a script recorded its `solved_puzzle_*` flag);
   *  - dialogue with flag outcomes: the conversation set every one of them;
   *  - outcome-less dialogue: an explicit conversation trigger (`DIALOGUE_BEAT_TRIGGERS`);
   *  - anything else (pickups, discoveries, snoops, passages, era shifts, gates): any one of
   *    its outcomes exists, after which the node grants the rest. A clue the sleuth has only
   *    read about in a document evidences a beat only when clues are ALL that beat yields;
   *    a beat that grants an item or sets a flag needs gameplay (QA-03 / QA-15).
   */
  isNodeEvidenced(node: StoryDagNode): boolean {
    if (node.kind === "physical_inspection") {
      return node.unlocksClues.every(id => this.clueSet.has(id) && !this.documentClues.has(id));
    }
    if (node.kind === "evidence_collection") return true; // Availability already checked every constituent find.
    if (node.kind === "puzzle") {
      // Only a real solve counts. A `solved_puzzle_*` flag set by a script or dialogue effect
      // is never proof (Puzzle 22 / 24 bypass).
      return node.puzzleId !== undefined && this.solved.has(node.puzzleId);
    }
    const flagOutcomes = node.setsFlags.filter(
      (flagId) => !TIME_FLAGS.has(flagId) || node.kind === "day_night_shift",
    );
    const hasOutcome =
      flagOutcomes.length > 0 || node.grantsItems.length > 0 || node.unlocksClues.length > 0;
    if (!hasOutcome) return this.triggered.has(node.nodeId);
    if (node.kind === "dialogue" && flagOutcomes.length > 0) {
      return flagOutcomes.every((flagId) => this.flagEvidenced(node, flagId));
    }
    const clueOnly = flagOutcomes.length === 0 && node.grantsItems.length === 0;
    return (
      flagOutcomes.some((flagId) => this.flagEvidenced(node, flagId)) ||
      node.grantsItems.some((itemId) => this.acquired.has(itemId)) ||
      node.unlocksClues.some(
        (clueId) => this.clueSet.has(clueId) && (clueOnly || !this.documentClues.has(clueId)),
      )
    );
  }

  reconcile(index: StoryDagIndex): void {
    this.syncClock();
    let changed = true;
    while (changed) {
      changed = false;
      for (const node of index.dag.nodes) {
        if (this.completedSet.has(node.nodeId)) continue;
        if (!this.isNodeAvailable(node) || !this.isNodeEvidenced(node)) continue;
        this.completedSet.add(node.nodeId);
        this.completed.push(node.nodeId);
        this.applyNode(node);
        this.syncClock();
        this.events.push({ kind: "node_completed", nodeId: node.nodeId });
        changed = true;
      }
    }
  }

  finish(extra: Partial<ProgressState> = {}): ProgressState {
    const { documentClueIds: _previous, ...base } = this.base;
    return {
      ...base,
      // Only present while some clue is document-only, so ordinary states keep their shape.
      ...(this.documentClues.size > 0 ? { documentClueIds: [...this.documentClues] } : {}),
      ...extra,
      era: this.era,
      timeOfDay: this.timeOfDay,
      zoneId: this.zoneId,
      flags: [...this.flags],
      everSetFlags: [...this.everSet],
      inventory: this.inventory,
      acquiredItemIds: [...this.acquired],
      clues: this.clues,
      solvedPuzzleIds: [...this.solved],
      completedNodeIds: this.completed,
      triggeredNodeIds: [...this.triggered],
    };
  }
}

function mutate(
  progress: ProgressState,
  index: StoryDagIndex,
  recipe: (draft: Draft) => Partial<ProgressState> | undefined | void,
): ProgressUpdate {
  const draft = new Draft(progress);
  const extra = recipe(draft) ?? {};
  draft.reconcile(index);
  return { progress: draft.finish(extra), events: draft.events };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function conditionMet(
  progress: ProgressState,
  condition: DialogueCondition | undefined,
): boolean {
  if (!condition) return true;
  const flags = new Set(progress.flags);
  return (
    (condition.requiredFlags ?? []).every((flagId) => flags.has(flagId)) &&
    (condition.forbiddenFlags ?? []).every((flagId) => !flags.has(flagId)) &&
    (condition.requiredClues ?? []).every((clueId) => progress.clues.includes(clueId)) &&
    (condition.requiredItems ?? []).every((itemId) => progress.inventory.includes(itemId)) &&
    (condition.sleuthMode === undefined || condition.sleuthMode === progress.sleuthMode) &&
    (condition.timeOfDay === undefined || condition.timeOfDay === progress.timeOfDay) &&
    (condition.era === undefined || condition.era === progress.era)
  );
}

export function isNodeCompleted(progress: ProgressState, nodeId: string): boolean {
  return progress.completedNodeIds.includes(nodeId);
}

export function isNodeAvailable(
  progress: ProgressState,
  node: StoryDagNode,
): boolean {
  return new Draft(progress).isNodeAvailable(node);
}

/** What still blocks a node, for Amateur-mode "you still need…" feedback. */
export interface NodeBlockers {
  readonly nodeIds: readonly string[];
  readonly flags: readonly StateFlagId[];
  readonly items: readonly ItemId[];
  readonly clues: readonly ClueId[];
  readonly timeOfDay?: TimeOfDay;
}

export function describeNodeBlockers(progress: ProgressState, node: StoryDagNode): NodeBlockers {
  const draft = new Draft(progress);
  return {
    nodeIds: node.requiresNodeIds.filter((id) => !draft.completedSet.has(id)),
    flags: node.requiresFlags.filter((flagId) => !draft.hasRequiredFlag(flagId)),
    items: node.requiresItems.filter((itemId) => !draft.acquired.has(itemId)),
    clues: node.requiresClues.filter((clueId) => !draft.clueSet.has(clueId)),
    ...(node.requiredTimeOfDay !== "any" && node.requiredTimeOfDay !== progress.timeOfDay
      ? { timeOfDay: node.requiredTimeOfDay }
      : {}),
  };
}

export function currentAct(progress: ProgressState): 1 | 2 | 3 | 4 | 5 {
  const flags = new Set(progress.everSetFlags);
  if (flags.has("act5_started")) return 5;
  if (flags.has("act4_started")) return 4;
  if (flags.has("act3_started")) return 3;
  if (flags.has("act2_started")) return 2;
  return 1;
}

export function isCaseClosed(progress: ProgressState, index: StoryDagIndex = STORY_INDEX): boolean {
  return progress.completedNodeIds.includes(index.dag.terminalNodeId);
}

export interface StoryObjective {
  readonly nodeId: string;
  readonly act: 1 | 2 | 3 | 4 | 5;
  readonly zoneId: ZoneId;
  readonly kind: StoryDagNode["kind"];
  /** Token-bearing strings; resolve with `resolveTokens` at render time. */
  readonly title: string;
  readonly summary: string;
  /** Amateur Sleuth checklist wording; `null` for Master Sleuth (open notes only). */
  readonly checklistLabel: string | null;
  readonly hintChain?: HintChain;
}

/** Active objectives: every mandatory DAG node whose prerequisites hold but is not yet done. */
export function deriveObjectives(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): readonly StoryObjective[] {
  const draft = new Draft(progress);
  const objectives: StoryObjective[] = [];
  for (const node of index.dag.nodes) {
    if (draft.completedSet.has(node.nodeId) || !node.isMandatoryForCompletion) continue;
    if (!draft.isNodeAvailable(node)) continue;
    const hintChain = index.hintChainsByNode.get(node.nodeId);
    objectives.push({
      nodeId: node.nodeId,
      act: node.act,
      zoneId: node.zoneId,
      kind: node.kind,
      title: node.title,
      summary: node.summary,
      checklistLabel:
        progress.sleuthMode === "amateur"
          ? (hintChain?.amateur.notebookChecklistLabel ?? node.title)
          : null,
      ...(hintChain ? { hintChain } : {}),
    });
  }
  return objectives;
}

/** Completed mandatory beats, oldest first, for the Amateur checklist's ticked entries. */
export function deriveCompletedObjectives(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): readonly StoryDagNode[] {
  const nodes: StoryDagNode[] = [];
  for (const nodeId of progress.completedNodeIds) {
    const node = index.nodesById.get(nodeId);
    if (node?.isMandatoryForCompletion) nodes.push(node);
  }
  return nodes;
}

export function activeIsolationRegion(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): Exclude<IsolationRegion, "none"> | null {
  for (const region of index.dag.isolationRegions) {
    if (region.regionId === "none") continue;
    if (
      progress.completedNodeIds.includes(region.entryNodeId) &&
      !progress.completedNodeIds.includes(region.exitNodeId)
    ) {
      return region.regionId;
    }
  }
  return null;
}

export type ZoneEntryCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "isolation" | "era" | "time_of_day" | "locked" };

/** The fog bell has drawn the wharf suspect out of his office (the Act IV snoop has begun). */
export const WHARF_FOG_BELL_SNOOP_NODE = "act4_snoop_trigger_dante_fog_bell";

/**
 * Rooms that stay bolted until a story beat opens them. The chandlery office is double-bolted
 * (bark_act2_wharf_009) until the fog-bell snoop draws its owner onto the pier; from then on it
 * stays open. Someone already inside can always stay and leave (the exits target other rooms).
 */
function storyLockedRoom(progress: ProgressState, zoneId: ZoneId): boolean {
  if (zoneId !== "zone_3d_chandlery_office" || progress.zoneId === zoneId) return false;
  return !progress.flags.includes("snoop_dante_fog_bell_active")
    && !progress.flags.includes("snooped_dante_chandlery_office")
    && !progress.completedNodeIds.includes(WHARF_FOG_BELL_SNOOP_NODE);
}

export function canEnterZone(
  progress: ProgressState,
  zoneId: ZoneId,
  index: StoryDagIndex = STORY_INDEX,
): ZoneEntryCheck {
  const zone = CANONICAL_ZONES[zoneId];
  const regionId = activeIsolationRegion(progress, index);
  if (regionId) {
    const region = index.dag.isolationRegions.find((r) => r.regionId === regionId);
    if (region && !region.allowedZoneIds.includes(zoneId)) return { ok: false, reason: "isolation" };
  }
  if (zone.era !== progress.era) return { ok: false, reason: "era" };
  if (!zone.supportedTimesOfDay.includes(progress.timeOfDay)) {
    return { ok: false, reason: "time_of_day" };
  }
  if (storyLockedRoom(progress, zoneId)) return { ok: false, reason: "locked" };
  return { ok: true };
}

const HOME_LANDMARK: LandmarkId = "loc_1_victorian";
const WHARF_LANDMARK: LandmarkId = "loc_3_wharf";
const ALCATRAZ_LANDMARK: LandmarkId = "loc_7_alcatraz";

/**
 * Where the sleuth has to go to play a beat in `zoneId`: its own landmark, plus any 2026 landmark
 * the sleuth boards from to get there (the harbor launch at Pier 43 for Alcatraz, the sea-cave
 * stereoscope for 1907). Without the boarding place, linear travel would strand those beats.
 */
function leadLandmarks(zoneId: ZoneId): ReadonlySet<LandmarkId> {
  const target = CANONICAL_ZONES[zoneId].landmarkId;
  const landmarks = new Set<LandmarkId>([target]);
  for (const zone of Object.values(CANONICAL_ZONES)) {
    if (zone.era !== "2026" || zone.landmarkId === target) continue;
    const boards = zone.transitLinks.some(
      (link) =>
        (link.mode === "midnight_harbor_launch" || link.mode === "stereoscope_1907_flashback") &&
        CANONICAL_ZONES[link.targetZoneId].landmarkId === target,
    );
    if (boards) landmarks.add(zone.landmarkId);
  }
  return landmarks;
}

/**
 * The place to travel to for a beat in `zoneId`, or null when the sleuth is already there. Alcatraz
 * and 1907 are never map stops, so those answer with where the ride starts.
 */
export function leadDestination(progress: Pick<ProgressState, "zoneId">, zoneId: ZoneId): LandmarkId | null {
  const target = CANONICAL_ZONES[zoneId].landmarkId;
  const here = CANONICAL_ZONES[progress.zoneId].landmarkId;
  if (here === target) return null;
  const viaRide = target === ALCATRAZ_LANDMARK || target === "loc_5b_1907_cliff_house";
  const stop = viaRide ? [...leadLandmarks(zoneId)].find((id) => id !== target) ?? target : target;
  return stop === here ? null : stop;
}

/**
 * What the story offers at a place right now:
 *  - open: a critical-path beat there can be played this minute;
 *  - after_dark / by_day: one could be, at the other time of day;
 *  - done: every beat there is finished;
 *  - none: nothing is available there yet.
 */
export type LandmarkLead = "open" | "after_dark" | "by_day" | "done" | "none";

export function landmarkLead(
  progress: ProgressState,
  landmarkId: LandmarkId,
  index: StoryDagIndex = STORY_INDEX,
): LandmarkLead {
  const draft = new Draft(progress);
  const flipped = new Draft(progress);
  const toNight = progress.timeOfDay === "day";
  flipped.setFlag(toNight ? "time_is_night" : "time_is_day");
  flipped.syncClock();

  let waiting = false;
  let total = 0;
  let finished = 0;
  for (const node of index.dag.nodes) {
    if (!node.isMandatoryForCompletion || !leadLandmarks(node.zoneId).has(landmarkId)) continue;
    total += 1;
    if (draft.completedSet.has(node.nodeId)) {
      finished += 1;
      continue;
    }
    if (draft.isNodeAvailable(node)) return "open";
    if (flipped.isNodeAvailable(node)) waiting = true;
  }
  if (waiting) return toNight ? "after_dark" : "by_day";
  return total > 0 && finished === total ? "done" : "none";
}

export type TransitLockReason =
  | Exclude<LandmarkLead, "open">
  /** Isolation region or the 1907 throwback: nowhere to ride at all. */
  | "sealed"
  | "no_pass"
  /** Alcatraz is never a map destination; the launch boards at Pier 43. */
  | "boat_only"
  /** From Alcatraz the harbor launch runs to the wharf and nowhere else. */
  | "launch_to_wharf_only";

/**
 * Why the transit map will not take the sleuth to `landmarkId`, or `null` when it will (or the
 * sleuth is already there). Travel is linear: home, plus the places with a lead right now.
 */
export function transitLock(
  progress: ProgressState,
  landmarkId: LandmarkId,
  index: StoryDagIndex = STORY_INDEX,
): TransitLockReason | null {
  const here = CANONICAL_ZONES[progress.zoneId].landmarkId;
  if (landmarkId === here) return null;
  if (activeIsolationRegion(progress, index) || progress.era !== "2026") return "sealed";
  if (landmarkId === "loc_5b_1907_cliff_house") return "sealed";
  if (here === ALCATRAZ_LANDMARK) return landmarkId === WHARF_LANDMARK ? null : "launch_to_wharf_only";
  if (landmarkId === ALCATRAZ_LANDMARK) return "boat_only";
  if (landmarkId !== HOME_LANDMARK) {
    const lead = landmarkLead(progress, landmarkId, index);
    if (lead !== "open") return lead;
  }
  if (!progress.inventory.includes("item_sf_clipper_transit_pass")) {
    // Without the transit pass only landmarks joined by a pass-free link stay reachable.
    const passFree = Object.values(CANONICAL_ZONES).some(
      (zone) =>
        zone.landmarkId === here &&
        zone.transitLinks.some(
          (link) => !link.requiresTransitPass && CANONICAL_ZONES[link.targetZoneId].landmarkId === landmarkId,
        ),
    );
    if (!passFree) return "no_pass";
  }
  return null;
}

/** Landmarks open to the transit map: where the sleuth is, then everywhere `transitLock` allows. */
export function unlockedLandmarks(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): readonly LandmarkId[] {
  const here = CANONICAL_ZONES[progress.zoneId].landmarkId;
  return [here, ...LANDMARK_IDS.filter((id) => id !== here && transitLock(progress, id, index) === null)];
}

/**
 * The same linear rule for a physical way out (a front stoop, a trail head, the launch): leaving
 * for another landmark needs a lead there, unless it is home. The hotspot's own conditions (transit
 * pass, story flags) and `canEnterZone` (isolation, era, time) still apply on top.
 */
export function streetExitLock(
  progress: ProgressState,
  targetZoneId: ZoneId,
  index: StoryDagIndex = STORY_INDEX,
): Exclude<LandmarkLead, "open"> | null {
  const target = CANONICAL_ZONES[targetZoneId];
  if (target.landmarkId === CANONICAL_ZONES[progress.zoneId].landmarkId) return null;
  if (target.landmarkId === HOME_LANDMARK || target.era !== "2026" || progress.era !== "2026") return null;
  if (activeIsolationRegion(progress, index)) return null;
  const lead = landmarkLead(progress, target.landmarkId, index);
  return lead === "open" ? null : lead;
}

/** How much of a place the transit map shows: full colour, a pencil sketch, or fog. */
export type LandmarkReveal = "unlocked" | "heard" | "unknown";

/**
 * Reveal state of every landmark, derived from existing progress (no save fields).
 *  - unlocked: travel is open (`unlockedLandmarks`), or the story has already been played there
 *    (a completed beat in one of its zones, which covers the 1907 Cliff House after the
 *    throwback and Alcatraz after the midnight launch). The Alamo Square home base is always shown.
 *  - heard: not unlocked, but the story has mentioned it. Any of: a held clue whose source zone is
 *    there; a read document filed there; or an unfinished beat there that already has a
 *    prerequisite met (a completed beat it follows, a held clue or an item it needs). That last
 *    case is "adjacent in the story graph to a completed node", and it is also what keeps a place
 *    that is open in the DAG but pass-gated or night-only from staying fogged.
 *  - unknown: everything else.
 */
export function landmarkRevealStates(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): Readonly<Record<LandmarkId, LandmarkReveal>> {
  const unlocked = new Set<LandmarkId>(unlockedLandmarks(progress, index));
  unlocked.add("loc_1_victorian");
  const completed = new Set(progress.completedNodeIds);
  const clues = new Set<ClueId>(progress.clues);
  const acquired = new Set(progress.acquiredItemIds);
  const heard = new Set<LandmarkId>();

  for (const clueId of clues) heard.add(CANONICAL_ZONES[CANONICAL_CLUES[clueId].sourceZoneId].landmarkId);
  const readDocs = new Set(progress.readDocumentIds);
  for (const doc of IN_WORLD_DOCUMENTS) {
    if (readDocs.has(doc.docId)) heard.add(CANONICAL_ZONES[doc.zoneId].landmarkId);
  }
  for (const node of index.dag.nodes) {
    const landmarkId = CANONICAL_ZONES[node.zoneId].landmarkId;
    if (completed.has(node.nodeId)) {
      unlocked.add(landmarkId);
    } else if (
      node.requiresNodeIds.some((id) => completed.has(id)) ||
      node.requiresClues.some((id) => clues.has(id)) ||
      node.requiresItems.some((id) => acquired.has(id))
    ) {
      heard.add(landmarkId);
    }
  }

  const states = {} as Record<LandmarkId, LandmarkReveal>;
  for (const landmarkId of LANDMARK_IDS) {
    states[landmarkId] = unlocked.has(landmarkId) ? "unlocked" : heard.has(landmarkId) ? "heard" : "unknown";
  }
  return states;
}

export type GrantCheck =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly blockingNode: StoryDagNode };

function checkGrant(
  progress: ProgressState,
  producers: readonly StoryDagNode[] | undefined,
): GrantCheck {
  if (!producers || producers.length === 0) return { allowed: true };
  const draft = new Draft(progress);
  for (const node of producers) {
    if (draft.completedSet.has(node.nodeId)) return { allowed: true };
    // Puzzle rewards are handed out by solving the puzzle, never by a bare hotspot.
    if (node.kind !== "puzzle" && draft.isNodeAvailable(node)) return { allowed: true };
  }
  return { allowed: false, blockingNode: producers[0]! };
}

/** May a world hotspot hand over this item right now without stepping outside the DAG? */
export function canGrantItemFromWorld(
  progress: ProgressState,
  itemId: ItemId,
  index: StoryDagIndex = STORY_INDEX,
): GrantCheck {
  return checkGrant(progress, index.nodesGrantingItem.get(itemId));
}

export function canUnlockClueFromWorld(
  progress: ProgressState,
  clueId: ClueId,
  index: StoryDagIndex = STORY_INDEX,
): GrantCheck {
  return checkGrant(progress, index.nodesUnlockingClue.get(clueId));
}

export type PuzzleAttemptCheck =
  | { readonly allowed: true; readonly node: StoryDagNode; readonly replay: boolean }
  | { readonly allowed: false; readonly node?: StoryDagNode; readonly blockers?: NodeBlockers };

export function canAttemptPuzzle(
  progress: ProgressState,
  puzzleId: PuzzleId,
  index: StoryDagIndex = STORY_INDEX,
): PuzzleAttemptCheck {
  const nodes = index.nodesByPuzzle.get(puzzleId) ?? [];
  const draft = new Draft(progress);
  for (const node of nodes) {
    if (!draft.completedSet.has(node.nodeId) && draft.isNodeAvailable(node)) {
      return { allowed: true, node, replay: false };
    }
  }
  for (const node of nodes) {
    if (draft.completedSet.has(node.nodeId)) {
      const replayable = node.isRepeatable || CANONICAL_PUZZLES[puzzleId].isRepeatableChore;
      if (replayable) return { allowed: true, node, replay: true };
      return { allowed: false, node };
    }
  }
  const node = nodes[0];
  return node
    ? { allowed: false, node, blockers: describeNodeBlockers(progress, node) }
    : { allowed: false };
}

export type DayNightBlock = "unwound" | "away_from_clock" | "era" | "isolation" | "zone_time";

/**
 * Why the day/night shift to `timeOfDay` is refused right now, or `null` when it is allowed. This
 * is the one rule behind both the Zone 1C alarm clock and the phone.
 */
export function dayNightBlock(
  progress: ProgressState,
  timeOfDay: "day" | "night",
  index: StoryDagIndex = STORY_INDEX,
): DayNightBlock | null {
  const rule = index.dag.reversibleDayNightClock;
  if (!progress.flags.includes(rule.unlockFlagId)) return "unwound";
  if (!rule.phoneShiftAnywhere && progress.zoneId !== rule.clockZoneId) return "away_from_clock";
  if (!(rule.availableInEras as readonly EraId[]).includes(progress.era)) return "era";
  const region = activeIsolationRegion(progress, index);
  if (region && rule.blockedInIsolationRegions.includes(region)) return "isolation";
  return CANONICAL_ZONES[progress.zoneId].supportedTimesOfDay.includes(timeOfDay) ? null : "zone_time";
}

/** Can the sleuth use the brass alarm clock itself (it stands in Zone 1C)? */
export function canUseAlarmClock(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): boolean {
  if (progress.zoneId !== index.dag.reversibleDayNightClock.clockZoneId) return false;
  return dayNightBlock(progress, progress.timeOfDay === "day" ? "night" : "day", index) === null;
}

// ---------------------------------------------------------------------------
// Updates
// ---------------------------------------------------------------------------

export function applyEffect(
  progress: ProgressState,
  effect: DialogueEffect | undefined,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => draft.applyEffect(effect));
}

export function grantItem(
  progress: ProgressState,
  itemId: ItemId,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => draft.grantItem(itemId));
}

export function unlockClue(
  progress: ProgressState,
  clueId: ClueId,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => draft.unlockClue(clueId));
}

/** Reading a document teaches a clue without evidencing any item or flag beat (QA-03 / QA-15). */
export function learnClueFromDocument(
  progress: ProgressState,
  clueId: ClueId,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => draft.learnClueFromDocument(clueId));
}

export function setFlags(
  progress: ProgressState,
  flagIds: readonly StateFlagId[],
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => {
    for (const flagId of flagIds) draft.setFlag(flagId);
  });
}

export function solvePuzzle(
  progress: ProgressState,
  puzzleId: PuzzleId,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => {
    if (draft.solved.has(puzzleId)) return;
    draft.solved.add(puzzleId);
    draft.events.push({ kind: "puzzle_solved", puzzleId });
  });
}

/** Shift between day and night in place. Returns the state unchanged when the shift is refused. */
export function setDayNight(
  progress: ProgressState,
  timeOfDay: "day" | "night",
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  if (progress.timeOfDay === timeOfDay || dayNightBlock(progress, timeOfDay, index) !== null) {
    return { progress, events: [] };
  }
  const rule = index.dag.reversibleDayNightClock;
  return mutate(progress, index, (draft) =>
    draft.setFlag(timeOfDay === "night" ? rule.nightFlagId : rule.dayFlagId),
  );
}

export function enterZone(
  progress: ProgressState,
  zoneId: ZoneId,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  if (progress.zoneId === zoneId || !canEnterZone(progress, zoneId, index).ok) {
    return { progress, events: [] };
  }
  return mutate(progress, index, (draft) => {
    draft.events.push({ kind: "zone_changed", from: draft.zoneId, to: zoneId });
    draft.zoneId = zoneId;
  });
}

/**
 * Zone travel that crosses eras: looking into the stereoscope. Only the DAG beat that opens an
 * era's isolation region can start it (the way back is always scripted, never a door), so this
 * returns `null` unless that beat is available right now.
 */
export function enterZoneAcrossEra(
  progress: ProgressState,
  zoneId: ZoneId,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate | null {
  const targetEra = CANONICAL_ZONES[zoneId].era;
  if (targetEra === progress.era) return null;
  const probe = new Draft(progress);
  const node = index.dag.nodes.find(
    (candidate) =>
      candidate.kind === "era_transition" &&
      candidate.transitionsToEra === targetEra &&
      !probe.completedSet.has(candidate.nodeId) &&
      probe.isNodeAvailable(candidate) &&
      index.dag.isolationRegions.some((region) => region.entryNodeId === candidate.nodeId),
  );
  if (!node) return null;
  return mutate(progress, index, (draft) => {
    for (const flagId of node.setsFlags) draft.setFlag(flagId);
    draft.events.push({ kind: "zone_changed", from: draft.zoneId, to: zoneId });
    draft.zoneId = zoneId;
  });
}

export function recordDialogueStep(
  progress: ProgressState,
  entry: DialogueHistoryEntry,
): ProgressState {
  const history = [...progress.dialogueHistory, entry];
  const seen =
    entry.choiceId === undefined
      ? progress.seenChoiceKeys
      : [...new Set([...progress.seenChoiceKeys, `${entry.treeId}:${entry.choiceId}`])];
  return {
    ...progress,
    dialogueHistory: history.slice(-MAX_DIALOGUE_HISTORY),
    seenChoiceKeys: seen,
  };
}

/**
 * A conversation ended. Records it and fires any outcome-less dialogue beat that this
 * conversation satisfies while that beat is available.
 */
export function completeDialogueTree(
  progress: ProgressState,
  tree: { readonly treeId: string; readonly phoneContactId?: PhoneFriendContactId },
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, (draft) => {
    for (const [nodeId, trigger] of Object.entries(DIALOGUE_BEAT_TRIGGERS)) {
      const node = index.nodesById.get(nodeId);
      if (!node || draft.completedSet.has(nodeId) || !draft.isNodeAvailable(node)) continue;
      const matchesTree = trigger.treeIds.includes(tree.treeId);
      const matchesContact =
        trigger.phoneContactId !== undefined && trigger.phoneContactId === tree.phoneContactId;
      if (matchesTree || matchesContact) draft.triggered.add(nodeId);
    }
    return {
      completedTreeIds: progress.completedTreeIds.includes(tree.treeId)
        ? progress.completedTreeIds
        : [...progress.completedTreeIds, tree.treeId],
    };
  });
}

export function markDocumentRead(progress: ProgressState, docId: string): ProgressState {
  if (progress.readDocumentIds.includes(docId)) return progress;
  return { ...progress, readDocumentIds: [...progress.readDocumentIds, docId] };
}

export function revealHintTier(
  progress: ProgressState,
  chainId: string,
  tier: 1 | 2 | 3,
): ProgressState {
  if ((progress.revealedHintTiers[chainId] ?? 0) >= tier) return progress;
  return { ...progress, revealedHintTiers: { ...progress.revealedHintTiers, [chainId]: tier } };
}

export function addPlaySeconds(progress: ProgressState, seconds: number): ProgressState {
  if (!(seconds > 0)) return progress;
  return { ...progress, playSeconds: progress.playSeconds + seconds };
}

/** Re-runs DAG reconciliation, e.g. after loading a save written by an older build. */
export function reconcileProgress(
  progress: ProgressState,
  index: StoryDagIndex = STORY_INDEX,
): ProgressUpdate {
  return mutate(progress, index, draft => {
    // Old room-wide beats already awarded their contents. Credit the new inspections without
    // replaying spent effects (in particular a repaired fuse box or the closed snoop window).
    const credit = (id: string) => {
      if (draft.completedSet.has(id)) return;
      draft.completedSet.add(id);
      draft.completed.push(id);
    };
    // The Presidio bunker snoop once handed over the drawer key with everything else; a save past
    // it is credited with the separate key pickup. Meeting the Palace founder once handed over the
    // gobo crate and the color chart; a save past the searchlight puzzle is credited with both finds
    // (the gobos it spent stay spent). A save between the two completes them by evidence instead.
    for (const id of ["act1_inspect_smashed_display_case", "act1_inspect_turret_portraits",
      "act1_cellar_gather_fuses_and_tags", "act1_snoop_discover_secret_study_and_julian_closet",
      "act1_unlock_turret_rolltop_desk", "act4_snoop_discover_tessa_bunker",
      "act4_puzzle_05_keynote_searchlight_snoop_mira"]) {
      if (!draft.completedSet.has(id)) continue;
      for (const child of index.nodesById.get(id)?.requiresNodeIds ?? []) credit(child);
    }
    // Older terrace saves awarded the entire survey at once, and may have spent the wheel already.
    if (draft.acquired.has("item_rusted_sluice_valve_wheel") || draft.solved.has("puzzle_17_sutro_tide_sluice_wheel")) {
      draft.setFlag("used_lands_end_coin_binoculars");
      credit("act3_lands_end_terrace_survey");
      credit("act3_use_lands_end_coin_binoculars");
      credit("act3_take_sutro_sluice_wheel");
    }
    const entered1907 = draft.flags.has("act3_1907_started");
    const foundDiary = draft.clueSet.has("clue_ada_vance_1907_diary") && !draft.documentClues.has("clue_ada_vance_1907_diary");
    const tookStereoscope = draft.acquired.has("item_ada_copper_stereoscope");
    if (foundDiary || tookStereoscope || entered1907) {
      draft.setFlag("opened_sea_cave_copper_chest");
      credit("act3_open_sea_cave_copper_chest");
      if (foundDiary || entered1907) credit("act3_read_ada_1907_diary");
      if (tookStereoscope || entered1907) credit("act3_take_copper_stereoscope");
    }
    if (draft.completedSet.has("act1_inspect_turret_portraits")) {
      draft.setFlag("studied_portrait_first");
      draft.setFlag("studied_portrait_center");
      draft.setFlag("studied_portrait_third");
    }
    if (draft.completedSet.has("act1_unlock_turret_rolltop_desk")) {
      credit("act1_turn_rolltop_key");
      draft.setFlag("unlocked_turret_rolltop");
    }
    if (draft.completedSet.has("act1_inspect_smashed_display_case")) draft.unlockClue("clue_smashed_case_plaque");
    // Wharf: the fog bell once handed over the watch-bell log, and Puzzle 18 the Sea-Cliff Ring.
    // Both are now their own finds; a save that already holds them is credited with the new beat.
    if (draft.completedSet.has(WHARF_FOG_BELL_SNOOP_NODE) && draft.clueSet.has("clue_ship_watch_bells_cipher")
      && !draft.documentClues.has("clue_ship_watch_bells_cipher")) credit("act4_read_flying_cloud_watch_bell_log");
    if (draft.completedSet.has("act3_puzzle_18_crack_hacked_oracle") && draft.acquired.has("item_artifact_sea_cliff_ring")) {
      credit("act3_take_sea_cliff_ring_from_oracle_drawer");
    }
    // Alcatraz: Puzzle 24 once handed over the 400 A fuse. It now lies on the dock as its own find;
    // a save past the crossing that already holds the fuse, or has seated it (Puzzle 06), is credited.
    if (draft.completedSet.has("act5_puzzle_24_midnight_radar_crossing")
      && (draft.acquired.has("item_powerhouse_synchroscope_fuse") || draft.completedSet.has("act5_puzzle_06_alcatraz_powerhouse"))) {
      credit("act5_recover_dropped_powerhouse_fuse");
    }
    // Cliff House 1907: the arrival once handed over the commutator brushes, Puzzle 04 the meniscus
    // lens and Puzzle 11 the Sea-Cliff Ring. Each is now picked up in the room; a save that already
    // holds (or spent) the item is credited with its pickup beat.
    for (const [after, pickup, itemId] of CLIFF_1907_PICKUP_SPLITS) {
      if (draft.completedSet.has(after) && draft.acquired.has(itemId)) credit(pickup);
    }
    repairStranded1907Exit(draft, index);
  });
}

/** `[beat that used to hand the item over, its new pickup beat, item]` (Cliff House 1907 split). */
const CLIFF_1907_PICKUP_SPLITS: readonly (readonly [string, string, ItemId])[] = [
  ["act3_enter_1907_throwback", "act3_1907_collect_brushes", "item_1907_commutator_brush_set"],
  ["act3_1907_puzzle_04_edison_dynamo", "act3_1907_take_lens", "item_1907_meniscus_lens"],
  ["act3_1907_puzzle_11_camera_obscura", "act3_1907_take_ring", "item_1907_sea_cliff_ring"],
];

export const CLIFF_1907_EXIT_NODE = "act3_exit_1907_to_present";

/**
 * P0-1 save repair. Before the fix, the Oracle hand-off reply set the day and left 1907 itself, so
 * the exit beat (which needs the storm clock) could never complete: the sleuth stayed in the
 * parlor in 2026 daylight with the 1907 isolation still active, an empty objective list and the
 * ring spent. A save that hid the ring but never completed the exit is finished here: the exit
 * beat's effects apply, the isolation ends and the sleuth wakes in the sea cave, where the
 * stereoscope drops her in the normal flow.
 */
function repairStranded1907Exit(draft: Draft, index: StoryDagIndex): void {
  if (draft.completedSet.has(CLIFF_1907_EXIT_NODE) || !draft.everSet.has("hid_1907_ring_in_oracle")) return;
  const exit = index.nodesById.get(CLIFF_1907_EXIT_NODE);
  if (!exit || !exit.requiresNodeIds.every((id) => draft.completedSet.has(id))) return;
  draft.completedSet.add(exit.nodeId);
  draft.completed.push(exit.nodeId);
  draft.applyNode(exit);
  draft.syncClock();
  draft.events.push({ kind: "node_completed", nodeId: exit.nodeId });
  if (CANONICAL_ZONES[draft.zoneId].era === "1907") draft.zoneId = "zone_5a3_basalt_sea_cave";
}
