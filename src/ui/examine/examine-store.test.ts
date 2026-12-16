import { afterEach, describe, expect, it, vi } from "vitest";
import { mapGamepadButton, mapKey } from "../../engine/input/bindings.js";
import { InputManager } from "../../engine/input/InputManager.js";
import type { GameAction, InputFrame } from "../../engine/input/types.js";
import { EngineRuntime, type HudInputAdapter } from "../../engine/runtime/EngineRuntime.js";
import { ZONE_IDS } from "../../contracts/zones.js";
import { PUZZLE_IDS } from "../../contracts/puzzles.js";
import { CINEMATICS } from "../../data/cinematics/index.js";
import { ALL_DIALOGUE_TREES } from "../../data/scripts/index.js";
import { createGameStore, createMemorySaveStorage, type GameStore } from "../../state/index.js";
import { PLAYTEST_CASES } from "../../state/playtest-cases.js";

/**
 * Checks E4 and E5 through the real engine cancel routing (no edit to src/engine/): Esc and
 * Circle are both the `cancel` action inside a panel, and `EngineRuntime.cancelHud` calls
 * `closeDocument` / `closePanel`, which close the Examine view first.
 */

const VIEW = { rect: { left: 0, top: 0, width: 800, height: 600 } };
const NOOP_HUD: HudInputAdapter = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };
const runtimes: EngineRuntime[] = [];

function playingStore(): GameStore {
  const store = createGameStore({
    services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() },
  });
  expect(store.getState().loadPlaytest("wharf", "amateur")).toBe(true);
  const state = store.getState();
  if (state.cinematic) state.skipCinematic();
  if (store.getState().dialogue) store.getState().leaveDialogue();
  return store;
}

function withEngine(store: GameStore) {
  const input = new InputManager({ getGamepads: () => [] });
  const runtime = new EngineRuntime({ store, input, hud: NOOP_HUD });
  runtimes.push(runtime);
  const poll = vi.spyOn(input, "poll");
  let now = 0;
  return (actions: GameAction[]) => {
    const frame: InputFrame = {
      modality: "mouse_keyboard", walk: { forward: 0, strafe: 0 }, brisk: false,
      look: { yaw: 0, pitch: 0 }, cursorStick: { x: 0, y: 0 },
      pressed: new Set(actions), held: new Set(), pointer: null, touchStick: null,
    };
    poll.mockReturnValue(frame);
    now += 1000 / 60;
    runtime.frame(1 / 60, now, VIEW);
  };
}

afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.dispose();
  vi.restoreAllMocks();
});

describe("Examine state and cancel routing (checks E4, E5)", () => {
  it("Esc and Circle are the cancel action while a panel is open", () => {
    expect(mapKey("Escape", "menu")).toBe("cancel");
    expect(mapGamepadButton(1, "menu")).toBe("cancel");
  });

  it("E4: Esc over the inventory closes only the overlay; a second Esc closes the panel", () => {
    const store = playingStore();
    const press = withEngine(store);
    const itemId = store.getState().progress.inventory[0] ?? "item_silver_trident_cufflink";
    store.getState().selectItem(itemId);
    store.getState().openPanel("inventory");
    store.getState().openExamine({ kind: "item", itemId });
    expect(store.getState().examineSubject).toEqual({ kind: "item", itemId });

    press(["cancel"]);
    expect(store.getState().examineSubject).toBeNull();
    expect(store.getState().panel).toBe("inventory");

    press([]);
    press(["cancel"]);
    expect(store.getState().panel).toBeNull();
  }, 30_000);

  it("rustles an authored paper document on opening and reopening it", () => {
    const store = playingStore();
    const playCue = vi.fn();
    store.services.playCue = playCue;
    const docId = "doc_2026_eleanor_flight_summons_letter";
    store.getState().openDocument(docId);
    store.getState().openDocument(docId);
    store.getState().closeDocument();
    store.getState().openDocument(docId);
    expect(playCue.mock.calls.filter(([cue]) => cue === "sfx_telegraph_paper_rustle")).toHaveLength(2);
  });

  it("E4: over a notebook document, cancel closes the overlay, then the document, then the notebook", () => {
    const store = playingStore();
    const press = withEngine(store);
    const docId = "doc_2026_eleanor_flight_summons_letter";
    expect(store.getState().openDocument(docId)).toBe(true);
    store.getState().openExamine({ kind: "document", docId });
    press(["cancel"]);
    expect(store.getState()).toMatchObject({ examineSubject: null, panel: "notebook", activeDocumentId: docId });
    press([]);
    press(["cancel"]);
    expect(store.getState()).toMatchObject({ panel: "notebook", activeDocumentId: null });
    press([]);
    press(["cancel"]);
    expect(store.getState().panel).toBeNull();
  }, 30_000);

  it("Triangle and Square (panel toggles in a panel) never swap the panel under the overlay; Options closes the overlay first", () => {
    const store = playingStore();
    const press = withEngine(store);
    store.getState().openPanel("inventory");
    store.getState().openExamine({ kind: "item", itemId: "item_silver_trident_cufflink" });
    expect(mapGamepadButton(3, "menu")).toBe("notebook");
    expect(mapGamepadButton(2, "menu")).toBe("phone");
    press(["notebook"]);
    press([]);
    press(["phone"]);
    expect(store.getState()).toMatchObject({ panel: "inventory", examineSubject: { itemId: "item_silver_trident_cufflink" } });
    press([]);
    press(["menu"]);
    expect(store.getState()).toMatchObject({ panel: "inventory", examineSubject: null });
  }, 30_000);

  it("E5: opening and closing the overlay leaves progress deep-equal to before", () => {
    const store = playingStore();
    store.getState().openPanel("inventory");
    const before = structuredClone(store.getState().progress);
    const beforeRef = store.getState().progress;
    for (const subject of [
      { kind: "item", itemId: "item_artifact_bastion_ring" },
      { kind: "document", docId: "doc_1864_point_lobos_wigwag_telegram" },
    ] as const) {
      store.getState().openExamine(subject);
      store.getState().closeExamine();
      store.getState().openExamine(subject);
      store.getState().closePanel();
    }
    expect(store.getState().progress).toBe(beforeRef);
    expect(store.getState().progress).toEqual(before);
  }, 30_000);

  it("a cinematic, puzzle, dialogue or zone change clears the overlay, and it cannot open over them", () => {
    const subject = { kind: "item", itemId: "item_silver_trident_cufflink" } as const;
    const fresh = () => {
      const store = playingStore();
      store.getState().openExamine(subject);
      expect(store.getState().examineSubject).toEqual(subject);
      return store;
    };

    const cinematic = fresh();
    cinematic.getState().startCinematic(CINEMATICS[0]!);
    expect(cinematic.getState().cinematic).not.toBeNull();
    expect(cinematic.getState().examineSubject).toBeNull();
    cinematic.getState().openExamine(subject);
    expect(cinematic.getState().examineSubject).toBeNull();

    const dialogue = fresh();
    expect(dialogue.getState().startDialogueTree(ALL_DIALOGUE_TREES[0]!.treeId, "world")).toBe(true);
    expect(dialogue.getState().examineSubject).toBeNull();

    // Find any checkpoint where some puzzle can be attempted, then open it over the overlay.
    const puzzle = fresh();
    const opened = PLAYTEST_CASES.some((checkpoint) => {
      puzzle.getState().loadPlaytest(checkpoint.id, "amateur");
      return PUZZLE_IDS.some((puzzleId) => {
        if (puzzle.getState().dialogue) puzzle.getState().leaveDialogue();
        puzzle.getState().openExamine(subject);
        if (!puzzle.getState().examineSubject) return false;
        return puzzle.getState().openPuzzle(puzzleId);
      });
    });
    expect(opened).toBe(true);
    expect(puzzle.getState().activePuzzle).not.toBeNull();
    expect(puzzle.getState().examineSubject).toBeNull();

    const travel = fresh();
    const from = travel.getState().progress.zoneId;
    for (const seamless of [false, true]) {
      const moved = ZONE_IDS.filter((zoneId) => zoneId !== travel.getState().progress.zoneId).some((zoneId) => {
        travel.getState().openExamine(subject);
        return travel.getState().travelTo(zoneId, undefined, { seamless }) && travel.getState().progress.zoneId === zoneId;
      });
      expect(moved, `seamless ${seamless}`).toBe(true);
      expect(travel.getState().progress.zoneId).not.toBe(from);
      expect(travel.getState().examineSubject).toBeNull();
    }

    const title = fresh();
    title.getState().returnToTitle();
    expect(title.getState().examineSubject).toBeNull();
    title.getState().openExamine(subject);
    expect(title.getState().examineSubject).toBeNull();
  }, 60_000);
});
