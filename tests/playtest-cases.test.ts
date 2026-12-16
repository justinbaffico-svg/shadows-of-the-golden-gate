import { afterEach, describe, expect, it, vi } from "vitest";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { createGameStore } from "../src/state/game-store.js";
import { PLAYTEST_CASES, advancePlaytestObjective, buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { activeIsolationRegion, canEnterZone, deriveObjectives, isCaseClosed, reconcileProgress } from "../src/state/progression.js";
import { createBrowserSaveStorage, createMemorySaveStorage, readSave, SAVE_SLOT_IDS, writeSave } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { ZONE_SCENES } from "../src/scenes/index.js";

afterEach(() => vi.unstubAllGlobals());

describe("playtest case files", () => {
  for (const mode of ["amateur", "master"] as const) {
    for (const checkpoint of PLAYTEST_CASES) {
      it(`${checkpoint.id} / ${mode} starts at the intended unfinished objective and still reaches the ending`, () => {
        let progress = buildPlaytestProgress(checkpoint, mode);
        expect(progress.zoneId).toBe(checkpoint.zoneId);
        expect(progress.sleuthMode).toBe(mode);
        expect(canEnterZone(progress, progress.zoneId).ok).toBe(true);
        expect(deriveObjectives(progress)[0]?.nodeId).toBe(checkpoint.stopBefore);
        expect(progress.completedNodeIds).not.toContain(checkpoint.stopBefore);
        expect(reconcileProgress(progress).progress).toEqual(progress);
        expect(ZONE_SCENES[checkpoint.zoneId]?.cameraNodes.some(node => node.nodeId === checkpoint.cameraNode)).toBe(true);
        if (checkpoint.id === "cliff-house-1907") {
          expect(progress.era).toBe("1907");
          expect(activeIsolationRegion(progress)).toBe("throwback_1907");
        }
        for (let steps = 0; steps <= STORY_INDEX.dag.nodes.length && !isCaseClosed(progress); steps++) {
          const objective = deriveObjectives(progress)[0];
          expect(objective, `No objective after ${checkpoint.id}`).toBeDefined();
          const next = advancePlaytestObjective(progress, STORY_INDEX.nodesById.get(objective!.nodeId)!);
          expect(next.completedNodeIds.length).toBeGreaterThan(progress.completedNodeIds.length);
          progress = next;
        }
        expect(isCaseClosed(progress)).toBe(true);
      });
    }
  }

  it("keeps all regular saves byte-identical across test loading, autosaving, manual saving, return and resume", () => {
    const storage = createMemorySaveStorage();
    const playtestStorage = createMemorySaveStorage();
    const normal = buildPlaytestProgress(PLAYTEST_CASES[0]!, "master");
    for (const slot of SAVE_SLOT_IDS) writeSave(storage, slot, { progress: normal, nav: null, secondChance: null });
    const originals = SAVE_SLOT_IDS.map(slot => storage.read(slot));
    const store = createGameStore({ services: { storage, playtestStorage } });
    expect(store.getState().loadPlaytest("wharf", "amateur")).toBe(true);
    expect(store.getState().saveProfile).toBe("playtest");
    store.getState().tickPlayTime(123);
    store.getState().saveSlot("slot_1");
    store.getState().returnToTitle();
    expect(store.getState().saveProfile).toBe("case");
    expect(SAVE_SLOT_IDS.map(slot => storage.read(slot))).toEqual(originals);
    const reloaded = createGameStore({ services: { storage, playtestStorage } });
    expect(reloaded.getState().continuePlaytest()).toBe(true);
    expect(reloaded.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(reloaded.getState().progress.playSeconds).toBe(123);
    expect(reloaded.getState().saveProfile).toBe("playtest");
    reloaded.getState().returnToTitle();
    expect(reloaded.getState().continueCase()).toBe(true);
    expect(reloaded.getState().saveProfile).toBe("case");
    expect(reloaded.getState().progress).toEqual(normal);
    expect(SAVE_SLOT_IDS.map(slot => storage.read(slot))).toEqual(originals);
  });

  it("uses separate browser namespaces, including manual slots", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    } });
    const regular = createBrowserSaveStorage();
    const test = createBrowserSaveStorage("playtest");
    regular.write("autosave", "regular auto"); regular.write("slot_1", "regular manual");
    test.write("autosave", "test auto"); test.write("slot_1", "test manual");
    expect(regular.read("autosave")).toBe("regular auto");
    expect(regular.read("slot_1")).toBe("regular manual");
    expect(test.read("autosave")).toBe("test auto");
    test.remove("slot_1");
    expect(regular.read("slot_1")).toBe("regular manual");
  });

  for (const navMode of ["classic", "free"] as const) it(`saves a valid ${navMode} camera at every checkpoint`, () => {
    const storage = createMemorySaveStorage();
    const playtestStorage = createMemorySaveStorage();
    const store = createGameStore({ services: { storage, playtestStorage } });
    const engine = new EngineRuntime({ store });
    try {
      for (const checkpoint of PLAYTEST_CASES) {
        expect(store.getState().loadPlaytest(checkpoint.id, "amateur", navMode)).toBe(true);
        expect(engine.controller.zoneId).toBe(checkpoint.zoneId);
        expect(engine.controller.navMode).toBe(navMode);
        const record = readSave(playtestStorage, "autosave");
        expect(record?.nav).toMatchObject({ zoneId: checkpoint.zoneId, mode: navMode });
        expect(engine.controller.restore(record!.nav as ReturnType<typeof engine.controller.snapshot>).ok).toBe(true);
        expect(record?.seenCinematics).toEqual(checkpoint.seenCinematics);
      }
    } finally { engine.dispose(); }
    // Every checkpoint now starts in a continuous level, and each level-hosted zone load costs
    // 0.2 to 0.55 s here (about 4 s for all eight when run alone). Wide limit until zone loading is
    // made faster (Phase 6, see the note in tests/step3a-integration.test.ts).
  }, 30_000);

  it("rejects unknown checkpoints without changing either save collection or active case", () => {
    const storage = createMemorySaveStorage();
    const playtestStorage = createMemorySaveStorage();
    const store = createGameStore({ services: { storage, playtestStorage } });
    expect(store.getState().loadPlaytest("missing", "amateur")).toBe(false);
    expect(store.getState().phase).toBe("title");
    expect(storage.read("autosave")).toBeNull();
    expect(playtestStorage.read("autosave")).toBeNull();
  });
});
