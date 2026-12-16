import { describe, expect, it } from "vitest";
import type { SleuthMode } from "../src/contracts/puzzles.js";
import { cinematicBeats, shotForFraction } from "../src/cinematics/timeline.js";
import { CINEMATICS, STORYBOARD_IDS, getCinematic } from "../src/data/cinematics/index.js";
import { createGameStore, type GameStore, type NavBridge } from "../src/state/game-store.js";
import { getDialogueTree } from "../src/state/catalog.js";
import { advanceDialogue, currentLine, startDialogue } from "../src/state/dialogue-runner.js";
import { createInitialProgress } from "../src/state/progression.js";
import { createMemorySaveStorage, readSave } from "../src/state/save.js";

const TREE = "act1_opening_case_desk_and_arrival";
const OPENING_LINES = Array.from({ length: 6 }, (_, n) => `act1_opening_${String(n + 1).padStart(3, "0")}`);
const NOW = new Date("2026-11-13T00:00:00.000Z");

function fixture(mode: "classic" | "free" = "classic") {
  const storage = createMemorySaveStorage();
  const cues: string[] = [];
  const handoffs: unknown[] = [];
  let navState = { zoneId: "zone_1a_parlor", nodeId: "parlor_entry_foyer", mode };
  const nav: NavBridge = {
    snapshot: () => navState,
    restore: value => { navState = value as typeof navState; },
    handoff: (zoneId, nodeId, nextMode) => {
      navState = { zoneId, nodeId, mode: nextMode };
      handoffs.push(navState);
    },
  };
  const store = createGameStore({ services: { storage, nav, playCue: cue => cues.push(cue), now: () => NOW } });
  store.getState().reportEngine({ navMode: mode });
  return { store, storage, cues, handoffs, nav };
}

/** Feed actual voice-completion events in order, with no shortcut through skip. */
function playToHandoff(store: GameStore): string[] {
  const heard: string[] = [];
  for (let guard = 0; guard < 1000; guard++) {
    const playback = store.getState().cinematic;
    if (!playback) return heard;
    const beat = cinematicBeats(playback.definition)[playback.beatIndex];
    expect(beat, "Every live beat resolves").toBeDefined();
    if (beat?.lineId) {
      const session = store.getState().dialogue!;
      const tree = getDialogueTree(session.treeId)!;
      expect(currentLine(tree, session)?.lineId).toBe(beat.lineId);
      heard.push(beat.lineId);
    }
    store.getState().advanceCinematicBeat(playback.token, playback.beatIndex);
  }
  throw new Error("Cinematic failed to reach its authored handoff");
}

/** Original runner remains the independent authority for effects, history and choices. */
function originalOpeningAtChoices(sleuthMode: SleuthMode) {
  const tree = getDialogueTree(TREE)!;
  let step = startDialogue(createInitialProgress(sleuthMode), tree, "cinematic");
  for (let guard = 0; guard < 20 && step.session.phase !== "choices"; guard++) {
    step = advanceDialogue(step.progress, tree, step.session);
  }
  expect(step.session.phase).toBe("choices");
  return step;
}

function chooseAndFinish(store: GameStore, choiceId = "focus_smashed_case") {
  store.getState().chooseDialogue(choiceId);
  expect(store.getState().dialogue?.phase).toBe("player_line");
  store.getState().advanceDialogueLine();
  expect(store.getState().dialogue?.nodeId).toBe("opening_parlor_ready_exit");
  store.getState().advanceDialogueLine();
  expect(store.getState().dialogue).toBeNull();
}

describe("Step 3.5 Director handoff and effect parity", () => {
  for (const sleuthMode of ["amateur", "master"] as const) {
    for (const navMode of ["classic", "free"] as const) {
      it(`${sleuthMode}/${navMode}: playback and skip preserve the original C1 choices, effects and autosave`, () => {
        const normal = fixture(navMode), skipped = fixture(navMode);
        normal.store.getState().newCase(sleuthMode);
        skipped.store.getState().newCase(sleuthMode);
        expect(normal.store.getState().cinematic?.definition.id).toBe("C1");
        expect(normal.storage.read("autosave")).toBeNull();
        expect(playToHandoff(normal.store)).toEqual(OPENING_LINES);
        skipped.store.getState().skipCinematic();
        const a = normal.store.getState(), b = skipped.store.getState();
        const authority = originalOpeningAtChoices(sleuthMode);
        expect(a.progress).toEqual(authority.progress);
        expect(a.dialogue).toEqual(authority.session);
        expect(b.progress).toEqual(a.progress);
        expect(b.dialogue).toEqual(a.dialogue);
        expect(normal.cues).toEqual(skipped.cues);
        expect(a.cinematic).toBeNull();
        expect(a.seenCinematics).toEqual(["C1"]);
        expect(normal.handoffs).toEqual([{ zoneId: "zone_1a_parlor", nodeId: "parlor_center_rug", mode: navMode }]);
        expect(skipped.handoffs).toEqual(normal.handoffs);
        expect(readSave(normal.storage, "autosave")).toEqual(readSave(skipped.storage, "autosave"));
        expect(readSave(normal.storage, "autosave")?.dialogue?.phase).toBe("choices");
        expect(a.progress.dialogueHistory.filter(entry => entry.treeId === TREE).map(entry => entry.nodeId))
          .toEqual(["opening_case_desk_letter", "opening_alamo_twilight_arrival", "opening_parlor_threshold_assessment"]);
        chooseAndFinish(normal.store);
        chooseAndFinish(skipped.store);
        expect(normal.store.getState().progress).toEqual(skipped.store.getState().progress);
        expect(readSave(normal.storage, "autosave")).toEqual(readSave(skipped.storage, "autosave"));
        expect(normal.store.getState().progress.completedTreeIds).toContain(TREE);
        expect(normal.store.getState().toasts.some(toast => toast.text === "Inspect the smashed display case.")).toBe(true);
        expect(normal.nav.snapshot()).toEqual({ zoneId: "zone_1a_parlor", nodeId: "parlor_center_rug", mode: navMode });
      });
    }
  }

  it("keeps the contractor choice and its original spoken player line", () => {
    const { store } = fixture();
    store.getState().newCase("amateur");
    store.getState().skipCinematic();
    chooseAndFinish(store, "focus_contractor_and_layout");
    const history = store.getState().progress.dialogueHistory;
    expect(history.some(entry => entry.choiceId === "focus_contractor_and_layout" && entry.lineIds.includes("act1_opening_008"))).toBe(true);
    expect(history.some(entry => entry.nodeId === "opening_parlor_ready_exit" && entry.lineIds.includes("act1_opening_009"))).toBe(true);
  });

  it("ignores duplicate completion callbacks and callbacks from a prior playback", () => {
    const { store } = fixture();
    store.getState().newCase("amateur");
    const original = store.getState().cinematic!;
    store.getState().advanceCinematicBeat(original.token, original.beatIndex);
    const afterFirst = store.getState().cinematic;
    store.getState().advanceCinematicBeat(original.token, original.beatIndex);
    expect(store.getState().cinematic).toBe(afterFirst);
    store.getState().skipCinematic();
    const progress = store.getState().progress;
    store.getState().advanceCinematicBeat(original.token, 7);
    store.getState().setCinematicShot(original.token, 8);
    store.getState().skipCinematic();
    expect(store.getState().progress).toBe(progress);
    expect(store.getState().seenCinematics).toEqual(["C1"]);
    store.getState().newCase("amateur");
    const second = store.getState().cinematic;
    store.getState().advanceCinematicBeat(original.token, 0);
    expect(store.getState().cinematic).toBe(second);
  });

  it("does not lose the threshold choice list when loading the cinematic autosave", () => {
    const { store, storage } = fixture("free");
    store.getState().newCase("master");
    store.getState().skipCinematic();
    const saved = readSave(storage, "autosave")!;
    const restored = createGameStore({ services: { storage } });
    expect(restored.getState().loadSlot("autosave")).toBe(true);
    expect(restored.getState().cinematic).toBeNull();
    expect(restored.getState().dialogue).toEqual(saved.dialogue);
    expect(restored.getState().seenCinematics).toEqual(["C1"]);
    chooseAndFinish(restored);
    expect(restored.getState().progress.completedTreeIds).toContain(TREE);
  });

  it("locks HUD panels and world interactions during shots", () => {
    const { store } = fixture();
    store.getState().newCase("amateur");
    store.getState().openPanel("notebook");
    store.getState().togglePanel("settings");
    expect(store.getState().panel).toBeNull();
    expect(store.getState().interactHotspot({ hotspotId: "qa-no-world-input", position: [0, 0, 0], interactionRadiusMeters: 10,
      target: { kind: "transition", targetZoneId: "zone_1c_guest_bedroom" } })).toBe("ignored");
    expect(store.getState().progress.zoneId).toBe("zone_1a_parlor");
  });

  it("shares the threshold voice once while switching its two authored camera shots", () => {
    const definition = getCinematic("C1")!;
    const beats = cinematicBeats(definition);
    expect(beats.filter(beat => beat.lineId === "act1_opening_006")).toHaveLength(1);
    const beatIndex = beats.findIndex(beat => beat.lineId === "act1_opening_006");
    const shotIndices = beats[beatIndex]!.shotIndices;
    expect(shotIndices).toHaveLength(2);
    const playback = { definition, token: 1, beatIndex, shotIndex: shotIndices[0]!, visualZoneId: "zone_1a_parlor" as const,
      shotStartedAt: 0, returnMode: "classic" as const };
    expect(shotForFraction(playback, 0.49)).toBe(shotIndices[0]);
    expect(shotForFraction(playback, 0.5)).toBe(shotIndices[1]);
    expect(shotForFraction(playback, 1)).toBe(shotIndices[1]);
  });
});


describe("Authored cinematic traversal parity", () => {
  for (const definition of CINEMATICS.filter(item => item.treeId && item.startNodeId && item.id !== "C1")) {
    it(`${definition.id}: original node lines, effects and autosave match a full skip`, () => {
      const tree = getDialogueTree(definition.treeId!)!;
      const source = createInitialProgress("amateur");
      const progress = { ...source, zoneId: tree.zoneId, era: tree.era };
      const entry = startDialogue(progress, { ...tree, entryNodeId: definition.startNodeId! }, "world");
      const normal = fixture("free"), skipped = fixture("free");
      for (const test of [normal, skipped]) {
        // This fixture teleports the progress state; keep the other storyboards' hotspot triggers out of it.
        test.store.setState({ phase: "playing", progress: entry.progress, dialogue: entry.session,
          seenCinematics: [...STORYBOARD_IDS].filter(id => id !== definition.id) });
        test.store.getState().startCinematic(definition);
      }
      const expectedLines = cinematicBeats(definition).flatMap(beat => beat.lineId ? [beat.lineId] : []);
      expect(playToHandoff(normal.store)).toEqual(expectedLines);
      skipped.store.getState().skipCinematic();
      const a = normal.store.getState(), b = skipped.store.getState();
      expect(a.progress).toEqual(b.progress);
      expect(a.dialogue).toEqual(b.dialogue);
      expect(a.phase).toBe(b.phase);
      expect(a.seenCinematics).toEqual(b.seenCinematics);
      expect(normal.cues).toEqual(skipped.cues);
      expect(normal.handoffs).toEqual(skipped.handoffs);
      expect(readSave(normal.storage, "autosave")).toEqual(readSave(skipped.storage, "autosave"));
      for (const nodeId of definition.nodeIds ?? []) {
        expect(a.progress.dialogueHistory.filter(record => record.treeId === definition.treeId && record.nodeId === nodeId && !record.choiceId)).toHaveLength(1);
      }
      if (definition.id === "C6") {
        expect(a.dialogue?.nodeId).toBe("lidar_workbench_hub");
        expect(a.dialogue?.source).toBe("world");
        expect(a.dialogue?.phase).toBe("lines");
        expect(currentLine(tree, a.dialogue!)?.lineId).toBe(tree.nodes.lidar_workbench_hub?.lines[0]?.lineId);
      }
      if (definition.id === "C10") {
        expect(a.dialogue?.treeId).toBe("tree_act5_sunny_alamo_epilogue");
        expect(a.dialogue?.nodeId).toBe("epilogue_sunlit_parlor_reunion");
        expect(a.dialogue?.source).toBe("world");
        expect(a.dialogue?.phase).toBe("lines");
      }
      if (definition.id === "C11") expect(a.phase).toBe("title");
    });
  }
});
