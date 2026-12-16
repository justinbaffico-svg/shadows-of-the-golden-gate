import type {
  DialogueChoice,
  DialogueEffect,
  DialogueNode,
  DialogueTree,
  SpokenLine,
} from "../contracts/dialogue.js";
import type { SoundCueId } from "../contracts/audio.js";
import type { PuzzleId } from "../contracts/puzzles.js";
import type { ZoneId } from "../contracts/zones.js";
import {
  applyEffect,
  enterZone,
  enterZoneAcrossEra,
  canEnterZone,
  completeDialogueTree,
  conditionMet,
  recordDialogueStep,
  type ProgressEvent,
  type ProgressState,
} from "./progression.js";
import { STORY_INDEX, type StoryDagIndex } from "./story-data.js";

/**
 * Pure branching-dialogue state machine over the locked `DialogueTree` contract.
 *
 * The HUD's Dialogue Panel and Sleuth Cell Phone both drive this; audio playback
 * (`SoundEngine.playVoiceLine`) is the caller's job and never changes the flow.
 */

export type DialogueSource = "world" | "phone" | "second_chance" | "cinematic";

export type DialoguePhase =
  /** Speaking `node.lines[lineIndex]`. */
  | "lines"
  /** Waiting for the player to pick from `availableChoices`. */
  | "choices"
  /** Speaking the picked choice's `playerLine` before its effects land. */
  | "player_line"
  /** Suspended while a script-triggered puzzle is open; resumes at `resumeNodeId`. */
  | "awaiting_puzzle"
  | "ended";

export interface DialogueSession {
  readonly treeId: string;
  readonly source: DialogueSource;
  readonly nodeId: string;
  readonly lineIndex: number;
  readonly phase: DialoguePhase;
  readonly pendingChoiceId?: string;
  readonly awaitingPuzzleId?: PuzzleId;
  /** Node to enter once the awaited puzzle is solved; `null` ends the conversation. */
  readonly resumeNodeId?: string | null;
  /** Zone the script asked to move to; honoured when the conversation ends or suspends. */
  readonly pendingZoneId?: ZoneId;
  /** True once the conversation reached a scripted exit (not an abort). */
  readonly completed: boolean;
}

export interface DialogueStep {
  readonly session: DialogueSession;
  readonly progress: ProgressState;
  readonly events: readonly ProgressEvent[];
  /** One-shot SFX requested by effects / choice hooks during this step. */
  readonly cues: readonly SoundCueId[];
}

export interface ChoiceView {
  readonly choice: DialogueChoice;
  /** Already picked earlier in this case; the HUD dims it. */
  readonly seen: boolean;
}

function nodeOf(tree: DialogueTree, nodeId: string): DialogueNode {
  const node = tree.nodes[nodeId];
  if (!node) throw new Error(`DialogueTree "${tree.treeId}" has no node "${nodeId}".`);
  return node;
}

export function currentNode(tree: DialogueTree, session: DialogueSession): DialogueNode {
  return nodeOf(tree, session.nodeId);
}

/** The line being spoken right now, or `null` while choosing / suspended / ended. */
export function currentLine(tree: DialogueTree, session: DialogueSession): SpokenLine | null {
  const node = currentNode(tree, session);
  if (session.phase === "lines") return node.lines[session.lineIndex] ?? null;
  if (session.phase === "player_line") {
    const choice = node.choices?.find((c) => c.choiceId === session.pendingChoiceId);
    return choice?.playerLine ?? null;
  }
  return null;
}

export function availableChoices(
  progress: ProgressState,
  tree: DialogueTree,
  session: DialogueSession,
): readonly ChoiceView[] {
  if (session.phase !== "choices") return [];
  const node = currentNode(tree, session);
  return (node.choices ?? [])
    .filter((choice) => conditionMet(progress, choice.condition))
    .map((choice) => ({
      choice,
      seen: progress.seenChoiceKeys.includes(`${tree.treeId}:${choice.choiceId}`),
    }));
}

interface Accumulator {
  progress: ProgressState;
  events: ProgressEvent[];
  cues: SoundCueId[];
  pendingZoneId: ZoneId | undefined;
  triggeredPuzzleId: PuzzleId | undefined;
}

/** True when `effect` starts an unsolved puzzle whose DAG beat is what opens the destination zone. */
function zoneOpenedByUnsolvedPuzzle(
  progress: ProgressState,
  effect: DialogueEffect,
  index: StoryDagIndex,
): boolean {
  const { triggerPuzzleId, transitionToZoneId } = effect;
  if (!triggerPuzzleId || !transitionToZoneId || progress.solvedPuzzleIds.includes(triggerPuzzleId)) {
    return false;
  }
  return index.dag.isolationRegions.some(
    (region) =>
      region.allowedZoneIds.includes(transitionToZoneId) &&
      index.dag.nodes.some(
        (node) => node.nodeId === region.entryNodeId && node.puzzleId === triggerPuzzleId,
      ),
  );
}

function applyScriptEffect(
  acc: Accumulator,
  effect: DialogueEffect | undefined,
  index: StoryDagIndex,
): void {
  if (!effect) return;
  const update = applyEffect(acc.progress, effect, index);
  acc.progress = update.progress;
  acc.events.push(...update.events);
  if (effect.sfxCue) acc.cues.push(effect.sfxCue);
  if (effect.transitionToZoneId && zoneOpenedByUnsolvedPuzzle(acc.progress, effect, index)) {
    // The puzzle itself opens that zone (Puzzle 24 -> Alcatraz): the move waits for the solve,
    // happening when the resumed conversation ends, and never on Esc.
    acc.pendingZoneId = effect.transitionToZoneId;
  } else if (effect.transitionToZoneId) {
    acc.pendingZoneId = effect.transitionToZoneId;
    const destination = effect.transitionToZoneId;
    const check = canEnterZone(acc.progress, destination, index);
    const moved = check.ok ? enterZone(acc.progress, destination, index)
      : check.reason === 'era' ? enterZoneAcrossEra(acc.progress, destination, index) : null;
    if (moved) {acc.progress = moved.progress; acc.events.push(...moved.events);}
  }
  if (effect.triggerPuzzleId) acc.triggeredPuzzleId = effect.triggerPuzzleId;
}

function enterNode(
  tree: DialogueTree,
  base: DialogueSession,
  nodeId: string,
  acc: Accumulator,
  index: StoryDagIndex,
): DialogueSession {
  const node = nodeOf(tree, nodeId);
  applyScriptEffect(acc, node.onEnterEffects, index);
  acc.progress = recordDialogueStep(acc.progress, {
    treeId: tree.treeId,
    nodeId,
    lineIds: node.lines.map((line) => line.lineId),
  });
  return {
    treeId: base.treeId,
    source: base.source,
    nodeId,
    lineIndex: 0,
    phase: "lines",
    completed: false,
    ...(acc.pendingZoneId ? { pendingZoneId: acc.pendingZoneId } : {}),
  };
}

function endSession(
  tree: DialogueTree,
  base: DialogueSession,
  acc: Accumulator,
  index: StoryDagIndex,
): DialogueSession {
  const update = completeDialogueTree(acc.progress, tree, index);
  acc.progress = update.progress;
  acc.events.push(...update.events);
  return {
    treeId: base.treeId,
    source: base.source,
    nodeId: base.nodeId,
    lineIndex: base.lineIndex,
    phase: "ended",
    completed: true,
    ...(acc.pendingZoneId ? { pendingZoneId: acc.pendingZoneId } : {}),
  };
}

/** Follow a resolved `next` pointer: enter the node, suspend for a puzzle, or finish. */
function follow(
  tree: DialogueTree,
  base: DialogueSession,
  nextNodeId: string | null,
  acc: Accumulator,
  index: StoryDagIndex,
): DialogueSession {
  if (acc.triggeredPuzzleId && !acc.progress.solvedPuzzleIds.includes(acc.triggeredPuzzleId)) {
    return {
      treeId: base.treeId,
      source: base.source,
      nodeId: base.nodeId,
      lineIndex: base.lineIndex,
      phase: "awaiting_puzzle",
      awaitingPuzzleId: acc.triggeredPuzzleId,
      resumeNodeId: nextNodeId,
      completed: false,
      ...(acc.pendingZoneId ? { pendingZoneId: acc.pendingZoneId } : {}),
    };
  }
  return nextNodeId === null
    ? endSession(tree, base, acc, index)
    : enterNode(tree, base, nextNodeId, acc, index);
}

function newAccumulator(progress: ProgressState, session?: DialogueSession): Accumulator {
  return {
    progress,
    events: [],
    cues: [],
    pendingZoneId: session?.pendingZoneId,
    triggeredPuzzleId: undefined,
  };
}

function step(acc: Accumulator, session: DialogueSession): DialogueStep {
  return { session, progress: acc.progress, events: acc.events, cues: acc.cues };
}

export function startDialogue(
  progress: ProgressState,
  tree: DialogueTree,
  source: DialogueSource,
  index: StoryDagIndex = STORY_INDEX,
): DialogueStep {
  const acc = newAccumulator(progress);
  const seed: DialogueSession = {
    treeId: tree.treeId,
    source,
    nodeId: tree.entryNodeId,
    lineIndex: 0,
    phase: "lines",
    completed: false,
  };
  return step(acc, enterNode(tree, seed, tree.entryNodeId, acc, index));
}

/**
 * Enter a tree directly at one node (a storyboard beat reached by a world hotspot instead of
 * the companion conversation). The node's own effects and follow-up pointers apply exactly as
 * they do when dialogue arrives there.
 */
export function startDialogueAtNode(
  progress: ProgressState,
  tree: DialogueTree,
  nodeId: string,
  source: DialogueSource,
  index: StoryDagIndex = STORY_INDEX,
): DialogueStep {
  const acc = newAccumulator(progress);
  const seed: DialogueSession = {
    treeId: tree.treeId,
    source,
    nodeId,
    lineIndex: 0,
    phase: "lines",
    completed: false,
  };
  return step(acc, enterNode(tree, seed, nodeId, acc, index));
}

/** Advance past the current spoken line (voice finished, or the player skipped it). */
export function advanceDialogue(
  progress: ProgressState,
  tree: DialogueTree,
  session: DialogueSession,
  index: StoryDagIndex = STORY_INDEX,
): DialogueStep {
  const acc = newAccumulator(progress, session);
  const node = currentNode(tree, session);

  if (session.phase === "lines") {
    if (session.lineIndex + 1 < node.lines.length) {
      return step(acc, { ...session, lineIndex: session.lineIndex + 1 });
    }
    if (node.choices && node.choices.length > 0) {
      // A hub always has an unconditional exit (contract). A non-hub node whose choices are
      // all condition-gated away simply ends, so a conversation can never strand the player.
      const choosing: DialogueSession = { ...session, phase: "choices" };
      if (availableChoices(progress, tree, choosing).length > 0) return step(acc, choosing);
      return step(acc, endSession(tree, session, acc, index));
    }
    return step(acc, follow(tree, session, node.autoAdvanceToNodeId ?? null, acc, index));
  }

  if (session.phase === "player_line") {
    const choice = node.choices?.find((c) => c.choiceId === session.pendingChoiceId);
    if (!choice) return step(acc, { ...session, phase: "choices" });
    return step(acc, resolveChoice(tree, session, choice, acc, index));
  }

  return step(acc, session);
}

function resolveChoice(
  tree: DialogueTree,
  session: DialogueSession,
  choice: DialogueChoice,
  acc: Accumulator,
  index: StoryDagIndex,
): DialogueSession {
  applyScriptEffect(acc, choice.effects, index);
  return follow(tree, session, choice.nextNodeId, acc, index);
}

export function chooseDialogueOption(
  progress: ProgressState,
  tree: DialogueTree,
  session: DialogueSession,
  choiceId: string,
  index: StoryDagIndex = STORY_INDEX,
): DialogueStep {
  const acc = newAccumulator(progress, session);
  if (session.phase !== "choices") return step(acc, session);
  const view = availableChoices(progress, tree, session).find((v) => v.choice.choiceId === choiceId);
  if (!view) return step(acc, session);
  const { choice } = view;

  acc.progress = recordDialogueStep(acc.progress, {
    treeId: tree.treeId,
    nodeId: session.nodeId,
    lineIds: choice.playerLine ? [choice.playerLine.lineId] : [],
    choiceId,
  });
  if (choice.sfxCue) acc.cues.push(choice.sfxCue);
  for (const hook of choice.sfxHooks ?? []) {
    if (hook.timing === "on_choice_select") acc.cues.push(hook.cueId);
  }

  if (choice.playerLine) {
    return step(acc, { ...session, phase: "player_line", pendingChoiceId: choiceId });
  }
  return step(acc, resolveChoice(tree, session, choice, acc, index));
}

/** The awaited puzzle was solved: continue where the script left off. */
export function resumeDialogueAfterPuzzle(
  progress: ProgressState,
  tree: DialogueTree,
  session: DialogueSession,
  index: StoryDagIndex = STORY_INDEX,
): DialogueStep {
  const acc = newAccumulator(progress, session);
  if (session.phase !== "awaiting_puzzle") return step(acc, session);
  const next = session.resumeNodeId ?? null;
  return step(
    acc,
    next === null ? endSession(tree, session, acc, index) : enterNode(tree, session, next, acc, index),
  );
}

/** Player backed out (Esc / Circle) or the awaited puzzle was abandoned. Nothing is completed. */
export function abortDialogue(session: DialogueSession): DialogueSession {
  return {
    treeId: session.treeId,
    source: session.source,
    nodeId: session.nodeId,
    lineIndex: session.lineIndex,
    phase: "ended",
    completed: false,
    ...(session.pendingZoneId && session.phase !== "awaiting_puzzle" ? { pendingZoneId: session.pendingZoneId } : {}),
  };
}
