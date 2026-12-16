import { describe, expect, it } from "vitest";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import { CANONICAL_ZONES } from "../src/contracts/zones.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { applyEffect, canEnterZone, completeDialogueTree, createInitialProgress, deriveObjectives, enterZone, enterZoneAcrossEra, grantItem, isCaseClosed, setDayNight, solvePuzzle, unlockClue, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage, readSave } from "../src/state/save.js";
import { DIALOGUE_BEAT_TRIGGERS, STORY_INDEX } from "../src/state/story-data.js";

/** Follow actual reachable DAG objectives to a fixture, instead of granting all flags. */
function performBeat(progress: ProgressState, node: StoryDagNode): ProgressState {
  let p = progress;
  if (node.kind === "era_transition" && CANONICAL_ZONES[node.zoneId].era !== p.era) {
    const moved = enterZoneAcrossEra(p, node.zoneId);
    if (!moved) throw new Error(`Unreachable era transition: ${node.nodeId}`);
    return moved.progress;
  }
  if (p.zoneId !== node.zoneId) {
    if (!canEnterZone(p, node.zoneId).ok) throw new Error(`Unreachable fixture zone: ${node.zoneId}`);
    p = enterZone(p, node.zoneId).progress;
  }
  if (node.kind === "puzzle" && node.puzzleId) return solvePuzzle(p, node.puzzleId).progress;
  const trigger = DIALOGUE_BEAT_TRIGGERS[node.nodeId];
  if (trigger) return completeDialogueTree(p, { treeId: trigger.treeIds[0]! }).progress;
  if (node.nodeId === "act4_shift_to_gaslit_night") return setDayNight(p, "night").progress;
  if (node.kind === "dialogue") return applyEffect(p, { setFlags: node.setsFlags }).progress;
  if (node.grantsItems[0]) return grantItem(p, node.grantsItems[0]).progress;
  if (node.unlocksClues[0]) return unlockClue(p, node.unlocksClues[0]).progress;
  return applyEffect(p, { setFlags: node.setsFlags.slice(0, 1) }).progress;
}
function beforeBeat(stopBefore: string): ProgressState {
  let progress = createInitialProgress("amateur");
  for (let guard = 0; guard < 500 && !isCaseClosed(progress); guard++) {
    const objective = deriveObjectives(progress)[0];
    if (!objective) throw new Error("Fixture has no reachable objective");
    if (objective.nodeId === stopBefore) return progress;
    const next = performBeat(progress, STORY_INDEX.nodesById.get(objective.nodeId)!);
    if (next.completedNodeIds.length === progress.completedNodeIds.length) throw new Error(`Fixture stuck at ${objective.nodeId}`);
    progress = next;
  }
  throw new Error(`Fixture did not reach ${stopBefore}`);
}
function finishLines(store: GameStore) {
  for (let guard = 0; guard < 20; guard++) {
    const state = store.getState();
    if (!state.dialogue || !["lines", "player_line"].includes(state.dialogue.phase) || state.cinematic) return;
    state.advanceDialogueLine();
  }
}
function finishCinematic(store: GameStore, skip: boolean) {
  const token = store.getState().cinematic?.token;
  if (skip) store.getState().skipCinematic();
  else for (let guard = 0; guard < 100; guard++) {
    const playback = store.getState().cinematic;
    if (!playback || playback.token !== token) break;
    store.getState().advanceCinematicBeat(playback.token, playback.beatIndex);
  }
}

describe("Step 3.5 story bridge ordering and durable handoffs", () => {
  for (const skip of [false, true]) it(`B3 crosses before Puzzle 24 (${skip ? "skip" : "play"}) and reload resumes the original puzzle`, () => {
    const storage = createMemorySaveStorage();
    const store = createGameStore({ services: { storage } });
    const ready = beforeBeat("act5_ally_with_dante_at_pier43");
    const progress = enterZone(ready, "zone_3b_pier43_boardwalk").progress;
    store.setState({ phase: "playing", progress, seenCinematics: ["C1", "A2", "A3", "A4", "B2"] });
    expect(store.getState().startDialogueTree("tree_act5_pier43_dante_alliance", "world")).toBe(true);
    finishLines(store);
    store.getState().chooseDialogue("present_full_exoneration_and_ask_for_launch");
    finishLines(store);
    expect(store.getState().progress.completedNodeIds).toContain("act5_ally_with_dante_at_pier43");
    expect(store.getState().dialogue?.nodeId).toBe("dante_vindicated_and_preps_launch");
    expect(store.getState().dialogue?.phase).toBe("choices");
    store.getState().chooseDialogue("launch_midnight_crossing_to_alcatraz");
    finishLines(store);
    expect(store.getState().cinematic?.definition.id).toBe("B3");
    expect(store.getState().activePuzzle).toBeNull();
    expect(store.getState().dialogue?.phase).toBe("awaiting_puzzle");
    finishCinematic(store, skip);
    expect(store.getState().cinematic).toBeNull();
    expect(store.getState().activePuzzle?.puzzleId).toBe("puzzle_24_midnight_bay_radar_navigation");
    expect(store.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(store.getState().progress.solvedPuzzleIds).not.toContain("puzzle_24_midnight_bay_radar_navigation");
    expect(readSave(storage, "autosave")?.seenCinematics).toContain("B3");
    const restored = createGameStore({ services: { storage } });
    expect(restored.getState().loadSlot("autosave")).toBe(true);
    expect(restored.getState().cinematic).toBeNull();
    expect(restored.getState().activePuzzle?.puzzleId).toBe("puzzle_24_midnight_bay_radar_navigation");
    restored.getState().completeActivePuzzle();
    expect(restored.getState().progress.solvedPuzzleIds).toContain("puzzle_24_midnight_bay_radar_navigation");
    expect(restored.getState().dialogue).toBeNull();
    expect(restored.getState().progress.zoneId).toBe("zone_7a_alcatraz_powerhouse");
  });

  it("retains the first transit vignette when an act card is queued on the same zone entry", () => {
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.setState({ phase: "playing", progress: beforeBeat("act2_inspect_presidio_battery_overlook"), seenCinematics: ["C1"] });
    expect(store.getState().travelTo("zone_3a_cable_turnaround", "powell_hyde_cable_car")).toBe(true);
    const seen: string[] = [];
    for (let guard = 0; guard < 5 && store.getState().cinematic; guard++) {
      const playback = store.getState().cinematic!;
      seen.push(playback.definition.id);
      if (playback.definition.id.startsWith("B1:")) expect(playback.definition.shots[0]?.durationMs).toBe(4000);
      store.getState().skipCinematic();
    }
    expect(seen).toContain("A2");
    expect(seen).toContain("B1:powell_hyde_cable_car");
    expect(store.getState().seenCinematics).toContain("B1:powell_hyde_cable_car");
    store.getState().travelTo("zone_1a_parlor", "powell_hyde_cable_car");
    expect(store.getState().cinematic?.definition.id).toBe("B1:powell_hyde_cable_car");
    expect(store.getState().cinematic?.definition.shots[0]?.durationMs).toBe(1500);
  });

  it("reloads the Second Chance screen after its stinger autosave and preserves rewind", () => {
    const storage = createMemorySaveStorage();
    const store = createGameStore({ services: { storage } });
    store.setState({ phase: "playing", progress: beforeBeat("act2_puzzle_10_magazine_escape"), seenCinematics: ["C1", "A2", "B2"] });
    expect(store.getState().openPuzzle("puzzle_10_powder_magazine_escape")).toBe(true);
    const snapshot = store.getState().secondChance!;
    store.getState().failActivePuzzle();
    expect(store.getState().cinematic?.definition.id).toBe("S2");
    store.getState().skipCinematic();
    const failure = store.getState().secondChanceFailure;
    expect(failure).not.toBeNull();
    const restored = createGameStore({ services: { storage } });
    expect(restored.getState().loadSlot("autosave")).toBe(true);
    expect(restored.getState().secondChanceFailure).toEqual(failure);
    expect(restored.getState().rewindSecondChance()).toBe(true);
    expect(restored.getState().secondChanceFailure).toBeNull();
    expect(restored.getState().progress).toEqual(snapshot.progress);
  });
});
