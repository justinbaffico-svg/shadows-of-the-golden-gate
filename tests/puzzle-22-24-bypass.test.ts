import { describe, expect, it } from "vitest";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { isHotspotEligible } from "../src/state/hotspots.js";
import { applyEffect, isNodeAvailable, setFlags } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";

const P22 = "puzzle_22_deepfake_foghorn_spectrogram";
const P24 = "puzzle_24_midnight_bay_radar_navigation";
const NODE_22 = "act4_puzzle_22_deepfake_spectrogram";
const NODE_24 = "act5_puzzle_24_midnight_radar_crossing";
const FUSE = "item_powerhouse_synchroscope_fuse";
const FUSE_NODE = "act5_recover_dropped_powerhouse_fuse";

function storyStore(stopBefore: string, zoneId: ZoneId): GameStore {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  const progress = buildPlaytestProgress(
    { id: "qa", title: "qa", description: "qa", stopBefore, zoneId, cameraNode: "", seenCinematics: [] },
    "amateur",
  );
  store.setState({ phase: "playing", progress });
  return store;
}

/** Click through lines and cinematics until the conversation offers `choiceId`, then pick it. */
function pickChoice(store: GameStore, choiceId: string): void {
  for (let guard = 0; guard < 300; guard += 1) {
    const state = store.getState();
    if (state.cinematic) { state.skipCinematic(); continue; }
    const dialogue = state.dialogue;
    if (!dialogue) throw new Error(`conversation ended before ${choiceId}`);
    if (dialogue.phase === "choices") {
      state.chooseDialogue(choiceId);
      store.getState().advanceDialogueLine();
      return;
    }
    state.advanceDialogueLine();
  }
  throw new Error(`never reached ${choiceId}`);
}

function drain(store: GameStore): void {
  for (let guard = 0; guard < 300 && (store.getState().cinematic || store.getState().dialogue); guard += 1) {
    const state = store.getState();
    if (state.activePuzzle) return;
    if (state.cinematic) state.skipCinematic();
    else if (state.dialogue?.phase === "choices") state.leaveDialogue();
    else state.advanceDialogueLine();
  }
}

/** Walk the Pier 43 alliance until Puzzle 24 is open (awaiting_puzzle). */
function launchRadarRun(): GameStore {
  const store = storyStore("act5_ally_with_dante_at_pier43", "zone_3b_pier43_boardwalk");
  expect(store.getState().startDialogueTree("tree_act5_pier43_dante_alliance", "world")).toBe(true);
  pickChoice(store, "present_full_exoneration_and_ask_for_launch");
  pickChoice(store, "launch_midnight_crossing_to_alcatraz");
  for (let guard = 0; guard < 20 && !store.getState().activePuzzle; guard += 1) {
    if (store.getState().cinematic) store.getState().skipCinematic();
    else store.getState().advanceDialogueLine();
  }
  return store;
}

describe("isNodeEvidenced: a puzzle node needs a real solve", () => {
  const puzzleNodes = STORY_INDEX.dag.nodes.filter((node: StoryDagNode) => node.kind === "puzzle" && node.puzzleId);

  it("covers every puzzle node in the story DAG", () => {
    expect(puzzleNodes.length).toBeGreaterThanOrEqual(20);
  });

  it.each(puzzleNodes.map((node) => [node.nodeId, node] as const))(
    "%s is not completed by its solved flag, its clues or its items alone",
    (_id, node) => {
      const store = storyStore(node.nodeId, node.zoneId);
      let progress = store.getState().progress;
      expect(progress.completedNodeIds).not.toContain(node.nodeId);
      progress = applyEffect(progress, {
        setFlags: node.setsFlags,
        grantItems: node.grantsItems,
        unlockClues: node.unlocksClues,
      }).progress;
      progress = setFlags(progress, node.setsFlags).progress;
      expect(progress.solvedPuzzleIds).not.toContain(node.puzzleId);
      expect(progress.completedNodeIds).not.toContain(node.nodeId);
    },
  );
});

describe("Puzzle 22 (deepfake spectrogram) cannot be auto-solved by the voicemail playback", () => {
  function playVoicemail(): GameStore {
    const store = storyStore("act4_puzzle_21_clipper_ship_safe", "zone_3d_chandlery_office");
    expect(store.getState().startDialogueTree("tree_act4_wharf_night_snoop_and_deepfake", "world")).toBe(true);
    pickChoice(store, "trace_spoofed_ais_and_crack_safe");
    expect(store.getState().activePuzzle?.puzzleId).toBe("puzzle_21_clipper_ship_safe");
    store.getState().completeActivePuzzle();
    drain(store);
    return store;
  }

  it("plays the voicemail without setting the Puzzle 22 flag, clue or node", () => {
    const store = playVoicemail();
    const { progress } = store.getState();
    expect(progress.solvedPuzzleIds).toContain("puzzle_21_clipper_ship_safe");
    expect(progress.zoneId).toBe("zone_1c_guest_bedroom");
    expect(progress.flags).not.toContain("solved_puzzle_22_deepfake_spectrogram");
    expect(JSON.stringify(progress.clues)).not.toContain("clue_spectrogram_presidio_foghorn_signature");
    expect(progress.solvedPuzzleIds).not.toContain(P22);
    expect(progress.completedNodeIds).not.toContain(NODE_22);
  });

  it("completes only after the spectrogram mini-game is solved in the guest bedroom", () => {
    const store = playVoicemail();
    expect(store.getState().openPuzzle(P22)).toBe(true);
    store.getState().completeActivePuzzle();
    const { progress } = store.getState();
    expect(progress.solvedPuzzleIds).toContain(P22);
    expect(progress.completedNodeIds).toContain(NODE_22);
    expect(progress.flags).toContain("solved_puzzle_22_deepfake_spectrogram");
    expect(JSON.stringify(progress.clues)).toContain("clue_spectrogram_presidio_foghorn_signature");
  });

  it("the Palace beat that needs Puzzle 22 stays locked until it is solved", () => {
    const store = playVoicemail();
    const beat = STORY_INDEX.nodesById.get("act4_palace_meet_mira_and_get_gobos")!;
    expect(store.getState().progress.completedNodeIds).not.toContain(beat.nodeId);
    expect(beat.requiresNodeIds).toContain(NODE_22);
  });
});

describe("Puzzle 24 (midnight radar run) cannot be skipped or auto-solved", () => {
  it("does not move to Alcatraz while the radar run is still open", () => {
    const store = launchRadarRun();
    const state = store.getState();
    expect(state.activePuzzle?.puzzleId).toBe(P24);
    expect(state.dialogue?.phase).toBe("awaiting_puzzle");
    expect(state.progress.zoneId).toBe("zone_3b_pier43_boardwalk");
  });

  it("closing the radar run (Esc) leaves the player on Pier 43 with nothing solved or granted", () => {
    const store = launchRadarRun();
    store.getState().closeActivePuzzle();
    const { progress, dialogue } = store.getState();
    expect(dialogue).toBeNull();
    expect(progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(progress.solvedPuzzleIds).not.toContain(P24);
    expect(progress.flags).not.toContain("solved_puzzle_24_midnight_radar");
    expect(progress.flags).not.toContain("arrived_alcatraz_midnight");
    expect(progress.inventory).not.toContain(FUSE);
    expect(progress.completedNodeIds).not.toContain(NODE_24);
  });

  it("abandoning the conversation mid-puzzle never travels to Alcatraz", () => {
    const store = launchRadarRun();
    store.getState().leaveDialogue();
    expect(store.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(store.getState().progress.completedNodeIds).not.toContain(NODE_24);
  });

  it("Alcatraz is blocked without the solve, and the dock conversation grants no crossing even if started directly", () => {
    const store = launchRadarRun();
    store.getState().closeActivePuzzle();
    expect(store.getState().travelTo("zone_7a_alcatraz_powerhouse")).toBe(false);
    expect(store.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(store.getState().startDialogueTree("tree_act5_alcatraz_radar_and_powerhouse", "world")).toBe(true);
    store.getState().skipDialogue();
    const { progress } = store.getState();
    expect(progress.flags).not.toContain("solved_puzzle_24_midnight_radar");
    expect(progress.flags).not.toContain("arrived_alcatraz_midnight");
    expect(progress.completedNodeIds).not.toContain(NODE_24);
    // The talk names the dock fuse (act5_powerhouse_003) and hands it over, but neither the fuse beat
    // nor the switchboard can be played before the crossing is solved (in play the talk's hotspot
    // waits for that solve).
    expect(progress.completedNodeIds).not.toContain(FUSE_NODE);
    expect(isNodeAvailable(progress, STORY_INDEX.nodesById.get("act5_puzzle_06_alcatraz_powerhouse")!)).toBe(false);
  });

  it("the dock conversation hotspot stays closed until the radar run is solved", () => {
    const dock = ZONE_SCENES.zone_7a_alcatraz_powerhouse!.hotspots.find(
      (hotspot) => hotspot.hotspotId === "hotspot_7a_dialogue_radar_and_powerhouse",
    )!;
    const store = launchRadarRun();
    store.getState().closeActivePuzzle();
    expect(isHotspotEligible(store.getState().progress, dock)).toBe(false);
  });

  it("solving the radar run completes the node and moves to Alcatraz; the fuse waits on the dock timbers", () => {
    const store = launchRadarRun();
    store.getState().completeActivePuzzle();
    const { progress } = store.getState();
    expect(progress.solvedPuzzleIds).toContain(P24);
    expect(progress.completedNodeIds).toContain(NODE_24);
    expect(progress.flags).toContain("solved_puzzle_24_midnight_radar");
    expect(progress.zoneId).toBe("zone_7a_alcatraz_powerhouse");
    // The culprits dropped it on the dock (act5_powerhouse_002): its own find, not the crossing's award.
    expect(progress.inventory).not.toContain(FUSE);
    expect(isNodeAvailable(progress, STORY_INDEX.nodesById.get(FUSE_NODE)!)).toBe(true);
    const fuse = ZONE_SCENES.zone_7a_alcatraz_powerhouse!.hotspots.find((hotspot) => hotspot.hotspotId === "hotspot_7a_item_synchroscope_fuse")!;
    expect(isHotspotEligible(progress, fuse)).toBe(true);
  });
});
