/**
 * Step 3A — Integration gate: Zustand game state & progression, live `{{...}}` token
 * resolution, automatic Second Chance snapshots / rewind, Dual-Navigation switching through
 * the engine runtime, and the Detective HUD + `<PuzzleHost>`.
 *
 * Everything runs headless in the node environment. The engine runtime is driven exactly as
 * the R3F viewport drives it (`runtime.frame(dt, now, view)`), without a camera, so
 * screen-space picking, real rendering and physical mouse / touch / DualSense behaviour stay
 * browser playtest items (Step 3C-2).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import rawCharacters from "../config/characters.json";
import {
  buildForbiddenLiteralRules,
  CharactersConfigSchema,
  validateTokenizedText,
} from "../src/contracts/characters.js";
import { CANONICAL_CLUES } from "../src/contracts/clues.js";
import type { DialogueTree } from "../src/contracts/dialogue.js";
import { CANONICAL_ITEMS } from "../src/contracts/items.js";
import { CANONICAL_PUZZLES, PUZZLE_IDS, SLEUTH_MODES } from "../src/contracts/puzzles.js";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import { CANONICAL_ZONES } from "../src/contracts/zones.js";
import {
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  IN_WORLD_DOCUMENTS,
} from "../src/data/scripts/index.js";
import { InputManager, getActionPrompt } from "../src/engine/input/index.js";
import { EngineRuntime, type HudInputAdapter } from "../src/engine/runtime/index.js";
import {
  PuzzleHost,
  PUZZLE_LOADERS,
  isPuzzleRegistered,
  registerPuzzle,
  registerPuzzleComponent,
  unregisterPuzzle,
  unregisteredPuzzleIds,
} from "../src/puzzles/index.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import {
  DIALOGUE_BEAT_TRIGGERS,
  STORY_DAG,
  STORY_INDEX,
  activeIsolationRegion,
  advanceDialogue,
  applyEffect,
  availableChoices,
  canEnterZone,
  canGrantItemFromWorld,
  canUseAlarmClock,
  chooseDialogueOption,
  combineItems,
  completeDialogueTree,
  conditionMet,
  createGameStore,
  createInitialProgress,
  createMemorySaveStorage,
  currentAct,
  currentLine,
  deriveObjectives,
  enterZone,
  enterZoneAcrossEra,
  gameStore,
  getCharactersConfig,
  grantItem,
  hazardFromEvents,
  isCaseClosed,
  isHazardousPuzzle,
  isHotspotEligible,
  readSave,
  resolveTokens,
  resumeDialogueAfterPuzzle,
  selectPhoneTree,
  setCharactersConfig,
  setDayNight,
  settingsStore,
  solvePuzzle,
  startDialogue,
  unlockClue,
  unlockedLandmarks,
  type GameStore,
  type ProgressState,
} from "../src/state/index.js";
import {
  EraThemeProvider,
  GameHud,
  SecondChanceScreen,
  TitleScreen,
  pickSpatialNeighbor,
} from "../src/ui/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGINAL_CHARACTERS = CharactersConfigSchema.parse(rawCharacters);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Perform the gameplay that evidences one story beat, the way the real game would. */
function performNode(progress: ProgressState, node: StoryDagNode): ProgressState {
  let p = progress;
  if (node.kind === "era_transition" && CANONICAL_ZONES[node.zoneId].era !== p.era) {
    const update = enterZoneAcrossEra(p, node.zoneId);
    if (!update) throw new Error(`Stereoscope refused for ${node.nodeId}`);
    return update.progress;
  }
  if (p.zoneId !== node.zoneId) {
    const check = canEnterZone(p, node.zoneId);
    if (!check.ok) throw new Error(`Cannot enter ${node.zoneId} for ${node.nodeId}: ${check.reason}`);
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

/** Follow the active objectives until `stopBefore` is the next beat (or the case closes). */
function playUntil(progress: ProgressState, stopBefore?: string): ProgressState {
  let p = progress;
  for (let guard = 0; guard < 500 && !isCaseClosed(p); guard += 1) {
    const objective = deriveObjectives(p)[0];
    if (!objective) throw new Error(`No active objective at ${p.zoneId} (${p.timeOfDay})`);
    if (objective.nodeId === stopBefore) return p;
    const node = STORY_INDEX.nodesById.get(objective.nodeId)!;
    const next = performNode(p, node);
    if (next.completedNodeIds.length === p.completedNodeIds.length) {
      throw new Error(`Beat ${node.nodeId} did not complete`);
    }
    p = next;
  }
  if (stopBefore) throw new Error(`Never reached ${stopBefore}`);
  return p;
}

function makeStore(): GameStore {
  return createGameStore({ services: { storage: createMemorySaveStorage() } });
}

/** Drive any open conversation to its end: skip lines, take the sign-off, solve awaited puzzles. */
function finishDialogue(store: GameStore): void {
  for (let guard = 0; guard < 400; guard += 1) {
    const state = store.getState();
    const session = state.dialogue;
    if (!session) return;
    if (session.phase === "lines" || session.phase === "player_line") {
      state.skipDialogue();
    } else if (session.phase === "choices") {
      const tree = ALL_DIALOGUE_TREES.find((t) => t.treeId === session.treeId)!;
      const choices = availableChoices(state.progress, tree, session);
      const exit =
        choices.find((view) => view.choice.isPoliteSignOff || view.choice.nextNodeId === null) ??
        choices[0]!;
      state.chooseDialogue(exit.choice.choiceId);
    } else if (session.phase === "awaiting_puzzle") {
      state.completeActivePuzzle();
    } else {
      return;
    }
  }
  throw new Error("Conversation never ended");
}

const NOOP_HUD: HudInputAdapter = {
  moveFocus: () => false,
  activate: () => false,
  clickAction: () => false,
  cursorTargets: () => [],
};

const VIEW = { rect: { left: 0, top: 0, width: 1280, height: 720 } };

function makeRuntime(store: GameStore) {
  const runtime = new EngineRuntime({
    store,
    input: new InputManager({ getGamepads: () => [] }),
    hud: NOOP_HUD,
  });
  let now = 0;
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i += 1) {
      now += 1000 / 60;
      runtime.frame(1 / 60, now, VIEW);
    }
  };
  return { runtime, step };
}

function walkSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walkSources(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

afterEach(() => {
  setCharactersConfig(ORIGINAL_CHARACTERS);
  settingsStore.getState().reset();
  vi.unstubAllEnvs();
});

// ---------------------------------------------------------------------------
// Token resolution
// ---------------------------------------------------------------------------

describe("Step 3A — live {{...}} token resolution", () => {
  it("resolves canonical tokens and leaves an unknown token visible instead of throwing", () => {
    expect(resolveTokens("{{protagonist.fullName}} of {{protagonist.hometown}}")).toBe(
      `${ORIGINAL_CHARACTERS.protagonist.fullName} of ${ORIGINAL_CHARACTERS.protagonist.hometown}`,
    );
    expect(resolveTokens("Plain text")).toBe("Plain text");
    expect(resolveTokens("Hello {{not.a.real.token}}")).toBe("Hello {{not.a.real.token}}");
    expect(resolveTokens("{{suspects.suspect_palace.companyName}}")).toBe(
      ORIGINAL_CHARACTERS.suspects.find((s) => s.id === "suspect_palace")!.companyName,
    );
  });

  it("resolves every player-facing string in the DAG, scripts, documents and catalogs", () => {
    const texts: string[] = [];
    for (const node of STORY_DAG.nodes) texts.push(node.title, node.summary);
    for (const chain of STORY_DAG.hintChains) {
      texts.push(
        chain.amateur.notebookChecklistLabel,
        ...chain.amateur.progressiveHints,
        chain.master.loreOnlyPhoneBanter,
      );
    }
    for (const tree of ALL_DIALOGUE_TREES) {
      for (const node of Object.values(tree.nodes)) {
        for (const line of node.lines) texts.push(line.text);
        for (const choice of node.choices ?? []) {
          texts.push(choice.text);
          if (choice.playerLine) texts.push(choice.playerLine.text);
        }
      }
    }
    for (const bark of ALL_INSPECTION_BARKS) texts.push(bark.line.text);
    for (const doc of IN_WORLD_DOCUMENTS) {
      texts.push(doc.title, doc.authorLabel, doc.dateLabel, doc.bodyMarkdown, doc.spokenExcerpt.text);
    }
    for (const zone of Object.values(CANONICAL_ZONES)) texts.push(zone.displayTitle);
    for (const item of Object.values(CANONICAL_ITEMS)) texts.push(item.displayName, item.inspectionDescription);
    for (const clue of Object.values(CANONICAL_CLUES)) texts.push(clue.title, clue.notebookSummary);
    for (const puzzle of Object.values(CANONICAL_PUZZLES)) texts.push(puzzle.displayTitle, puzzle.narrativeHook);

    expect(texts.length).toBeGreaterThan(1500);
    const unresolved = texts.map((text) => resolveTokens(text)).filter((text) => text.includes("{{"));
    expect(unresolved).toEqual([]);
  });

  it("re-renders the whole game with new names the moment characters.json is swapped", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    const firstObjective = deriveObjectives(store.getState().progress)[0]!;
    const parlorTitle = CANONICAL_ZONES.zone_1a_parlor.displayTitle;
    const oldTitle = resolveTokens(parlorTitle);
    const oldHost = ORIGINAL_CHARACTERS.hostClient.lastName;
    expect(oldTitle).toContain(oldHost);

    const titleBefore = renderToStaticMarkup(
      createElement(EraThemeProvider, { theme: "2026" }, createElement(TitleScreen)),
    );
    expect(titleBefore).toContain(ORIGINAL_CHARACTERS.protagonist.fullName);
    expect(titleBefore).toContain(ORIGINAL_CHARACTERS.meta.gameTitle);

    setCharactersConfig({
      ...ORIGINAL_CHARACTERS,
      meta: { ...ORIGINAL_CHARACTERS.meta, gameTitle: "Lanterns Over the Bay" },
      protagonist: { ...ORIGINAL_CHARACTERS.protagonist, firstName: "Nora", fullName: "Nora Quill" },
      hostClient: {
        ...ORIGINAL_CHARACTERS.hostClient,
        lastName: "Blackwood",
        fullName: "Prof. Eleanor Blackwood",
      },
    });

    // The same stored (token-bearing) strings now read differently everywhere.
    expect(resolveTokens(parlorTitle)).toContain("Blackwood");
    expect(resolveTokens(parlorTitle)).not.toContain(oldHost);
    expect(resolveTokens(firstObjective.summary)).not.toContain(oldHost);
    expect(resolveTokens(CANONICAL_CLUES.clue_eleanor_flight_letter.notebookSummary)).toContain("Blackwood");

    const titleAfter = renderToStaticMarkup(
      createElement(EraThemeProvider, { theme: "2026" }, createElement(TitleScreen)),
    );
    expect(titleAfter).toContain("Nora Quill");
    expect(titleAfter).toContain("Lanterns Over the Bay");
    expect(titleAfter).not.toContain(ORIGINAL_CHARACTERS.protagonist.fullName);

    // Stored progress never held a resolved name, so nothing needed migrating.
    expect(JSON.stringify(store.getState().progress)).not.toContain(oldHost);
  });

  it("rejects an invalid cast and keeps the previous one", () => {
    expect(() => setCharactersConfig({ meta: {} })).toThrow();
    expect(getCharactersConfig().protagonist.fullName).toBe(ORIGINAL_CHARACTERS.protagonist.fullName);
  });

  it("hardcodes no character or brand name in src/state, src/ui, src/puzzles or src/engine", () => {
    const rules = buildForbiddenLiteralRules(ORIGINAL_CHARACTERS);
    const violations: string[] = [];
    for (const dir of ["src/state", "src/ui", "src/puzzles", "src/engine"]) {
      for (const file of walkSources(resolve(ROOT_DIR, dir))) {
        const src = readFileSync(file, "utf8");
        const texts = [
          ...[...src.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*?)\1/g)].map((m) => ({ s: m[2]!, at: m.index! })),
          ...[...src.matchAll(/>([^<>{}\n]*[A-Za-z][^<>{}\n]*)</g)].map((m) => ({ s: m[1]!, at: m.index! })),
        ];
        for (const { s, at } of texts) {
          for (const issue of validateTokenizedText(s, ORIGINAL_CHARACTERS, rules)) {
            if (issue.kind !== "hardcoded_name") continue;
            violations.push(
              `${relative(ROOT_DIR, file)}:${src.slice(0, at).split("\n").length} "${issue.match}"`,
            );
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// State transitions & progression
// ---------------------------------------------------------------------------

describe("Step 3A — game state & story progression", () => {
  it("starts from the DAG's initial state with era, clock and flags in agreement", () => {
    for (const mode of SLEUTH_MODES) {
      const progress = createInitialProgress(mode);
      const init = STORY_DAG.initialState;
      expect(progress.sleuthMode).toBe(mode);
      expect(progress.era).toBe(init.era);
      expect(progress.timeOfDay).toBe(init.timeOfDay);
      expect(progress.zoneId).toBe(init.startZoneId);
      expect(progress.flags).toEqual(expect.arrayContaining(init.initialFlags));
      expect(currentAct(progress)).toBe(1);
      expect(deriveObjectives(progress).map((o) => o.nodeId)).toContain(STORY_DAG.startNodeId);
    }
  });

  it("plays the whole case to the epilogue in both sleuth modes with no unwinnable state", () => {
    for (const mode of SLEUTH_MODES) {
      const done = playUntil(createInitialProgress(mode));
      expect(isCaseClosed(done)).toBe(true);
      expect(new Set(done.completedNodeIds).size).toBe(STORY_DAG.nodes.length);
      expect(done.flags).toContain("case_closed_golden_gate");
      expect(done.timeOfDay).toBe("day");
      expect(done.era).toBe("2026");
      expect(deriveObjectives(done)).toEqual([]);
      expect(currentAct(done)).toBe(5);
    }
  });

  it("derives Amateur checklist labels and gives Master Sleuth none", () => {
    const amateur = deriveObjectives(playUntil(createInitialProgress("amateur"), "act1_puzzle_01_victorian_fuse_box"));
    const master = deriveObjectives(playUntil(createInitialProgress("master"), "act1_puzzle_01_victorian_fuse_box"));
    expect(amateur.map((o) => o.nodeId)).toEqual(master.map((o) => o.nodeId));
    const fuse = amateur.find((o) => o.nodeId === "act1_puzzle_01_victorian_fuse_box")!;
    expect(fuse.checklistLabel).toBe(fuse.hintChain!.amateur.notebookChecklistLabel);
    expect(amateur.every((o) => typeof o.checklistLabel === "string")).toBe(true);
    expect(master.every((o) => o.checklistLabel === null)).toBe(true);
  });

  it("completing a beat grants all of its DAG effects, never fewer", () => {
    // Only the physical cufflink and its crest are learned from the first click.
    let p = playUntil(createInitialProgress("amateur"), "act1_read_case_plaque");
    const update = grantItem(p, "item_silver_trident_cufflink");
    expect(update.progress.completedNodeIds).not.toContain("act1_inspect_smashed_display_case");
    expect(update.progress.clues).not.toContain("clue_smashed_case_plaque");
    p = unlockClue(update.progress, "clue_smashed_case_plaque").progress;
    expect(p.completedNodeIds).toContain("act1_inspect_smashed_display_case");
    expect(p.flags).toContain("found_trident_cufflink");
    expect(p.clues).toEqual(
      expect.arrayContaining(["clue_smashed_case_plaque", "clue_trident_cufflink_crest"]),
    );
    expect(update.events.some((e) => e.kind === "node_completed")).toBe(true);
  });

  it("a dialogue beat needs every flag its conversation sets, not just the greeting", () => {
    let p = playUntil(createInitialProgress("amateur"), "act1_meet_julian_and_show_cufflink");
    p = applyEffect(p, { setFlags: ["met_julian_croft"] }).progress;
    expect(p.completedNodeIds).not.toContain("act1_meet_julian_and_show_cufflink");
    p = applyEffect(p, { setFlags: ["confronted_julian_cufflink", "cellar_access_granted_by_julian"] }).progress;
    expect(p.completedNodeIds).toContain("act1_meet_julian_and_show_cufflink");
  });

  it("only offers the cellar bargain when it can lead directly into the stained-glass puzzle", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    finishDialogue(store);
    store.setState({ progress: playUntil(store.getState().progress, "act1_meet_julian_and_show_cufflink") });
    const tree = ALL_DIALOGUE_TREES.find(t => t.treeId === "act1_julian_parlor_interrogation")!;
    const choices = () => availableChoices(store.getState().progress, tree, store.getState().dialogue!)
      .map(view => view.choice.choiceId);

    expect(store.getState().startDialogueTree(tree.treeId, "world")).toBe(true);
    store.getState().skipDialogue();
    store.getState().chooseDialogue(choices().find(id => id !== "greeting_sign_off")!);
    store.getState().skipDialogue();
    expect(choices()).toContain("confront_trident_cufflink");
    expect(choices()).not.toContain("bargain_cellar_access");

    store.getState().chooseDialogue("confront_trident_cufflink");
    store.getState().skipDialogue();
    expect(choices()).toContain("bargain_cellar_access");
    store.getState().chooseDialogue("bargain_cellar_access");
    store.getState().skipDialogue();
    store.getState().chooseDialogue("accept_transom_chore_head_down");
    store.getState().skipDialogue();
    expect(store.getState().progress.zoneId).toBe("zone_1d_cellar_workshop");
    expect(store.getState().activePuzzle?.puzzleId).toBe("puzzle_15_stained_glass_transom");
  });

  it("never hands out an item whose story beat is not yet available, or twice", () => {
    const start = createInitialProgress("amateur");
    expect(canGrantItemFromWorld(start, "item_glass_fuses_set").allowed).toBe(false);
    // Puzzle rewards cannot be lifted off a shelf before the puzzle is solved.
    const beforeWigwag = playUntil(start, "act1_puzzle_07_presidio_wigwag_cipher");
    expect(canGrantItemFromWorld(beforeWigwag, "item_fort_point_ordnance_pass").allowed).toBe(false);

    const ready = playUntil(start, "act1_inspect_fuse_tray");
    expect(canGrantItemFromWorld(ready, "item_glass_fuses_set").allowed).toBe(true);

    // A consumed item is gone for good, even if a script tries to grant it again.
    const solved = playUntil(start, "act1_puzzle_16_wainscot_dumbwaiter_passage");
    expect(solved.inventory).not.toContain("item_glass_fuses_set");
    expect(solved.acquiredItemIds).toContain("item_glass_fuses_set");
    const regrant = applyEffect(solved, { grantItems: ["item_glass_fuses_set"] });
    expect(regrant.progress.inventory).not.toContain("item_glass_fuses_set");
    expect(regrant.events).toEqual([]);
  });

  it("runs the reversible Day/Night alarm clock only where the DAG allows it", () => {
    let p = createInitialProgress("amateur");
    expect(canUseAlarmClock(p)).toBe(false);
    p = playUntil(p, "act1_unlock_guest_bedroom_clock");
    p = enterZone(p, "zone_1c_guest_bedroom").progress;
    expect(canUseAlarmClock(p)).toBe(false); // still unwound
    expect(setDayNight(p, "night").progress.timeOfDay).toBe("day");

    p = applyEffect(p, { setFlags: ["unlocked_alarm_clock_day_night"] }).progress;
    expect(p.completedNodeIds).toContain("act1_unlock_guest_bedroom_clock");
    expect(canUseAlarmClock(p)).toBe(true);

    const night = setDayNight(p, "night");
    expect(night.progress.timeOfDay).toBe("night");
    expect(night.progress.flags).toContain("time_is_night");
    expect(night.progress.flags).not.toContain("time_is_day");
    expect(night.events).toContainEqual({ kind: "time_changed", from: "day", to: "night" });

    const day = setDayNight(night.progress, "day").progress;
    expect(day.timeOfDay).toBe("day");
    expect(day.flags).toContain("time_is_day");
    expect(day.flags).not.toContain("time_is_night");

    // Not from another room…
    expect(canUseAlarmClock(enterZone(day, "zone_1a_parlor").progress)).toBe(false);
    // …not while trapped in the Fort Point magazine…
    const trapped = playUntil(createInitialProgress("amateur"), "act2_puzzle_10_magazine_escape");
    expect(activeIsolationRegion(trapped)).toBe("fort_point_magazine_trap");
    expect(canUseAlarmClock({ ...trapped, zoneId: "zone_1c_guest_bedroom" })).toBe(false);
    // …and never in 1907.
    const throwback = playUntil(createInitialProgress("amateur"), "act3_1907_puzzle_04_edison_dynamo");
    expect(throwback.era).toBe("1907");
    expect(throwback.timeOfDay).toBe("storm_1907");
    expect(canUseAlarmClock({ ...throwback, zoneId: "zone_1c_guest_bedroom" })).toBe(false);
  });

  it("locks travel to the allowed zones inside each isolation region and across eras", () => {
    const trapped = playUntil(createInitialProgress("amateur"), "act2_puzzle_10_magazine_escape");
    expect(canEnterZone(trapped, "zone_4a_fort_courtyard")).toEqual({ ok: false, reason: "isolation" });
    expect(canEnterZone(trapped, "zone_4b_powder_magazine")).toEqual({ ok: true });
    expect(unlockedLandmarks(trapped)).toEqual(["loc_4_fort_point"]);

    const present = playUntil(createInitialProgress("amateur"), "act3_enter_1907_throwback");
    expect(canEnterZone(present, "zone_5b1_1907_ocean_parlor")).toEqual({ ok: false, reason: "era" });
    const entered = enterZoneAcrossEra(present, "zone_5b1_1907_ocean_parlor")!;
    expect(entered.progress.era).toBe("1907");
    expect(entered.progress.zoneId).toBe("zone_5b1_1907_ocean_parlor");
    expect(entered.events).toContainEqual({ kind: "era_changed", from: "2026", to: "1907" });
    expect(canEnterZone(entered.progress, "zone_1a_parlor").ok).toBe(false);
    // The way back is scripted, never a door.
    expect(enterZoneAcrossEra(entered.progress, "zone_5a3_basalt_sea_cave")).toBeNull();

    // Alcatraz is night-only and is never a transit-map destination.
    const start = createInitialProgress("amateur");
    expect(canEnterZone(start, "zone_7a_alcatraz_powerhouse")).toEqual({ ok: false, reason: "time_of_day" });
    expect(unlockedLandmarks(playUntil(start, "act5_puzzle_24_midnight_radar_crossing"))).not.toContain(
      "loc_7_alcatraz",
    );
  });

  it("opens transit landmarks from the DAG and only with the transit pass", () => {
    const start = createInitialProgress("amateur");
    expect(unlockedLandmarks(start)).toEqual(["loc_1_victorian"]);
    const act2 = playUntil(start, "act2_wharf_confront_dante");
    expect(act2.inventory).toContain("item_sf_clipper_transit_pass");
    expect(unlockedLandmarks(act2)).toEqual(
      expect.arrayContaining(["loc_1_victorian", "loc_2_presidio", "loc_3_wharf"]),
    );
  });

  it("combines items only where existing lore already ties them together", () => {
    const p = playUntil(createInitialProgress("amateur"), "act1_puzzle_07_presidio_wigwag_cipher");
    const pair = combineItems(p, "item_wigwag_cipher_disc", "item_ordnance_map_half_a");
    expect(pair.kind).toBe("story_pair");
    if (pair.kind === "story_pair") {
      expect(pair.node.nodeId).toBe("act1_puzzle_07_presidio_wigwag_cipher");
      expect(pair.availableNow).toBe(true);
    }
    expect(combineItems(p, "item_wigwag_cipher_disc", "item_wigwag_cipher_disc").kind).toBe("no_match");
    expect(combineItems(p, "item_silver_trident_cufflink", "item_glass_fuses_set").kind).toBe("no_match");
  });

  it("round-trips a save slot and survives a corrupt one", () => {
    const storage = createMemorySaveStorage();
    const store = createGameStore({ services: { storage } });
    store.getState().newCase("master");
    finishDialogue(store);
    store.setState({ progress: playUntil(store.getState().progress, "act2_wharf_confront_dante") });
    store.getState().saveSlot("slot_2");
    const saved = store.getState().progress;
    expect(store.getState().saves.map((s) => s.slotId)).toContain("slot_2");

    store.getState().newCase("amateur");
    expect(store.getState().progress.sleuthMode).toBe("amateur");
    expect(store.getState().loadSlot("slot_2")).toBe(true);
    expect(store.getState().progress).toEqual(saved);
    expect(store.getState().phase).toBe("playing");

    storage.write("slot_3", "{not json");
    expect(readSave(storage, "slot_3")).toBeNull();
    expect(store.getState().loadSlot("slot_3")).toBe(false);
    storage.write("slot_3", JSON.stringify({ version: 99 }));
    expect(readSave(storage, "slot_3")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Dialogue
// ---------------------------------------------------------------------------

describe("Step 3A — branching dialogue runner", () => {
  it("plays the opening cinematic and lands the player in a live case", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    const session = store.getState().dialogue!;
    expect(session.source).toBe("cinematic");
    expect(session.treeId).toBe("act1_opening_case_desk_and_arrival");
    const tree = ALL_DIALOGUE_TREES.find((t) => t.treeId === session.treeId)!;
    expect(currentLine(tree, session)?.lineId).toBe(tree.nodes[tree.entryNodeId]!.lines[0]!.lineId);

    finishDialogue(store);
    const state = store.getState();
    expect(state.dialogue).toBeNull();
    expect(state.phase).toBe("playing");
    expect(state.progress.completedTreeIds).toContain("act1_opening_case_desk_and_arrival");
    expect(state.progress.dialogueHistory.length).toBeGreaterThan(0);
    expect(state.progress.clues).toContain("clue_eleanor_flight_letter");
    expect(state.progress.completedNodeIds).toContain("act1_arrival_parlor");
    // Autosave was written on the first completed beat.
    expect(readSave(store.services.storage, "autosave")?.progress.completedNodeIds).toContain(
      "act1_arrival_parlor",
    );
  });

  it("only offers choices whose clue / flag / mode conditions hold, and always an exit", () => {
    for (const tree of ALL_DIALOGUE_TREES) {
      const start = createInitialProgress("master");
      let step = startDialogue(start, tree, "world");
      for (let guard = 0; guard < 60 && step.session.phase === "lines"; guard += 1) {
        step = advanceDialogue(step.progress, tree, step.session);
      }
      if (step.session.phase !== "choices") continue;
      const offered = availableChoices(step.progress, tree, step.session);
      expect(offered.length, tree.treeId).toBeGreaterThan(0);
      for (const { choice } of offered) {
        expect(conditionMet(step.progress, choice.condition), `${tree.treeId}:${choice.choiceId}`).toBe(true);
      }
    }
  });

  it("suspends for a script-triggered puzzle and resumes at the next node once it is solved", () => {
    const line = ALL_DIALOGUE_TREES[0]!.nodes[ALL_DIALOGUE_TREES[0]!.entryNodeId]!.lines[0]!;
    const tree: DialogueTree = {
      treeId: "test_trigger_tree",
      act: 1,
      era: "2026",
      zoneId: "zone_1d_cellar_workshop",
      primarySpeakerId: "sleuth",
      entryNodeId: "hub",
      nodes: {
        hub: {
          nodeId: "hub",
          kind: "hub",
          lines: [{ ...line, lineId: "act1_test_001" }],
          choices: [
            {
              choiceId: "work_it",
              text: "Work the mechanism.",
              effects: { triggerPuzzleId: "puzzle_15_stained_glass_transom" },
              nextNodeId: "after",
            },
            { choiceId: "leave", text: "Step away.", nextNodeId: null, isPoliteSignOff: true },
          ],
        },
        after: {
          nodeId: "after",
          kind: "monologue",
          lines: [{ ...line, lineId: "act1_test_002" }],
          onEnterEffects: { setFlags: ["stuck_on_victorian_fuse_box"] },
          autoAdvanceToNodeId: null,
        },
      },
    };
    const p0 = createInitialProgress("amateur");
    let step = startDialogue(p0, tree, "world");
    step = advanceDialogue(step.progress, tree, step.session);
    expect(step.session.phase).toBe("choices");
    step = chooseDialogueOption(step.progress, tree, step.session, "work_it");
    expect(step.session.phase).toBe("awaiting_puzzle");
    expect(step.session.awaitingPuzzleId).toBe("puzzle_15_stained_glass_transom");
    expect(step.progress.flags).not.toContain("stuck_on_victorian_fuse_box");
    expect(step.progress.seenChoiceKeys).toContain("test_trigger_tree:work_it");

    const solved = solvePuzzle(step.progress, "puzzle_15_stained_glass_transom").progress;
    step = resumeDialogueAfterPuzzle(solved, tree, step.session);
    expect(step.session.phase).toBe("lines");
    expect(step.session.nodeId).toBe("after");
    expect(step.progress.flags).toContain("stuck_on_victorian_fuse_box");
    step = advanceDialogue(step.progress, tree, step.session);
    expect(step.session.phase).toBe("ended");
    expect(step.session.completed).toBe(true);
    expect(step.progress.completedTreeIds).toContain("test_trigger_tree");

    // Already solved: the same choice walks straight through without suspending.
    let again = startDialogue(solved, tree, "world");
    again = advanceDialogue(again.progress, tree, again.session);
    again = chooseDialogueOption(again.progress, tree, again.session, "work_it");
    expect(again.session.phase).toBe("lines");
    expect(again.session.nodeId).toBe("after");
  });

  it("finishes an outcome-less phone beat only when the call happens while it is available", () => {
    let p = createInitialProgress("amateur");
    // Calling the client before the beat is available does not pre-complete it.
    p = completeDialogueTree(p, { treeId: "phone_client_act1_hospital_checkin", phoneContactId: "client" }).progress;
    p = playUntil(p, "act1_phone_check_on_eleanor");
    expect(p.completedNodeIds).not.toContain("act1_phone_check_on_eleanor");
    p = completeDialogueTree(p, { treeId: "phone_client_act1_hospital_checkin", phoneContactId: "client" }).progress;
    expect(p.completedNodeIds).toContain("act1_phone_check_on_eleanor");
  });

  it("routes each phone contact to a scripted tree and refuses calls in 1907", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    finishDialogue(store);
    for (const contactId of ["dad", "partner", "cousins", "client"] as const) {
      expect(selectPhoneTree(store.getState().progress, contactId)?.phoneContactId).toBe(contactId);
    }
    expect(store.getState().callContact("dad")).toBe(true);
    expect(store.getState().dialogue?.source).toBe("phone");
    store.getState().leaveDialogue();
    expect(store.getState().dialogue).toBeNull();

    store.setState({ progress: playUntil(store.getState().progress, "act3_1907_puzzle_04_edison_dynamo") });
    expect(store.getState().callContact("dad")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Second Chance
// ---------------------------------------------------------------------------

describe("Step 3A — automatic Second Chance snapshots & rewind", () => {
  it("flags the contract's hazard puzzles plus every puzzle with a scripted gag", () => {
    const hazardous = PUZZLE_IDS.filter(isHazardousPuzzle);
    for (const puzzleId of PUZZLE_IDS) {
      if (CANONICAL_PUZZLES[puzzleId].hasSecondChanceHazard) expect(hazardous).toContain(puzzleId);
    }
    expect(hazardous).toEqual(
      expect.arrayContaining([
        "puzzle_10_powder_magazine_escape",
        "puzzle_13_assay_balance_triad_vault",
        "puzzle_24_midnight_bay_radar_navigation",
        "puzzle_01_victorian_fuse_box",
      ]),
    );
    expect(isHazardousPuzzle("puzzle_15_stained_glass_transom")).toBe(false);
  });

  it("snapshots before a hazard puzzle, then rewinds story and camera to that instant", () => {
    const navRestores: unknown[] = [];
    const store = createGameStore({
      services: {
        storage: createMemorySaveStorage(),
        nav: {
          snapshot: () => ({ zoneId: "zone_4b_powder_magazine", marker: "pre-hazard" }),
          restore: (snapshot) => void navRestores.push(snapshot),
        },
      },
    });
    store.getState().newCase("amateur");
    finishDialogue(store);
    const preHazard = playUntil(store.getState().progress, "act2_puzzle_10_magazine_escape");
    store.setState({ progress: preHazard, secondChance: null });

    expect(store.getState().openPuzzle("puzzle_10_powder_magazine_escape")).toBe(true);
    const armed = store.getState().secondChance!;
    expect(armed.hazard).toEqual({ kind: "puzzle", puzzleId: "puzzle_10_powder_magazine_escape" });
    expect(armed.progress).toEqual(preHazard);
    expect(armed.reason).toBe(CANONICAL_PUZZLES.puzzle_10_powder_magazine_escape.secondChanceReason);

    // Time passes and the player fumbles around before the fatal mistake.
    store.getState().tickPlayTime(42);
    store.getState().requestHint("hint_10_powder_magazine_escape");
    store.getState().failActivePuzzle();

    const failed = store.getState();
    expect(failed.activePuzzle).toBeNull();
    expect(failed.secondChanceFailure?.gagTreeId).toBe("tree_act5_fail_powder_magazine_clatter");
    expect(failed.secondChanceFailure?.hazard).toEqual(armed.hazard);

    const screen = renderToStaticMarkup(
      createElement(EraThemeProvider, { era: "2026" }, createElement(SecondChanceScreen)),
    );
    // The screen component reads the app store; here we only prove it renders nothing when
    // that store has no failure, and exercise the real store path below.
    expect(screen).not.toContain("{{");

    expect(store.getState().rewindSecondChance()).toBe(true);
    const rewound = store.getState();
    expect(rewound.secondChanceFailure).toBeNull();
    expect(rewound.activePuzzle).toBeNull();
    expect(rewound.progress).toEqual({ ...preHazard, playSeconds: preHazard.playSeconds + 42 });
    expect(rewound.progress.flags).toContain("trapped_in_fort_point_magazine");
    expect(navRestores).toEqual([{ zoneId: "zone_4b_powder_magazine", marker: "pre-hazard" }]);
    // Still armed, so failing again offers the same Second Chance.
    expect(rewound.secondChance?.snapshotId).toBe(armed.snapshotId);
    expect(readSave(store.services.storage, "autosave")?.progress.playSeconds).toBe(
      preHazard.playSeconds + 42,
    );
  });

  it("disarms once the hazard is survived, and never arms for a safe puzzle", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    finishDialogue(store);

    store.setState({ progress: playUntil(store.getState().progress, "act1_puzzle_15_stained_glass_chore") });
    expect(store.getState().openPuzzle("puzzle_15_stained_glass_transom")).toBe(true);
    expect(store.getState().secondChance).toBeNull();
    store.getState().failActivePuzzle(); // not a hazard: ignored
    expect(store.getState().secondChanceFailure).toBeNull();
    expect(store.getState().activePuzzle?.puzzleId).toBe("puzzle_15_stained_glass_transom");
    store.getState().completeActivePuzzle();
    expect(store.getState().progress.flags).toContain("solved_puzzle_15_stained_glass");
    expect(store.getState().triggerSecondChance()).toBe(false);

    store.setState({ progress: playUntil(store.getState().progress, "act2_puzzle_10_magazine_escape") });
    store.getState().openPuzzle("puzzle_10_powder_magazine_escape");
    expect(store.getState().secondChance).not.toBeNull();
    store.getState().completeActivePuzzle();
    expect(store.getState().progress.flags).toContain("escaped_fort_point_magazine");
    expect(store.getState().secondChance).toBeNull();
  });

  it("arms from the state BEFORE a trap or snoop window opens during ordinary play", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    finishDialogue(store);
    const before = playUntil(store.getState().progress, "act2_fort_magazine_ambush_trap");
    store.setState({
      progress: enterZone(before, "zone_4b_powder_magazine").progress,
      secondChance: null,
      transition: null,
    });
    const beforeTrap = store.getState().progress;
    expect(beforeTrap.flags).not.toContain("trapped_in_fort_point_magazine");

    const hotspot = ZONE_SCENES.zone_4b_powder_magazine!.hotspots.find(
      (h) => h.target.kind === "item" && h.target.itemId === "item_civil_war_ramrod_hook_kit",
    )!;
    expect(isHotspotEligible(beforeTrap, hotspot)).toBe(true);
    expect(store.getState().interactHotspot(hotspot)).toBe("item");

    const sprung = store.getState();
    expect(sprung.progress.flags).toContain("trapped_in_fort_point_magazine");
    expect(sprung.secondChance?.hazard).toEqual({ kind: "trap", flagId: "trapped_in_fort_point_magazine" });
    expect(sprung.secondChance?.progress).toEqual(beforeTrap);
    expect(sprung.toasts.map((t) => t.tone)).toEqual(expect.arrayContaining(["item", "objective"]));

    expect(sprung.triggerSecondChance()).toBe(true);
    expect(store.getState().rewindSecondChance()).toBe(true);
    expect(store.getState().progress.flags).not.toContain("trapped_in_fort_point_magazine");
    expect(store.getState().progress.inventory).not.toContain("item_civil_war_ramrod_hook_kit");

    expect(
      hazardFromEvents([{ kind: "flag_set", flagId: "snoop_julian_cellar_active" }]),
    ).toEqual({ kind: "snoop", flagId: "snoop_julian_cellar_active" });
    expect(hazardFromEvents([{ kind: "flag_set", flagId: "met_julian_croft" }])).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Dual-Navigation switching through the engine runtime
// ---------------------------------------------------------------------------

describe("Step 3A — Dual-Nav switching (engine runtime ⇄ store)", () => {
  function playingRuntime() {
    const store = makeStore();
    store.getState().newCase("amateur");
    finishDialogue(store);
    const rig = makeRuntime(store);
    rig.step(3);
    return { store, ...rig };
  }

  it("toggles Classic → Free-Roam → Classic with no first-frame snap, mirrored into the store", () => {
    const { store, runtime, step } = playingRuntime();
    const { controller } = runtime;
    expect(store.getState().engine.navMode).toBe("classic");
    expect(store.getState().engine.rigState).toBe("classic");
    const startNode = controller.currentNodeId;
    expect(startNode).toBeDefined();
    expect(store.getState().engine.availableSteps.length).toBeGreaterThan(0);

    const eyeBefore = controller.pose.eye.clone();
    const quatBefore = controller.pose.quaternion.clone();
    store.services.sendAction!("toggle_nav");
    step(1);
    expect(controller.state).toBe("transition");
    // One 60 Hz frame into a 0.35 s smoothstep glide: the eye has barely left, and the
    // orientation is preserved exactly (Classic → Free keeps yaw and pitch).
    expect(controller.pose.eye.distanceTo(eyeBefore)).toBeLessThan(0.02);
    expect(controller.pose.quaternion.angleTo(quatBefore)).toBeLessThan(1e-9);
    expect(store.getState().engine.rigState).toBe("transition");

    step(40);
    expect(controller.state).toBe("free");
    expect(store.getState().engine.navMode).toBe("free");
    expect(store.getState().engine.rigState).toBe("free");
    expect(store.getState().engine.availableSteps).toEqual([]);
    expect(controller.pose.quaternion.angleTo(quatBefore)).toBeLessThan(1e-6);
    expect(controller.capsuleState).toBeDefined();

    const freeEye = controller.pose.eye.clone();
    store.services.sendAction!("toggle_nav");
    step(1);
    expect(controller.pose.eye.distanceTo(freeEye)).toBeLessThan(0.05);
    step(60);
    expect(controller.state).toBe("classic");
    expect(store.getState().engine.navMode).toBe("classic");
    expect(controller.currentNodeId).toBeDefined();
    expect(runtime.controller.diagnostics.every((line) => typeof line === "string")).toBe(true);
  });

  it("queues a toggle pressed mid-transition instead of snapping or dropping it", () => {
    const { store, runtime, step } = playingRuntime();
    store.services.sendAction!("toggle_nav");
    step(2);
    expect(runtime.controller.state).toBe("transition");
    store.services.sendAction!("toggle_nav");
    step(120);
    // Free was reached, then the queued toggle carried the rig back to Classic.
    expect(runtime.controller.state).toBe("classic");
    expect(store.getState().engine.navMode).toBe("classic");
  });

  it("steps and turns along the Classic node graph from facing-aware actions", () => {
    const { store, runtime, step } = playingRuntime();
    const first = runtime.controller.currentNodeId;
    const direction = store.getState().engine.availableSteps[0]!;
    const yawBefore = runtime.controller.snapshot().pan.yaw;
    store.services.sendAction!(`step_${direction}`);
    step(60);
    expect(runtime.controller.state).toBe("classic");
    expect(runtime.controller.currentNodeId).not.toBe(first);

    // Arriving shows the node's authored shot; a turn is then a full quarter turn left.
    expect(runtime.controller.snapshot().quarterTurns).toBe(0);
    store.services.sendAction!("turn_left");
    step(30);
    expect(runtime.controller.snapshot().quarterTurns).toBe(1);
    store.services.sendAction!("turn_right");
    store.services.sendAction!("turn_right");
    step(30);
    expect(runtime.controller.snapshot().quarterTurns).toBe(0);
    expect(Number.isFinite(yawBefore)).toBe(true);
  });

  it("gives input to the conversation, not the rig, while a dialogue is open", () => {
    const { store, runtime, step } = playingRuntime();
    expect(store.getState().callContact("dad")).toBe(true);
    step(2);
    store.services.sendAction!("toggle_nav");
    store.services.sendAction!("step_forward");
    step(30);
    expect(runtime.controller.state).toBe("classic");
    expect(store.getState().engine.navMode).toBe("classic");

    // ○ / Esc backs out of exactly one layer.
    store.services.sendAction!("cancel");
    step(1);
    expect(store.getState().dialogue).toBeNull();

    store.getState().togglePanel("notebook");
    step(1);
    store.services.sendAction!("toggle_nav");
    step(30);
    expect(store.getState().engine.navMode).toBe("classic");
    store.services.sendAction!("cancel");
    step(1);
    expect(store.getState().panel).toBeNull();
  });

  it("opens HUD panels from device actions and hides the phone in 1907", () => {
    const { store, step } = playingRuntime();
    store.services.sendAction!("notebook");
    step(1);
    expect(store.getState().panel).toBe("notebook");
    store.services.sendAction!("map"); // inside a panel, the panel keys switch panels
    step(1);
    expect(store.getState().panel).toBe("map");
    store.services.sendAction!("menu");
    step(1);
    expect(store.getState().panel).toBeNull();

    store.setState({ progress: playUntil(store.getState().progress, "act3_1907_puzzle_04_edison_dynamo") });
    store.setState({ transition: null });
    step(2);
    store.services.sendAction!("phone");
    step(1);
    expect(store.getState().panel).toBeNull();
  });

  it("keeps the chosen mode across a zone change and reloads the rig for the new room", () => {
    const { store, runtime, step } = playingRuntime();
    store.services.sendAction!("toggle_nav");
    step(45);
    expect(runtime.controller.navMode).toBe("free");

    expect(store.getState().travelTo("zone_1b_turret_library")).toBe(true);
    expect(store.getState().transition?.kind).toBe("walk");
    step(2);
    expect(runtime.controller.zoneId).toBe("zone_1b_turret_library");
    store.getState().finishTransition();
    step(5);
    expect(runtime.controller.navMode).toBe("free");
    expect(store.getState().engine.navMode).toBe("free");
    expect(runtime.governor.activeZoneId).toBe("zone_1b_turret_library");

    // A locked door changes nothing and says so.
    expect(store.getState().travelTo("zone_1e_hidden_staircase")).toBe(true); // same landmark, open era
    store.getState().finishTransition();
    expect(store.getState().travelTo("zone_7a_alcatraz_powerhouse")).toBe(false);
    expect(store.getState().toasts.at(-1)?.tone).toBe("locked");
  });

  it("restores the camera rig through the Second Chance / save nav bridge", () => {
    const { store, runtime, step } = playingRuntime();
    const snapshot = store.services.nav!.snapshot();
    const node = runtime.controller.currentNodeId;
    store.services.sendAction!("toggle_nav");
    step(45);
    expect(runtime.controller.navMode).toBe("free");

    store.services.nav!.restore(snapshot);
    step(2);
    expect(runtime.controller.navMode).toBe("classic");
    expect(runtime.controller.state).toBe("classic");
    expect(runtime.controller.currentNodeId).toBe(node);
    expect(store.getState().engine.navMode).toBe("classic");
  });

  it("opens every one of the 29 zones without an invalid pose in either mode", () => {
    const store = makeStore();
    store.getState().newCase("amateur");
    finishDialogue(store);
    const { runtime, step } = makeRuntime(store);
    const base = store.getState().progress;
    let freeRoamZones = 0;
    for (const zone of Object.values(CANONICAL_ZONES)) {
      store.setState({
        progress: {
          ...base,
          zoneId: zone.zoneId,
          era: zone.era,
          timeOfDay: zone.supportedTimesOfDay[0]!,
          flags: zone.era === "1907" ? [...base.flags, "era_is_1907"] : base.flags,
        },
        transition: null,
      });
      step(2);
      expect(runtime.controller.zoneId).toBe(zone.zoneId);
      if (runtime.controller.navMode === "free") {
        store.services.sendAction!("toggle_nav");
        step(70);
      }
      expect(runtime.controller.state, zone.zoneId).toBe("classic");
      const { eye, quaternion } = runtime.controller.pose;
      expect([eye.x, eye.y, eye.z, quaternion.w].every(Number.isFinite), zone.zoneId).toBe(true);

      store.services.sendAction!("toggle_nav");
      step(50);
      if (runtime.controller.navMode === "free") {
        freeRoamZones += 1;
        expect(store.getState().engine.freeRoamAvailable).toBe(true);
      } else {
        // Refused cleanly: Classic stays active and the HUD is told why.
        expect(runtime.controller.state, zone.zoneId).toBe("classic");
        expect(store.getState().engine.freeRoamAvailable).toBe(false);
      }
    }
    expect(freeRoamZones).toBeGreaterThanOrEqual(27);
  }, 20_000);

  it("applies the graphics preset from settings to the GPU governor's caps", () => {
    const { runtime } = playingRuntime();
    settingsStore.getState().setGraphicsPreset("mobile");
    expect(runtime.governor.preset).toBe("mobile");
    expect(runtime.governor.settings.tier).toBe("mobile");
    expect(runtime.governor.settings.maxPointLights).toBeLessThanOrEqual(2);
    expect(runtime.governor.settings.maxShadowLights).toBe(0);

    settingsStore.getState().setGraphicsPreset("ultra");
    expect(runtime.governor.settings.tier).toBe("ultra");
    expect(runtime.governor.settings.maxPointLights).toBeLessThanOrEqual(6);
    expect(runtime.governor.settings.maxShadowLights).toBeLessThanOrEqual(2);

    settingsStore.getState().setGraphicsPreset("auto");
    expect(runtime.governor.preset).toBe("auto");
  });
});

// ---------------------------------------------------------------------------
// HUD & PuzzleHost
// ---------------------------------------------------------------------------

describe("Step 3A — Detective HUD & PuzzleHost", () => {
  function hud(): string {
    return renderToStaticMarkup(
      createElement(
        EraThemeProvider,
        { era: gameStore.getState().progress.era, zoneId: gameStore.getState().progress.zoneId },
        createElement(GameHud),
      ),
    );
  }

  function startAppCase(mode: "amateur" | "master") {
    gameStore.getState().returnToTitle();
    gameStore.getState().newCase(mode);
    finishDialogue(gameStore);
    gameStore.getState().reportEngine({ inputModality: "mouse_keyboard", navMode: "classic", rigState: "classic" });
  }

  it("renders the title screen with both difficulties reachable and no raw tokens", () => {
    gameStore.getState().returnToTitle();
    const html = renderToStaticMarkup(
      createElement(EraThemeProvider, { theme: "2026" }, createElement(TitleScreen)),
    );
    expect(html).toContain(ORIGINAL_CHARACTERS.meta.gameTitle);
    for (const label of ["New Case", "Continue", "Load Case File", "Audio &amp; Graphics Settings"]) {
      expect(html).toContain(label);
    }
    expect(html).not.toContain("{{");
  });

  it("shows location, objective, tools and inventory in play, themed by era", () => {
    startAppCase("amateur");
    const html = hud();
    expect(html).toContain('data-era-theme="2026"');
    expect(html).toContain(resolveTokens(CANONICAL_ZONES.zone_1a_parlor.displayTitle).replace(/&/g, "&amp;"));
    expect(html).toContain("Current lead");
    for (const label of ["Notebook", "Phone", "Map", "Menu", "Classic"]) expect(html).toContain(label);
    expect(html).not.toContain("{{");

    // Master Sleuth gets no on-screen lead.
    startAppCase("master");
    expect(hud()).not.toContain("Current lead");

    // 1907: amber theme, no cell phone.
    gameStore.setState({
      progress: playUntil(gameStore.getState().progress, "act3_1907_puzzle_04_edison_dynamo"),
      transition: null,
    });
    const throwback = hud();
    expect(throwback).toContain('data-era-theme="1907"');
    expect(throwback).not.toContain("☎");
  });

  it("swaps button prompts for mouse/keyboard, touch and DualSense", () => {
    startAppCase("amateur");
    const glyphs = (["mouse_keyboard", "mobile_touch", "ps5_dualsense"] as const).map((modality) => {
      gameStore.getState().reportEngine({ inputModality: modality });
      const html = hud();
      const glyph = getActionPrompt("toggle_nav", modality, "classic").glyph;
      expect(html, modality).toContain(`>${glyph}<`);
      return glyph;
    });
    expect(new Set(glyphs).size).toBe(3);
    expect(getActionPrompt("interact", "mouse_keyboard", "free").glyph).toBe("E / Click");
    expect(getActionPrompt("interact", "mobile_touch", "free").glyph).toBe("Tap");
    expect(getActionPrompt("interact", "ps5_dualsense", "free").glyph).toBe("✕");

    // Touch gets chevrons for the steps the node offers and a >= 44px Inspect button.
    gameStore.getState().reportEngine({
      inputModality: "mobile_touch",
      availableSteps: ["forward", "left"],
      focusedHotspotId: ZONE_SCENES.zone_1a_parlor!.hotspots[0]!.hotspotId,
    });
    const touch = hud();
    expect(touch).toContain('data-dir="forward"');
    expect(touch).toContain('data-dir="left"');
    expect(touch).not.toContain('data-dir="right"');
    expect(touch).toContain("Inspect");
    expect(touch).toContain("Shimmer clues");
    // Classic on touch also gets explicit quarter-turn buttons to look all the way round.
    expect(touch).toContain('data-turn="left"');
    expect(touch).toContain('data-turn="right"');
  });

  it("shows the Amateur checklist vs. Master open notes, dossiers and the 30 lore documents", () => {
    startAppCase("amateur");
    gameStore.setState({
      progress: playUntil(gameStore.getState().progress, "act1_puzzle_01_victorian_fuse_box"),
      transition: null,
    });
    gameStore.getState().openPanel("notebook");
    const amateur = hud();
    expect(amateur).toContain("Task checklist");
    expect(amateur).toContain(
      resolveTokens(STORY_INDEX.hintChainsByNode.get("act1_puzzle_01_victorian_fuse_box")!.amateur.notebookChecklistLabel)
        .replace(/&/g, "&amp;")
        .replace(/'/g, "&#x27;"),
    );
    expect(amateur).not.toContain("{{");

    gameStore.setState({ progress: { ...gameStore.getState().progress, sleuthMode: "master" } });
    const master = hud();
    expect(master).toContain("Open Notes");
    expect(master).not.toContain("Task checklist");
    gameStore.setState({ progress: { ...gameStore.getState().progress, sleuthMode: "amateur" } });

    // A document tied to an item the sleuth holds opens in the viewer and can teach a clue.
    const doc = IN_WORLD_DOCUMENTS.find((d) => d.docId === "doc_2026_eleanor_flight_summons_letter")!;
    expect(IN_WORLD_DOCUMENTS).toHaveLength(31);
    expect(gameStore.getState().openDocument(doc.docId)).toBe(true);
    expect(gameStore.getState().progress.readDocumentIds).toContain(doc.docId);
    const viewer = hud();
    expect(viewer).toContain("Read aloud");
    expect(viewer).toContain("nd-document__plate");
    expect(viewer).not.toContain("{{");
    gameStore.getState().closePanel();
  });

  it("lists every phone contact by its configured name and reveals Amateur hints in tiers", () => {
    startAppCase("amateur");
    gameStore.setState({
      progress: playUntil(gameStore.getState().progress, "act1_puzzle_01_victorian_fuse_box"),
      transition: null,
    });
    gameStore.getState().openPanel("phone");
    const before = hud();
    for (const label of [
      ORIGINAL_CHARACTERS.phoneFriends.dad.label,
      ORIGINAL_CHARACTERS.phoneFriends.partner.label,
      ORIGINAL_CHARACTERS.phoneFriends.bestFriends.duoLabel,
      ORIGINAL_CHARACTERS.phoneFriends.brotherDetectives.duoLabel,
      ORIGINAL_CHARACTERS.hostClient.fullName,
    ]) {
      expect(before).toContain(label.replace(/&/g, "&amp;"));
    }
    expect(before).toContain("Text for a hint");

    const chain = STORY_INDEX.hintChainsByNode.get("act1_puzzle_01_victorian_fuse_box")!;
    expect(gameStore.getState().requestHint(chain.chainId)).toBe(1);
    expect(gameStore.getState().requestHint(chain.chainId)).toBe(2);
    expect(gameStore.getState().requestHint(chain.chainId)).toBe(3);
    expect(gameStore.getState().requestHint(chain.chainId)).toBe(3);
    expect(hud()).not.toContain("Text for a hint");

    // Master Sleuth never gets a hint tier.
    gameStore.setState({ progress: { ...gameStore.getState().progress, sleuthMode: "master", revealedHintTiers: {} } });
    expect(gameStore.getState().requestHint(chain.chainId)).toBe(0);
    gameStore.getState().closePanel();
  });

  it("hosts a puzzle close-up with a Dev Bypass in dev builds only, and completes its beat", () => {
    startAppCase("amateur");
    gameStore.setState({
      progress: playUntil(gameStore.getState().progress, "act1_puzzle_15_stained_glass_chore"),
      transition: null,
    });
    expect(unregisteredPuzzleIds()).toHaveLength(0);
    // Blocked puzzles do not open.
    expect(gameStore.getState().openPuzzle("puzzle_01_victorian_fuse_box")).toBe(false);
    expect(gameStore.getState().openPuzzle("puzzle_15_stained_glass_transom")).toBe(true);

    const host = () =>
      renderToStaticMarkup(createElement(EraThemeProvider, { era: "2026" }, createElement(PuzzleHost)));
    const dev = host();
    expect(dev).toContain(CANONICAL_PUZZLES.puzzle_15_stained_glass_transom.displayTitle.replace(/&/g, "&amp;"));
    expect(dev).toContain("Dev Bypass: Solve");
    expect(dev).toContain('data-hud-action="hint"');
    expect(dev).toContain('data-hud-action="reset"');
    expect(dev).not.toContain("Dev: Trigger hazard"); // not a hazard puzzle

    vi.stubEnv("DEV", false);
    expect(host()).not.toContain("Dev Bypass");
    vi.unstubAllEnvs();

    gameStore.getState().completeActivePuzzle();
    expect(gameStore.getState().activePuzzle).toBeNull();
    expect(gameStore.getState().progress.completedNodeIds).toContain("act1_puzzle_15_stained_glass_chore");
    expect(host()).not.toContain("nd-puzzle");

    registerPuzzleComponent("puzzle_15_stained_glass_transom", () => null);
    expect(isPuzzleRegistered("puzzle_15_stained_glass_transom")).toBe(true);
    expect(unregisteredPuzzleIds()).toHaveLength(0);
    unregisterPuzzle("puzzle_15_stained_glass_transom");
    expect(unregisteredPuzzleIds()).toEqual(["puzzle_15_stained_glass_transom"]);
    registerPuzzle("puzzle_15_stained_glass_transom", PUZZLE_LOADERS.puzzle_15_stained_glass_transom);
  });

  it("renders the Second Chance screen with the hazard's scripted gag", () => {
    startAppCase("amateur");
    gameStore.setState({
      progress: playUntil(gameStore.getState().progress, "act2_puzzle_10_magazine_escape"),
      transition: null,
    });
    gameStore.getState().openPuzzle("puzzle_10_powder_magazine_escape");
    gameStore.getState().failActivePuzzle();
    expect(hud()).toContain('data-cinematic-id="S2"');
    gameStore.getState().skipCinematic();
    const html = hud();
    expect(html).toContain("Second Chance");
    expect(html).toContain("Main Menu");
    expect(html).not.toContain("{{");
    gameStore.getState().rewindSecondChance();
    expect(hud()).not.toContain("nd-second-chance__card");
    gameStore.getState().returnToTitle();
  });

  it("snaps controller focus to the nearest control in the pressed direction", () => {
    const from = { left: 100, top: 100, width: 80, height: 44 };
    const below = { left: 100, top: 160, width: 80, height: 44 };
    const belowRight = { left: 320, top: 150, width: 80, height: 44 };
    const right = { left: 200, top: 100, width: 80, height: 44 };
    const candidates = [below, belowRight, right];
    expect(pickSpatialNeighbor(from, candidates, "down")).toBe(0);
    expect(pickSpatialNeighbor(from, candidates, "right")).toBe(2);
    expect(pickSpatialNeighbor(from, candidates, "up")).toBe(-1);
    expect(pickSpatialNeighbor(from, candidates, "left")).toBe(-1);
  });
});
