import { describe, expect, it, vi } from "vitest";
import { createGameStore } from "./game-store.js";
import { buildPlaytestProgress, PLAYTEST_CASES } from "./playtest-cases.js";
import { canAttemptPuzzle, deriveObjectives, solvePuzzle } from "./progression.js";
import { createMemorySaveStorage, readSave, writeSave, type SaveSlotId } from "./save.js";
import type { SaveConflictChoice } from "./save-conflict.js";
import { STORY_INDEX } from "./story-data.js";

const puzzle = "puzzle_11_1907_camera_obscura_alignment";
const node = STORY_INDEX.dag.nodes.find(candidate => candidate.puzzleId === puzzle)!;

const checkpoint = { ...PLAYTEST_CASES.find(c => c.id === "cliff-house-1907")!, stopBefore: node.nodeId, zoneId: node.zoneId };

describe("save recovery", () => {
  it.each(["autosave", "slot_2"] as const)("protects %s, saves a separate copy and keeps its future autosaves separate", async slot => {
    const storage = createMemorySaveStorage();
    const progress = buildPlaytestProgress(checkpoint, "master");
    writeSave(storage, slot, { progress, nav: null, secondChance: null });
    const choose = vi.fn(async () => "slot_1" as const);
    const a = createGameStore({ services: { storage } });
    const b = createGameStore({ services: { storage, chooseSaveConflict: choose } });
    for (const tab of [a, b]) expect(tab.getState().loadSlot(slot)).toBe(true);
    a.setState({ progress: solvePuzzle(progress, puzzle).progress });
    a.getState().saveSlot(slot);
    const earned = storage.read(slot);
    expect(readSave(storage, slot)?.progress.solvedPuzzleIds).toContain(puzzle);
    b.getState().refreshSaves();
    if (slot === "autosave") b.getState().returnToTitle();
    else b.getState().saveSlot(slot);
    await Promise.resolve();
    expect(choose).toHaveBeenCalledOnce();
    expect(storage.read(slot)).toBe(earned);
    expect(readSave(storage, "slot_1")?.progress.solvedPuzzleIds).not.toContain(puzzle);
    expect(readSave(storage, "slot_1")?.separateCopy).toBe(true);
    const reopened = createGameStore({ services: { storage } });
    expect(reopened.getState().loadSlot("slot_1")).toBe(true);
    reopened.getState().tickPlayTime(42);
    reopened.getState().returnToTitle();
    expect(readSave(storage, "slot_1")?.progress.playSeconds).toBe(progress.playSeconds + 42);
    expect(storage.read(slot)).toBe(earned);
  });

  it("reloads the latest revision when a peer saves again during the conflict prompt", async () => {
    const storage = createMemorySaveStorage();
    const progress = buildPlaytestProgress(checkpoint, "amateur");
    writeSave(storage, "autosave", { progress, nav: null, secondChance: null });
    let choose!: (choice: "reload" | SaveSlotId) => void;
    const older = createGameStore({ services: { storage, chooseSaveConflict: () => new Promise(resolve => { choose = resolve; }) } });
    const newer = createGameStore({ services: { storage } });
    for (const tab of [older, newer]) tab.getState().continueCase();
    newer.setState({ progress: { ...progress, revealedHintTiers: { example: 2 } } });
    newer.getState().saveSlot("autosave");
    older.getState().returnToTitle();
    newer.setState({ progress: { ...progress, revealedHintTiers: { example: 3 } } });
    newer.getState().saveSlot("autosave");
    choose("reload");
    await Promise.resolve();
    expect(older.getState().phase).toBe("playing");
    expect(older.getState().progress.revealedHintTiers).toEqual({ example: 3 });
    expect(readSave(storage, "autosave")?.revision).toBe(3);
  });

  it("checks the copy destination again if a third tab fills it while the player decides", async () => {
    const storage = createMemorySaveStorage();
    const progress = buildPlaytestProgress(checkpoint, "amateur");
    const payload = { progress, nav: null, secondChance: null };
    writeSave(storage, "autosave", payload);
    let answer!: (choice: SaveConflictChoice) => void;
    const prompt = vi.fn(() => new Promise<SaveConflictChoice>(resolve => { answer = resolve; }));
    const stale = createGameStore({ services: { storage, chooseSaveConflict: prompt } });
    const peer = createGameStore({ services: { storage } });
    for (const tab of [stale, peer]) tab.getState().continueCase();
    peer.getState().tickPlayTime(10);
    peer.getState().saveSlot("autosave");
    stale.getState().returnToTitle();
    peer.getState().saveSlot("slot_1");
    const original = storage.read("autosave"), claimed = storage.read("slot_1");
    answer("slot_1");
    await Promise.resolve();
    expect(prompt).toHaveBeenCalledTimes(2);
    answer("slot_2");
    await Promise.resolve();
    expect(stale.getState().phase).toBe("title");
    expect(storage.read("autosave")).toBe(original);
    expect(storage.read("slot_1")).toBe(claimed);
    expect(readSave(storage, "slot_2")?.progress).toEqual(progress);
  });

  it.each([true, false])("repairs held prerequisites in legacy progress and rewind snapshots (document provenance present: %s)", provenance => {
    const storage = createMemorySaveStorage();
    const progress = buildPlaytestProgress(checkpoint, "amateur");
    const required = node.requiresItems.find(id => progress.inventory.includes(id))!;
    const { documentClueIds: _, ...legacy } = progress;
    const damaged = { ...legacy, acquiredItemIds: progress.acquiredItemIds.filter(id => id !== required),
      ...(provenance ? { documentClueIds: [progress.clues[0]!] } : {}) };
    expect(canAttemptPuzzle(damaged, puzzle).allowed).toBe(false);
    storage.write("autosave", JSON.stringify({ version: 1, savedAtIso: "2026-01-01", slotId: "autosave",
      progress: damaged, nav: null, secondChance: {
        snapshotId: 1, hazard: { kind: "puzzle", puzzleId: puzzle }, reason: "Retry", progress: damaged, nav: null,
      } }));
    const store = createGameStore({ services: { storage } });
    expect(store.getState().continueCase()).toBe(true);
    for (const restored of [store.getState().progress, store.getState().secondChance!.progress]) {
      expect(canAttemptPuzzle(restored, puzzle).allowed).toBe(true);
      expect(deriveObjectives(restored).map(o => o.nodeId)).toContain(node.nodeId);
      expect(restored.inventory).toEqual(progress.inventory);
      expect(new Set(restored.acquiredItemIds)).toEqual(new Set(progress.acquiredItemIds));
      expect(restored.documentClueIds).toEqual(damaged.documentClueIds);
    }
    store.getState().returnToTitle();
    expect(readSave(storage, "autosave")?.progress.documentClueIds).toEqual(damaged.documentClueIds);
  });
});
