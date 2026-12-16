import { describe, expect, it, vi } from "vitest";
import { formatPlayTime } from "../ui/common.js";
import { overwriteDetail } from "../ui/SettingsPanel.js";
import { createGameStore } from "./game-store.js";
import { buildPlaytestProgress, PLAYTEST_CASES } from "./playtest-cases.js";
import {
  createBrowserSaveStorage,
  createMemorySaveStorage,
  listSaves,
  summarizeSave,
  type SaveStorage,
  MANUAL_SAVE_SLOT_IDS,
  parseSave,
  readSave,
  SAVE_SLOT_IDS,
  writeSave,
  type SavePayload,
} from "./save.js";
import { createDefaultSaveStorage, createDiskSaveStorage, type DiskSaveBridge } from "./save-disk-storage.js";
import { exportSaves, importSaves } from "./save-transfer.js";

const checkpoints = PLAYTEST_CASES.slice(0, 4);
const progressFor = (index: number) =>
  buildPlaytestProgress(checkpoints[index % checkpoints.length]!, index % 2 ? "master" : "amateur");
const payloadFor = (index: number): SavePayload => ({
  progress: { ...progressFor(index), playSeconds: 100 + index },
  nav: { camera: index },
  secondChance: null,
  seenCinematics: [`C${index}`],
});

function fillAllSlots() {
  const storage = createMemorySaveStorage();
  MANUAL_SAVE_SLOT_IDS.forEach((slotId, index) => {
    writeSave(storage, slotId, { ...payloadFor(index), label: `Note ${index + 1}` });
  });
  return storage;
}

describe("12 save slots", () => {
  it("offers 12 manual slots plus the autosave", () => {
    expect(MANUAL_SAVE_SLOT_IDS).toHaveLength(12);
    expect(SAVE_SLOT_IDS).toHaveLength(13);
  });

  it("round-trips a distinct save and case note through each of the 12 slots", () => {
    const storage = fillAllSlots();
    expect(listSaves(storage)).toHaveLength(12);
    MANUAL_SAVE_SLOT_IDS.forEach((slotId, index) => {
      const record = readSave(storage, slotId)!;
      expect(record.slotId).toBe(slotId);
      expect(record.label).toBe(`Note ${index + 1}`);
      expect(record.progress.playSeconds).toBe(100 + index);
      expect(record.nav).toEqual({ camera: index });
      expect(record.seenCinematics).toEqual([`C${index}`]);
    });
  });

  it("loads slot 12 through the game store", () => {
    const storage = fillAllSlots();
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    expect(store.getState().loadSlot("slot_12")).toBe(true);
    expect(store.getState().progress.playSeconds).toBe(111);
  });

  it("keeps the case note when a slot is overwritten without one, and clears it with an empty note", () => {
    const storage = createMemorySaveStorage();
    const first = writeSave(storage, "slot_5", { ...payloadFor(0), label: "Before the snoop" })!;
    const second = writeSave(storage, "slot_5", payloadFor(1), new Date(), storage.read("slot_5"))!;
    expect(second.label).toBe("Before the snoop");
    writeSave(storage, "slot_5", { ...payloadFor(1), label: "" }, new Date(), storage.read("slot_5"));
    expect(readSave(storage, "slot_5")?.label).toBeUndefined();
    expect(first.revision).toBe(1);
  });

  it("deletes one slot and leaves the others untouched", () => {
    const storage = fillAllSlots();
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    const before = storage.read("slot_11");
    store.getState().deleteSlot("slot_10");
    expect(storage.read("slot_10")).toBeNull();
    expect(store.getState().saves.map(save => save.slotId)).not.toContain("slot_10");
    expect(store.getState().saves).toHaveLength(11);
    expect(storage.read("slot_11")).toBe(before);
    expect(store.getState().loadSlot("slot_10")).toBe(false);
  });

  it("exports then imports into an empty storage with identical state", () => {
    const source = fillAllSlots();
    writeSave(source, "autosave", payloadFor(3));
    const backup = exportSaves(source, new Date("2026-11-24T00:00:00Z"));
    const target = createMemorySaveStorage();
    const result = importSaves(target, backup);
    expect(result).toEqual({ ok: true, slots: SAVE_SLOT_IDS.filter(slot => source.read(slot)) });
    for (const slotId of SAVE_SLOT_IDS) {
      expect(readSave(target, slotId)).toEqual(readSave(source, slotId));
    }
    expect(listSaves(target)).toEqual(listSaves(source));
  });

  it("restores a deleted slot from a backup through the game store", () => {
    const storage = fillAllSlots();
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    const original = readSave(storage, "slot_7");
    const backup = store.getState().exportSaves();
    store.getState().deleteSlot("slot_7");
    expect(store.getState().importSaves(backup).ok).toBe(true);
    expect(readSave(storage, "slot_7")).toEqual(original);
    expect(store.getState().saves).toHaveLength(12);
    expect(store.getState().loadSlot("slot_7")).toBe(true);
  });

  it("rejects corrupt imports with Zod and writes nothing", () => {
    const target = createMemorySaveStorage();
    writeSave(target, "slot_1", payloadFor(0));
    const untouched = target.read("slot_1");
    const valid = JSON.parse(exportSaves(fillAllSlots()));
    const badRecord = structuredClone(valid);
    badRecord.saves[11].progress.zoneId = "zone_does_not_exist";
    const badSlot = structuredClone(valid);
    badSlot.saves[0].slotId = "slot_13";
    const duplicate = structuredClone(valid);
    duplicate.saves[1] = duplicate.saves[0];
    const cases = [
      "not json {",
      "[]",
      JSON.stringify({ format: "other", exportVersion: 1, exportedAtIso: "x", saves: [] }),
      JSON.stringify({ ...valid, saves: "nope" }),
      JSON.stringify(badRecord),
      JSON.stringify(badSlot),
      JSON.stringify(duplicate),
    ];
    for (const json of cases) {
      const result = importSaves(target, json);
      expect(result.ok).toBe(false);
    }
    expect(SAVE_SLOT_IDS.filter(slot => target.read(slot))).toEqual(["slot_1"]);
    expect(target.read("slot_1")).toBe(untouched);
  });
});

describe("save gaps from review", () => {
  it("warns that saves will not persist and never says the case file was saved when localStorage is denied", () => {
    vi.stubGlobal("window", { get localStorage(): Storage { throw new Error("denied"); } });
    try {
      const storage = createBrowserSaveStorage();
      expect(storage.durable?.("slot_2")).toBe(false);
      writeSave(storage, "slot_1", payloadFor(0));
      const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
      expect(store.getState().loadSlot("slot_1")).toBe(true);
      store.getState().saveSlot("slot_2", "");
      const texts = store.getState().toasts.map(toast => toast.text);
      expect(texts.some(text => /will be lost/i.test(text))).toBe(true);
      expect(texts).not.toContain("Case file saved.");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows the act, slot and playtime in the overwrite prompt", () => {
    const summary = summarizeSave(writeSave(createMemorySaveStorage(), "slot_4", {
      ...payloadFor(1),
      progress: { ...progressFor(1), playSeconds: 3900, everSetFlags: ["act2_started"] },
    })!);
    expect(summary.act).toBe(2);
    expect(overwriteDetail(summary, "The Wharf")).toBe("Act II, The Wharf, " + formatPlayTime(3900) + " played");
  });

  it("names the case note of the slot being overwritten", () => {
    const summary = summarizeSave(writeSave(createMemorySaveStorage(), "slot_4", {
      ...payloadFor(1),
      label: "Before the clipper safe",
      progress: { ...progressFor(1), playSeconds: 3900, everSetFlags: ["act2_started"] },
    })!);
    expect(overwriteDetail(summary, "The Wharf")).toBe(`"Before the clipper safe", Act II, The Wharf, ${formatPlayTime(3900)} played`);
  });

  it("warns instead of saying 'Case file saved.' when localStorage exists but refuses writes", () => {
    const blocked: Storage = {
      length: 0,
      clear: () => undefined,
      key: () => null,
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => { throw new DOMException("denied", "SecurityError"); },
    };
    vi.stubGlobal("window", { localStorage: blocked });
    try {
      const storage = createBrowserSaveStorage();
      const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
      store.setState({ phase: "playing", progress: progressFor(0) });
      store.getState().saveSlot("slot_3", "");
      expect(storage.durable?.("slot_3")).toBe(false);
      const texts = store.getState().toasts.map(toast => toast.text);
      expect(texts.some(text => /will be lost/i.test(text))).toBe(true);
      expect(texts).not.toContain("Case file saved.");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("warns that an imported backup will not persist when localStorage is denied", () => {
    const source = createMemorySaveStorage();
    writeSave(source, "slot_1", payloadFor(0));
    const backup = exportSaves(source);
    vi.stubGlobal("window", { get localStorage(): Storage { throw new Error("denied"); } });
    try {
      const store = createGameStore({ services: { storage: createBrowserSaveStorage(), playtestStorage: createMemorySaveStorage() } });
      const result = store.getState().importSaves(backup);
      expect(result.ok).toBe(true);
      expect(result.ok && result.warning).toMatch(/will be lost/i);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("leaves slots and the slot list unchanged when the second write of a two-slot import fails", () => {
    const base = createMemorySaveStorage();
    writeSave(base, "slot_1", { ...payloadFor(0), label: "old one" });
    writeSave(base, "slot_2", { ...payloadFor(1), label: "old two" });
    let writes = 0;
    const storage: SaveStorage = {
      read: slotId => base.read(slotId),
      remove: slotId => base.remove(slotId),
      write(slotId, json) {
        writes += 1;
        if (writes === 2) throw new Error("quota");
        base.write(slotId, json);
      },
    };
    const source = createMemorySaveStorage();
    writeSave(source, "slot_1", { ...payloadFor(2), label: "new one" });
    writeSave(source, "slot_2", { ...payloadFor(3), label: "new two" });
    const backup = exportSaves(source);

    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    store.getState().refreshSaves();
    const rawBefore = [base.read("slot_1"), base.read("slot_2")];
    const listBefore = store.getState().saves;
    writes = 0;

    const result = store.getState().importSaves(backup);
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/were not changed/) });
    expect([base.read("slot_1"), base.read("slot_2")]).toEqual(rawBefore);
    expect(store.getState().saves).toEqual(listBefore);
    expect(store.getState().saves.find(entry => entry.slotId === "slot_1")?.label).toBe("old one");
  });

  it("does not claim slots were untouched when the rollback itself fails, and lists what is really stored", () => {
    const base = createMemorySaveStorage();
    writeSave(base, "slot_1", { ...payloadFor(0), label: "old one" });
    let failFrom = Infinity;
    let writes = 0;
    const storage: SaveStorage = {
      read: slotId => base.read(slotId),
      remove: slotId => base.remove(slotId),
      write(slotId, json) {
        writes += 1;
        if (writes >= failFrom) throw new Error("disk gone");
        base.write(slotId, json);
      },
    };
    const source = createMemorySaveStorage();
    writeSave(source, "slot_1", { ...payloadFor(2), label: "new one" });
    writeSave(source, "slot_2", { ...payloadFor(3), label: "new two" });
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    store.getState().refreshSaves();
    writes = 0;
    failFrom = 2;
    const result = store.getState().importSaves(exportSaves(source));
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/could not be put back/) });
    // The list matches storage, even though storage is now half-written.
    expect(store.getState().saves.find(entry => entry.slotId === "slot_1")?.label).toBe("new one");
  });
});

describe("migration of 3-slot saves", () => {
  it("loads, lists and keeps legacy slot_1..slot_3 records byte for byte", () => {
    // Shape written by the 3-slot build: no `label`, slot ids slot_1..slot_3 only.
    const storage = createMemorySaveStorage();
    const legacy = ["slot_1", "slot_2", "slot_3"] as const;
    const raws = legacy.map((slotId, index) => {
      const record = writeSave(createMemorySaveStorage(), slotId, payloadFor(index))!;
      expect("label" in record).toBe(false);
      return JSON.stringify(record);
    });
    legacy.forEach((slotId, index) => storage.write(slotId, raws[index]!));
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    store.getState().refreshSaves();
    expect(store.getState().saves.map(save => save.slotId)).toEqual(legacy);
    legacy.forEach((slotId, index) => {
      expect(storage.read(slotId)).toBe(raws[index]);
      const record = parseSave(raws[index]!)!;
      expect(record.label).toBeUndefined();
      expect(record.progress.playSeconds).toBe(100 + index);
    });
    expect(store.getState().loadSlot("slot_2")).toBe(true);
    expect(store.getState().progress.playSeconds).toBe(101);
  });

  it("keeps legacy saves intact when a new slot is written and when they are exported then imported", () => {
    const storage = createMemorySaveStorage();
    const raw = JSON.stringify(writeSave(createMemorySaveStorage(), "slot_3", payloadFor(2))!);
    storage.write("slot_3", raw);
    writeSave(storage, "slot_12", payloadFor(5));
    expect(storage.read("slot_3")).toBe(raw);
    const restored = createMemorySaveStorage();
    expect(importSaves(restored, exportSaves(storage)).ok).toBe(true);
    expect(readSave(restored, "slot_3")).toEqual(readSave(storage, "slot_3"));
  });
});

describe("disk storage adapter", () => {
  it("hydrates from the bridge, persists writes and deletes, and is chosen when a shell provides it", () => {
    const disk = new Map<string, string>([["slot_4", "{\"on\":\"disk\"}"]]);
    const bridge: DiskSaveBridge = {
      loadAll: () => Object.fromEntries(disk),
      persist: (slotId, json) => void (json === null ? disk.delete(slotId) : disk.set(slotId, json)),
    };
    const storage = createDiskSaveStorage(bridge);
    expect(storage.read("slot_4")).toBe("{\"on\":\"disk\"}");
    writeSave(storage, "slot_9", payloadFor(1));
    expect(disk.get("slot_9")).toBe(storage.read("slot_9"));
    storage.remove("slot_4");
    expect(disk.has("slot_4")).toBe(false);
    expect(storage.read("slot_4")).toBeNull();

    const viaHost = createDefaultSaveStorage("case", { sotggDiskSaves: { case: bridge } });
    expect(viaHost.read("slot_9")).toBe(disk.get("slot_9"));
  });
});
