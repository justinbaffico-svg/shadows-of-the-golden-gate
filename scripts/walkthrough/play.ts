/**
 * Plays the whole story through the real game store, one story beat at a time, using only the
 * hotspots, phone contacts, dialogue choices and clock the player has. Anything the walkthrough
 * says is therefore something the game accepted. Fails loudly if a beat cannot be performed.
 */
import { PHONE_FRIEND_CONTACT_IDS, type PhoneFriendContactId } from "../../src/contracts/characters.js";
import type { PuzzleId } from "../../src/contracts/puzzles.js";
import type { StoryDagNode } from "../../src/contracts/story-dag.js";
import { CANONICAL_ZONES, type LandmarkId, type TransitMode, type ZoneId } from "../../src/contracts/zones.js";
import { SF_TRANSIT_LANDMARK_PINS } from "../../src/art/plates/sf-transit-coordinates.js";
import { ZONE_SCENES } from "../../src/scenes/index.js";
import { LOC1_INTERACTION_HINTS } from "../../src/scenes/loc1_victorian/interaction-hints.js";
import type { HotspotAnchor3D } from "../../src/scenes/types.js";
import { getDialogueTree, getInspectionBark, selectPhoneTree } from "../../src/state/catalog.js";
import {
  advanceDialogue, availableChoices, chooseDialogueOption, resumeDialogueAfterPuzzle, startDialogue,
  type DialogueSession,
} from "../../src/state/dialogue-runner.js";
import { createGameStore, type GameStore } from "../../src/state/game-store.js";
import { isHotspotEligible } from "../../src/state/hotspots.js";
import {
  activeIsolationRegion, applyEffect, canEnterZone, dayNightBlock, canGrantItemFromWorld, canUnlockClueFromWorld,
  deriveObjectives, grantItem, isCaseClosed, solvePuzzle, unlockClue, unlockedLandmarks,
  type ProgressState,
} from "../../src/state/progression.js";
import { createMemorySaveStorage } from "../../src/state/save.js";
import { DIALOGUE_BEAT_TRIGGERS, STORY_INDEX } from "../../src/state/story-data.js";
import { streetExitTransitMode } from "../../src/state/transit.js";
import { transitDestinations } from "../../src/ui/transit-destinations.js";

const CLOCK_ZONE: ZoneId = STORY_INDEX.dag.reversibleDayNightClock.clockZoneId as ZoneId;

export type Hop =
  | { readonly kind: "walk"; readonly to: ZoneId }
  | { readonly kind: "map"; readonly to: ZoneId; readonly landmarkId: LandmarkId; readonly label: string; readonly mode: TransitMode }
  | { readonly kind: "exit"; readonly to: ZoneId; readonly hotspotId: string; readonly mode: TransitMode | undefined };

export type Action =
  | { readonly kind: "hotspot"; readonly hotspot: HotspotAnchor3D; readonly path: readonly Choice[] }
  | { readonly kind: "phone"; readonly contactId: PhoneFriendContactId; readonly path: readonly Choice[] }
  /** The beat is the day / night change itself. */
  | { readonly kind: "clock"; readonly to: "day" | "night"; readonly path: readonly Choice[] };

export interface Choice {
  readonly choiceId: string;
  readonly text: string;
}

export interface Step {
  readonly node: StoryDagNode;
  /** Set when the player has to change day / night before this step. */
  readonly clock: { readonly to: "day" | "night"; readonly route: readonly Hop[]; readonly via: "phone" | "clock" } | null;
  readonly route: readonly Hop[];
  readonly zoneId: ZoneId;
  /** The action performed. */
  readonly action: Action;
  /** Other hotspots in the room that finish the same beat just as well, with any replies needed. */
  readonly alternatives: readonly { readonly hotspot: HotspotAnchor3D; readonly path: readonly Choice[] }[];
  /** Replies still on screen when the beat finished that open a puzzle straight away. */
  readonly jumps: readonly { readonly text: string; readonly puzzleId: PuzzleId }[];
  /** A reply still on screen when the beat finished that also does the next step. */
  readonly nextReply?: string;
  /** A puzzle the action opened and the player solved as part of this step. */
  readonly puzzleId: PuzzleId | undefined;
  readonly before: ProgressState;
  readonly after: ProgressState;
  /** Beats completed by this step besides `node` (they need no step of their own). */
  readonly alsoCompleted: readonly StoryDagNode[];
}

function usableHotspots(progress: ProgressState, zoneId: ZoneId): readonly HotspotAnchor3D[] {
  const here = { ...progress, zoneId };
  return (ZONE_SCENES[zoneId]?.hotspots ?? []).filter(
    (hotspot) => isHotspotEligible(here, hotspot) && !LOC1_INTERACTION_HINTS[hotspot.hotspotId]?.(here, hotspot)?.refusal,
  );
}

/** Shortest way from where the sleuth stands, preferring the transit map for city travel. */
export function findRoute(progress: ProgressState, to: ZoneId): readonly Hop[] | null {
  if (progress.zoneId === to) return [];
  const queue: { zoneId: ZoneId; route: Hop[] }[] = [{ zoneId: progress.zoneId, route: [] }];
  const seen = new Set<ZoneId>([progress.zoneId]);
  while (queue.length > 0) {
    const { zoneId, route } = queue.shift()!;
    const here = { ...progress, zoneId };
    const landmark = CANONICAL_ZONES[zoneId].landmarkId;
    const transitions = usableHotspots(here, zoneId).flatMap((hotspot) =>
      hotspot.target.kind === "transition" ? [{ hotspot, to: hotspot.target.targetZoneId }] : []);
    const walks: Hop[] = transitions
      .filter((t) => CANONICAL_ZONES[t.to].landmarkId === landmark)
      .map((t) => ({ kind: "walk", to: t.to }));
    const rides: Hop[] = activeIsolationRegion(here) || here.era !== "2026" ? [] :
      transitDestinations(landmark, unlockedLandmarks(here)).map((destination) => ({
        kind: "map",
        to: SF_TRANSIT_LANDMARK_PINS[destination.landmarkId].entryZoneId,
        landmarkId: destination.landmarkId,
        label: destination.label,
        mode: destination.mode,
      }));
    const exits: Hop[] = transitions
      .filter((t) => CANONICAL_ZONES[t.to].landmarkId !== landmark)
      .map((t) => ({ kind: "exit", to: t.to, hotspotId: t.hotspot.hotspotId, mode: streetExitTransitMode(zoneId, t.to) }));
    for (const hop of [...walks, ...rides, ...exits]) {
      if (seen.has(hop.to) || !canEnterZone(here, hop.to).ok) continue;
      const next = [...route, hop];
      if (hop.to === to) return next;
      seen.add(hop.to);
      queue.push({ zoneId: hop.to, route: next });
    }
  }
  return null;
}

/** Click through voice lines, cutscenes and barks until the game waits for the player. */
export function settle(store: GameStore): void {
  for (let guard = 0; guard < 2000; guard += 1) {
    const state = store.getState();
    if (state.cinematic) state.skipCinematic();
    else if (state.examineSubject) state.closeExamine();
    else if (state.bark) state.dismissBark();
    else if (state.dialogue && (state.dialogue.phase === "lines" || state.dialogue.phase === "player_line")) {
      state.advanceDialogueLine();
    } else return;
  }
  throw new Error("The game never settled.");
}

interface OpenReplies {
  readonly progress: ProgressState;
  readonly session: DialogueSession;
}

/** Leave whatever conversation is still open. Returns a puzzle the script is waiting on. */
function finishConversation(store: GameStore, node: StoryDagNode, seen?: OpenReplies[]): PuzzleId | undefined {
  settle(store);
  const open = store.getState().dialogue;
  if (open?.phase === "choices") seen?.push({ progress: store.getState().progress, session: open });
  let solved: PuzzleId | undefined;
  const waiting = store.getState().activePuzzle?.puzzleId;
  if (waiting) {
    const done = store.getState().progress.completedNodeIds.includes(node.nodeId);
    const wanted = node.puzzleId === waiting || !done;
    if (wanted) {
      store.getState().completeActivePuzzle();
      solved = waiting;
      settle(store);
    } else store.getState().closeActivePuzzle();
  }
  if (store.getState().dialogue) store.getState().leaveDialogue();
  settle(store);
  return solved;
}

/** Fewest dialogue choices that make `node` complete, tried on the pure dialogue runner. */
function searchDialogue(progress: ProgressState, treeId: string, node: StoryDagNode, source: "world" | "phone"): Choice[] | null {
  const tree = getDialogueTree(treeId);
  if (!tree) return null;
  const done = (p: ProgressState) => p.completedNodeIds.includes(node.nodeId);
  const first = startDialogue(progress, tree, source);
  const queue: { progress: ProgressState; session: DialogueSession; path: Choice[] }[] = [
    { progress: first.progress, session: first.session, path: [] },
  ];
  const seen = new Set<string>();
  for (let guard = 0; queue.length > 0 && guard < 4000; guard += 1) {
    let { progress: p, session, path } = queue.shift()!;
    for (let line = 0; line < 200; line += 1) {
      if (done(p)) return path;
      if (session.phase === "lines" || session.phase === "player_line") {
        const next = advanceDialogue(p, tree, session);
        p = next.progress;
        session = next.session;
      } else if (session.phase === "awaiting_puzzle" && session.awaitingPuzzleId && session.awaitingPuzzleId === node.puzzleId) {
        p = solvePuzzle(p, session.awaitingPuzzleId).progress;
        const next = resumeDialogueAfterPuzzle(p, tree, session);
        p = next.progress;
        session = next.session;
      } else break;
    }
    if (done(p)) return path;
    if (session.phase !== "choices") continue;
    const key = `${session.nodeId}|${[...p.flags].sort()}|${[...p.clues].sort()}|${[...p.inventory].sort()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const { choice } of availableChoices(p, tree, session)) {
      const next = chooseDialogueOption(p, tree, session, choice.choiceId);
      queue.push({
        progress: next.progress,
        session: next.session,
        path: [...path, { choiceId: choice.choiceId, text: choice.text }],
      });
    }
  }
  return null;
}

/** Does using this hotspot once complete the beat? Returns the dialogue choices it takes. */
function hotspotCompletes(progress: ProgressState, hotspot: HotspotAnchor3D, node: StoryDagNode): Choice[] | null {
  const done = (p: ProgressState) => p.completedNodeIds.includes(node.nodeId);
  const { target } = hotspot;
  switch (target.kind) {
    case "exhibit":
      return target.recordsFlag && done(applyEffect(progress, { setFlags: [target.recordsFlag] }).progress) ? [] : null;
    case "clue":
      return canUnlockClueFromWorld(progress, target.clueId).allowed && done(unlockClue(progress, target.clueId).progress) ? [] : null;
    case "item":
      return canGrantItemFromWorld(progress, target.itemId).allowed && done(grantItem(progress, target.itemId).progress) ? [] : null;
    case "bark": {
      const bark = getInspectionBark(target.barkId);
      return bark && done(applyEffect(progress, bark.effects).progress) ? [] : null;
    }
    case "puzzle":
      return node.puzzleId === target.puzzleId ? [] : null;
    case "dialogue":
      return searchDialogue(progress, target.treeId, node, "world");
    case "transition":
      return node.kind === "era_transition" && CANONICAL_ZONES[target.targetZoneId].era !== progress.era ? [] : null;
  }
}

/** Which kind of hotspot to name first when several finish the same beat. */
const KIND_PREFERENCE: Readonly<Record<string, readonly HotspotAnchor3D["target"]["kind"][]>> = {
  dialogue: ["dialogue", "bark", "clue", "item", "puzzle", "exhibit", "transition"],
  day_night_shift: ["bark", "dialogue", "clue", "item", "puzzle", "exhibit", "transition"],
  other: ["puzzle", "item", "clue", "dialogue", "bark", "exhibit", "transition"],
};

function candidates(progress: ProgressState, zoneId: ZoneId, node: StoryDagNode) {
  const order = (KIND_PREFERENCE[node.kind] ?? KIND_PREFERENCE.other)!;
  const here = { ...progress, zoneId };
  return usableHotspots(here, zoneId)
    .map((hotspot) => ({ hotspot, path: hotspotCompletes(here, hotspot, node) }))
    .filter((c): c is { hotspot: HotspotAnchor3D; path: Choice[] } => c.path !== null)
    .sort((a, b) => order.indexOf(a.hotspot.target.kind) - order.indexOf(b.hotspot.target.kind) || a.path.length - b.path.length);
}

function phoneCandidate(progress: ProgressState, node: StoryDagNode): Action | null {
  const trigger = DIALOGUE_BEAT_TRIGGERS[node.nodeId];
  const contacts = trigger?.phoneContactId ? [trigger.phoneContactId] : PHONE_FRIEND_CONTACT_IDS;
  for (const contactId of contacts) {
    const tree = selectPhoneTree(progress, contactId);
    const path = tree && searchDialogue(progress, tree.treeId, node, "phone");
    if (path) return { kind: "phone", contactId, path };
  }
  return null;
}

function travel(store: GameStore, route: readonly Hop[], node: StoryDagNode): void {
  for (const hop of route) {
    const moved = store.getState().travelTo(hop.to, hop.kind === "map" || hop.kind === "exit" ? hop.mode : undefined);
    finishConversation(store, node);
    if (!moved) throw new Error(`Travel to ${hop.to} was refused before ${node.nodeId}.`);
  }
}

function goTo(store: GameStore, to: ZoneId, node: StoryDagNode): readonly Hop[] {
  const route = findRoute(store.getState().progress, to);
  if (!route) throw new Error(`No route from ${store.getState().progress.zoneId} to ${to} for ${node.nodeId}.`);
  travel(store, route, node);
  return route;
}

/** Once the clock is wound, the phone switches the time where you stand, when the place allows it. */
function shiftTime(store: GameStore, to: "day" | "night", node: StoryDagNode): { route: readonly Hop[]; via: "phone" | "clock" } {
  if (dayNightBlock(store.getState().progress, to) === null) {
    store.getState().shiftDayNight(to);
    settle(store);
    if (store.getState().progress.timeOfDay !== to) throw new Error(`The phone did not change the time to ${to}.`);
    return { route: [], via: "phone" };
  }
  return { route: setClock(store, to, node), via: "clock" };
}

export function setClock(store: GameStore, to: "day" | "night", node: StoryDagNode): readonly Hop[] {
  const route = goTo(store, CLOCK_ZONE, node);
  const clock = usableHotspots(store.getState().progress, CLOCK_ZONE).find(
    (hotspot) => hotspot.target.kind === "bark" && hotspot.target.barkId.includes("alarm_clock_ready"),
  );
  if (!clock) throw new Error(`The alarm clock is not usable before ${node.nodeId}.`);
  store.getState().interactHotspot(clock);
  store.getState().shiftDayNight(to);
  settle(store);
  if (store.getState().progress.timeOfDay !== to) throw new Error(`The clock did not change to ${to}.`);
  return route;
}

export function perform(store: GameStore, action: Exclude<Action, { kind: "clock" }>, node: StoryDagNode, seen: OpenReplies[]): PuzzleId | undefined {
  const state = store.getState();
  if (action.kind === "phone") {
    if (!state.callContact(action.contactId)) throw new Error(`Could not call ${action.contactId}.`);
  } else {
    const outcome = state.interactHotspot(action.hotspot);
    if (outcome === "blocked" || outcome === "ignored") {
      throw new Error(`${action.hotspot.hotspotId} was ${outcome} at ${node.nodeId}.`);
    }
  }
  let solved: PuzzleId | undefined;
  for (const choice of action.path) {
    settle(store);
    const waiting = store.getState().activePuzzle?.puzzleId;
    if (waiting) {
      store.getState().completeActivePuzzle();
      solved = waiting;
      settle(store);
    }
    if (store.getState().progress.completedNodeIds.includes(node.nodeId)) break;
    store.getState().chooseDialogue(choice.choiceId);
  }
  settle(store);
  const open = store.getState().activePuzzle?.puzzleId;
  if (open && !store.getState().progress.completedNodeIds.includes(node.nodeId)) {
    store.getState().completeActivePuzzle();
    solved = open;
  }
  return finishConversation(store, node, seen) ?? solved;
}

/** The next beat, following the story file's authored order among those open right now. */
function nextNode(progress: ProgressState): StoryDagNode {
  const objective = deriveObjectives(progress)[0];
  if (!objective) throw new Error("The story stalled: no open objective.");
  return STORY_INDEX.nodesById.get(objective.nodeId)!;
}

export interface PlayHooks {
  /** The sleuth has travelled and set the clock, and is about to do the step's action. */
  readonly onStepStart?: (store: GameStore, node: StoryDagNode, action: Action) => void;
  readonly onCaseClosed?: (store: GameStore) => void;
}

export function playStory(hooks: PlayHooks = {}): {
  readonly steps: readonly Step[];
  readonly openingNodes: readonly StoryDagNode[];
} {
  const store = createGameStore({
    services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() },
  });
  store.getState().newCase("amateur");
  settle(store);
  if (store.getState().dialogue) store.getState().leaveDialogue();
  settle(store);
  const nodesFor = (ids: readonly string[]) => ids.map((id) => STORY_INDEX.nodesById.get(id)!);
  const openingNodes = nodesFor(store.getState().progress.completedNodeIds);
  const steps: Step[] = [];

  while (!isCaseClosed(store.getState().progress)) {
    if (steps.length > STORY_INDEX.dag.nodes.length) throw new Error("The walkthrough looped.");
    const start = store.getState().progress;
    const node = nextNode(start);
    let clock: Step["clock"] = null;
    const wantTime = node.requiredTimeOfDay;
    if ((wantTime === "day" || wantTime === "night") && start.era === "2026" && start.timeOfDay !== wantTime) {
      clock = { to: wantTime, ...shiftTime(store, wantTime, node) };
    }

    // A beat that crosses eras happens in the room the sleuth must be standing in first.
    const phoneOnly = DIALOGUE_BEAT_TRIGGERS[node.nodeId]?.phoneContactId !== undefined;
    let route: readonly Hop[] = [];
    let action: Action | null = phoneOnly ? phoneCandidate(store.getState().progress, node) : null;
    let alternatives: Step["alternatives"] = [];
    const clockBeat = node.kind === "day_night_shift" && (node.setsTimeOfDay === "night" || node.setsTimeOfDay === "day")
      ? node.setsTimeOfDay : undefined;
    if (clockBeat) {
      route = goTo(store, CLOCK_ZONE, node);
      action = { kind: "clock", to: clockBeat, path: [] };
    }
    if (!action) {
      const nodeZone = node.zoneId as ZoneId;
      const sameEra = CANONICAL_ZONES[nodeZone].era === store.getState().progress.era;
      const zones: ZoneId[] = [];
      // A puzzle with a station right here is worked here (the bay crossing starts at the pier).
      const standing = store.getState().progress.zoneId;
      if (node.puzzleId && CANONICAL_ZONES[standing].landmarkId !== CANONICAL_ZONES[nodeZone].landmarkId) zones.push(standing);
      if (sameEra) zones.push(nodeZone);
      zones.push(store.getState().progress.zoneId);
      for (const zone of Object.keys(ZONE_SCENES) as ZoneId[]) {
        if (CANONICAL_ZONES[zone].landmarkId === CANONICAL_ZONES[nodeZone].landmarkId) zones.push(zone);
      }
      zones.push(...(Object.keys(ZONE_SCENES) as ZoneId[]));
      for (const zone of new Set(zones)) {
        const progress = store.getState().progress;
        if (!findRoute(progress, zone)) continue;
        const found = candidates(progress, zone, node);
        if (found.length === 0) continue;
        route = goTo(store, zone, node);
        // Arriving can change what is on offer (entry cutscenes), so look again.
        if (store.getState().progress.completedNodeIds.includes(node.nodeId)) break;
        const [best, ...rest] = candidates(store.getState().progress, zone, node);
        if (!best) continue;
        action = { kind: "hotspot", hotspot: best.hotspot, path: best.path };
        alternatives = rest.filter((c) => c.hotspot.target.kind !== "transition" && c.path.length <= 2);
        break;
      }
      action ??= phoneCandidate(store.getState().progress, node);
    }
    if (!action) throw new Error(`No way found to complete ${node.nodeId}.`);

    const before = store.getState().progress;
    const zoneId = before.zoneId;
    hooks.onStepStart?.(store, node, action);
    const open: OpenReplies[] = [];
    let puzzleId = node.puzzleId;
    if (action.kind === "clock") setClock(store, action.to, node);
    else puzzleId = perform(store, action, node, open) ?? node.puzzleId;
    if (action.kind === "hotspot" && action.hotspot.target.kind === "puzzle" && node.puzzleId) {
      if (store.getState().activePuzzle) store.getState().completeActivePuzzle();
      finishConversation(store, node);
    }
    const after = store.getState().progress;
    if (!after.completedNodeIds.includes(node.nodeId)) throw new Error(`The game did not accept the step for ${node.nodeId}.`);
    const alsoCompleted = nodesFor(
      after.completedNodeIds.filter((id) => id !== node.nodeId && !start.completedNodeIds.includes(id)),
    );
    const replies = open.flatMap(({ progress, session }) => {
      const tree = getDialogueTree(session.treeId)!;
      return availableChoices(progress, tree, session).map(({ choice }) => ({ progress, session, tree, choice }));
    });
    const jumps = replies.flatMap(({ choice }) =>
      choice.effects?.triggerPuzzleId ? [{ text: choice.text, puzzleId: choice.effects.triggerPuzzleId }] : []);
    const upcoming = isCaseClosed(after) ? undefined : nextNode(after);
    const nextReply = upcoming && replies.find(({ progress, session, tree, choice }) =>
      !choice.effects?.triggerPuzzleId &&
      chooseDialogueOption(progress, tree, session, choice.choiceId).progress.completedNodeIds.includes(upcoming.nodeId))?.choice.text;
    steps.push({
      node, clock, route, zoneId, action, alternatives, jumps, ...(nextReply ? { nextReply } : {}),
      puzzleId, before: start, after, alsoCompleted,
    });
  }
  hooks.onCaseClosed?.(store);
  return { steps, openingNodes };
}
