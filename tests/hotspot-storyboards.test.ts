import { describe, expect, it } from "vitest";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import { CANONICAL_ZONES } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { activeIsolationRegion, applyEffect, canEnterZone, completeDialogueTree, createInitialProgress, deriveObjectives, enterZone, enterZoneAcrossEra, grantItem, isCaseClosed, reconcileProgress, setDayNight, solvePuzzle, unlockClue, type ProgressState } from "../src/state/progression.js";
import { getDialogueTree } from "../src/state/catalog.js";
import { availableChoices } from "../src/state/dialogue-runner.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { DIALOGUE_BEAT_TRIGGERS, STORY_INDEX } from "../src/state/story-data.js";

/** Follow actual reachable DAG objectives up to (not including) a beat. */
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
function beforeBeat(stopBefore: string, mode: ProgressState["sleuthMode"] = "amateur"): ProgressState {
  let progress = createInitialProgress(mode);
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

const ALL_SEEN_BUT_STORYBOARDS = ["C1", "A2", "A3", "A4", "B2"];

function newStore(progress: ProgressState) {
  const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
  store.setState({ phase: "playing", progress, seenCinematics: ALL_SEEN_BUT_STORYBOARDS });
  const started: string[] = [];
  let lastToken: number | undefined;
  store.subscribe((state) => {
    const playback = state.cinematic;
    if (playback && playback.token !== lastToken) started.push(playback.definition.id);
    lastToken = playback?.token;
  });
  return { store, started };
}
function finishLines(store: GameStore) {
  for (let guard = 0; guard < 40; guard++) {
    const state = store.getState();
    if (state.cinematic) return;
    if (!state.dialogue || !["lines", "player_line"].includes(state.dialogue.phase)) return;
    state.advanceDialogueLine();
  }
}
/** Play a cinematic to its end the way the Director does (beat by beat), then drain dialogue lines. */
function settle(store: GameStore) {
  for (let guard = 0; guard < 40; guard++) {
    if (store.getState().cinematic) store.getState().skipCinematic();
    else if (store.getState().dialogue && ["lines", "player_line"].includes(store.getState().dialogue!.phase)) store.getState().advanceDialogueLine();
    else return;
  }
}
const count = (started: readonly string[], id: string) => started.filter((value) => value === id).length;

/** Click a hotspot exactly as the player does: find it in the zone's real hotspot list and interact. */
function click(store: GameStore, zoneId: string, hotspotId: string) {
  const hotspot = ZONE_SCENES[zoneId as keyof typeof ZONE_SCENES]?.hotspots.find((entry) => entry.hotspotId === hotspotId);
  expect(hotspot, `hotspot ${hotspotId} is wired into ${zoneId}`).toBeDefined();
  expect(store.getState().progress.zoneId).toBe(zoneId);
  return store.getState().interactHotspot(hotspot!);
}

interface Case {
  readonly id: string;
  readonly label: string;
  readonly ready: () => ProgressState;
  /** The zone the fixture starts in. */
  readonly zoneId: string;
  /** The hotspot the player clicks on the direct world path. */
  readonly hotspotId: string;
  /**
   * The second click after the dialogue route already played the storyboard. `zoneId` is where the
   * dialogue leaves Nancy. When that is another zone she goes back first: `walk` uses the real
   * travel handler, `restore` puts her back at the hotspot's position the way loading a save there
   * would (the era portals are one-way, so the game never lets her walk back). The real hotspot is
   * then clicked and must give `outcome` without replaying the storyboard.
   */
  readonly afterDialogue: {
    readonly zoneId: string;
    readonly returnBy?: "walk" | "restore";
    readonly outcome: ReturnType<ReturnType<GameStore["getState"]>["interactHotspot"]>;
    /** Follow the click through, e.g. inspect a conversation it reopened. */
    readonly followUp?: (store: GameStore) => void;
  };
  /** The direct world path: the hotspot the player clicks (era portal, puzzle fixture, or the hand-off dialogue). */
  readonly hotspot: (store: GameStore) => void;
  /** The companion-dialogue path. */
  readonly dialogue: (store: GameStore) => void;
  /** Re-run the dialogue after the other route already played; never asserts that it starts. */
  readonly replayDialogue: (store: GameStore) => void;
}

function clickPuzzle(zoneId: string, hotspotId: string) {
  return (store: GameStore) => {
    expect(click(store, zoneId, hotspotId)).toBe("puzzle");
    store.getState().completeActivePuzzle();
  };
}
function runTree(store: GameStore, choiceId: string) {
  finishLines(store);
  store.getState().chooseDialogue(choiceId);
  finishLines(store);
  // The choice either hands off to its puzzle or plays storyboard lines; finish both.
  for (let guard = 0; guard < 4; guard++) {
    if (store.getState().cinematic) store.getState().skipCinematic();
    if (store.getState().activePuzzle) store.getState().completeActivePuzzle();
    settle(store);
  }
}
/** In a reopened conversation, the choice that played the storyboard must no longer be on offer. */
function choiceWithdrawn(choiceId: string) {
  return (store: GameStore) => {
    finishLines(store);
    const { dialogue, progress } = store.getState();
    const tree = dialogue && getDialogueTree(dialogue.treeId);
    expect(tree, "the click reopened a conversation").toBeDefined();
    const offered = availableChoices(progress, tree!, dialogue!).map((view) => view.choice.choiceId);
    expect(offered.length, "the reopened conversation still offers something").toBeGreaterThan(0);
    expect(offered).not.toContain(choiceId);
    store.getState().leaveDialogue();
  };
}
function treeRoute(treeId: string, choiceId: string) {
  return {
    dialogue: (store: GameStore) => {
      expect(store.getState().startDialogueTree(treeId, "world")).toBe(true);
      runTree(store, choiceId);
    },
    replayDialogue: (store: GameStore) => {
      if (store.getState().startDialogueTree(treeId, "world")) runTree(store, choiceId);
    },
  };
}
function inEra(zoneId: string, ready: () => ProgressState) {
  return () => {
    const progress = ready();
    return progress.zoneId === zoneId ? progress : enterZone(progress, zoneId as never).progress;
  };
}

const SEA_CAVE = "zone_5a3_basalt_sea_cave";
const PARLOR_1907 = "zone_5b1_1907_ocean_parlor";
const RING_CHOICE = "choice_1907_lock_ring_in_oracle_and_return";

const CASES: readonly Case[] = [
  {
    id: "C4",
    label: "sea cave to 1907 parlor",
    zoneId: SEA_CAVE,
    ready: inEra(SEA_CAVE, () => beforeBeat("act3_enter_1907_throwback")),
    hotspotId: "hotspot_5a3_flashback_to_1907_parlor",
    // The stereoscope portal is one-way once crossed, so the second click is refused.
    afterDialogue: { zoneId: PARLOR_1907, returnBy: "restore", outcome: "blocked" },
    hotspot: (store) => {
      expect(click(store, SEA_CAVE, "hotspot_5a3_flashback_to_1907_parlor")).toBe("ignored");
      expect(click(store, SEA_CAVE, "hotspot_5a3_stereoscope_dialogue")).toBe("dialogue");
      runTree(store, "choice_seacave_peer_into_stereoscope");
    },
    ...treeRoute("act3_sea_cave_stereoscope_transition", "choice_seacave_peer_into_stereoscope"),
  },
  {
    id: "C5",
    label: "1907 parlor return to sea cave",
    zoneId: PARLOR_1907,
    ready: inEra(PARLOR_1907, () => beforeBeat("act3_exit_1907_to_present")),
    // The real route: the Oracle ring-hide hotspot opens the hand-off conversation, whose choice
    // plays C5 and carries Nancy home. The return portal itself stays sealed until then.
    hotspotId: "hotspot_5b1_oracle_ring_hide_dialogue",
    // The Oracle conversation reopens, but the ring choice that played C5 is withdrawn.
    afterDialogue: { zoneId: SEA_CAVE, returnBy: "restore", outcome: "dialogue", followUp: choiceWithdrawn(RING_CHOICE) },
    hotspot: (store) => {
      expect(click(store, PARLOR_1907, "hotspot_5b1_oracle_ring_hide_dialogue")).toBe("dialogue");
      runTree(store, RING_CHOICE);
    },
    ...treeRoute("act3_1907_oracle_ring_hide_and_exit", RING_CHOICE),
  },
  {
    id: "C6",
    label: "Wayfarer LiDAR reveal",
    zoneId: "zone_1c_guest_bedroom",
    ready: inEra("zone_1c_guest_bedroom", () => beforeBeat("act3_puzzle_20_wayfarer_lidar_forensics")),
    hotspotId: "hotspot_1c_puzzle_20_wayfarer_lidar_forensics",
    afterDialogue: { zoneId: "zone_1c_guest_bedroom", outcome: "blocked" },
    hotspot: clickPuzzle("zone_1c_guest_bedroom", "hotspot_1c_puzzle_20_wayfarer_lidar_forensics"),
    ...treeRoute("act3_wayfarer_lidar_forensics_reveal", "choice_lidar_run_point_cloud_scrub"),
  },
  {
    id: "C7",
    label: "Clipper safe voicemail",
    zoneId: "zone_3d_chandlery_office",
    ready: inEra("zone_3d_chandlery_office", () => beforeBeat("act4_puzzle_21_clipper_ship_safe")),
    hotspotId: "hotspot_3d_puzzle_clipper_ship_safe",
    // The voicemail playback node carries Nancy on to the guest bedroom spectrogram (Puzzle 22).
    afterDialogue: { zoneId: "zone_1c_guest_bedroom", returnBy: "walk", outcome: "ignored" },
    hotspot: clickPuzzle("zone_3d_chandlery_office", "hotspot_3d_puzzle_clipper_ship_safe"),
    ...treeRoute("tree_act4_wharf_night_snoop_and_deepfake", "trace_spoofed_ais_and_crack_safe"),
  },
  {
    id: "C8",
    label: "Pythia and Tessa email reveal",
    zoneId: "zone_6a_lagoon_pavilion",
    ready: inEra("zone_6a_lagoon_pavilion", () => beforeBeat("act4_puzzle_23_pythia_tensor_terminal")),
    hotspotId: "hotspot_6a_puzzle_23_tensor_firewall",
    afterDialogue: { zoneId: "zone_6a_lagoon_pavilion", outcome: "ignored" },
    hotspot: clickPuzzle("zone_6a_lagoon_pavilion", "hotspot_6a_puzzle_23_tensor_firewall"),
    ...treeRoute("tree_act4_vip_pavilion_terminal_snoop", "breach_pythia_tensor_firewall"),
  },
];
/** Bring Nancy back to the hotspot's zone after the dialogue route moved her (see `afterDialogue`). */
function returnToHotspot(store: GameStore, c: Case) {
  const { returnBy } = c.afterDialogue;
  if (c.afterDialogue.zoneId === c.zoneId) {
    expect(returnBy).toBeUndefined();
    return;
  }
  expect(returnBy, `${c.id} must say how Nancy returns to ${c.zoneId}`).toBeDefined();
  if (returnBy === "walk") {
    expect(store.getState().travelTo(c.zoneId as never)).toBe(true);
    settle(store);
  } else {
    // Prove the walk really is sealed before restoring the position directly.
    expect(store.getState().travelTo(c.zoneId as never)).toBe(false);
    const progress = store.getState().progress;
    const zoneId = c.zoneId as keyof typeof CANONICAL_ZONES;
    store.setState({ progress: { ...progress, zoneId, era: CANONICAL_ZONES[zoneId].era } });
  }
  expect(store.getState().progress.zoneId).toBe(c.zoneId);
}

const C5 = CASES[1]!;

describe("Storyboards C4-C8 play from the 3D hotspot and from companion dialogue", () => {
  for (const c of CASES) {
    it(`${c.id} (${c.label}) plays once via the hotspot path`, () => {
      const { store, started } = newStore(c.ready());
      c.hotspot(store);
      settle(store);
      expect(count(started, c.id)).toBe(1);
      expect(store.getState().seenCinematics).toContain(c.id);
      expect(store.getState().cinematic).toBeNull();
    });

    it(`${c.id} (${c.label}) plays once via the dialogue path`, () => {
      const { store, started } = newStore(c.ready());
      c.dialogue(store);
      expect(count(started, c.id)).toBe(1);
      expect(store.getState().seenCinematics).toContain(c.id);
      expect(store.getState().cinematic).toBeNull();
    });

    it(`${c.id} (${c.label}) does not double-play when hotspot then dialogue are both used`, () => {
      const { store, started } = newStore(c.ready());
      c.hotspot(store);
      settle(store);
      expect(count(started, c.id)).toBe(1);
      // C6 hands off into its workbench hub; close it like the player would before talking again.
      store.getState().leaveDialogue();
      c.replayDialogue(store);
      settle(store);
      expect(count(started, c.id)).toBe(1);
      expect(store.getState().cinematic).toBeNull();
    });

    it(`${c.id} (${c.label}) does not double-play when dialogue then hotspot are both used`, () => {
      const { store, started } = newStore(c.ready());
      c.dialogue(store);
      expect(count(started, c.id)).toBe(1);
      store.getState().leaveDialogue();
      expect(store.getState().progress.zoneId).toBe(c.afterDialogue.zoneId);
      returnToHotspot(store, c);
      // The real second click: always performed, never skipped.
      expect(click(store, c.zoneId, c.hotspotId)).toBe(c.afterDialogue.outcome);
      c.afterDialogue.followUp?.(store);
      settle(store);
      expect(count(started, c.id)).toBe(1);
      expect(store.getState().cinematic).toBeNull();
    });
  }

  it("C5: with C3 and C4 already seen, the Oracle hand-off completes the exit beat and lands in the sea cave (P0-1)", () => {
    const { store, started } = newStore(C5.ready());
    // A real player has already watched C3 and C4, so no replay can carry the sleuth home: only the
    // exit beat itself may (it once could not complete, stranding the save in the parlor).
    store.setState({ seenCinematics: [...ALL_SEEN_BUT_STORYBOARDS, "C3", "C4"] });
    // There is no walk-out of 1907: the parlor has no return portal, the hand-off is the only way home.
    expect(ZONE_SCENES[PARLOR_1907]!.hotspots.some((hotspot) => hotspot.target.kind === "transition"
      && hotspot.target.targetZoneId === SEA_CAVE)).toBe(false);
    expect(store.getState().travelTo(SEA_CAVE)).toBe(false);
    C5.hotspot(store);
    settle(store);
    expect(count(started, "C5")).toBe(1);
    expect(count(started, "C4")).toBe(0);
    const { progress } = store.getState();
    expect(progress.completedNodeIds).toContain("act3_exit_1907_to_present");
    expect(activeIsolationRegion(progress)).toBeNull();
    expect(progress.zoneId).toBe(SEA_CAVE);
    expect(progress.era).toBe("2026");
    expect(progress.timeOfDay).toBe("day");
    expect(deriveObjectives(progress)[0]?.nodeId).toBe("act3_confront_otis_family_secret");
  });
});

describe("N1-02: vault reveal and return to Alamo Square", () => {
  const zone = "zone_7c_brick_citadel_vault";
  const puzzle = "puzzle_13_assay_balance_triad_vault";
  const slugs = "item_1854_octagonal_gold_slugs";
  const manifest = "clue_alcatraz_triad_treasury_manifest";
  const reveal = "treasury_opened_and_culprits_arrested";
  const ready = (mode: ProgressState["sleuthMode"]) =>
    newStore(beforeBeat("act5_puzzle_13_assay_triad_vault_finale", mode));

  for (const route of ["table", "dialogue"] as const) {
    function open(store: GameStore) {
      if (route === "table") {
        expect(click(store, zone, "hotspot_7c_puzzle_13_assay_triad_vault")).toBe("puzzle");
      } else {
        expect(click(store, zone, "hotspot_7c_dialogue_citadel_vault_showdown")).toBe("dialogue");
        finishLines(store);
        store.getState().chooseDialogue("solve_assay_and_triad_vault_finale");
        finishLines(store);
      }
      expect(store.getState().activePuzzle?.puzzleId).toBe(puzzle);
    }

    it.each(["amateur", "master"] as const)(`${route} (%s): cancel, retry, reveal once, reload and close the case`, mode => {
      const { store, started } = ready(mode);
      open(store);
      store.getState().closeActivePuzzle();
      expect(store.getState().progress.inventory).toContain(slugs);
      expect(store.getState().progress.clues).not.toContain(manifest);
      expect(store.getState().progress.solvedPuzzleIds).not.toContain(puzzle);
      expect(started).toEqual([]);

      open(store);
      store.getState().completeActivePuzzle();
      expect(store.getState().cinematic?.definition.id).toBe("C10");
      expect(store.getState().dialogue?.nodeId).toBe(reveal);
      expect(store.getState().secondChance).toBeNull();
      if (mode === "master") store.getState().skipCinematic();
      else {
        for (let guard = 0; guard < 20; guard++) {
          const shot = store.getState().cinematic;
          if (!shot) break;
          store.getState().advanceCinematicBeat(shot.token, shot.beatIndex);
        }
      }
      expect(store.getState().dialogue?.nodeId).toBe("epilogue_sunlit_parlor_reunion");
      expect(store.getState().loadSlot("autosave")).toBe(true);
      const { progress, dialogue } = store.getState();
      expect(progress.zoneId).toBe("zone_1a_parlor");
      expect(progress.inventory).not.toContain(slugs);
      expect(count(progress.clues, manifest)).toBe(1);
      expect(progress.dialogueHistory.filter(entry => entry.nodeId === reveal)).toHaveLength(1);
      expect(dialogue?.nodeId).toBe("epilogue_sunlit_parlor_reunion");
      expect(store.getState().openPuzzle(puzzle)).toBe(false);
      expect(isCaseClosed(progress)).toBe(false);
      finishLines(store);
      store.getState().chooseDialogue("epilogue_close_casebook_finale");
      finishLines(store);
      expect(started).toEqual(["C10", "C11"]);
      store.getState().skipCinematic();
      expect(store.getState().phase).toBe("title");
      expect(isCaseClosed(store.getState().progress)).toBe(true);
    });

    it(`${route}: an interrupted reveal reloads from the solved puzzle with no second reward`, () => {
      const { store } = ready("amateur");
      open(store);
      store.getState().completeActivePuzzle();
      const solved = store.getState().progress;
      expect(store.getState().loadSlot("autosave")).toBe(true);
      expect(store.getState().activePuzzle).toBeNull();
      expect(store.getState().cinematic?.definition.id).toBe("C10");
      expect(store.getState().progress).toEqual(solved);
      store.getState().skipCinematic();
      expect(store.getState().loadSlot("autosave")).toBe(true);
      expect(store.getState().cinematic).toBeNull();
      expect(store.getState().dialogue?.nodeId).toBe("epilogue_sunlit_parlor_reunion");
    });
  }
});

describe("Hawthorne physical evidence beats", () => {
  const collections = [
    { zone: "zone_1b_turret_library", first: "act1_study_portrait_first", beat: "act1_inspect_turret_portraits",
      spots: ["1b_portrait_third", "1b_clue_hawthorne_family_portraits", "1b_portrait_first"] },
    { zone: "zone_1d_cellar_workshop", first: "act1_inspect_fuse_tray", beat: "act1_cellar_gather_fuses_and_tags",
      spots: ["1d_clue_knob_and_tube_wattage_tags", "1d_item_iron_sash_weights", "1d_item_glass_fuses_set"] },
    { zone: "zone_1e_hidden_staircase", first: "act1_read_salvage_receipt", beat: "act1_snoop_discover_secret_study_and_julian_closet",
      spots: ["1e_clue_julian_salvage_pawn_receipt", "1e_item_ordnance_map_half_a", "1e_item_sf_clipper_transit_pass",
        "1e_item_rolltop_desk_key", "1e_clue_pythia_ai_archive_contract"] },
    { zone: "zone_1b_turret_library", first: "act1_turn_rolltop_key", beat: "act1_unlock_turret_rolltop_desk",
      spots: ["1b_unlock_rolltop", "1b_item_infrared_prism_mirror", "1b_clue_wayfarer_steiner_sighting"] },
  ] as const;
  it("archives the spiral-stair recording at the generated straight-flight marker", () => {
    const zone = "zone_1e_hidden_staircase";
    const { store } = newStore(enterZone(beforeBeat("act1_snoop_trigger_julian_dumbwaiter_bell"), zone).progress);
    expect(click(store, zone, "hotspot_1e_spiral_servant_treads")).toBe("ignored");
    expect(store.getState().bark).toBeNull();
  });
  it("credits finds on a pre-split save without reopening the distraction or replacing spent fuses", () => {
    const played = beforeBeat("act1_confront_julian_salvage_herring");
    const newFlags = new Set(["studied_portrait_first", "studied_portrait_center", "studied_portrait_third", "unlocked_turret_rolltop"]);
    const newNodes = new Set(["act1_turn_rolltop_key", ...collections.flatMap(({ beat }) =>
      STORY_INDEX.nodesById.get(beat)!.requiresNodeIds)]);
    const legacy = { ...played, flags: played.flags.filter(flag => !newFlags.has(flag)),
      everSetFlags: played.everSetFlags.filter(flag => !newFlags.has(flag)),
      completedNodeIds: played.completedNodeIds.filter(id => !newNodes.has(id)) };
    const restored = reconcileProgress(legacy).progress;
    expect(new Set(restored.completedNodeIds)).toEqual(new Set(played.completedNodeIds));
    expect(new Set(restored.flags)).toEqual(new Set(played.flags));
    expect(restored.inventory).toEqual(played.inventory);
    expect(reconcileProgress(restored).progress).toEqual(restored);
  });
  it.each(collections)("completes $beat only after its final object", ({ zone, first, beat, spots }) => {
    const { store } = newStore(enterZone(beforeBeat(first), zone).progress);
    for (const [i, suffix] of spots.entries()) {
      expect(click(store, zone, "hotspot_" + suffix)).toMatch(/^(clue|item|exhibit)$/);
      const state = store.getState();
      expect(state.examineSubject?.kind).toBe("evidence");
      expect(state.progress.completedNodeIds.includes(beat)).toBe(i === spots.length - 1);
      if (zone === "zone_1e_hidden_staircase") {
        expect(state.progress.flags.includes("snoop_julian_cellar_active")).toBe(i < spots.length - 1);
      }
      state.closeExamine();
    }
  });
});
