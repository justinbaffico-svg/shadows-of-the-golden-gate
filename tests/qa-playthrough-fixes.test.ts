import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import type { HotspotAnchor3D } from "../src/scenes/types.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import type { ItemId } from "../src/contracts/items.js";
import type { PuzzleId } from "../src/contracts/puzzles.js";
import type { StateFlagId } from "../src/contracts/flags.js";
import { createGameStore } from "../src/state/game-store.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { createInitialProgress, learnClueFromDocument } from "../src/state/progression.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { isHotspotEligible } from "../src/state/hotspots.js";
import { getDialogueTree } from "../src/state/catalog.js";
import { IN_WORLD_DOCUMENTS } from "../src/data/scripts/documents/index.js";
import { createMemorySaveStorage } from "../src/state/save.js";

type Store = ReturnType<typeof createGameStore>;

/** A fresh store whose case has walked the story right up to `stopBefore`, standing in `zoneId`. */
function storyStore(stopBefore: string, zoneId: ZoneId): Store {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  const progress = buildPlaytestProgress(
    { id: "qa", title: "qa", description: "qa", stopBefore, zoneId, cameraNode: "", seenCinematics: [] },
    "amateur",
  );
  store.setState({ phase: "playing", progress });
  return store;
}

/** Start `treeId` and click through lines (and any cinematic) until `choiceId` is picked and spoken. */
function chooseInTree(store: Store, treeId: string, choiceId: string): void {
  expect(store.getState().startDialogueTree(treeId, "world")).toBe(true);
  for (let guard = 0; guard < 200; guard += 1) {
    const state = store.getState();
    const dialogue = state.dialogue;
    if (!dialogue) throw new Error(`${treeId}: conversation ended before ${choiceId}`);
    if (dialogue.phase === "choices") {
      state.chooseDialogue(choiceId);
      const after = store.getState().dialogue;
      if (after?.phase !== "player_line" || after.pendingChoiceId !== choiceId) {
        throw new Error(`${treeId}: ${choiceId} is not available at ${dialogue.nodeId}`);
      }
      store.getState().advanceDialogueLine();
      return;
    }
    if (state.cinematic) state.skipCinematic();
    else state.advanceDialogueLine();
  }
  throw new Error(`${treeId}: never reached ${choiceId}`);
}

interface PuzzleChoiceCase {
  readonly finding: string;
  readonly stopBefore: string;
  readonly zoneId: ZoneId;
  readonly treeId: string;
  readonly choiceId: string;
  readonly puzzleId: PuzzleId;
  readonly solvedFlag: StateFlagId;
  readonly consumed?: ItemId;
  /** The node the conversation resumes into once the puzzle is solved. */
  readonly resumeNodeId: string;
  /** Effects the old choice applied up front, which must now arrive only after the solve. */
  readonly afterSolve?: { readonly zoneId?: ZoneId; readonly cleared?: StateFlagId; readonly granted?: ItemId };
}

function expectChoiceOpensPuzzle(spec: PuzzleChoiceCase): void {
  // Backing out of the puzzle leaves everything as it was.
  const store = storyStore(spec.stopBefore, spec.zoneId);
  const before = store.getState().progress;
  if (spec.consumed) expect(before.inventory).toContain(spec.consumed);
  chooseInTree(store, spec.treeId, spec.choiceId);
  let state = store.getState();
  expect(state.activePuzzle?.puzzleId).toBe(spec.puzzleId);
  expect(state.dialogue?.phase).toBe("awaiting_puzzle");
  expect(state.progress.flags).not.toContain(spec.solvedFlag);
  expect(state.progress.solvedPuzzleIds).not.toContain(spec.puzzleId);
  if (spec.consumed) expect(state.progress.inventory).toContain(spec.consumed);
  expect(state.cinematic).toBeNull();
  state.closeActivePuzzle();
  state = store.getState();
  expect(state.activePuzzle).toBeNull();
  expect(state.dialogue).toBeNull();
  expect(state.progress.flags).toEqual(before.flags);
  expect(state.progress.inventory).toEqual(before.inventory);
  expect(state.progress.solvedPuzzleIds).toEqual(before.solvedPuzzleIds);
  expect(state.progress.completedNodeIds).toEqual(before.completedNodeIds);

  // Solving it sets the flag, consumes the item and resumes into the cinematic.
  chooseInTree(store, spec.treeId, spec.choiceId);
  expect(store.getState().activePuzzle?.puzzleId).toBe(spec.puzzleId);
  store.getState().completeActivePuzzle();
  state = store.getState();
  expect(state.progress.flags).toContain(spec.solvedFlag);
  expect(state.progress.solvedPuzzleIds).toContain(spec.puzzleId);
  if (spec.consumed) expect(state.progress.inventory).not.toContain(spec.consumed);
  const resumed = state.cinematic?.definition.startNodeId ?? state.dialogue?.nodeId;
  expect(state.dialogue?.nodeId ?? resumed).toBe(spec.resumeNodeId);
  if (spec.afterSolve?.zoneId) expect(state.progress.zoneId).toBe(spec.afterSolve.zoneId);
  if (spec.afterSolve?.cleared) expect(state.progress.flags).not.toContain(spec.afterSolve.cleared);
  if (spec.afterSolve?.granted) expect(state.progress.inventory).toContain(spec.afterSolve.granted);
}

const PUZZLE_CHOICES: readonly PuzzleChoiceCase[] = [
  {
    finding: "QA-13 rotunda chimes",
    stopBefore: "act4_puzzle_12_whispering_rotunda_resonance",
    zoneId: "zone_6b_whispering_rotunda",
    treeId: "tree_act4_whispering_rotunda_and_drone_escape",
    choiceId: "mount_and_strike_1915_brass_chimes",
    puzzleId: "puzzle_12_whispering_rotunda_resonance",
    solvedFlag: "solved_puzzle_12_rotunda_resonance",
    consumed: "item_1915_brass_exposition_chimes",
    // The chord slides the urn aside; the ring and the C9 ambush wait in the chamber itself.
    resumeNodeId: "sub_plinth_urn_reveal",
  },
  {
    finding: "QA-14 citadel assay vault",
    stopBefore: "act5_puzzle_13_assay_triad_vault_finale",
    zoneId: "zone_7c_brick_citadel_vault",
    treeId: "tree_act5_citadel_vault_showdown",
    choiceId: "solve_assay_and_triad_vault_finale",
    puzzleId: "puzzle_13_assay_balance_triad_vault",
    solvedFlag: "solved_puzzle_13_assay_triad_vault",
    consumed: "item_1854_octagonal_gold_slugs",
    resumeNodeId: "treasury_opened_and_culprits_arrested",
    afterSolve: { zoneId: "zone_1a_parlor" },
  },
  {
    finding: "QA-14 class: powerhouse manifold",
    stopBefore: "act5_puzzle_06_alcatraz_powerhouse",
    zoneId: "zone_7a_alcatraz_powerhouse",
    treeId: "tree_act5_alcatraz_radar_and_powerhouse",
    choiceId: "synchronize_three_phase_powerhouse",
    puzzleId: "puzzle_06_alcatraz_powerhouse_manifold",
    solvedFlag: "solved_puzzle_06_alcatraz_powerhouse",
    consumed: "item_powerhouse_synchroscope_fuse",
    resumeNodeId: "powerhouse_energized_transition",
    afterSolve: { zoneId: "zone_7b_cellhouse_broadway" },
  },
  {
    finding: "QA-14 class: pavilion tensor firewall",
    stopBefore: "act4_puzzle_23_pythia_tensor_terminal",
    zoneId: "zone_6a_lagoon_pavilion",
    treeId: "tree_act4_vip_pavilion_terminal_snoop",
    choiceId: "breach_pythia_tensor_firewall",
    puzzleId: "puzzle_23_pythia_tensor_firewall",
    solvedFlag: "solved_puzzle_23_pythia_firewall",
    resumeNodeId: "deepfake_pipeline_and_pact_reveal",
    afterSolve: { cleared: "snoop_mira_stage_rehearsal_active" },
  },
  {
    finding: "QA-14 class: chandlery Clipper safe",
    stopBefore: "act4_puzzle_21_clipper_ship_safe",
    zoneId: "zone_3d_chandlery_office",
    treeId: "tree_act4_wharf_night_snoop_and_deepfake",
    choiceId: "trace_spoofed_ais_and_crack_safe",
    puzzleId: "puzzle_21_clipper_ship_safe",
    solvedFlag: "solved_puzzle_21_clipper_safe",
    resumeNodeId: "voicemail_playback_and_spectrogram",
    afterSolve: { cleared: "snoop_dante_fog_bell_active", granted: "item_cloned_voicemail_microcassette" },
  },
];

describe("QA-10: the guest bedroom phone targets are separate and the calls are gated", () => {
  const bedroom = ZONE_SCENES.zone_1c_guest_bedroom!.hotspots;
  const byId = (id: string) => bedroom.find((hotspot) => hotspot.hotspotId === id)!;
  const HOSPITAL = "hotspot_1c_dialogue_phone_client_hospital_checkin";
  const COUSINS = "hotspot_1c_dialogue_phone_cousins_act1";

  it("keeps every nightstand call and the alarm clock at least 20 cm apart", () => {
    const nightstand = bedroom.filter((hotspot) =>
      /^hotspot_1c_(dialogue_phone_|day_night_alarm_clock)/.test(hotspot.hotspotId));
    expect(nightstand.length).toBeGreaterThanOrEqual(4);
    // `a` has retired by the time `b` can appear: b's condition requires every flag of one of a's retirements.
    const retiresBefore = (a: HotspotAnchor3D, b: HotspotAnchor3D) => !!a.retireWhen?.some((retired) =>
      Object.keys(retired).every((key) => key === "requiredFlags")
      && (retired.requiredFlags ?? []).length > 0
      && retired.requiredFlags!.every((flag) => b.condition?.requiredFlags?.includes(flag)));
    for (const a of nightstand) {
      for (const b of nightstand) {
        if (a === b || a.position.join() === b.position.join() && a.hotspotId.startsWith("hotspot_1c_day_night")
          && b.hotspotId.startsWith("hotspot_1c_day_night")) continue; // the two clock states never coexist
        // The cousins' Act I call and the brothers' Act III call share the handset, one at a time.
        if (a.position.join() === b.position.join() && (retiresBefore(a, b) || retiresBefore(b, a))) continue;
        const gap = Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1], a.position[2] - b.position[2]);
        expect(gap, `${a.hotspotId} vs ${b.hotspotId}`).toBeGreaterThanOrEqual(0.2);
      }
    }
  });

  it("offers the research call only after the hospital check-in beat", () => {
    const store = storyStore("act1_phone_check_on_eleanor", "zone_1c_guest_bedroom");
    expect(isHotspotEligible(store.getState().progress, byId(HOSPITAL))).toBe(true);
    expect(isHotspotEligible(store.getState().progress, byId(COUSINS))).toBe(false);
    expect(store.getState().interactHotspot(byId(COUSINS))).toBe("ignored");

    expect(store.getState().interactHotspot(byId(HOSPITAL))).toBe("dialogue");
    // Talk it through and hang up politely.
    for (let guard = 0; guard < 50 && store.getState().dialogue; guard += 1) {
      const dialogue = store.getState().dialogue!;
      if (dialogue.phase === "choices") {
        const node = getDialogueTree(dialogue.treeId)!.nodes[dialogue.nodeId]!;
        const signOff = node.choices!.find((choice) => choice.isPoliteSignOff) ?? node.choices!.at(-1)!;
        store.getState().chooseDialogue(signOff.choiceId);
      } else {
        store.getState().skipDialogue();
      }
    }
    expect(store.getState().progress.completedNodeIds).toContain("act1_phone_check_on_eleanor");
    // The background check on the contractor also needs him met (the other DAG prerequisite).
    const after = store.getState().progress;
    const metJulian = after.completedNodeIds.includes("act1_meet_julian_and_show_cufflink");
    expect(isHotspotEligible(after, byId(COUSINS))).toBe(metJulian);
    const met = { ...after, completedNodeIds: [...after.completedNodeIds, "act1_meet_julian_and_show_cufflink"] };
    expect(isHotspotEligible(met, byId(COUSINS))).toBe(true);
  });

  it("winds the clock before the hospital call (the beat's prerequisite)", () => {
    const store = storyStore("act1_unlock_guest_bedroom_clock", "zone_1c_guest_bedroom");
    expect(isHotspotEligible(store.getState().progress, byId(HOSPITAL))).toBe(false);
  });
});

describe("QA-03 / QA-15: reading a document never grants an item or completes a pickup", () => {
  it("QA-03: the summons letter supplies the plaque code but leaves the cufflink under the case", () => {
    const store = storyStore("act1_read_case_plaque", "zone_1a_parlor");
    expect(store.getState().openDocument("doc_2026_eleanor_flight_summons_letter")).toBe(true);
    const { progress } = store.getState();
    expect(progress.clues).toContain("clue_smashed_case_plaque");
    expect(progress.inventory).not.toContain("item_silver_trident_cufflink");
    expect(progress.acquiredItemIds).not.toContain("item_silver_trident_cufflink");
    expect(progress.clues).not.toContain("clue_trident_cufflink_crest");
    expect(progress.flags).not.toContain("found_trident_cufflink");
    expect(progress.completedNodeIds).not.toContain("act1_inspect_smashed_display_case");

    // Reading the appraisal supplies the code. Both independent physical finds remain.
    const cufflink = ZONE_SCENES.zone_1a_parlor!.hotspots.find(
      (hotspot) => hotspot.target.kind === "item" && hotspot.target.itemId === "item_silver_trident_cufflink",
    )!;
    store.getState().interactHotspot(cufflink);
    expect(store.getState().progress.completedNodeIds).not.toContain("act1_inspect_smashed_display_case");
    store.getState().closeExamine();
    store.getState().interactHotspot(ZONE_SCENES.zone_1a_parlor!.hotspots.find(h => h.hotspotId === "hotspot_1a_clue_smashed_case_plaque")!);
    const after = store.getState().progress;
    expect(after.inventory).toContain("item_silver_trident_cufflink");
    expect(after.completedNodeIds).toContain("act1_inspect_smashed_display_case");
    expect(after.clues).toContain("clue_trident_cufflink_crest");
    expect(after.documentClueIds ?? []).not.toContain("clue_smashed_case_plaque");
  });

  it("QA-15: the counterscarp blueprint does not hand over the Bastion Ring on the barbette roof", () => {
    const store = storyStore("act2_claim_bastion_ring_in_counterscarp", "zone_4c_barbette_roof");
    expect(store.getState().openDocument("doc_1858_fort_point_counterscarp_blueprint")).toBe(true);
    const { progress } = store.getState();
    expect(progress.clues).toContain("clue_bastion_ring_tidal_coordinates");
    expect(progress.acquiredItemIds).not.toContain("item_artifact_bastion_ring");
    expect(progress.completedNodeIds).not.toContain("act2_claim_bastion_ring_in_counterscarp");
  });

  it("no document read completes an item or flag beat it only describes (every document)", () => {
    for (const doc of IN_WORLD_DOCUMENTS) {
      let progress = createInitialProgress("amateur");
      // Make every clue the document teaches allowed, then read it on a state where the beats
      // that also yield those clues are reachable in principle: their requirements are
      // satisfied by walking the story up to them where possible.
      for (const node of STORY_INDEX.dag.nodes) {
        if (node.kind === "puzzle") continue;
        const described = node.unlocksClues.filter((clueId) => doc.unlocksClueIds?.includes(clueId));
        if (described.length === 0) continue;
        const outcome = node.grantsItems.length > 0
          || node.setsFlags.some((flagId) => flagId !== "time_is_day" && flagId !== "time_is_night");
        if (!outcome) continue;
        try {
          progress = buildPlaytestProgress(
            { id: "qa", title: "qa", description: "qa", stopBefore: node.nodeId, zoneId: node.zoneId, cameraNode: "", seenCinematics: [] },
            "amateur",
          );
        } catch {
          continue; // not a first objective on the canonical walk; covered by the rule itself
        }
        let read = progress;
        for (const clueId of doc.unlocksClueIds ?? []) read = learnClueFromDocument(read, clueId).progress;
        expect(read.completedNodeIds, `${doc.docId} -> ${node.nodeId}`).not.toContain(node.nodeId);
        for (const itemId of node.grantsItems) {
          if (!progress.acquiredItemIds.includes(itemId)) {
            expect(read.acquiredItemIds, `${doc.docId} -> ${itemId}`).not.toContain(itemId);
          }
        }
      }
    }
  });
});

describe("QA-13 / QA-14: dialogue choices open their puzzle and set nothing until it is solved", () => {
  it.each(PUZZLE_CHOICES.map((spec) => [spec.finding, spec] as const))("%s", (_label, spec) => {
    expectChoiceOpensPuzzle(spec);
  });
});

/**
 * Regression tests for the playthrough QA findings (docs/qa/playthrough/findings.md):
 * QA-01, QA-03, QA-10, QA-13, QA-14 and QA-15.
 */

const NOOP_HUD = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };

function makeRuntime() {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  const input = new InputManager({ getGamepads: () => [] });
  const runtime = new EngineRuntime({ store, input, hud: NOOP_HUD, onFootstep: () => undefined, initialTier: "laptop" });
  const camera = new PerspectiveCamera(62, 16 / 9, 0.08, 260);
  const rect = { left: 0, top: 0, width: 1280, height: 720 };
  let now = 0;
  const frame = (count = 1) => {
    for (let i = 0; i < count; i += 1) {
      now += 1000 / 60;
      runtime.frame(1 / 60, now, { camera, rect });
      camera.position.copy(runtime.controller.pose.eye);
      camera.quaternion.copy(runtime.controller.pose.quaternion);
      camera.updateMatrixWorld();
    }
  };
  return { store, runtime, frame };
}

/** The transition hotspot in `from` that leads to `to`. */
function doorHotspot(from: ZoneId, to: ZoneId): HotspotAnchor3D {
  const hotspot = ZONE_SCENES[from]!.hotspots.find(
    (entry) => entry.target.kind === "transition" && entry.target.targetZoneId === to,
  );
  if (!hotspot) throw new Error(`no transition hotspot ${from} -> ${to}`);
  return hotspot;
}

describe("QA-01: Classic door crossings always land on a node of the new zone", () => {
  it("parlor center rug -> guest bedroom door ends on a usable bedroom node", () => {
    const { store, runtime, frame } = makeRuntime();
    expect(store.getState().loadPlaytest("parlor", "amateur", "classic")).toBe(true);
    frame(30);
    expect(runtime.controller.currentNodeId).toBe("parlor_center_rug");
    const door = doorHotspot("zone_1a_parlor", "zone_1c_guest_bedroom");
    const interact = (hotspot: HotspotAnchor3D) =>
      (runtime as unknown as { interact(h: HotspotAnchor3D): void }).interact(hotspot);
    interact(door); // opens the leaf
    frame(90);
    interact(door); // crosses
    frame(240);
    expect(store.getState().progress.zoneId).toBe("zone_1c_guest_bedroom");
    expect(runtime.controller.zoneId).toBe("zone_1c_guest_bedroom");
    const bedroomNodes = ZONE_SCENES.zone_1c_guest_bedroom!.cameraNodes.map((node) => node.nodeId);
    expect(bedroomNodes).toContain(runtime.controller.currentNodeId);
    // Headless, every glide off the ground-floor rug fails (the QA-01 signature), so this is the
    // fallback cut to the bedroom's entry node.
    expect(runtime.controller.currentNodeId).toBe("bedroom_door_entry");
    expect(runtime.controller.state).toBe("classic");
    // And back again: the reverse crossing lands on a parlor node.
    const back = doorHotspot("zone_1c_guest_bedroom", "zone_1a_parlor");
    interact(back);
    frame(90);
    if (store.getState().progress.zoneId !== "zone_1a_parlor") {
      interact(back);
      frame(240);
    }
    expect(store.getState().progress.zoneId).toBe("zone_1a_parlor");
    const parlorNodes = ZONE_SCENES.zone_1a_parlor!.cameraNodes.map((node) => node.nodeId);
    expect(parlorNodes).toContain(runtime.controller.currentNodeId);
    expect(runtime.controller.state).toBe("classic");
    runtime.dispose();
  });

  it("parlor center rug -> turret library door ends on a usable library node", () => {
    const { store, runtime, frame } = makeRuntime();
    expect(store.getState().loadPlaytest("parlor", "amateur", "classic")).toBe(true);
    frame(30);
    const door = doorHotspot("zone_1a_parlor", "zone_1b_turret_library");
    const interact = (hotspot: HotspotAnchor3D) =>
      (runtime as unknown as { interact(h: HotspotAnchor3D): void }).interact(hotspot);
    interact(door);
    frame(90);
    if (store.getState().progress.zoneId !== "zone_1b_turret_library") {
      interact(door);
      frame(240);
    }
    expect(store.getState().progress.zoneId).toBe("zone_1b_turret_library");
    const nodes = ZONE_SCENES.zone_1b_turret_library!.cameraNodes.map((node) => node.nodeId);
    expect(nodes).toContain(runtime.controller.currentNodeId);
    expect(runtime.controller.state).toBe("classic");
    runtime.dispose();
  });
});
